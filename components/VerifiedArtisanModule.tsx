import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BadgeCheck,
  Camera,
  CheckCircle2,
  Download,
  Film,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Upload,
  Video,
  Wrench
} from 'lucide-react';
import {
  ArtisanVideoAssessmentRecord,
  VerifiedArtisanBadge
} from '../types';
import {
  loadArtisanAssessments,
  submitArtisanVideoAssessment
} from '../services/verifiedArtisanService';

interface VerifiedArtisanModuleProps {
  workerUid?: string;
  workerName: string;
  initialSkills?: string[];
  existingBadge?: VerifiedArtisanBadge | null;
  onBackToApp: () => void;
  onBadgeAwarded: (badge: VerifiedArtisanBadge) => void;
}

interface TradePreset {
  id: string;
  tradeCategory: string;
  defaultTask: string;
  checklist: string[];
}

const TRADE_PRESETS: TradePreset[] = [
  {
    id: 'electrical',
    tradeCategory: 'Electrical & Wiring',
    defaultTask: 'MCB Switchboard Isolation, Phase Testing & Terminal Wiring',
    checklist: [
      'Show insulated screwdriver, wire stripper, or digital multimeter/tester',
      'Demonstrate power-off safety check or insulated grip before touching terminals',
      'Show neat copper ferrule/screw tightening on switchboard or MCB'
    ]
  },
  {
    id: 'plumbing',
    tradeCategory: 'Plumbing & Pipework',
    defaultTask: 'PTFE Thread Sealing, Brass Valve Fitting & Pressure Joint Check',
    checklist: [
      'Show pipe wrench, PTFE tape, or brass bib-cock / angle valve',
      'Wrap PTFE clockwise cleanly along thread direction and tighten without over-torque',
      'Hold steady view of completed watertight joint and valve turn'
    ]
  },
  {
    id: 'ac-hvac',
    tradeCategory: 'AC & HVAC Servicing',
    defaultTask: 'Split AC Filter Cleaning, Evaporator Coil Check & Clamp Meter Test',
    checklist: [
      'Show clamp meter, fin comb, coil brush, or manifold pressure gauge',
      'Demonstrate switching off AC isolator before opening panel or inspecting PCB',
      'Show clean mesh filter / unobstructed airflow fins on unit'
    ]
  },
  {
    id: 'carpentry',
    tradeCategory: 'Carpentry & Woodwork',
    defaultTask: 'Precision Hinge Alignment, Chisel Control & Spirit Level Check',
    checklist: [
      'Show wood chisel, try-square, spirit level, or cordless drill driver',
      'Keep fingers safely behind blade/bit path during cutting or driving',
      'Verify plumb/level alignment cleanly against straight edge'
    ]
  },
  {
    id: 'solar',
    tradeCategory: 'Solar & Inverter Setup',
    defaultTask: 'Inverter DC Isolator Safety, Battery Terminal Check & Earthing Wire',
    checklist: [
      'Show DC multimeter, insulated gloves, or MC4 connector / lug crimper',
      'Demonstrate polarity verification and tight corrosion-free terminal lug',
      'Confirm proper green/copper earthing continuity connection'
    ]
  },
  {
    id: 'artisan-craft',
    tradeCategory: 'Handicraft & Pottery',
    defaultTask: 'Wheel Throwing / Block Printing / Hand-Carving Technique Demo',
    checklist: [
      'Show core traditional tools (potter rib, carved wood block, brass chisel, or loom shuttle)',
      'Demonstrate steady rhythmic hand control on workpiece for 6–15 seconds',
      'Hold finished or in-progress craft detail close to camera at the end'
    ]
  },
  {
    id: 'masonry',
    tradeCategory: 'Masonry & Tiling',
    defaultTask: 'Notched Trowel Adhesive Spread, Spacer Leveling & Plumb Check',
    checklist: [
      'Show notched trowel, rubber mallet, tile spacers, or spirit level',
      'Demonstrate consistent adhesive ridges and clean joint spacing',
      'Verify flat surface alignment using spirit level across joint'
    ]
  }
];

const MAX_RECORD_SECONDS = 20;
const MIN_RECORD_SECONDS = 3;

