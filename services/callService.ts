import { 
  db, 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  updateDoc, 
  onSnapshot, 
  addDoc 
} from '../lib/firebase';

export interface CallSession {
  id: string;
  callerId: string;
  callerName: string;
  callerRole: 'customer' | 'promate';
  receiverId: string;
  receiverName: string;
  receiverRole: 'customer' | 'promate';
  callType: 'audio' | 'video';
  status: 'ringing' | 'active' | 'ended' | 'declined' | 'missed';
  offer?: any;
  answer?: any;
  createdAt: string;
  endedAt?: string;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' }
  ]
};

/**
 * Safely obtain media stream with fallback for headless/iframe environments
 */
export async function getSafeMediaStream(callType: 'audio' | 'video'): Promise<MediaStream> {
  try {
    if (navigator?.mediaDevices?.getUserMedia) {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: callType === 'video' ? { width: 640, height: 480 } : false
      });
      return stream;
    }
  } catch (err) {
    console.warn('Real microphone/camera not accessible, generating synthetic media stream:', err);
  }

  // Graceful fallback synthetic media stream using Web Audio & Canvas
  const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  const dest = audioCtx.createMediaStreamDestination();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  gain.gain.value = 0.001; // Silent tone so it's a real active audio track
  osc.connect(gain);
  gain.connect(dest);
  try { osc.start(); } catch {}

  const stream = dest.stream;

  if (callType === 'video') {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 320, 240);
      ctx.fillStyle = '#38bdf8';
      ctx.font = '16px sans-serif';
      ctx.fillText('Saarthi HD Call', 80, 120);
    }
    const canvasStream = (canvas as any).captureStream ? (canvas as any).captureStream(15) : null;
    if (canvasStream && canvasStream.getVideoTracks().length > 0) {
      stream.addTrack(canvasStream.getVideoTracks()[0]);
    }
  }

  return stream;
}

/**
 * Start an outgoing WebRTC call session
 */
