import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  MapPin,
  CheckCircle2,
  Sparkles,
  ShieldCheck,
  ShieldAlert,
  Upload,
  RefreshCw,
  X,
  Award,
  Edit3,
  Check,
  AlertTriangle,
  Globe,
  Cpu,
  Navigation,
  FileSearch,
  ArrowLeft,
  Zap,
  Wrench,
  Hammer,
  Wind,
  AudioLines,
  ScanLine,
  Lightbulb
} from 'lucide-react';
import { ExifMetadata, GeotagProvenance, PhotoAuthenticityReport } from '../types';
import { processPhotoWithGeotag, resolveLiveGeotag } from '../services/geotagService';
import {
  CameraPermissionStatus,
  analyzeWorkerSkillPhoto,
  captureGeotaggedPhotoFromVideo,
  checkCameraPermission,
  requestCameraAndGpsAccess
} from '../services/skillPhotoVerificationService';
import { hapticService } from '../services/hapticService';

interface ProSkillDetectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  promateName?: string;
  onSkillVerified?: (skillBadge: {
    skillName: string;
    score: number;
    geotag: string;
    photoUrl: string;
    timestamp: string;
  }) => void;
}

export type TradeDomain = 'electrical' | 'plumbing' | 'carpentry' | 'sanitation' | 'ac_repair';

interface VerifiedDetectionResult {
  skillCategory: string;
  skillTitle: string;
  proficiencyScore: number;
  qualityGrade: 'A+' | 'A' | 'B+' | 'REJECTED';
  standardsMet: string[];
  summary: string;
  badgeAwarded: string;
  inspectedTooling: string[];
  authenticityReport: PhotoAuthenticityReport;
}

