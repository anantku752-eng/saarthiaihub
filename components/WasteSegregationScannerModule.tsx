import React, { useState, useRef, useEffect } from 'react';
import { 
  Trash2, 
  Sparkles, 
  Camera, 
  Upload, 
  CheckCircle2, 
  AlertTriangle, 
  ShieldAlert, 
  RefreshCw, 
  HelpCircle, 
  ArrowRight, 
  Check, 
  X, 
  Leaf, 
  Recycle, 
  MapPin, 
  FileText,
  AlertCircle,
  Info,
  RotateCw
} from 'lucide-react';
import { geminiService, WasteAnalysisResult } from '../services/geminiService';
import { hapticService } from '../services/hapticService';

export interface WasteSegregationScannerProps {
  onEscalateToCivicReport?: (reportData: { title: string; category: string; description: string; photoUrl?: string }) => void;
}

export const WasteSegregationScannerModule: React.FC<WasteSegregationScannerProps> = ({
  onEscalateToCivicReport
}) => {
  // Input States
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [userLocality, setUserLocality] = useState<string>('Delhi NCR (MCD Swachhata)');
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisResult, setAnalysisResult] = useState<WasteAnalysisResult | null>(null);
  const [analysisStatus, setAnalysisStatus] = useState<string>('');
  const [processingTimeMs, setProcessingTimeMs] = useState<number>(0);

  // Pre-Scan Prediction Quiz State (Visitors guess before AI)
  const [userPrediction, setUserPrediction] = useState<string | null>(null);
  const [showPredictionComparison, setShowPredictionComparison] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Live Camera States
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [isStartingCamera, setIsStartingCamera] = useState<boolean>(false);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Attach stream reliably whenever video element mounts
  useEffect(() => {
    if (isCameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [isCameraActive]);

  // Cleanup camera stream on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const stopLiveCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  };

  const startLiveCamera = async (facing: 'environment' | 'user' = cameraFacing) => {
    setCameraError(null);
    setIsStartingCamera(true);
    stopLiveCamera();

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Browser camera API is unavailable here. Please use Upload Photo or Native Camera below.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });
      streamRef.current = stream;
      setIsCameraActive(true);
    } catch (err: any) {
      setCameraError(err?.message || 'Camera permission denied or unavailable. Use Upload Photo or Phone Camera.');
      setIsCameraActive(false);
    } finally {
      setIsStartingCamera(false);
    }
  };

  const handleToggleCameraFacing = () => {
    const nextFacing = cameraFacing === 'environment' ? 'user' : 'environment';
    setCameraFacing(nextFacing);
    startLiveCamera(nextFacing);
  };

  const handleCaptureFromCamera = (autoClassify: boolean) => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    stopLiveCamera();
    setSelectedImage(dataUrl);
    setAnalysisResult(null);
    setShowPredictionComparison(false);

    if (autoClassify) {
      handleRunAnalysisWithImage(dataUrl);
    }
  };

  // Safe Sample Images for Judges Demonstration
  const SAMPLE_JUDGES_WASTE = [
    {
      label: 'PET Water Bottle',
      category: 'plastic',
      url: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?w=500&auto=format&fit=crop&q=80',
      description: 'Clean transparent PET plastic drinking water bottle'
    },
    {
      label: 'Cardboard Box',
      category: 'paper_cardboard',
      url: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=500&auto=format&fit=crop&q=80',
      description: 'Corrugated cardboard shipping packaging box'
    },
    {
      label: 'Banana Peel / Organic',
      category: 'wet_organic',
      url: 'https://images.unsplash.com/photo-1528825871115-3581a5387919?w=500&auto=format&fit=crop&q=80',
      description: 'Fresh organic fruit peel biodegradable waste'
    },
    {
      label: 'AA Dry Batteries (E-Waste)',
      category: 'hazardous_domestic',
      url: 'https://images.unsplash.com/photo-1619725002198-6a689b72f41d?w=500&auto=format&fit=crop&q=80',
      description: 'Spent alkaline dry cell batteries containing heavy metals'
    },
    {
      label: 'Public Street Dump',
      category: 'unknown_mixed',
      url: 'https://images.unsplash.com/photo-1605600659908-0ef719419d41?w=500&auto=format&fit=crop&q=80',
      description: 'Overflowing unsegregated municipal roadside waste pile'
    }
  ];

  const handleSelectSample = (sample: typeof SAMPLE_JUDGES_WASTE[0]) => {
    if (isCameraActive) stopLiveCamera();
    setSelectedImage(sample.url);
    setAnalysisResult(null);
    setUserPrediction(null);
    setShowPredictionComparison(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (isCameraActive) stopLiveCamera();
      const reader = new FileReader();
      reader.onload = () => {
        setSelectedImage(reader.result as string);
        setAnalysisResult(null);
        setUserPrediction(null);
        setShowPredictionComparison(false);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRunAnalysisWithImage = async (imageTarget: string) => {
    if (!imageTarget) return;
    setIsAnalyzing(true);
    setShowPredictionComparison(true);
    try {
      const res = await geminiService.analyzeWaste({
        imageBase64: imageTarget,
        userLocality
      });
      if (res && res.result) {
        setAnalysisResult(res.result);
        setAnalysisStatus(res.status);
        setProcessingTimeMs(res.processingTimeMs);
        hapticService.bookingSuccess();
      }
    } catch (e) {
      console.warn('Waste analysis error:', e);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleRunAnalysis = async () => {
    if (!selectedImage) return;
    await handleRunAnalysisWithImage(selectedImage);
  };

  const CATEGORY_CHOICES = [
    { id: 'wet_organic', label: 'Wet / Organic (Green Bin)', icon: '🟢' },
    { id: 'dry_recyclable', label: 'Dry Recyclable (Blue Bin)', icon: '🔵' },
    { id: 'e_waste', label: 'E-Waste / Tech (Black Drop-off)', icon: '🔌' },
    { id: 'hazardous_domestic', label: 'Domestic Hazardous (Red Bin)', icon: '🔴' },
    { id: 'unknown_mixed', label: 'Mixed / Unsorted Pile', icon: '⚪' }
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-300 rounded-[1.75rem] p-3.5 sm:p-5 bg-[#F4F7FC] bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.16),transparent_42%),radial-gradient(circle_at_bottom_right,rgba(251,146,60,0.12),transparent_42%)] border border-slate-200/80">
      
      {/* Frosted Header & Scientific Explanation */}
      <div className="bg-white/95 backdrop-blur-md p-5 sm:p-6 rounded-[1.5rem] border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-50 to-sky-50 border border-emerald-200/80 flex items-center justify-center shrink-0 mt-0.5">
              <Trash2 className="text-emerald-600" size={20} />
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-extrabold uppercase tracking-wider bg-emerald-50 border border-emerald-200 text-emerald-800 px-2.5 py-0.5 rounded-full">
                  Environmental AI &amp; Swachh Bharat
                </span>
                <span className="text-[10px] font-extrabold uppercase tracking-wider bg-sky-50 border border-sky-200 text-sky-800 px-2.5 py-0.5 rounded-full">
                  AI for Better Life
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight pt-0.5">
                Saarthi AI Waste Segregation Scanner
              </h2>
              <p className="text-xs text-slate-500">
                Computer vision material classification, color-coded bin guidance, pre-scan awareness quiz, and civic Swachhata integration.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[10px] font-bold text-slate-600 bg-slate-50 border border-slate-200 px-3 py-1 rounded-full whitespace-nowrap">
              Gemini Multimodal Vision
            </span>
          </div>
        </div>

        {/* Scientific Pipeline */}
        <div className="p-3 bg-emerald-50/55 rounded-2xl border border-emerald-100">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 block mb-1.5">
            How AI Works Here
          </span>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 flex-wrap">
            <span className="bg-white px-2.5 py-1 rounded-full border border-slate-200/80">1. Waste Image Capture</span>
            <span className="text-emerald-500">→</span>
            <span className="bg-white px-2.5 py-1 rounded-full border border-slate-200/80">2. Optical Material Analysis</span>
            <span className="text-emerald-500">→</span>
            <span className="bg-white px-2.5 py-1 rounded-full border border-slate-200/80">3. Bin Color &amp; Handling</span>
            <span className="text-emerald-500">→</span>
            <span className="bg-white px-2.5 py-1 rounded-full border border-amber-200 font-bold text-amber-800">4. Human Segregation</span>
            <span className="text-emerald-500">→</span>
            <span className="bg-gradient-to-r from-[#FF8A3D] to-[#EA580C] text-white px-2.5 py-1 rounded-full font-bold">5. Landfill Diversion</span>
          </div>
        </div>
      </div>

      {/* Quick Test Samples (Frosted White Cards) */}
      <div className="bg-white/95 backdrop-blur-md p-4 sm:p-5 rounded-[1.5rem] shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)] border border-slate-200/80 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-center">
              <Sparkles size={14} className="text-[#FF7028]" />
            </div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
              Live Test Samples: Safe Material Library
            </h3>
          </div>
          <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
            One-Tap Demonstration
          </span>
        </div>

        <p className="text-[11px] text-slate-500">
          Click any certified sample image below to run multimodal analysis, or upload your own item:
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {SAMPLE_JUDGES_WASTE.map((sample, idx) => {
            const isSelected = selectedImage === sample.url;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleSelectSample(sample)}
                className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'bg-gradient-to-br from-sky-50 to-orange-50/70 border-sky-400 text-slate-900 shadow-xs'
                    : 'bg-slate-50/80 hover:bg-white border-slate-200/80 text-slate-700'
                }`}
              >
                <div>
                  <img src={sample.url} alt={sample.label} className="w-full h-18 object-cover rounded-xl mb-2 border border-slate-200/60" />
                  <div className="text-[11px] font-extrabold text-slate-900">{sample.label}</div>
                </div>
                <div className="text-[10px] text-[#EA580C] font-bold mt-1">Test Sample →</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Interactive Scanner Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* Left Column: Image Selector & Pre-Scan Quiz */}
        <div className="lg:col-span-5 bg-white/95 backdrop-blur-md p-5 rounded-[1.5rem] border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)] space-y-4">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-2.5">
            Waste Item &amp; Pre-Scan Prediction
          </h3>

          {/* Camera / Image Display */}
          <div className="space-y-3">
            <canvas ref={canvasRef} className="hidden" />

            {isCameraActive ? (
              <div className="relative rounded-2xl overflow-hidden border border-sky-300 bg-slate-950 shadow-sm">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-60 object-cover"
                />
                {/* Scanning Target Reticle */}
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <div className="w-40 h-40 border-2 border-dashed border-sky-400/80 rounded-2xl flex items-end justify-center pb-2">
                    <span className="text-[9px] font-extrabold uppercase bg-black/70 text-sky-200 px-2.5 py-0.5 rounded-full">
                      Point at Waste Item
                    </span>
                  </div>
                </div>

                {/* Live Camera Controls */}
                <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleToggleCameraFacing}
                    className="p-2 bg-black/70 hover:bg-black/90 text-white rounded-full transition-all cursor-pointer border border-white/20"
                    title="Switch Front / Rear Camera"
                  >
                    <RotateCw size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={stopLiveCamera}
                    className="p-2 bg-rose-600/90 hover:bg-rose-700 text-white rounded-full transition-all cursor-pointer"
                    title="Close Camera"
                  >
                    <X size={14} />
                  </button>
                </div>

                <div className="p-2.5 bg-white/95 backdrop-blur-md flex items-center gap-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => handleCaptureFromCamera(false)}
                    className="flex-1 py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-full text-[11px] font-bold cursor-pointer"
                  >
                    Snap Frame
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCaptureFromCamera(true)}
                    className="flex-1 py-2 px-3 bg-gradient-to-r from-[#FF8A3D] to-[#EA580C] hover:brightness-105 text-white rounded-full text-[11px] font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <Camera size={13} />
                    <span>Capture &amp; Classify</span>
                  </button>
                </div>
              </div>
            ) : selectedImage ? (
              <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 group">
                <img 
                  src={selectedImage} 
                  alt="Waste target" 
                  className="w-full h-52 object-cover" 
                />
                <button
                  type="button"
                  onClick={() => setSelectedImage(null)}
                  className="absolute top-2.5 right-2.5 p-1.5 bg-white/90 hover:bg-white text-slate-700 rounded-full shadow-sm transition-all cursor-pointer"
                  title="Clear selected image"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <div 
                onClick={() => startLiveCamera(cameraFacing)}
                className="w-full h-52 border-2 border-dashed border-sky-200 hover:border-sky-400 rounded-2xl flex flex-col items-center justify-center p-4 cursor-pointer transition-all bg-sky-50/40 hover:bg-sky-50/70 text-center"
              >
                <div className="w-12 h-12 rounded-2xl bg-white border border-sky-200 flex items-center justify-center mb-2.5 shadow-2xs">
                  <Camera size={24} className="text-[#FF7028]" />
                </div>
                <p className="text-xs font-extrabold text-slate-800">Tap to Open Live Waste Camera</p>
                <p className="text-[11px] text-slate-500 mt-1">Or upload a photo / pick a sample item above</p>
              </div>
            )}

            {/* Quick Camera & Upload Bar */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => (isCameraActive ? stopLiveCamera() : startLiveCamera(cameraFacing))}
                disabled={isStartingCamera}
                className={`py-2.5 px-3 rounded-full text-[11px] font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-all border ${
                  isCameraActive
                    ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                    : 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100'
                }`}
              >
                {isStartingCamera ? (
                  <RefreshCw size={13} className="animate-spin" />
                ) : (
                  <Camera size={13} />
                )}
                <span>{isCameraActive ? 'Stop Camera' : 'Open Live Camera'}</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="py-2.5 px-3 bg-white hover:bg-slate-50 text-slate-700 rounded-full text-[11px] font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer border border-slate-200 transition-all"
              >
                <Upload size={13} />
                <span>Upload Photo</span>
              </button>
            </div>

            {cameraError && (
              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 space-y-1.5">
                <div className="flex items-start gap-1.5">
                  <AlertCircle size={13} className="text-amber-600 shrink-0 mt-0.5" />
                  <span>{cameraError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => nativeCameraInputRef.current?.click()}
                  className="px-3 py-1 bg-gradient-to-r from-[#FF8A3D] to-[#EA580C] text-white font-extrabold rounded-full text-[10px] uppercase cursor-pointer"
                >
                  Use Device Native Camera
                </button>
              </div>
            )}

            <input 
              ref={fileInputRef} 
              type="file" 
              accept="image/*" 
              onChange={handleFileChange} 
              className="hidden" 
            />
            <input
              ref={nativeCameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
            />

            {/* Locality Selector */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Municipal Jurisdiction (Locality Rules)
              </label>
              <select
                value={userLocality}
                onChange={e => setUserLocality(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-sky-400 focus:outline-none"
              >
                <option value="Delhi NCR (MCD Swachhata)">Delhi NCR (MCD 3-Bin Rules)</option>
                <option value="Mumbai (BMC Sanitation)">Mumbai (BMC Wet &amp; Dry Segregation)</option>
                <option value="Bengaluru (BBMP Solid Waste)">Bengaluru (BBMP Strict 2-Bin 1-Bag)</option>
                <option value="Pan-India Standard (CPCB Norms)">Pan-India Central Pollution Board Norms</option>
              </select>
            </div>

            {/* Interactive Pre-Scan Awareness Quiz */}
            <div className="p-3.5 bg-sky-50/60 rounded-2xl border border-sky-200/80 space-y-2">
              <div className="flex items-center gap-1.5 text-sky-900 font-extrabold text-xs">
                <HelpCircle size={14} className="text-sky-600" />
                <span>Pre-Scan Quiz: Predict the Bin Category</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Select where you think this item belongs before AI reveals its multimodal analysis:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                {CATEGORY_CHOICES.map(c => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setUserPrediction(c.id)}
                    className={`p-2 rounded-xl text-[11px] font-bold text-left border transition-all cursor-pointer ${
                      userPrediction === c.id
                        ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white border-sky-500 shadow-xs'
                        : 'bg-white hover:bg-sky-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    <span>{c.icon} {c.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Run Button */}
            <button
              type="button"
              onClick={handleRunAnalysis}
              disabled={isAnalyzing || !selectedImage}
              className="w-full py-3 bg-gradient-to-r from-[#FF8A3D] via-[#FF7028] to-[#EA580C] hover:brightness-105 text-white font-extrabold text-xs uppercase tracking-wider rounded-full shadow-[0_8px_20px_-6px_rgba(234,88,12,0.45)] flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-40"
            >
              {isAnalyzing ? (
                <>
                  <RefreshCw size={14} className="animate-spin" />
                  <span>Gemini Multimodal Analyzing Waste...</span>
                </>
              ) : (
                <>
                  <Sparkles size={14} />
                  <span>Run Optical Waste Segregation</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Column: AI Analysis Result & Explanations */}
        <div className="lg:col-span-7 bg-white/95 backdrop-blur-md p-5 sm:p-6 rounded-[1.5rem] border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)] space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
              Multimodal Segregation Diagnosis &amp; Evidence
            </h3>
            {processingTimeMs > 0 && (
              <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full font-bold tabular-nums whitespace-nowrap">
                {processingTimeMs} ms • {analysisStatus === 'verified_gemini_inference' ? 'Live Gemini' : 'Benchmark'}
              </span>
            )}
          </div>

          {analysisResult ? (
            <div className="space-y-4 text-xs animate-in fade-in duration-200">
              
              {/* Category & Bin Recommendation Banner */}
              <div 
                className="p-4 rounded-2xl text-white space-y-2 shadow-xs"
                style={{ backgroundColor: analysisResult.binHex || '#0369A1' }}
              >
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider bg-white/20 px-2.5 py-0.5 rounded-full">
                    Disposal Bin: {(analysisResult.binColor || 'BLUE').toUpperCase()} Bin • {analysisResult.categoryDisplayName}
                  </span>
                  <span className="text-[10px] font-bold text-white bg-black/25 px-2.5 py-0.5 rounded-full">
                    {analysisResult.materialComposition}
                  </span>
                </div>

                <div className="text-base font-extrabold tracking-tight text-white">
                  {analysisResult.detectedItem}
                </div>

                <p className="text-xs text-white/95 leading-relaxed">
                  <strong>Disposal Guidance:</strong> {analysisResult.segregationInstructions}
                </p>

                {analysisResult.recyclabilityPotential && (
                  <p className="text-[11px] text-white/95 bg-black/20 px-3 py-1.5 rounded-xl">
                    <strong>Recyclability:</strong> {analysisResult.recyclabilityPotential}
                  </p>
                )}
              </div>

              {/* Pre-Scan Prediction Comparison */}
              {showPredictionComparison && userPrediction && (
                <div className="p-3 bg-slate-50/85 rounded-2xl border border-slate-200/80 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase text-slate-400 block">Your Pre-Scan Guess</span>
                    <span className="font-bold text-slate-800">
                      {CATEGORY_CHOICES.find(c => c.id === userPrediction)?.label || userPrediction}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] font-extrabold uppercase text-slate-400 block">Comparison</span>
                    {(userPrediction === analysisResult.primaryCategory ||
                      (userPrediction === 'dry_recyclable' && ['plastic', 'paper_cardboard', 'glass', 'metal'].includes(analysisResult.primaryCategory))) ? (
                      <span className="font-extrabold text-emerald-600 flex items-center gap-1">
                        <Check size={14} /> Correct Match!
                      </span>
                    ) : (
                      <span className="font-extrabold text-[#EA580C] flex items-center gap-1">
                        <Info size={14} /> AI Suggested Divergence
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Observable Clues & Uncertainty */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 bg-emerald-50/80 rounded-2xl border border-emerald-200/90 space-y-1.5">
                  <span className="text-[10px] font-extrabold uppercase text-emerald-800 flex items-center gap-1">
                    <CheckCircle2 size={13} className="text-emerald-600" />
                    Observable Evidence
                  </span>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-emerald-950">
                    {(analysisResult.visibleEvidence || []).map((clue, idx) => (
                      <li key={idx}>{clue}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 bg-amber-50/80 rounded-2xl border border-amber-200/90 space-y-1.5">
                  <span className="text-[10px] font-extrabold uppercase text-amber-800 flex items-center gap-1">
                    <AlertTriangle size={13} className="text-amber-600" />
                    Uncertainty &amp; Optical Limits
                  </span>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-amber-950">
                    {(analysisResult.uncertaintyAndLimitations || []).map((lim, idx) => (
                      <li key={idx}>{lim}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Safety Warning */}
              {analysisResult.safetyWarning && (
                <div className="p-3.5 bg-rose-50/90 rounded-2xl border border-rose-200 flex items-start gap-2 text-xs text-rose-950">
                  <ShieldAlert size={15} className="text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Safety Handling Notice:</strong> {analysisResult.safetyWarning}
                  </div>
                </div>
              )}

              {/* Environmental Impact Note */}
              <div className="p-3.5 bg-sky-50/75 rounded-2xl border border-sky-200 flex items-start gap-2.5 text-xs text-sky-950">
                <Leaf size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Ecological Impact:</strong> {analysisResult.environmentalImpactNote}
                </div>
              </div>

              {/* Civic Dashboard Escalation Bridge */}
              {analysisResult.suggestedCivicAction && onEscalateToCivicReport && (
                <div className="p-4 bg-gradient-to-br from-orange-50/90 via-white to-sky-50/80 border border-orange-200/90 rounded-2xl flex items-center justify-between flex-wrap gap-3">
                  <div>
                    <div className="text-xs font-extrabold text-slate-900">
                      Public Sanitation Escalation Available
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      {analysisResult.suggestedCivicAction.reason}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onEscalateToCivicReport({
                        title: `Waste Dumping: ${analysisResult.detectedItem}`,
                        category: 'garbage',
                        description: `Geotagged waste report: ${analysisResult.segregationInstructions}`,
                        photoUrl: selectedImage || undefined
                      });
                    }}
                    className="px-4 py-2 bg-gradient-to-r from-[#FF8A3D] to-[#EA580C] hover:brightness-105 text-white font-extrabold text-xs rounded-full shadow-[0_6px_16px_-6px_rgba(234,88,12,0.45)] cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <span>File Civic Swachhata Report</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              )}

            </div>
          ) : (
            <div className="py-12 text-center space-y-2.5 text-slate-400">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center mx-auto">
                <Recycle size={24} className="text-emerald-500" />
              </div>
              <p className="text-xs font-extrabold text-slate-700">Awaiting Waste Input</p>
              <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                Select a safe test sample above or upload an everyday item (e.g. plastic bottle, paper bag, battery) to see live Gemini classification.
              </p>
            </div>
          )}
        </div>

      </div>

    </div>
  );
};

export default WasteSegregationScannerModule;
