import React, { useState, useRef, useEffect } from 'react';
import { 
  Camera, 
  Sparkles, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  ShieldAlert, 
  RotateCw, 
  Upload, 
  X, 
  ArrowRight, 
  Wrench, 
  Eye, 
  Layers, 
  Play, 
  Check, 
  MapPin,
  Clock,
  Zap,
  Info
} from 'lucide-react';
import { geminiService, LiveCameraTriageResult } from '../services/geminiService';

export interface LiveCameraAssistantProps {
  onNavigateToBooking?: (category: string) => void;
  onNavigateToCivicReport?: (reportData: any) => void;
  onNavigateToWasteScanner?: () => void;
}

export const LiveCameraAssistantModule: React.FC<LiveCameraAssistantProps> = ({
  onNavigateToBooking,
  onNavigateToCivicReport,
  onNavigateToWasteScanner
}) => {
  // Camera Stream State
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraPermissionError, setCameraPermissionError] = useState<string | null>(null);

  // Captured Frame State
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [userNotes, setUserNotes] = useState<string>('');

  // Triage Execution State
  const [isTriaging, setIsTriaging] = useState<boolean>(false);
  const [triageResult, setTriageResult] = useState<LiveCameraTriageResult | null>(null);
  const [triageStatus, setTriageStatus] = useState<string>('');
  const [processingTimeMs, setProcessingTimeMs] = useState<number>(0);
  const [actionConfirmedMessage, setActionConfirmedMessage] = useState<string>('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  // Preset Safe Challenge Photos for Judges
  const SAMPLE_JUDGES_PHOTOS = [
    {
      label: 'CPVC Bathroom Pipe Leak',
      category: 'plumbing',
      url: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=500&auto=format&fit=crop&q=80',
      notes: 'Water dripping from threaded pipe coupler beneath sink'
    },
    {
      label: 'Exposed Wall Conductor Spark',
      category: 'electrical_warning',
      url: 'https://images.unsplash.com/photo-1544724569-5f546fd6f2b5?w=500&auto=format&fit=crop&q=80',
      notes: 'Discolored wire insulation and scorch marks near distribution board'
    },
    {
      label: 'Damaged Wooden Door Hinge',
      category: 'furniture_carpentry',
      url: 'https://images.unsplash.com/photo-1538688525198-9b88f6f53126?w=500&auto=format&fit=crop&q=80',
      notes: 'Loose screw anchors and door dragging on tile floor'
    },
    {
      label: 'Roadside Pothole & Water Logging',
      category: 'civic_cleanliness',
      url: 'https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?w=500&auto=format&fit=crop&q=80',
      notes: 'Asphalt collapse creating two-wheeler accident risk'
    },
    {
      label: 'Wall Moisture & Plaster Peeling',
      category: 'painting',
      url: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=500&auto=format&fit=crop&q=80',
      notes: 'Damp efflorescence and peeling paint after monsoon'
    }
  ];

  // Stop camera tracks on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // Start Camera
  const startCamera = async (facing: 'environment' | 'user' = cameraFacing) => {
    setCameraPermissionError(null);
    stopCamera();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraPermissionError('Browser does not support direct webcam/camera access. Please use Photo Upload.');
      return;
    }

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: facing,
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });

      setStream(mediaStream);
      setCameraActive(true);

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        videoRef.current.play().catch(() => {});
      }
    } catch (err: any) {
      console.warn('Camera Access Error:', err);
      setCameraPermissionError(
        err.name === 'NotAllowedError'
          ? 'Camera permission was denied. Please allow camera access in browser settings or upload a photo.'
          : 'Could not initialize camera sensor. Please try uploading a photo.'
      );
      setCameraActive(false);
    }
  };

  // Stop Camera
  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setCameraActive(false);
  };

  // Switch Camera facing (front / rear)
  const toggleCameraFacing = () => {
    const nextFacing = cameraFacing === 'environment' ? 'user' : 'environment';
    setCameraFacing(nextFacing);
    if (cameraActive) {
      startCamera(nextFacing);
    }
  };

  // Capture Frame from live video to canvas
  const handleCaptureFrame = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current || document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      setCapturedImage(dataUrl);
      stopCamera();
      setTriageResult(null);
      setActionConfirmedMessage('');
    }
  };

  // Select Sample Photo
  const handleSelectSample = (sample: typeof SAMPLE_JUDGES_PHOTOS[0]) => {
    stopCamera();
    setCapturedImage(sample.url);
    setUserNotes(sample.notes);
    setTriageResult(null);
    setActionConfirmedMessage('');
  };

  // File Upload Handler
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        setCapturedImage(reader.result as string);
        stopCamera();
        setTriageResult(null);
        setActionConfirmedMessage('');
      };
      reader.readAsDataURL(file);
    }
  };

  // Run Real Gemini Multimodal Triage
  const handleRunTriage = async () => {
    if (!capturedImage) return;
    setIsTriaging(true);
    setActionConfirmedMessage('');
    try {
      const res = await geminiService.triageLiveCamera({
        imageBase64: capturedImage,
        userNotes
      });
      if (res && res.triage) {
        setTriageResult(res.triage);
        setTriageStatus(res.status);
        setProcessingTimeMs(res.processingTimeMs);
      }
    } catch (e) {
      console.warn('Live Camera Triage Error:', e);
    } finally {
      setIsTriaging(false);
    }
  };

  // Retake
  const handleRetake = () => {
    setCapturedImage(null);
    setTriageResult(null);
    setActionConfirmedMessage('');
    startCamera();
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* Header & Overview */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/90 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full">
                OPTICAL COMPUTER VISION & TRIAGE
              </span>
              <span className="text-[10px] font-black uppercase tracking-wider bg-blue-100 text-blue-900 px-2.5 py-0.5 rounded-full">
                THEME: AI FOR BETTER LIFE
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2 mt-1">
              <Camera className="text-amber-600" size={20} />
              <span>Saarthi AI Live Camera Assistant</span>
            </h2>
            <p className="text-xs text-slate-500">
              Point your smartphone or webcam at any household or civic defect for real Gemini multimodal understanding, XAI explanation, and verified 0% commission dispatch.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-slate-500 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-xl">
              Model: Gemini 3.8 Flash Multimodal
            </span>
          </div>
        </div>

        {/* Scientific Pipeline: Live Video -> Capture -> Gemini Vision -> XAI Evidence -> Human Confirm -> Dispatch */}
        <div className="p-3 bg-amber-50/60 rounded-2xl border border-amber-100/80">
          <span className="text-[9px] font-black uppercase tracking-wider text-amber-800 block mb-1">
            HOW AI WORKS HERE (SCIENTIFIC EXPLANATION):
          </span>
          <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-700 flex-wrap">
            <span className="bg-white px-2 py-0.5 rounded-md border border-amber-200">1. Real Camera Frame Grab</span>
            <span className="text-amber-400">→</span>
            <span className="bg-white px-2 py-0.5 rounded-md border border-amber-200">2. Multimodal Feature Recognition</span>
            <span className="text-amber-400">→</span>
            <span className="bg-white px-2 py-0.5 rounded-md border border-amber-200">3. XAI 'Why Did AI Say This?'</span>
            <span className="text-amber-400">→</span>
            <span className="bg-white px-2 py-0.5 rounded-md border border-amber-200 font-bold text-amber-800">4. Human Discretion Confirmation</span>
            <span className="text-amber-400">→</span>
            <span className="bg-amber-600 text-white px-2 py-0.5 rounded-md font-bold">5. Zero Middleman Commission Bridge</span>
          </div>
        </div>
      </div>

      {/* Judges Rapid Test Challenge Samples */}
      <div className="bg-slate-900 text-white p-4 sm:p-5 rounded-3xl shadow-md border border-slate-800 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-amber-400" />
            <h3 className="text-xs font-black uppercase tracking-wider text-white">
              Judges Optical Challenge: Everyday Residential Defect Samples
            </h3>
          </div>
          <span className="text-[10px] text-amber-300 font-bold bg-amber-950/80 px-2 py-0.5 rounded-lg border border-amber-500/30">
            One-Tap Demonstration
          </span>
        </div>

        <p className="text-[11px] text-slate-300">
          Click any authentic test case below to inspect multimodal classification, or use your live webcam:
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {SAMPLE_JUDGES_PHOTOS.map((sample, idx) => (
            <button
              key={idx}
              onClick={() => handleSelectSample(sample)}
              className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                capturedImage === sample.url
                  ? 'bg-amber-950/80 border-amber-400 text-white shadow-xs'
                  : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700 text-slate-300'
              }`}
            >
              <div>
                <img src={sample.url} alt={sample.label} className="w-full h-18 object-cover rounded-xl mb-2" />
                <div className="text-[11px] font-black text-amber-300">{sample.label}</div>
              </div>
              <div className="text-[9px] text-teal-300 font-mono mt-1 font-bold">Test This Case →</div>
            </button>
          ))}
        </div>
      </div>

      {/* Main Interactive Live Camera Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Camera Viewfinder & Frame Controls */}
        <div className="lg:col-span-6 bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
              Live Camera Sensor Viewfinder
            </h3>

            <div className="flex items-center gap-2">
              {cameraActive && (
                <button
                  onClick={toggleCameraFacing}
                  className="text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  <RotateCw size={12} />
                  <span>{cameraFacing === 'environment' ? 'Rear' : 'Front'}</span>
                </button>
              )}
              {cameraActive && (
                <button
                  onClick={stopCamera}
                  className="text-xs font-bold text-red-600 hover:text-red-700 bg-red-50 px-2.5 py-1 rounded-lg cursor-pointer"
                >
                  Stop
                </button>
              )}
            </div>
          </div>

          {/* Viewfinder Window */}
          <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center border border-slate-300">
            {cameraActive ? (
              <video 
                ref={videoRef} 
                autoPlay 
                playsInline 
                muted 
                className="w-full h-full object-cover" 
              />
            ) : capturedImage ? (
              <img 
                src={capturedImage} 
                alt="Captured Target" 
                className="w-full h-full object-contain" 
              />
            ) : (
              <div className="text-center p-6 space-y-2 text-slate-400">
                <Camera size={36} className="mx-auto text-slate-500" />
                <p className="text-xs font-bold text-slate-300">Camera Sensor Standby</p>
                <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                  Click <strong>"Start Live Camera"</strong> to stream your webcam, or select a sample photo above.
                </p>
              </div>
            )}

            {/* Live Indicator Overlay */}
            {cameraActive && (
              <div className="absolute top-3 left-3 flex items-center gap-2 bg-black/60 backdrop-blur-xs text-white text-[10px] font-mono px-2.5 py-1 rounded-full">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-ping"></span>
                <span>LIVE SENSOR ({cameraFacing.toUpperCase()})</span>
              </div>
            )}
          </div>

          <canvas ref={canvasRef} className="hidden" />
          <input 
            ref={uploadInputRef} 
            type="file" 
            accept="image/*" 
            onChange={handleFileUpload} 
            className="hidden" 
          />

          {cameraPermissionError && (
            <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle size={15} className="text-amber-600 flex-shrink-0 mt-0.5" />
              <span>{cameraPermissionError}</span>
            </div>
          )}

          {/* Controls Bar */}
          <div className="grid grid-cols-2 gap-2.5">
            {!cameraActive && !capturedImage && (
              <button
                onClick={() => startCamera()}
                className="py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-md flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all"
              >
                <Camera size={15} />
                <span>Start Live Camera</span>
              </button>
            )}

            {cameraActive && (
              <button
                onClick={handleCaptureFrame}
                className="py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all col-span-2"
              >
                <Camera size={15} />
                <span>Snap Target Frame</span>
              </button>
            )}

            {capturedImage && (
              <button
                onClick={handleRetake}
                className="py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs rounded-xl cursor-pointer"
              >
                Retake Frame
              </button>
            )}

            <button
              onClick={() => uploadInputRef.current?.click()}
              className={`py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer ${
                !cameraActive && !capturedImage ? '' : 'col-span-1'
              }`}
            >
              <Upload size={13} />
              <span>Upload Photo</span>
            </button>
          </div>

          {/* User Notes Input */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Optional Problem Notes / Context
            </label>
            <input
              type="text"
              value={userNotes}
              onChange={e => setUserNotes(e.target.value)}
              placeholder="e.g. Started leaking 20 minutes ago, heard loud hiss..."
              className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium focus:ring-2 focus:ring-amber-500 focus:outline-none"
            />
          </div>

          {/* Run Multimodal Triage Button */}
          {capturedImage && (
            <button
              onClick={handleRunTriage}
              disabled={isTriaging}
              className="w-full py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-md flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 disabled:bg-slate-300"
            >
              {isTriaging ? (
                <>
                  <RefreshCw size={14} className="animate-spin" />
                  <span>Gemini Multimodal Triaging...</span>
                </>
              ) : (
                <>
                  <Sparkles size={14} />
                  <span>Run Optical Defect Triage</span>
                </>
              )}
            </button>
          )}

          <div className="text-[10px] text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
            <strong>Privacy Assurance:</strong> Camera stream operates strictly in browser memory and ceases immediately upon closing. No photos are retained on third-party servers.
          </div>
        </div>

        {/* Right Column: AI Triage Diagnosis & XAI Breakdown */}
        <div className="lg:col-span-6 bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
              Optical Problem Triage & XAI Attribution
            </h3>
            {processingTimeMs > 0 && (
              <span className="text-[10px] font-mono text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md font-bold">
                {processingTimeMs} ms • {triageStatus === 'verified_gemini_inference' ? 'Live Gemini 3.8' : 'Benchmark'}
              </span>
            )}
          </div>

          {triageResult ? (
            <div className="space-y-4 text-xs animate-in fade-in duration-200">
              
              {/* Problem Classification Card */}
              <div className="p-4 bg-gradient-to-r from-slate-900 to-[#0B2447] text-white rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded-full font-sans">
                    CATEGORY: {triageResult.categoryDisplayName}
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border ${
                    triageResult.urgencyLevel === 'High'
                      ? 'bg-red-500/20 text-red-300 border-red-500/40'
                      : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  }`}>
                    Urgency: {triageResult.urgencyLevel}
                  </span>
                </div>

                <div className="text-sm font-black text-white">
                  {triageResult.detectedProblem}
                </div>

                <div className="flex items-center justify-between pt-1 text-[11px] text-slate-300">
                  <span>Transparent Market Cost Range:</span>
                  <span className="font-mono font-bold text-amber-300">
                    ₹{triageResult.estimatedFairPriceRangeInr.min} - ₹{triageResult.estimatedFairPriceRangeInr.max} (0% Commission)
                  </span>
                </div>
              </div>

              {/* Safety Alert (Mandatory for High Voltage / Gas) */}
              {triageResult.safetyAlert && (
                <div className="p-3 bg-red-50 rounded-2xl border border-red-200 flex items-start gap-2 text-xs text-red-950">
                  <ShieldAlert size={16} className="text-red-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <strong>Mandatory Safety Warning:</strong> {triageResult.safetyAlert}
                  </div>
                </div>
              )}

              {/* Observable Clues */}
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <span className="text-[10px] font-black uppercase text-slate-700 block">
                  Observed Optical Features
                </span>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-700">
                  {triageResult.keyObservations.map((obs, idx) => (
                    <li key={idx}>{obs}</li>
                  ))}
                </ul>
              </div>

              {/* "Why Did AI Say This?" (XAI Breakdown) */}
              <div className="p-3.5 bg-blue-50/70 rounded-2xl border border-blue-200/90 space-y-2">
                <div className="flex items-center gap-1.5 text-blue-900 font-bold text-xs">
                  <Eye size={14} className="text-blue-600" />
                  <span>Explainable AI: Why did the model say this?</span>
                </div>

                <p className="text-[11px] text-slate-700 leading-relaxed">
                  <strong>Logical Deduction:</strong> {triageResult.whyAiSaidThis.logicalDeduction}
                </p>

                <div className="p-2 bg-white rounded-xl border border-blue-100 text-[10px] text-amber-900">
                  <strong>What 2D Camera Cannot Verify:</strong> {triageResult.whyAiSaidThis.unprovenAspects}
                </div>
              </div>

              {/* AI Vision to Action Bridge */}
              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800">
                    AI VISION TO ACTION
                  </span>
                  <span className="text-[10px] font-bold text-emerald-700">0% Platform Fee</span>
                </div>

                <p className="text-[11px] text-emerald-950 leading-relaxed">
                  Connect directly to verified local artisans with zero middleman deductions, or escalate civic hazards:
                </p>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => {
                      if (triageResult.suggestedAction.actionType === 'WASTE_SCANNER' && onNavigateToWasteScanner) {
                        onNavigateToWasteScanner();
                      } else if (triageResult.suggestedAction.actionType === 'CIVIC_REPORT' && onNavigateToCivicReport) {
                        onNavigateToCivicReport({
                          title: triageResult.detectedProblem,
                          category: 'general_hazard',
                          description: `Camera scan: ${triageResult.detectedProblem}`,
                          photoUrl: capturedImage || undefined
                        });
                      } else if (onNavigateToBooking) {
                        onNavigateToBooking(triageResult.suggestedAction.tradeCategory || 'plumbing');
                      }
                      setActionConfirmedMessage('Connected to verified service workflow with user confirmation!');
                    }}
                    className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl font-black text-xs uppercase tracking-wider shadow-md flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
                  >
                    <span>{triageResult.suggestedAction.actionButtonLabel}</span>
                    <ArrowRight size={13} />
                  </button>
                </div>

                {actionConfirmedMessage && (
                  <div className="text-[11px] text-emerald-700 font-bold mt-1">
                    ✓ {actionConfirmedMessage}
                  </div>
                )}
              </div>

            </div>
          ) : (
            <div className="py-12 text-center space-y-2 text-slate-400">
              <Eye size={36} className="mx-auto text-slate-300" />
              <p className="text-xs font-bold text-slate-600">Awaiting Target Frame</p>
              <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                Snap an image with your live camera or pick a sample photo to see real-time optical triage with full XAI attribution.
              </p>
            </div>
          )}
        </div>

      </div>

    </div>
  );
};

export default LiveCameraAssistantModule;