export const ProSkillDetectorModal: React.FC<ProSkillDetectorModalProps> = ({
  isOpen,
  onClose,
  promateName = 'Promate Pro',
  onSkillVerified
}) => {
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [captureSource, setCaptureSource] = useState<'live_camera' | 'file_upload'>('live_camera');
  const [exifInfo, setExifInfo] = useState<ExifMetadata | null>(null);
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [cameraPermission, setCameraPermission] = useState<CameraPermissionStatus>('prompt');
  const [isGeotagging, setIsGeotagging] = useState<boolean>(false);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [selectedTradeDomain, setSelectedTradeDomain] = useState<TradeDomain>('electrical');

  // Live Geotag State
  const [isEditingGeotag, setIsEditingGeotag] = useState<boolean>(false);
  const [gpsData, setGpsData] = useState<GeotagProvenance>({
    lat: 28.612649,
    lng: 77.289503,
    siteName: 'Mayur Vihar Phase 1, Pocket 2',
    locality: 'Mayur Vihar Phase 1',
    city: 'New Delhi, India',
    capturedAt: new Date().toISOString(),
    displayTimestamp: new Date().toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'medium'
    }),
    gpsSource: 'app_location_fallback',
    proofHash: 'GEO-INIT-001'
  });

  const [tempSiteName, setTempSiteName] = useState('Mayur Vihar Phase 1, Pocket 2');
  const [tempLat, setTempLat] = useState('28.612649');
  const [tempLng, setTempLng] = useState('77.289503');
  const [hasCustomOverride, setHasCustomOverride] = useState(false);

  const [detectedResult, setDetectedResult] = useState<VerifiedDetectionResult | null>(null);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);
  const [waveTick, setWaveTick] = useState<number>(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen || (!isCapturing && !isGeotagging && !isAnalyzing)) return;
    const id = window.setInterval(() => {
      setWaveTick((t) => (t + 1) % 1000);
    }, 140);
    return () => window.clearInterval(id);
  }, [isOpen, isCapturing, isGeotagging, isAnalyzing]);

  useEffect(() => {
    if (isOpen) {
      setAnalysisError(null);
      setCameraError(null);
      setSavedSuccess(false);
      checkCameraPermission().then(setCameraPermission);
      fetchCurrentGps();
    } else {
      stopCamera();
      setIsEditingGeotag(false);
      setSavedSuccess(false);
      setAnalysisError(null);
      setCameraError(null);
    }
  }, [isOpen]);

  // Attach active MediaStream after <video> mounts to avoid ref null race on first click
  useEffect(() => {
    if (isCapturing && videoRef.current && streamRef.current) {
      const video = videoRef.current;
      if (video.srcObject !== streamRef.current) {
        video.srcObject = streamRef.current;
      }
      video.play().catch(() => {});
    }
  }, [isCapturing]);

  const fetchCurrentGps = async () => {
    const resolved = await resolveLiveGeotag({ captureSource });
    setGpsData(resolved);
    setTempLat(resolved.lat.toString());
    setTempLng(resolved.lng.toString());
    setTempSiteName(resolved.siteName);
    setHasCustomOverride(false);
  };

  const handleSaveCustomGeotag = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedLat = parseFloat(tempLat);
    const parsedLng = parseFloat(tempLng);
    const updated = await resolveLiveGeotag({
      customSiteName: tempSiteName.trim() || 'Work Site',
      overrideLat: Number.isNaN(parsedLat) ? gpsData.lat : parsedLat,
      overrideLng: Number.isNaN(parsedLng) ? gpsData.lng : parsedLng,
      captureSource
    });
    setGpsData(updated);
    setHasCustomOverride(true);
    setIsEditingGeotag(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    setAnalysisError(null);
    try {
      const { stream, geotag } = await requestCameraAndGpsAccess();
      streamRef.current = stream;
      setCameraPermission('granted');
      if (!hasCustomOverride) {
        setGpsData(geotag);
        setTempLat(geotag.lat.toString());
        setTempLng(geotag.lng.toString());
        setTempSiteName(geotag.siteName);
      }
      setIsCapturing(true);
    } catch (err: any) {
      setIsCapturing(false);
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setCameraPermission('denied');
      }
      setCameraError(
        err?.message ||
          'Camera permission denied or hardware unavailable. Please allow camera access or use "Upload Work Photo" (EXIF + Geotag checked).'
      );
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCapturing(false);
  };

  const snapLivePhoto = async () => {
    if (!videoRef.current) return;
    setIsGeotagging(true);
    setIsAnalyzing(false);
    setAnalysisError(null);
    setDetectedResult(null);
    setCaptureSource('live_camera');

    try {
      const processed = await captureGeotaggedPhotoFromVideo(videoRef.current, {
        workerName: promateName,
        tradeCategory: selectedTradeDomain,
        customSiteName: hasCustomOverride ? gpsData.siteName : undefined,
        overrideLat: hasCustomOverride ? gpsData.lat : undefined,
        overrideLng: hasCustomOverride ? gpsData.lng : undefined
      });
      stopCamera();

      setGpsData(processed.geotag);
      setExifInfo(processed.exifMetadata);
      setCapturedPhoto(processed.stampedDataUrl);
      setIsGeotagging(false);

      setIsAnalyzing(true);
      const res = await analyzeWorkerSkillPhoto({
        imageBase64: processed.stampedDataUrl,
        cleanImageBase64: processed.cleanDataUrl,
        mimeType: processed.mimeType,
        captureSource: 'live_camera',
        claimedCategory: selectedTradeDomain,
        description: `Artisan live camera verification for ${selectedTradeDomain} at ${processed.geotag.siteName}`,
        workerName: promateName,
        geotag: processed.geotag,
        exifMetadata: processed.exifMetadata
      });

      const d = res.data;
      const report = res.authenticityReport;

      setDetectedResult({
        skillCategory: d.detectedCategory || selectedTradeDomain.toUpperCase(),
        skillTitle: d.skillTitle || `Verified ${selectedTradeDomain} Specialist`,
        proficiencyScore: typeof d.proficiencyScore === 'number' ? d.proficiencyScore : 0,
        qualityGrade: d.qualityGrade || (report.isSafeAndVerified ? 'A' : 'REJECTED'),
        inspectedTooling: d.visibleTools?.length ? d.visibleTools : ['No verified trade tooling confirmed'],
        standardsMet: d.standardsMet?.length ? d.standardsMet : report.safetyNotes || [],
        summary: d.visibleEvidenceSummary || report.verdictSummary,
        badgeAwarded: report.isSafeAndVerified
          ? `Safe & Verified ${d.detectedCategory || selectedTradeDomain} Pro`
          : 'Blocked — Verification Failed',
        authenticityReport: report
      });
    } catch (err: any) {
      stopCamera();
      setAnalysisError(
        err?.message || 'Could not capture and verify geotagged photo. Please retry.'
      );
    } finally {
      setIsGeotagging(false);
      setIsAnalyzing(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    stopCamera();
    setAnalysisError(null);

    // Smart initial trade hint from filename if user hasn't picked one
    const fn = file.name.toLowerCase();
    let targetTrade: TradeDomain = selectedTradeDomain;
    if (fn.includes('elect') || fn.includes('wire') || fn.includes('mcb') || fn.includes('panel')) {
      targetTrade = 'electrical';
    } else if (fn.includes('plumb') || fn.includes('pipe') || fn.includes('valve') || fn.includes('drain')) {
      targetTrade = 'plumbing';
    } else if (fn.includes('carp') || fn.includes('wood') || fn.includes('furn')) {
      targetTrade = 'carpentry';
    } else if (fn.includes('clean') || fn.includes('sanit') || fn.includes('hygiene')) {
      targetTrade = 'sanitation';
    } else if (fn.includes('ac') || fn.includes('cool') || fn.includes('hvac')) {
      targetTrade = 'ac_repair';
    }
    setSelectedTradeDomain(targetTrade);

    await handleGeotagAndVerify({
      file,
      source: 'file_upload',
      trade: targetTrade
    });
  };

  const handleGeotagAndVerify = async (params: {
    file?: File;
    rawDataUrl?: string;
    source: 'live_camera' | 'file_upload';
    trade: TradeDomain;
  }) => {
    setIsGeotagging(true);
    setIsAnalyzing(false);
    setAnalysisError(null);
    setDetectedResult(null);
    setCaptureSource(params.source);

    try {
      // Step 1: Extract EXIF (for uploads) + Resolve Live GPS + Burn Visible Geotag into photo
      const processed = await processPhotoWithGeotag({
        file: params.file,
        rawDataUrl: params.rawDataUrl,
        captureSource: params.source,
        workerName: promateName,
        tradeCategory: params.trade,
        customSiteName: hasCustomOverride ? gpsData.siteName : undefined,
        overrideLat: hasCustomOverride ? gpsData.lat : undefined,
        overrideLng: hasCustomOverride ? gpsData.lng : undefined
      });

      setGpsData(processed.geotag);
      setExifInfo(processed.exifMetadata);
      setCapturedPhoto(processed.stampedDataUrl);
      setIsGeotagging(false);

      // Step 2: Run Gemini Multimodal Authenticity + Geotag Forensics + Skill Detection
      setIsAnalyzing(true);
      const res = await analyzeWorkerSkillPhoto({
        imageBase64: processed.stampedDataUrl,
        cleanImageBase64: processed.cleanDataUrl,
        mimeType: processed.mimeType,
        captureSource: params.source,
        claimedCategory: params.trade,
        description: `Artisan work verification for ${params.trade} at ${processed.geotag.siteName}`,
        workerName: promateName,
        geotag: processed.geotag,
        exifMetadata: processed.exifMetadata
      });

      const d = res.data;
      const report = res.authenticityReport;

      setDetectedResult({
        skillCategory: d.detectedCategory || params.trade.toUpperCase(),
        skillTitle: d.skillTitle || `Verified ${params.trade} Specialist`,
        proficiencyScore: typeof d.proficiencyScore === 'number' ? d.proficiencyScore : 0,
        qualityGrade: d.qualityGrade || (report.isSafeAndVerified ? 'A' : 'REJECTED'),
        inspectedTooling: d.visibleTools?.length ? d.visibleTools : ['No verified trade tooling confirmed'],
        standardsMet: d.standardsMet?.length ? d.standardsMet : report.safetyNotes || [],
        summary: d.visibleEvidenceSummary || report.verdictSummary,
        badgeAwarded: report.isSafeAndVerified
          ? `Safe & Verified ${d.detectedCategory || params.trade} Pro`
          : 'Blocked — Verification Failed',
        authenticityReport: report
      });
    } catch (err: any) {
      setAnalysisError(
        err?.message || 'Could not complete AI & Geotag authenticity check. Please retry.'
      );
    } finally {
      setIsGeotagging(false);
      setIsAnalyzing(false);
    }
  };

  const handleSaveToPromatePassport = () => {
    if (
      detectedResult &&
      detectedResult.authenticityReport.isSafeAndVerified &&
      gpsData &&
      capturedPhoto
    ) {
      onSkillVerified?.({
        skillName: detectedResult.skillTitle,
        score: detectedResult.proficiencyScore,
        geotag: `${gpsData.siteName} (${gpsData.lat}, ${gpsData.lng}) [${gpsData.proofHash}]`,
        photoUrl: capturedPhoto,
        timestamp: gpsData.displayTimestamp
      });
      hapticService.bookingSuccess();
      setSavedSuccess(true);
      setTimeout(() => {
        onClose();
      }, 1400);
    }
  };

  if (!isOpen) return null;

  const authReport = detectedResult?.authenticityReport;
  const isVerifiedSafe = Boolean(authReport?.isSafeAndVerified);
  const promateInitial = (promateName || 'P').trim().charAt(0).toUpperCase() || 'P';

  const readinessScore: number | null = detectedResult
    ? isVerifiedSafe
      ? detectedResult.proficiencyScore
      : Math.max(12, Math.min(34, detectedResult.proficiencyScore || 18))
    : isAnalyzing
    ? 75
    : isGeotagging
    ? 55
    : capturedPhoto
    ? 48
    : gpsData.gpsSource === 'device_gps'
    ? 32
    : null;

  const thumbLeftPct =
    readinessScore === null ? 50 : Math.max(4, Math.min(96, readinessScore));

  const statusChipLabel = isAnalyzing
    ? 'Scanning Anti-Fake Forensics...'
    : isGeotagging
    ? 'Stamping EXIF & Site GPS...'
    : isCapturing
    ? 'Live Viewfinder Armed'
    : detectedResult
    ? isVerifiedSafe
      ? 'Pre-Screen Verified'
      : 'Verification Blocked'
    : capturedPhoto
    ? 'Evidence Ready'
    : 'Sensor Ready';

  const TRADE_DOMAINS: Array<{
    id: TradeDomain;
    label: string;
    Icon: React.ComponentType<{ size?: number; className?: string }>;
  }> = [
    { id: 'electrical', label: 'Electrical', Icon: Zap },
    { id: 'plumbing', label: 'Plumbing', Icon: Wrench },
    { id: 'carpentry', label: 'Carpentry', Icon: Hammer },
    { id: 'sanitation', label: 'Sanitation', Icon: Sparkles },
    { id: 'ac_repair', label: 'AC Repair', Icon: Wind }
  ];

  const SCANNER_WAVE_WEIGHTS = [
    0.22, 0.34, 0.48, 0.65, 0.52, 0.78, 0.92, 0.68, 0.85, 0.98,
    0.94, 0.82, 0.66, 0.9, 0.72, 0.54, 0.64, 0.45, 0.32, 0.22
  ];

  const handleBackStep = () => {
    if (isCapturing) {
      stopCamera();
      return;
    }
    if (detectedResult || capturedPhoto || analysisError) {
      setDetectedResult(null);
      setCapturedPhoto(null);
      setAnalysisError(null);
      setExifInfo(null);
      setSavedSuccess(false);
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[250] bg-slate-950/50 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative bg-[#F4F7FC] rounded-[1.85rem] max-w-3xl w-full overflow-hidden shadow-[0_24px_70px_-16px_rgba(15,23,42,0.35)] border border-white/80 flex flex-col max-h-[93vh] animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Soft Ambient Radial Glows (Native-Call Utility Atmosphere) */}
        <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-sky-200/45 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 w-72 h-72 rounded-full bg-orange-200/40 blur-3xl" />

        {/* Native-Call Top Header */}
        <header className="relative z-10 px-4 py-3.5 sm:px-6 sm:py-4 bg-white/90 backdrop-blur-md border-b border-slate-200/75 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={handleBackStep}
              className="min-h-[40px] min-w-[40px] px-3 rounded-full bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 border border-slate-200/90 cursor-pointer transition-all shrink-0 active:scale-95"
              title={detectedResult || capturedPhoto || isCapturing ? 'Back to camera/upload' : 'Back to app'}
            >
              <ArrowLeft size={15} />
              <span className="hidden sm:inline">Back</span>
            </button>

            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-50 via-blue-50 to-orange-50 border border-sky-200/80 flex items-center justify-center shrink-0 shadow-2xs">
              <AudioLines size={20} className="text-sky-600" />
            </div>

            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 truncate">
                AI Safe Skill Detector
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                Capture. Verify. Certify.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/90 text-emerald-700 text-xs font-bold shadow-2xs tabular-nums">
              <span
                className={`w-2 h-2 rounded-full ${
                  isAnalyzing || isGeotagging
                    ? 'bg-orange-500 animate-ping'
                    : 'bg-emerald-500 animate-pulse'
                }`}
              />
              <span>
                {gpsData.gpsSource === 'device_gps'
                  ? 'GPS Locked'
                  : gpsData.gpsSource === 'manual_override'
                  ? 'Custom Pin'
                  : 'Online · Site Zone'}
              </span>
            </div>

            <div
              className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-white font-extrabold text-xs flex items-center justify-center shadow-sm select-none shrink-0"
              title={`${promateName} · Artisan Verification`}
            >
              {promateInitial}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer transition-all shrink-0 active:scale-95"
              title="Close"
              aria-label="Close"
            >
              <X size={16} />
            </button>
          </div>
        </header>

        {/* Scrollable Content Stage */}
        <div className="relative z-10 p-4 sm:p-6 overflow-y-auto space-y-4">
          {/* CARD 1: Site Geotag & Verification Confidence Bar */}
          <section className="bg-white/95 backdrop-blur-md rounded-[1.5rem] border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.12)] p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-11 h-11 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    detectedResult
                      ? isVerifiedSafe
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                        : 'bg-rose-50 border-rose-200 text-rose-600'
                      : 'bg-blue-50 border-blue-100 text-blue-600'
                  }`}
                >
                  {detectedResult ? (
                    isVerifiedSafe ? (
                      <ShieldCheck size={22} />
                    ) : (
                      <ShieldAlert size={22} />
                    )
                  ) : (
                    <MapPin size={21} />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight truncate">
                      Site Geotag &amp; Authenticity Confidence
                    </h2>
                    <button
                      type="button"
                      onClick={() => setIsEditingGeotag((v) => !v)}
                      className="text-[11px] font-bold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Edit3 size={11} />
                      <span>{isEditingGeotag ? 'Done' : 'Edit Site'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={fetchCurrentGps}
                      className="text-[11px] font-bold text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 cursor-pointer transition-colors"
                      title="Refresh Live GPS"
                    >
                      <RefreshCw size={11} />
                      <span>Sync GPS</span>
                    </button>
                  </div>
                  <p className="text-xs font-semibold text-slate-700 mt-0.5 truncate">
                    {gpsData.siteName}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 tabular-nums truncate">
                    {gpsData.lat}° N, {gpsData.lng}° E
                    {gpsData.accuracyMeters ? ` (±${gpsData.accuracyMeters}m)` : ''} · {gpsData.displayTimestamp}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="text-[11px] font-semibold text-slate-500 block">
                  {detectedResult ? 'Skill Confidence' : 'Readiness Score'}
                </span>
                <span className="text-2xl sm:text-[26px] font-extrabold text-slate-900 tabular-nums leading-tight">
                  {readinessScore !== null ? `${readinessScore}%` : '--%'}
                </span>
              </div>
            </div>

            {/* Smooth Gradient Bar + Sliding Thumb */}
            <div className="mt-4">
              <div className="relative h-2.5 w-full rounded-full bg-gradient-to-r from-[#FF6B35] via-[#FACC15] via-[#A7F3D0] to-[#10B981] shadow-inner">
                {readinessScore !== null && (
                  <span
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-2 border-slate-900 shadow-md transition-all duration-500"
                    style={{ left: `${thumbLeftPct}%` }}
                  />
                )}
              </div>
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mt-2">
                <span className="inline-flex items-center gap-1 text-orange-600">
                  <MapPin size={12} />
                  <span>GPS Geotag</span>
                </span>
                <span className="inline-flex items-center gap-1 text-slate-600">
                  <ScanLine size={12} />
                  <span>Camera / EXIF</span>
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-600">
                  <ShieldCheck size={12} />
                  <span>Anti-Fake Scan</span>
                </span>
              </div>
            </div>

            {/* Expandable Site Geotag Editor */}
            {isEditingGeotag && (
              <form
                onSubmit={handleSaveCustomGeotag}
                className="mt-3.5 pt-3.5 border-t border-slate-100 space-y-2.5 animate-in fade-in duration-150"
              >
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                    Work Site / Project Name
                  </label>
                  <input
                    type="text"
                    value={tempSiteName}
                    onChange={(e) => setTempSiteName(e.target.value)}
                    placeholder="e.g. Pocket 2, Mayur Vihar Phase 1"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 outline-none focus:border-sky-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                      Latitude (°N)
                    </label>
                    <input
                      type="text"
                      value={tempLat}
                      onChange={(e) => setTempLat(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 tabular-nums outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                      Longitude (°E)
                    </label>
                    <input
                      type="text"
                      value={tempLng}
                      onChange={(e) => setTempLng(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 tabular-nums outline-none focus:border-sky-500"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="min-h-[38px] px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-all"
                  >
                    <Check size={13} />
                    <span>Apply Site Pin</span>
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* CARD 2: Split Viewfinder Sensor Orb + Live Telemetry & Trade Selector */}
          <section className="bg-white/95 backdrop-blur-md rounded-[1.5rem] border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.12)] overflow-hidden grid grid-cols-1 md:grid-cols-[1.45fr_1fr]">
            {/* Left Stage: Camera / Evidence Viewfinder + Sensor Orb */}
            <div className="p-4 sm:p-5 flex flex-col justify-between gap-3">
              <div className="relative rounded-[1.25rem] overflow-hidden bg-gradient-to-br from-slate-50 via-white to-sky-50/70 aspect-video flex items-center justify-center border border-slate-200/80 shadow-inner">
                {isCapturing ? (
                  <>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-3 border border-white/50 rounded-2xl pointer-events-none flex flex-col justify-between p-2.5">
                      <span className="text-[10px] font-mono text-white bg-slate-950/70 backdrop-blur-xs px-2.5 py-0.5 rounded-full self-start">
                        LIVE CAMERA · {selectedTradeDomain.replace('_', ' ').toUpperCase()}
                      </span>
                      <span className="text-[10px] font-mono text-emerald-300 bg-slate-950/70 backdrop-blur-xs px-2.5 py-0.5 rounded-full self-end tabular-nums">
                        GEOTAG ({gpsData.lat.toFixed(4)}, {gpsData.lng.toFixed(4)})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={snapLivePhoto}
                      className="absolute bottom-3 left-1/2 -translate-x-1/2 min-h-[44px] px-5 py-2 bg-gradient-to-r from-[#FBBF24] via-[#F97316] to-[#EA580C] text-white rounded-full font-extrabold text-xs shadow-lg shadow-orange-500/30 flex items-center gap-2 active:scale-95 transition-transform cursor-pointer whitespace-nowrap"
                    >
                      <Camera size={15} />
                      <span>Capture Geotagged Photo</span>
                    </button>
                  </>
                ) : capturedPhoto ? (
                  <div className="relative w-full h-full">
                    <img
                      src={capturedPhoto}
                      alt="Geotagged work evidence"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-2.5 left-2.5 bg-slate-950/75 backdrop-blur-xs text-white px-3 py-1 rounded-full text-[10px] font-mono flex items-center gap-1.5 tabular-nums">
                      <MapPin size={12} className="text-orange-400" />
                      <span>
                        {captureSource === 'live_camera' ? 'LIVE CAMERA' : 'UPLOADED'} · {gpsData.proofHash}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="w-full h-full p-5 flex flex-col items-center justify-center text-center gap-3">
                    {/* Glowing Circular Camera Sensor Orb */}
                    <button
                      type="button"
                      onClick={startCamera}
                      className="relative w-20 h-20 rounded-full bg-gradient-to-b from-blue-50 to-sky-100/90 flex items-center justify-center shadow-[0_0_28px_rgba(59,130,246,0.18)] ring-4 ring-blue-50/90 hover:scale-105 active:scale-95 transition-transform cursor-pointer"
                      title="Open Live Geotagged Camera"
                    >
                      <div className="w-14 h-14 rounded-full bg-blue-500 text-white flex items-center justify-center shadow-md shadow-blue-500/30">
                        <Camera size={24} />
                      </div>
                    </button>

                    <div className="space-y-0.5">
                      <h4 className="text-xs sm:text-sm font-extrabold text-slate-900">
                        Saarthi Vision &amp; Forensics Radar
                      </h4>
                      <p className="text-[11px] text-slate-500 max-w-xs mx-auto leading-snug">
                        Live camera or job-site photo stamped with EXIF GPS &amp; anti-fake AI inspection.
                      </p>
                    </div>

                    {/* Dual-Tone Blue-to-Orange Equalizer */}
                    <div className="h-8 w-48 flex items-center justify-between gap-[3px]">
                      {SCANNER_WAVE_WEIGHTS.map((weight, idx) => {
                        const isBlueHalf = idx < 10;
                        const activeBoost =
                          isAnalyzing || isGeotagging
                            ? 0.55 + 0.45 * Math.sin((waveTick + idx) * 0.65)
                            : 0.58;
                        const scaleVal = Math.max(0.2, Math.min(1, weight * activeBoost));
                        return (
                          <span
                            key={idx}
                            className={`w-[3px] h-full rounded-full transition-transform duration-150 origin-center ${
                              isBlueHalf
                                ? 'bg-gradient-to-b from-sky-400 to-blue-600'
                                : 'bg-gradient-to-b from-amber-400 to-orange-500'
                            }`}
                            style={{ transform: `scaleY(${scaleVal})` }}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 px-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-[11px] font-semibold">
                  <span
                    className={`w-1.5 h-1.5 rounded-full bg-blue-500 ${
                      isCapturing || isAnalyzing || isGeotagging ? 'animate-ping' : ''
                    }`}
                  />
                  <span>{statusChipLabel}</span>
                </span>
                <span className="text-[11px] text-slate-500 font-medium truncate">
                  {selectedTradeDomain.replace('_', ' ').toUpperCase()}
                </span>
              </div>
            </div>

            {/* Right Panel: Live Telemetry & Trade Selector */}
            <div className="p-4 sm:p-5 border-t md:border-t-0 md:border-l border-slate-100 bg-slate-50/50 flex flex-col justify-between gap-3.5">
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="w-7 h-7 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                    <Lightbulb size={14} />
                  </span>
                  <h3 className="text-sm font-extrabold text-slate-900">Live Telemetry</h3>
                </div>

                {/* 5-Trade Selector with Lucide Icons */}
                <div className="grid grid-cols-5 md:grid-cols-2 gap-1.5">
                  {TRADE_DOMAINS.map(({ id, label, Icon }) => {
                    const isSel = selectedTradeDomain === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSelectedTradeDomain(id)}
                        className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-center md:justify-start gap-1.5 ${
                          isSel
                            ? 'bg-sky-50 text-sky-900 border-sky-400 ring-2 ring-sky-400/20 font-bold shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-200/80 hover:bg-slate-50 font-semibold'
                        }`}
                      >
                        <Icon
                          size={14}
                          className={isSel ? 'text-sky-600 shrink-0' : 'text-slate-500 shrink-0'}
                        />
                        <span className="text-[10px] sm:text-[11px] truncate hidden md:inline">
                          {label}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] text-slate-500 mt-1.5 md:hidden text-center font-medium">
                  Selected Trade: <strong className="text-slate-800">{TRADE_DOMAINS.find((d) => d.id === selectedTradeDomain)?.label}</strong>
                </p>
              </div>

              {/* 3 Telemetry Rows */}
              <div className="space-y-2">
                <div className="bg-white rounded-xl border border-slate-100 px-3 py-2 flex items-center justify-between text-xs shadow-2xs">
                  <span className="inline-flex items-center gap-2 font-medium text-slate-600">
                    <Camera size={14} className="text-blue-500 shrink-0" />
                    <span>Camera</span>
                  </span>
                  <span
                    className={`font-bold truncate max-w-[120px] ${
                      cameraPermission === 'granted'
                        ? 'text-emerald-600'
                        : cameraPermission === 'denied'
                        ? 'text-rose-600'
                        : 'text-slate-700'
                    }`}
                  >
                    {cameraPermission === 'granted'
                      ? 'Ready'
                      : cameraPermission === 'denied'
                      ? 'Blocked'
                      : cameraPermission === 'unsupported'
                      ? 'Unavailable'
                      : 'Prompt'}
                  </span>
                </div>

                <div className="bg-white rounded-xl border border-slate-100 px-3 py-2 flex items-center justify-between text-xs shadow-2xs">
                  <span className="inline-flex items-center gap-2 font-medium text-slate-600">
                    <MapPin size={14} className="text-orange-500 shrink-0" />
                    <span>Site GPS</span>
                  </span>
                  <span className="font-bold text-slate-800 truncate max-w-[120px] tabular-nums">
                    {gpsData.gpsSource === 'device_gps'
                      ? 'Locked'
                      : gpsData.gpsSource === 'manual_override'
                      ? 'Pinned'
                      : 'Site Zone'}
                  </span>
                </div>

                <div className="bg-white rounded-xl border border-slate-100 px-3 py-2 flex items-center justify-between text-xs shadow-2xs">
                  <span className="inline-flex items-center gap-2 font-medium text-slate-600">
                    <ShieldCheck size={14} className="text-emerald-500 shrink-0" />
                    <span>Authenticity</span>
                  </span>
                  <span className="font-bold text-slate-800 truncate max-w-[120px]">
                    {detectedResult
                      ? isVerifiedSafe
                        ? 'Passed'
                        : 'Flagged'
                      : isAnalyzing
                      ? 'Scanning'
                      : '--'}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Camera Error Alert (Clean Single Notice) */}
          {cameraError && (
            <div className="p-3.5 bg-orange-50/90 border border-orange-200 rounded-2xl text-xs text-orange-950 font-medium flex items-center justify-between gap-3">
              <div className="flex items-start gap-2">
                <AlertTriangle size={15} className="text-orange-600 shrink-0 mt-0.5" />
                <span>{cameraError}</span>
              </div>
              <button
                type="button"
                onClick={startCamera}
                className="min-h-[36px] px-3.5 py-1 bg-orange-500 hover:bg-orange-600 text-white rounded-full text-xs font-bold cursor-pointer shrink-0 whitespace-nowrap"
              >
                Retry Camera
              </button>
            </div>
          )}

          {/* Primary Native-Call Action Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-xl mx-auto w-full">
            {!isCapturing ? (
              <button
                type="button"
                onClick={startCamera}
                className="min-h-[46px] py-3 px-5 rounded-full bg-gradient-to-r from-[#FBBF24] via-[#F97316] to-[#EA580C] hover:brightness-105 text-white font-bold text-sm shadow-lg shadow-orange-500/25 flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
              >
                <Camera size={16} />
                <span>Open Live Camera</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="min-h-[46px] py-3 px-5 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
              >
                <X size={16} />
                <span>Cancel Camera</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[46px] py-3 px-5 rounded-full bg-white hover:bg-slate-50 border border-slate-200/90 text-slate-800 font-bold text-sm shadow-xs flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
            >
              <Upload size={16} className="text-sky-600" />
              <span>Upload Work Photo</span>
            </button>
            <input
              type="file"
              ref={fileInputRef}
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleFileUpload}
            />
          </div>

          {/* Progress States */}
          {isGeotagging && (
            <div className="p-4 bg-white/95 backdrop-blur-md border border-amber-200/90 rounded-[1.5rem] text-center space-y-1.5 shadow-[0_10px_30px_-14px_rgba(245,158,11,0.22)]">
              <Navigation size={20} className="text-amber-500 animate-pulse mx-auto" />
              <p className="text-xs font-extrabold text-slate-900">
                Extracting EXIF metadata &amp; stamping GPS geotag onto photo...
              </p>
            </div>
          )}

          {isAnalyzing && (
            <div className="p-4 bg-white/95 backdrop-blur-md border border-sky-200/90 rounded-[1.5rem] text-center space-y-1.5 shadow-[0_10px_30px_-14px_rgba(14,165,233,0.22)]">
              <RefreshCw size={20} className="text-sky-600 animate-spin mx-auto" />
              <p className="text-xs font-extrabold text-slate-900">
                Running Anti-Fake AI &amp; Geotag Forensic Verification...
              </p>
              <p className="text-[11px] text-slate-500">
                Checking AI-generation artifacts, web/stock origin, EXIF GPS match &amp; trade safety
              </p>
            </div>
          )}

          {analysisError && (
            <div className="p-4 bg-rose-50/90 border border-rose-200 rounded-[1.5rem] space-y-1 text-rose-900">
              <div className="flex items-center gap-2 font-extrabold text-xs">
                <ShieldAlert size={16} className="text-rose-600 shrink-0" />
                <span>Verification Could Not Complete</span>
              </div>
              <p className="text-[11px] text-rose-800">{analysisError}</p>
            </div>
          )}

          {/* AI Authenticity & Geotag Forensic Report + Skill Result */}
          {detectedResult && authReport && (
            <div className="space-y-4 animate-in slide-in-from-bottom-3 duration-300">
              {/* Authenticity & Anti-Fake Security Card */}
              <div
                className={`p-4 sm:p-5 bg-white/95 backdrop-blur-md rounded-[1.5rem] border space-y-3.5 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.12)] ${
                  isVerifiedSafe ? 'border-emerald-200/90' : 'border-rose-200/90'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border ${
                        isVerifiedSafe
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                          : 'bg-rose-50 border-rose-200 text-rose-600'
                      }`}
                    >
                      {isVerifiedSafe ? <ShieldCheck size={20} /> : <ShieldAlert size={20} />}
                    </div>
                    <div>
                      <span
                        className={`text-[10px] font-extrabold uppercase tracking-wider ${
                          isVerifiedSafe ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {authReport.authenticityStatus.replace(/_/g, ' ')}
                      </span>
                      <h4 className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5">
                        {isVerifiedSafe
                          ? 'Safe & Verified Work Photo'
                          : 'Photo Rejected — Trade Evidence Required'}
                      </h4>
                      <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                        {authReport.verdictSummary}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 3-Point Forensic Breakdown */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-3 bg-slate-50/85 rounded-2xl border border-slate-200/75 space-y-1">
                    <div className="flex items-center gap-2">
                      <Cpu
                        size={15}
                        className={authReport.isAiGenerated ? 'text-rose-600' : 'text-emerald-600'}
                      />
                      <span className="font-bold text-slate-900 text-[11px]">AI-Generated Check</span>
                    </div>
                    <p
                      className={`text-[11px] font-extrabold ${
                        authReport.isAiGenerated ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {authReport.isAiGenerated
                        ? `AI Detected (${authReport.aiGenerationConfidence})`
                        : 'Passed · Real Camera Pixels'}
                    </p>
                    {authReport.aiGenerationSignals.length > 0 && (
                      <p className="text-[10px] text-slate-600 leading-snug">
                        {authReport.aiGenerationSignals.join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="p-3 bg-slate-50/85 rounded-2xl border border-slate-200/75 space-y-1">
                    <div className="flex items-center gap-2">
                      <Globe
                        size={15}
                        className={
                          authReport.isFromGoogleOrWeb ? 'text-rose-600' : 'text-emerald-600'
                        }
                      />
                      <span className="font-bold text-slate-900 text-[11px]">Google / Web Check</span>
                    </div>
                    <p
                      className={`text-[11px] font-extrabold ${
                        authReport.isFromGoogleOrWeb ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {authReport.isFromGoogleOrWeb
                        ? `Web / Stock (${authReport.webOrGoogleConfidence})`
                        : 'Passed · Original Site'}
                    </p>
                    {authReport.webOrGoogleSignals.length > 0 && (
                      <p className="text-[10px] text-slate-600 leading-snug">
                        {authReport.webOrGoogleSignals.join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="p-3 bg-slate-50/85 rounded-2xl border border-slate-200/75 space-y-1">
                    <div className="flex items-center gap-2">
                      <FileSearch
                        size={15}
                        className={
                          authReport.geotagConsistency === 'VERIFIED_MATCH'
                            ? 'text-emerald-600'
                            : 'text-amber-600'
                        }
                      />
                      <span className="font-bold text-slate-900 text-[11px]">Geotag &amp; EXIF</span>
                    </div>
                    <p
                      className={`text-[11px] font-extrabold ${
                        authReport.geotagConsistency === 'VERIFIED_MATCH'
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {authReport.geotagConsistency.replace(/_/g, ' ')}
                    </p>
                    <p className="text-[10px] text-slate-600 leading-snug">
                      {authReport.geotagForensicExplanation}
                    </p>
                  </div>
                </div>

                {exifInfo && (
                  <p className="text-[10px] font-mono text-slate-500 tabular-nums px-1">
                    Source: {captureSource === 'live_camera' ? 'Live Hardware Camera' : 'File Upload'} · EXIF GPS:{' '}
                    {exifInfo.hasExifGps
                      ? `${exifInfo.exifLat}, ${exifInfo.exifLng}${
                          typeof exifInfo.distanceFromDeviceMeters === 'number'
                            ? ` (${(exifInfo.distanceFromDeviceMeters / 1000).toFixed(2)} km from site)`
                            : ''
                        }`
                      : 'Unavailable / Stripped'}
                    {exifInfo.cameraModel
                      ? ` · Device: ${exifInfo.cameraMake || ''} ${exifInfo.cameraModel}`
                      : ''}
                  </p>
                )}

                {!isVerifiedSafe && (
                  <button
                    type="button"
                    onClick={startCamera}
                    className="w-full min-h-[44px] py-3 bg-gradient-to-r from-[#FBBF24] via-[#F97316] to-[#EA580C] hover:brightness-105 text-white rounded-full font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-orange-500/25 active:scale-[0.98] transition-all"
                  >
                    <Camera size={15} />
                    <span>Capture Fresh Live Geotagged Photo</span>
                  </button>
                )}
              </div>

              {/* Skill Detection Result Card */}
              {isVerifiedSafe && (
                <div className="p-4 sm:p-5 bg-white/95 backdrop-blur-md border border-sky-200/90 rounded-[1.5rem] space-y-3.5 shadow-[0_10px_30px_-14px_rgba(14,165,233,0.18)]">
                  <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-700 block">
                        AI Pre-Screening Completed · Awaiting Admin Review
                      </span>
                      <h4 className="font-extrabold text-slate-900 text-sm sm:text-base mt-0.5">
                        {detectedResult.skillTitle}
                      </h4>
                      <span className="text-xs text-slate-500 font-medium">
                        {detectedResult.skillCategory} · Grade {detectedResult.qualityGrade} (Not an official trade certificate)
                      </span>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="flex items-center gap-1 justify-end font-mono font-extrabold text-slate-900 text-xl tabular-nums">
                        <Sparkles size={15} className="text-[#F97316]" />
                        <span>{detectedResult.proficiencyScore}%</span>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed">{detectedResult.summary}</p>

                  <div className="space-y-1.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block">
                      Inspected Safety &amp; Trade Checkpoints
                    </span>
                    <div className="space-y-1.5">
                      {detectedResult.standardsMet.map((std, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-2 text-xs text-slate-800 font-medium"
                        >
                          <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                          <span>{std}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-3 bg-sky-50/75 rounded-2xl border border-sky-200/80 text-xs flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-white border border-sky-200 flex items-center justify-center shrink-0">
                        <Award size={16} className="text-[#F97316]" />
                      </div>
                      <div className="min-w-0">
                        <span className="font-extrabold text-slate-900 block truncate">
                          {detectedResult.badgeAwarded}
                        </span>
                        <span className="text-[11px] text-slate-500 block truncate tabular-nums">
                          {gpsData.siteName} · {gpsData.proofHash}
                        </span>
                      </div>
                    </div>
                    <span className="text-amber-800 font-bold text-[11px] whitespace-nowrap shrink-0">
                      Pending Admin Approval
                    </span>
                  </div>

                  <div className="pt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleBackStep}
                      className="min-h-[44px] px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-full font-bold text-xs cursor-pointer transition-all flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <ArrowLeft size={14} />
                      <span>Back</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveToPromatePassport}
                      disabled={savedSuccess}
                      className="flex-1 min-h-[44px] py-2.5 px-5 bg-gradient-to-r from-[#FBBF24] via-[#F97316] to-[#EA580C] hover:brightness-105 disabled:opacity-60 text-white rounded-full font-bold text-xs uppercase tracking-wider shadow-lg shadow-orange-500/25 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Award size={15} />
                      <span>
                        {savedSuccess
                          ? 'Saved to Portfolio Draft!'
                          : 'Save Pre-Screened Evidence'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="min-h-[44px] px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-full font-bold text-xs cursor-pointer transition-all whitespace-nowrap shrink-0"
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProSkillDetectorModal;