function inferInitialPreset(skills?: string[]): TradePreset {
  const joined = (skills || []).join(' ').toLowerCase();
  if (joined.includes('plumb') || joined.includes('pipe')) return TRADE_PRESETS[1];
  if (joined.includes('ac') || joined.includes('hvac')) return TRADE_PRESETS[2];
  if (joined.includes('carpent') || joined.includes('wood')) return TRADE_PRESETS[3];
  if (joined.includes('solar') || joined.includes('inverter')) return TRADE_PRESETS[4];
  if (joined.includes('craft') || joined.includes('pottery') || joined.includes('loom')) return TRADE_PRESETS[5];
  if (joined.includes('mason') || joined.includes('tile')) return TRADE_PRESETS[6];
  return TRADE_PRESETS[0];
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read video file bytes.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed reading recorded video stream.'));
    reader.readAsDataURL(blob);
  });
}

async function extractKeyframesFromVideoUrl(url: string): Promise<{ keyframes: string[]; durationSeconds: number }> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = url;

    const frames: string[] = [];
    let resolved = false;
    const finish = (dur: number) => {
      if (resolved) return;
      resolved = true;
      resolve({ keyframes: frames, durationSeconds: Math.max(1, Math.round(dur || 8)) });
    };

    const timeout = setTimeout(() => finish(8), 7000);

    video.onloadedmetadata = async () => {
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 8;
      const samplePoints = [0.18, 0.5, 0.82].map((r) => Math.min(Math.max(0.2, duration * r), Math.max(0.3, duration - 0.15)));
      const canvas = document.createElement('canvas');
      const targetW = Math.min(640, video.videoWidth || 640);
      const ratio = (video.videoHeight || 360) / (video.videoWidth || 640);
      canvas.width = targetW;
      canvas.height = Math.round(targetW * ratio);
      const ctx = canvas.getContext('2d');

      for (const sec of samplePoints) {
        await new Promise<void>((seekDone) => {
          const onSeeked = () => {
            video.removeEventListener('seeked', onSeeked);
            try {
              if (ctx) {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
                if (dataUrl.length > 200) frames.push(dataUrl);
              }
            } catch {
              // ignore single frame capture error
            }
            seekDone();
          };
          video.addEventListener('seeked', onSeeked, { once: true });
          try {
            video.currentTime = sec;
          } catch {
            seekDone();
          }
          setTimeout(seekDone, 1200);
        });
      }
      clearTimeout(timeout);
      finish(duration);
    };

    video.onerror = () => {
      clearTimeout(timeout);
      finish(8);
    };
  });
}