export async function initiateCallSession(params: {
  callerId: string;
  callerName: string;
  callerRole: 'customer' | 'promate';
  receiverId: string;
  receiverName: string;
  receiverRole: 'customer' | 'promate';
  callType: 'audio' | 'video';
  localStream: MediaStream;
  onRemoteStream: (stream: MediaStream) => void;
  onStatusChange: (status: CallSession['status']) => void;
}): Promise<{ callId: string; peerConnection: RTCPeerConnection; cleanup: () => void }> {
  const callId = `call_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const callDocRef = doc(db, 'calls', callId);

  // Inform backend server calling API
  try {
    fetch('/api/calling/initiate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        callId,
        callerId: params.callerId,
        callerName: params.callerName,
        receiverId: params.receiverId,
        receiverName: params.receiverName,
        callType: params.callType
      })
    }).catch(err => console.warn('Backend call initiate log:', err));
  } catch {}

  const pc = new RTCPeerConnection(RTC_CONFIG);

  // Add local tracks to peer connection
  params.localStream.getTracks().forEach(track => {
    pc.addTrack(track, params.localStream);
  });

  // Handle remote track
  const remoteStream = new MediaStream();
  pc.ontrack = (event) => {
    event.streams[0].getTracks().forEach(track => {
      remoteStream.addTrack(track);
    });
    params.onRemoteStream(remoteStream);
  };

  // ICE candidates
  const callerCandidatesCol = collection(db, 'calls', callId, 'callerCandidates');
  pc.onicecandidate = (event) => {
    if (event.candidate) {
      addDoc(callerCandidatesCol, event.candidate.toJSON()).catch(console.warn);
    }
  };

  // Create offer
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);

  // Save call doc
  await setDoc(callDocRef, {
    id: callId,
    callerId: params.callerId,
    callerName: params.callerName,
    callerRole: params.callerRole,
    receiverId: params.receiverId,
    receiverName: params.receiverName,
    receiverRole: params.receiverRole,
    callType: params.callType,
    status: 'ringing',
    offer: {
      type: offer.type,
      sdp: offer.sdp
    },
    createdAt: new Date().toISOString()
  });

  // Listen to call doc for answer or status changes
  const unsubscribeCall = onSnapshot(callDocRef, (snapshot) => {
    const data = snapshot.data();
    if (!data) return;

    if (data.status) {
      params.onStatusChange(data.status);
    }

    if (!pc.currentRemoteDescription && data.answer) {
      const answerDesc = new RTCSessionDescription(data.answer);
      pc.setRemoteDescription(answerDesc).catch(console.warn);
    }
  });

  // Listen for receiver candidates
  const receiverCandidatesCol = collection(db, 'calls', callId, 'receiverCandidates');
  const unsubscribeCandidates = onSnapshot(receiverCandidatesCol, (snapshot) => {
    snapshot.docChanges().forEach((change) => {
      if (change.type === 'added') {
        const candidate = new RTCIceCandidate(change.doc.data());
        pc.addIceCandidate(candidate).catch(console.warn);
      }
    });
  });

  const cleanup = () => {
    unsubscribeCall();
    unsubscribeCandidates();
    pc.close();
  };

  return { callId, peerConnection: pc, cleanup };
}

/**
 * Answer an incoming call session
 */
export async function answerCallSession(params: {
  callId: string;
  localStream: MediaStream;
  onRemoteStream: (stream: MediaStream) => void;
  onStatusChange: (status: CallSession['status']) => void;
}): Promise<{ peerConnection: RTCPeerConnection; cleanup: () => void }> {
  const callDocRef = doc(db, 'calls', params.callId);
  const pc = new RTCPeerConnection(RTC_CONFIG);

  params.localStream.getTracks().forEach(track => {
    pc.addTrack(track, params.localStream);
  });

  const remoteStream = new MediaStream();
  pc.ontrack = (event) => {
    event.streams[0].getTracks().forEach(track => {
      remoteStream.addTrack(track);
    });
    params.onRemoteStream(remoteStream);
  };

  const receiverCandidatesCol = collection(db, 'calls', params.callId, 'receiverCandidates');
  pc.onicecandidate = (event) => {
    if (event.candidate) {
      addDoc(receiverCandidatesCol, event.candidate.toJSON()).catch(console.warn);
    }
  };

  const callSnap = await getDoc(callDocRef);
  const callData = callSnap.data();

  if (callData?.offer) {
    await pc.setRemoteDescription(new RTCSessionDescription(callData.offer));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);

    await updateDoc(callDocRef, {
      answer: {
        type: answer.type,
        sdp: answer.sdp
      },
      status: 'active'
    });
  }

  // Listen for caller candidates
  const callerCandidatesCol = collection(db, 'calls', params.callId, 'callerCandidates');
  const unsubscribeCandidates = onSnapshot(callerCandidatesCol, (snapshot) => {
    snapshot.docChanges().forEach((change) => {
      if (change.type === 'added') {
        const candidate = new RTCIceCandidate(change.doc.data());
        pc.addIceCandidate(candidate).catch(console.warn);
      }
    });
  });

  const unsubscribeCall = onSnapshot(callDocRef, (snapshot) => {
    const data = snapshot.data();
    if (data?.status) {
      params.onStatusChange(data.status);
    }
  });

  const cleanup = () => {
    unsubscribeCall();
    unsubscribeCandidates();
    pc.close();
  };

  return { peerConnection: pc, cleanup };
}

/**
 * Terminate or reject a call
 */
export async function terminateCallSession(callId: string, finalStatus: 'ended' | 'declined' = 'ended') {
  try {
    const callDocRef = doc(db, 'calls', callId);
    await updateDoc(callDocRef, {
      status: finalStatus,
      endedAt: new Date().toISOString()
    });

    fetch('/api/calling/end', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ callId, status: finalStatus })
    }).catch(console.warn);
  } catch (err) {
    console.warn('Could not terminate call session:', err);
  }
}