export const VerifiedArtisanModule: React.FC<VerifiedArtisanModuleProps> = ({
  workerUid,
  workerName,
  initialSkills,
  existingBadge,
  onBackToApp,
  onBadgeAwarded
}) => {
  const defaultPreset = inferInitialPreset(initialSkills);
  const [selectedPreset, setSelectedPreset] = useState<TradePreset>(defaultPreset);
  const [taskDemonstrated, setTaskDemonstrated] = useState<string>(defaultPreset.defaultTask);
  const [workerNotes, setWorkerNotes] = useState<string>('');

  // Camera & Recorder refs/states
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const playbackVideoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const liveKeyframesRef = useRef<string[]>([]);
  const timerIntervalRef = useRef<number | null>(null);
  const frameIntervalRef = useRef<number | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedDuration, setRecordedDuration] = useState<number>(0);
  const [capturedKeyframes, setCapturedKeyframes] = useState<string[]>([]);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Assessment & Persistence states
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [latestAssessment, setLatestAssessment] = useState<ArtisanVideoAssessmentRecord | null>(null);
  const [activeBadge, setActiveBadge] = useState<VerifiedArtisanBadge | null>(existingBadge || null);
  const [assessmentHistory, setAssessmentHistory] = useState<ArtisanVideoAssessmentRecord[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [firestoreSavedNotice, setFirestoreSavedNotice] = useState(false);

  useEffect(() => {
    let mounted = true;
    setIsLoadingHistory(true);
    loadArtisanAssessments(workerUid)
      .then(({ assessments, activeBadge: loadedBadge }) => {
        if (!mounted) return;
        setAssessmentHistory(assessments);
        if (loadedBadge) {
          setActiveBadge(loadedBadge);
        }
        if (assessments.length > 0 && !latestAssessment) {
          setLatestAssessment(assessments[0]);
        }
      })
      .finally(() => {
        if (mounted) setIsLoadingHistory(false);
      });
    return () => {
      mounted = false;
    };
  }, [workerUid]);

  // Cleanup camera stream and object URLs on unmount
  useEffect(() => {
    return () => {
      stopCameraStream();
      if (timerIntervalRef.current) window.clearInterval(timerIntervalRef.current);
      if (frameIntervalRef.current) window.clearInterval(frameIntervalRef.current);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl]);

  const stopCameraStream = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  const handleSelectPreset = (preset: TradePreset) => {
    setSelectedPreset(preset);
    setTaskDemonstrated(preset.defaultTask);
  };

  const captureLiveKeyframe = () => {
    const videoEl = liveVideoRef.current;
    if (!videoEl || videoEl.readyState < 2 || videoEl.videoWidth === 0) return;
    try {
      const canvas = document.createElement('canvas');
      const w = Math.min(640, videoEl.videoWidth);
      const h = Math.round((videoEl.videoHeight / videoEl.videoWidth) * w);
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(videoEl, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      if (dataUrl.length > 200 && liveKeyframesRef.current.length < 4) {
        liveKeyframesRef.current.push(dataUrl);
      }
    } catch {
      // ignore frame draw errors
    }
  };

  const handleStartCamera = async () => {
    setCameraError(null);
    setSubmitError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Live camera recording is unavailable in this browser. Use "Upload Short Video" below to verify your trade clip.');
      return;
    }
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 960 }, height: { ideal: 540 } },
          audio: true
        });
      } catch {
        // Fallback to video-only if mic permission is unavailable
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 960 }, height: { ideal: 540 } },
          audio: false
        });
      }
      mediaStreamRef.current = stream;
      setCameraActive(true);
      setRecordedBlob(null);
      if (recordedUrl) {
        URL.revokeObjectURL(recordedUrl);
        setRecordedUrl(null);
      }
      setCapturedKeyframes([]);

      requestAnimationFrame(() => {
        if (liveVideoRef.current) {
          liveVideoRef.current.srcObject = stream;
          liveVideoRef.current.play().catch(() => {});
        }
      });
    } catch (err: any) {
      setCameraError(
        err?.name === 'NotAllowedError'
          ? 'Camera access was blocked. Allow camera permission or upload a pre-recorded 5–20s work video below.'
          : 'No camera detected on this device. Use "Upload Short Video" below to submit your skill clip.'
      );
    }
  };

  const handleStopRecording = () => {
    if (timerIntervalRef.current) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (frameIntervalRef.current) {
      window.clearInterval(frameIntervalRef.current);
      frameIntervalRef.current = null;
    }
    captureLiveKeyframe();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleStartRecording = () => {
    if (!mediaStreamRef.current) return;
    setCameraError(null);
    setSubmitError(null);
    recordedChunksRef.current = [];
    liveKeyframesRef.current = [];
    setRecordingSeconds(0);

    const candidateMimes = [
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp8',
      'video/webm',
      'video/mp4'
    ];
    const supportedMime =
      typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function'
        ? candidateMimes.find((m) => MediaRecorder.isTypeSupported(m))
        : undefined;

    try {
      const recorder = supportedMime
        ? new MediaRecorder(mediaStreamRef.current, { mimeType: supportedMime, videoBitsPerSecond: 900_000 })
        : new MediaRecorder(mediaStreamRef.current);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      const startTs = Date.now();
      recorder.onstop = async () => {
        const mime = recorder.mimeType || supportedMime || 'video/webm';
        const blob = new Blob(recordedChunksRef.current, { type: mime });
        const elapsed = Math.max(1, Math.round((Date.now() - startTs) / 1000));
        const objectUrl = URL.createObjectURL(blob);

        setRecordedBlob(blob);
        setRecordedUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return objectUrl;
        });
        setRecordedDuration(elapsed);

        if (liveKeyframesRef.current.length > 0) {
          setCapturedKeyframes([...liveKeyframesRef.current]);
        } else {
          const extracted = await extractKeyframesFromVideoUrl(objectUrl);
          setCapturedKeyframes(extracted.keyframes);
        }
        stopCameraStream();
      };

      recorder.start(500);
      setIsRecording(true);
      setTimeout(() => captureLiveKeyframe(), 600);

      frameIntervalRef.current = window.setInterval(() => {
        captureLiveKeyframe();
      }, 3500);

      timerIntervalRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startTs) / 1000);
        setRecordingSeconds(secs);
        if (secs >= MAX_RECORD_SECONDS) {
          handleStopRecording();
        }
      }, 250);
    } catch (err: any) {
      setCameraError(err?.message || 'Unable to start video recording in this browser.');
    }
  };

  const handleVideoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCameraError(null);
    setSubmitError(null);

    if (!file.type.startsWith('video/')) {
      setCameraError('Please select a valid video file (MP4 or WebM).');
      return;
    }
    if (file.size > 14 * 1024 * 1024) {
      setCameraError('Please select a short verification clip under 14 MB (5–30 seconds).');
      return;
    }

    stopCameraStream();
    const objectUrl = URL.createObjectURL(file);
    setRecordedBlob(file);
    setRecordedUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return objectUrl;
    });

    const extracted = await extractKeyframesFromVideoUrl(objectUrl);
    setRecordedDuration(extracted.durationSeconds);
    setCapturedKeyframes(extracted.keyframes);
  };

  const handleResetClip = () => {
    setRecordedBlob(null);
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
      setRecordedUrl(null);
    }
    setCapturedKeyframes([]);
    setRecordingSeconds(0);
    setRecordedDuration(0);
    setSubmitError(null);
  };

  const handleSubmitAssessment = async () => {
    if (!recordedBlob && capturedKeyframes.length === 0) {
      setSubmitError('Record or upload a short verification clip before submitting.');
      return;
    }
    setIsAnalyzing(true);
    setSubmitError(null);
    setFirestoreSavedNotice(false);

    try {
      let videoBase64: string | undefined;
      let videoMimeType: string | undefined;

      if (recordedBlob && recordedBlob.size <= 7_200_000) {
        videoBase64 = await blobToBase64(recordedBlob);
        videoMimeType = recordedBlob.type || 'video/webm';
      }

      const result = await submitArtisanVideoAssessment({
        videoBase64,
        videoMimeType,
        keyframes: capturedKeyframes,
        tradeCategory: selectedPreset.tradeCategory,
        taskDemonstrated: taskDemonstrated.trim() || selectedPreset.defaultTask,
        durationSeconds: recordedDuration || Math.max(MIN_RECORD_SECONDS, recordingSeconds),
        workerName: workerName || 'Saarthi Artisan',
        workerUid,
        workerNotes
      });

      setLatestAssessment(result.assessment);
      setAssessmentHistory((prev) => [result.assessment, ...prev.filter((p) => p.id !== result.assessment.id)]);
      setFirestoreSavedNotice(result.firestoreSynced);

      if (result.awardedBadge) {
        setActiveBadge(result.awardedBadge);
        onBadgeAwarded(result.awardedBadge);
      }
    } catch (err: any) {
      setSubmitError(err?.message || 'Assessment failed. Please check your connection and retry.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDownloadBadgePng = () => {
    if (!activeBadge) return;
    const canvas = document.createElement('canvas');
    canvas.width = 760;
    canvas.height = 460;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 760, 460);
    grad.addColorStop(0, '#0B2447');
    grad.addColorStop(1, '#0F172A');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 760, 460);

    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, 0, 760, 10);

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, 712, 412);

    ctx.fillStyle = '#FCD34D';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('SAARTHI SKILL NETWORK • OFFICIAL CREDENTIAL', 52, 72);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(activeBadge.badgeTier.toUpperCase(), 52, 122);

    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`CREDENTIAL ID: ${activeBadge.credentialId}`, 52, 154);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(activeBadge.workerName, 52, 224);

    ctx.fillStyle = '#38BDF8';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`${activeBadge.tradeCategory} · ${activeBadge.overallScore}/100 Practical Score`, 52, 260);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '15px sans-serif';
    ctx.fillText(activeBadge.taskDemonstrated.slice(0, 68), 52, 298);

    ctx.fillStyle = '#10B981';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(
      `✓ Video Verified (${activeBadge.durationSeconds}s)   ✓ Safety Compliant   Issued: ${activeBadge.awardedAt.slice(0, 10)}`,
      52,
      388
    );

    const link = document.createElement('a');
    link.download = `saarthi-${activeBadge.credentialId.toLowerCase()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                stopCameraStream();
                onBackToApp();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Back to Profile</span>
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 truncate">
                Verified Artisan Skill Assessment
              </h1>
              <p className="text-xs text-slate-500 truncate">
                Record a 5–20s practical trade demo · Instant AI rubric evaluation &amp; official badge
              </p>
            </div>
          </div>

          {activeBadge ? (
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold whitespace-nowrap shrink-0">
              <Award size={14} className="text-amber-400" />
              <span>{activeBadge.badgeTier}</span>
              <span className="text-slate-400">·</span>
              <span className="font-mono tabular-nums text-amber-300">{activeBadge.overallScore}/100</span>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2 text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
              <span>Gemini Video Examiner</span>
              <span>·</span>
              <span className="font-mono tabular-nums">Max 20s</span>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left & Center Column: Setup + Video Recording Studio (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Step 1: Trade & Task Selection */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Wrench size={16} className="text-teal-700" />
                <span>1. Select Trade Specialty &amp; Practical Task</span>
              </h2>
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
                Artisan: <strong className="text-slate-800">{workerName}</strong>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {TRADE_PRESETS.map((preset) => {
                const selected = preset.id === selectedPreset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`px-3 py-2.5 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer ${
                      selected
                        ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    <span className="block truncate">{preset.tradeCategory}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Task You Will Demonstrate on Video
                </label>
                <input
                  type="text"
                  maxLength={180}
                  value={taskDemonstrated}
                  onChange={(e) => setTaskDemonstrated(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-900 focus:outline-none focus:border-teal-600"
                  placeholder="Describe the skill procedure you are recording..."
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Optional Tools / Context Note
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={workerNotes}
                  onChange={(e) => setWorkerNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-900 focus:outline-none focus:border-teal-600"
                  placeholder="e.g., Using insulated tester & 16A MCB..."
                />
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 space-y-2">
              <p className="text-xs font-bold text-slate-800">
                What to show during your 5–20 second video:
              </p>
              <ul className="space-y-1 text-xs text-slate-600">
                {selectedPreset.checklist.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 size={14} className="text-teal-700 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Step 2: Live Video Recording Studio */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Video size={16} className="text-teal-700" />
                <span>2. Record Short Trade Verification Video</span>
              </h2>
              <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-600">
                {isRecording ? (
                  <span className="text-rose-600 font-bold">
                    REC {String(recordingSeconds).padStart(2, '0')}s / {MAX_RECORD_SECONDS}s
                  </span>
                ) : recordedBlob ? (
                  <span className="text-emerald-700 font-bold">
                    Captured {recordedDuration}s · {Math.max(1, Math.round(recordedBlob.size / 1024))} KB
                  </span>
                ) : (
                  <span>5–20s WebM / MP4</span>
                )}
              </div>
            </div>

            {/* Viewport */}
            <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-video border border-slate-800 flex items-center justify-center">
              {recordedUrl ? (
                <video
                  ref={playbackVideoRef}
                  src={recordedUrl}
                  controls
                  playsInline
                  className="w-full h-full object-contain bg-black"
                />
              ) : cameraActive ? (
                <>
                  <video
                    ref={liveVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                  />
                  {isRecording && (
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-3 bg-slate-950/75 backdrop-blur-xs text-white px-3 py-2 rounded-xl border border-white/15">
                      <span className="text-xs font-bold text-rose-400 font-mono tabular-nums">
                        ● RECORDING {String(recordingSeconds).padStart(2, '0')}s / {MAX_RECORD_SECONDS}s
                      </span>
                      <div className="flex-1 max-w-[160px] h-1.5 bg-white/20 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-rose-500 transition-all duration-300"
                          style={{ width: `${Math.min(100, (recordingSeconds / MAX_RECORD_SECONDS) * 100)}%` }}
                        />
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="p-6 text-center space-y-2 max-w-sm">
                  <div className="w-12 h-12 rounded-2xl bg-white/10 text-teal-300 flex items-center justify-center mx-auto">
                    <Film size={22} />
                  </div>
                  <p className="text-sm font-bold text-white">
                    Camera Ready for Practical Skill Demo
                  </p>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Start your live camera to record up to 20 seconds, or upload an existing short MP4/WebM work clip from your phone.
                  </p>
                </div>
              )}
            </div>

            {cameraError && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium flex items-start gap-2">
                <ShieldAlert size={16} className="text-amber-700 shrink-0 mt-0.5" />
                <span>{cameraError}</span>
              </div>
            )}

            {/* Extracted keyframes preview strip */}
            {capturedKeyframes.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-slate-600 block">
                  Extracted Inspection Keyframes ({capturedKeyframes.length} frames for AI examiner)
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {capturedKeyframes.map((frame, i) => (
                    <div key={i} className="aspect-video rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                      <img src={frame} alt={`Keyframe ${i + 1}`} className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Studio Controls */}
            <div className="flex items-center gap-2.5 flex-wrap">
              {!cameraActive && !recordedUrl && (
                <button
                  type="button"
                  onClick={handleStartCamera}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-xs cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Camera size={15} />
                  <span>Open Live Camera</span>
                </button>
              )}

              {cameraActive && !isRecording && (
                <button
                  type="button"
                  onClick={handleStartRecording}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Video size={15} />
                  <span>Start Recording (Max 20s)</span>
                </button>
              )}

              {cameraActive && isRecording && (
                <button
                  type="button"
                  onClick={handleStopRecording}
                  disabled={recordingSeconds < MIN_RECORD_SECONDS}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-black disabled:opacity-50 text-white text-xs font-bold shadow-xs cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Square size={14} />
                  <span>
                    {recordingSeconds < MIN_RECORD_SECONDS
                      ? `Keep recording (${MIN_RECORD_SECONDS - recordingSeconds}s)...`
                      : 'Stop & Review Clip'}
                  </span>
                </button>
              )}

              {cameraActive && !isRecording && (
                <button
                  type="button"
                  onClick={stopCameraStream}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Close Camera</span>
                </button>
              )}

              {recordedUrl && (
                <button
                  type="button"
                  onClick={handleResetClip}
                  disabled={isAnalyzing}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RefreshCw size={14} />
                  <span>Retake Video</span>
                </button>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime,video/*"
                onChange={handleVideoFileUpload}
                className="hidden"
              />
              {!isRecording && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isAnalyzing}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Upload size={14} />
                  <span>Upload Short Video</span>
                </button>
              )}

              {(recordedBlob || capturedKeyframes.length > 0) && !isRecording && (
                <button
                  type="button"
                  onClick={handleSubmitAssessment}
                  disabled={isAnalyzing}
                  className="ml-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-black disabled:opacity-60 text-white text-xs font-extrabold shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>Evaluating Trade Video...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={15} className="text-amber-400" />
                      <span>Assess Skill &amp; Earn Badge</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {submitError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 flex items-start gap-2">
                <ShieldAlert size={16} className="text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <span className="block font-bold">Assessment Could Not Complete</span>
                  <span className="font-normal text-rose-700">{submitError}</span>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Official Verified Artisan Badge + AI Rubric + History (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Official Earned Verified Artisan Badge Credential */}
          <section className="rounded-2xl overflow-hidden border border-slate-800 bg-gradient-to-br from-[#0B2447] via-slate-900 to-slate-950 text-white shadow-lg">
            <div className="h-1.5 flex w-full">
              <div className="flex-1 bg-[#FF9933]" />
              <div className="flex-1 bg-white" />
              <div className="flex-1 bg-[#138808]" />
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-widest text-amber-300 block">
                    Saarthi Official Credential
                  </span>
                  <h3 className="text-lg font-extrabold tracking-tight text-white mt-0.5 flex items-center gap-2">
                    <Award size={20} className="text-amber-400 shrink-0" />
                    <span>{activeBadge ? activeBadge.badgeTier : 'Verified Artisan Badge'}</span>
                  </h3>
                </div>
                {activeBadge ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold whitespace-nowrap shrink-0">
                    <BadgeCheck size={14} />
                    <span>Active on Profile</span>
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-slate-400 whitespace-nowrap shrink-0">
                    Not yet earned
                  </span>
                )}
              </div>

              {activeBadge ? (
                <>
                  <div className="bg-white/5 border border-white/10 rounded-xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-400">Credential ID</span>
                      <span className="font-mono tabular-nums font-bold text-amber-300">
                        {activeBadge.credentialId}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-400">Trade Specialty</span>
                      <span className="font-bold text-white">{activeBadge.tradeCategory}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-400">Practical Video Score</span>
                      <span className="font-mono tabular-nums font-bold text-emerald-300">
                        {activeBadge.overallScore} / 100
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-400">Safety Verification</span>
                      <span className="font-bold text-emerald-300">
                        {activeBadge.safetyPassed ? 'Passed Safety Check' : 'Review Required'}
                      </span>
                    </div>
                  </div>

                  {activeBadge.observedTools?.length > 0 && (
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                        Tools Verified in Clip
                      </span>
                      <p className="text-xs text-slate-200 leading-relaxed">
                        {activeBadge.observedTools.join(' · ')}
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleDownloadBadgePng}
                    className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download size={14} />
                    <span>Download Verified Artisan Certificate PNG</span>
                  </button>
                </>
              ) : (
                <p className="text-xs text-slate-300 leading-relaxed">
                  Score <strong className="text-white">65+ overall</strong> and pass the <strong className="text-white">safety compliance check</strong> on your short practical demo to unlock the official Verified Artisan seal on your worker card and Skill Passport.
                </p>
              )}
            </div>
          </section>

          {/* Latest AI Examiner Assessment Breakdown */}
          {latestAssessment && (
            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    AI Practical Examiner Scorecard
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {latestAssessment.tradeCategory} · {latestAssessment.durationSeconds}s video
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-xs font-extrabold whitespace-nowrap shrink-0 ${
                    latestAssessment.status === 'awarded'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-amber-50 text-amber-900 border border-amber-200'
                  }`}
                >
                  {latestAssessment.status === 'awarded' ? 'Badge Awarded' : 'Retry Recommended'}
                </span>
              </div>

              {firestoreSavedNotice && (
                <div className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 flex items-center gap-1.5">
                  <ShieldCheck size={14} />
                  <span>Credential metadata synced to your Cloud Skill Registry.</span>
                </div>
              )}

              <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200">
                {latestAssessment.aiSummary}
              </p>

              {/* 4-Metric Rubric */}
              <div className="space-y-2.5">
                {[
                  { label: 'Technical Execution', score: latestAssessment.technicalExecutionScore },
                  { label: 'Tool & Material Handling', score: latestAssessment.toolHandlingScore },
                  { label: 'Safety Compliance', score: latestAssessment.safetyComplianceScore },
                  { label: 'Framing & Clarity', score: latestAssessment.communicationClarityScore }
                ].map((metric) => (
                  <div key={metric.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">{metric.label}</span>
                      <span className="font-mono tabular-nums font-bold text-slate-900">{metric.score}/100</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          metric.score >= 75 ? 'bg-emerald-600' : metric.score >= 55 ? 'bg-amber-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${metric.score}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {latestAssessment.strengths.length > 0 && (
                <div className="space-y-1">
                  <span className="text-xs font-bold text-emerald-800 block">Observed Strengths</span>
                  <ul className="space-y-1 text-xs text-slate-600">
                    {latestAssessment.strengths.map((s, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <CheckCircle2 size={13} className="text-emerald-600 shrink-0 mt-0.5" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {latestAssessment.improvements.length > 0 && (
                <div className="space-y-1">
                  <span className="text-xs font-bold text-amber-900 block">Coaching Tips for Next Assessment</span>
                  <ul className="space-y-1 text-xs text-slate-600">
                    {latestAssessment.improvements.map((tip, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-amber-600 font-bold">•</span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {latestAssessment.uncertaintyNotes && (
                <p className="text-[11px] text-slate-500 border-t border-slate-100 pt-2">
                  Examiner Confidence: <strong>{latestAssessment.honestConfidence}</strong> · {latestAssessment.uncertaintyNotes}
                </p>
              )}
            </section>
          )}

          {/* Past Video Assessments History */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                Verification Attempts ({assessmentHistory.length})
              </h3>
              {isLoadingHistory && <Loader2 size={14} className="animate-spin text-slate-400" />}
            </div>

            {assessmentHistory.length === 0 ? (
              <p className="text-xs text-slate-500">
                No practical video assessments recorded yet. Record your first 5–20 second demonstration to earn your badge.
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {assessmentHistory.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLatestAssessment(item)}
                    className="w-full text-left p-3 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {item.tradeCategory} · {item.badgeTier}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono truncate">
                        {item.credentialId} · {item.createdAt.slice(0, 10)}
                      </div>
                    </div>
                    <span
                      className={`font-mono tabular-nums text-xs font-extrabold shrink-0 ${
                        item.status === 'awarded' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {item.overallScore}%
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};

export default VerifiedArtisanModule;
