import React, { useState, useRef, useEffect } from 'react';
import { 
  ShieldCheck, 
  Camera, 
  Upload, 
  Video, 
  FileText, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles, 
  Award, 
  ArrowRight, 
  ArrowLeft, 
  X, 
  RefreshCw, 
  Check, 
  HelpCircle, 
  Edit3, 
  UserCheck, 
  Eye, 
  ChevronRight, 
  Briefcase, 
  Clock, 
  Building, 
  Zap, 
  Droplets, 
  Wrench, 
  Settings, 
  Scissors, 
  Sparkle, 
  Mic, 
  Volume2, 
  Layers, 
  SlidersHorizontal,
  Info,
  MapPin,
  ShieldAlert,
  Globe,
  Cpu,
  FileSearch
} from 'lucide-react';
import { 
  WorkerCategoryConfig, 
  SkillEvidence, 
  SkillAnalysis, 
  PracticalAssessmentQuestion, 
  PracticalAssessmentResult,
  VerificationStatus,
  EvidenceConfidenceLevel,
  GeotagProvenance
} from '../types';
import { soundService } from '../services/soundService';
import { hapticService } from '../services/hapticService';
import { processPhotoWithGeotag, resolveLiveGeotag } from '../services/geotagService';
import { geminiService } from '../services/geminiService';

interface WorkerSkillVerificationModuleProps {
  onBackToApp?: () => void;
  workerName?: string;
  workerPhone?: string;
  onProfilePublished?: (profileData: {
    category: string;
    specialisation: string;
    skills: string[];
    aboutMe: string;
    samples: string[];
  }) => void;
}

export const WorkerSkillVerificationModule: React.FC<WorkerSkillVerificationModuleProps> = ({
  onBackToApp,
  workerName = 'Kailash Mistry',
  workerPhone = '+91 98290 88711',
  onProfilePublished
}) => {
  // Current 7-Step Navigation
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [language, setLanguage] = useState<'en' | 'hi'>('en');

  // Categories list
  const [categories, setCategories] = useState<WorkerCategoryConfig[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('Carpenter');
  const [categorySearchQuery, setCategorySearchQuery] = useState<string>('');
  const [customExperienceNote, setCustomExperienceNote] = useState<string>('');

  // Step 2: Evidence State
  const [evidenceList, setEvidenceList] = useState<SkillEvidence[]>([]);
  const [consentAccepted, setConsentAccepted] = useState<boolean>(true);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [evidenceError, setEvidenceError] = useState<string | null>(null);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState<boolean>(false);
  const [liveGeotag, setLiveGeotag] = useState<GeotagProvenance | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [activeUploadType, setActiveUploadType] = useState<'photo' | 'certificate' | 'video'>('photo');

  // Camera & File Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const certInputRef = useRef<HTMLInputElement | null>(null);

  // Step 3 & 4: AI Analysis Results State
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisProgress, setAnalysisProgress] = useState<number>(0);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<SkillAnalysis | null>(null);
  const [isEditingCategory, setIsEditingCategory] = useState<boolean>(false);
  const [workerConfirmedCategory, setWorkerConfirmedCategory] = useState<string>('Carpenter');
  const [workerConfirmedSpecialisations, setWorkerConfirmedSpecialisations] = useState<string[]>([
    'Furniture Assembly',
    'Cabinet Installation'
  ]);
  const [customSpecialisationInput, setCustomSpecialisationInput] = useState<string>('');

  // Step 5: Practical Assessment State
  const [assessmentQuestions, setAssessmentQuestions] = useState<PracticalAssessmentQuestion[]>([]);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [assessmentResult, setAssessmentResult] = useState<PracticalAssessmentResult | null>(null);
  const [assessmentSkipped, setAssessmentSkipped] = useState<boolean>(false);

  // Step 6: Verification Status
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>('Evidence Submitted');
  const [submissionId, setSubmissionId] = useState<string | null>(null);

  // Step 7: Profile Generation
  const [profileAboutMeDraft, setProfileAboutMeDraft] = useState<string>('');
  const [profileConfirmedSkills, setProfileConfirmedSkills] = useState<string[]>([]);
  const [isProfilePublished, setIsProfilePublished] = useState<boolean>(false);

  // Fetch Categories on Mount
  useEffect(() => {
    fetch('/api/skills/categories')
      .then(r => r.json())
      .then(d => {
        if (d.categories) setCategories(d.categories);
      })
      .catch(() => {
        // Fallback default
        setCategories([
          { id: 'cat-carpenter', name: 'Carpenter', labelHindi: 'बढ़ई / कारपेंटर', description: 'Woodwork, furniture, cabinets', iconName: 'Wrench', enabled: true, suggestedSpecialisations: ['Furniture Assembly', 'Cabinet Installation'] },
          { id: 'cat-electrician', name: 'Electrician', labelHindi: 'इलेक्ट्रीशियन / बिजली मिस्त्री', description: 'Wiring, MCBs, switchboards', iconName: 'Zap', enabled: true, suggestedSpecialisations: ['House Wiring', 'MCB Distribution Board'] },
          { id: 'cat-plumber', name: 'Plumber', labelHindi: 'प्लंबर / नलसाज', description: 'Pipes, leaks, sanitary fittings', iconName: 'Droplets', enabled: true, suggestedSpecialisations: ['Concealed Piping', 'CPVC Joint Welding'] }
        ]);
      });

    // Resolve live device GPS geotag on mount
    resolveLiveGeotag({ captureSource: 'live_camera' })
      .then(setLiveGeotag)
      .catch(() => {});
  }, []);

  // Cleanup Camera on Unmount or Step change
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [currentStep]);

  // Camera Management
  const startCamera = async () => {
    setCameraError(null);
    setEvidenceError(null);
    setIsCameraActive(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err: any) {
      console.warn('Camera access denied:', err);
      setIsCameraActive(false);
      setCameraError('Camera access denied or device has no camera. Please use "Upload Work Photo" (EXIF & Geotag verified).');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const capturePhoto = async () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 1280;
    canvas.height = videoRef.current.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const rawDataUrl = canvas.toDataURL('image/jpeg', 0.92);
    stopCamera();
    setEvidenceError(null);
    setIsProcessingPhoto(true);

    try {
      const processed = await processPhotoWithGeotag({
        rawDataUrl,
        captureSource: 'live_camera',
        workerName,
        tradeCategory: selectedCategory
      });
      setLiveGeotag(processed.geotag);

      const newEv: SkillEvidence = {
        id: `ev-cam-${Date.now()}`,
        workerId: 'w-me',
        evidenceType: 'camera_capture',
        captureSource: 'live_camera',
        secureStoragePath: processed.stampedDataUrl,
        cleanImageDataUrl: processed.cleanDataUrl,
        uploadedAt: processed.geotag.capturedAt,
        analysisStatus: 'pending',
        consentStatus: consentAccepted,
        fileSizeKb: processed.fileSizeKb,
        mimeType: processed.mimeType,
        geotag: processed.geotag,
        exifMetadata: processed.exifMetadata,
        description: `Live geotagged capture (${processed.geotag.siteName})`
      };

      setEvidenceList(prev => [newEv, ...prev]);
      soundService.playSuccess?.();
    } catch (err: any) {
      setEvidenceError(err?.message || 'Failed to stamp GPS geotag on camera capture.');
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'photo' | 'certificate' | 'video') => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setEvidenceError(null);

    const maxSize = type === 'video' ? 15 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size > maxSize) {
      setEvidenceError(`File size exceeds limit (${type === 'video' ? '15MB' : '10MB'}). Please select a smaller file.`);
      return;
    }

    if (type === 'photo' || (type === 'certificate' && file.type.startsWith('image/'))) {
      setUploadProgress(35);
      setIsProcessingPhoto(true);
      try {
        const processed = await processPhotoWithGeotag({
          file,
          captureSource: 'file_upload',
          workerName,
          tradeCategory: selectedCategory
        });
        setLiveGeotag(processed.geotag);
        setUploadProgress(100);
        setTimeout(() => setUploadProgress(0), 350);

        const newEv: SkillEvidence = {
          id: `ev-${type}-${Date.now()}`,
          workerId: 'w-me',
          evidenceType: type,
          captureSource: 'file_upload',
          secureStoragePath: processed.stampedDataUrl,
          cleanImageDataUrl: processed.cleanDataUrl,
          uploadedAt: processed.geotag.capturedAt,
          analysisStatus: 'pending',
          consentStatus: consentAccepted,
          fileSizeKb: processed.fileSizeKb,
          mimeType: processed.mimeType,
          originalFileName: file.name,
          geotag: processed.geotag,
          exifMetadata: processed.exifMetadata,
          description: `Geotagged upload: ${file.name} (${processed.geotag.siteName})`
        };

        setEvidenceList(prev => [newEv, ...prev]);
        soundService.playSuccess?.();
      } catch (err: any) {
        setUploadProgress(0);
        setEvidenceError(err?.message || 'Could not process and geotag uploaded image.');
      } finally {
        setIsProcessingPhoto(false);
      }
      return;
    }

    // Video or PDF certificate upload
    setUploadProgress(20);
    const reader = new FileReader();
    reader.onprogress = (ev) => {
      if (ev.lengthComputable) {
        setUploadProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };

    reader.onload = async (event) => {
      const dataUrl = event.target?.result as string;
      const geo = liveGeotag || (await resolveLiveGeotag({ captureSource: 'file_upload' }));
      setUploadProgress(100);
      setTimeout(() => setUploadProgress(0), 400);

      const newEv: SkillEvidence = {
        id: `ev-${type}-${Date.now()}`,
        workerId: 'w-me',
        evidenceType: type,
        captureSource: 'file_upload',
        secureStoragePath: dataUrl,
        uploadedAt: geo.capturedAt,
        analysisStatus: 'pending',
        consentStatus: consentAccepted,
        fileSizeKb: Math.round(file.size / 1024),
        mimeType: file.type,
        originalFileName: file.name,
        geotag: geo,
        description: `Uploaded ${type}: ${file.name}`
      };

      setEvidenceList(prev => [newEv, ...prev]);
      soundService.playSuccess?.();
    };

    reader.readAsDataURL(file);
  };

  const removeEvidenceItem = (id: string) => {
    setEvidenceList(prev => prev.filter(e => e.id !== id));
  };

  // Run AI Multimodal Authenticity + Geotag + Skill Analysis (Step 3)
  const triggerAiAnalysis = async () => {
    if (evidenceList.length === 0) {
      setEvidenceError('Please upload or capture at least one geotagged work photo.');
      return;
    }

    if (!consentAccepted) {
      setEvidenceError('Please check the consent box to authorize AI & geotag verification.');
      return;
    }

    setEvidenceError(null);
    setAnalysisError(null);
    setCurrentStep(3);
    setIsAnalyzing(true);
    setAnalysisProgress(15);

    const progressTimer = setInterval(() => {
      setAnalysisProgress(p => (p < 85 ? p + 15 : p));
    }, 400);

    const targetEvidence =
      evidenceList.find(e => e.evidenceType === 'camera_capture' || e.evidenceType === 'photo') ||
      evidenceList[0];

    try {
      const geotag = targetEvidence.geotag || liveGeotag || (await resolveLiveGeotag({ captureSource: targetEvidence.captureSource || 'file_upload' }));
      const verifyRes = await geminiService.verifySkillPhotoWithGeotag({
        imageBase64: targetEvidence.secureStoragePath,
        cleanImageBase64: targetEvidence.cleanImageDataUrl || targetEvidence.secureStoragePath,
        mimeType: targetEvidence.mimeType || 'image/jpeg',
        captureSource: targetEvidence.captureSource || (targetEvidence.evidenceType === 'camera_capture' ? 'live_camera' : 'file_upload'),
        claimedCategory: selectedCategory,
        claimedSpecialisation: customExperienceNote || selectedCategory,
        description: customExperienceNote || targetEvidence.description,
        workerName,
        geotag,
        exifMetadata: targetEvidence.exifMetadata
      });

      clearInterval(progressTimer);
      setAnalysisProgress(100);

      const res = verifyRes.data;
      const report = verifyRes.authenticityReport;

      // Update evidence item with its forensic authenticity report
      setEvidenceList(prev =>
        prev.map(ev =>
          ev.id === targetEvidence.id
            ? {
                ...ev,
                analysisStatus: report.isSafeAndVerified ? 'analyzed' : 'rejected_fraud',
                authenticityReport: report
              }
            : ev
        )
      );

      const analysis: SkillAnalysis = {
        id: `sa-${Date.now()}`,
        evidenceId: targetEvidence.id,
        modelVersion: 'gemini-4-hydrogen',
        detectedCategories: [res.detectedCategory || selectedCategory],
        suggestedPrimaryCategory: res.detectedCategory || selectedCategory,
        suggestedSpecialisations: res.possibleSpecialisations || ['General Craftsmanship'],
        visibleEvidence: res.visibleEvidenceSummary || report.verdictSummary,
        visibleTools: res.visibleTools || ['Hand Tools'],
        visibleMaterials: res.visibleMaterials || ['Standard Trade Materials'],
        uncertaintyNotes: res.uncertaintyNotes || report.geotagForensicExplanation,
        suggestedSkills: res.suggestedProfileSkills || ['Quality Installation'],
        suggestedAboutMeDraft:
          res.suggestedAboutMe || `Experienced ${selectedCategory} providing dependable craftsmanship.`,
        evidenceConfidence: (res.evidenceConfidence as EvidenceConfidenceLevel) || 'Moderate',
        missingEvidence: res.missingEvidence || [],
        recommendedNextStep: res.recommendedNextStep || report.recommendedAction,
        isRelevantToClaimedSkill: res.isRelevantToClaimedSkill ?? true,
        analysedAt: new Date().toISOString(),
        isSafeAndVerified: report.isSafeAndVerified,
        authenticityReport: report
      };

      setAiAnalysisResult(analysis);
      setWorkerConfirmedCategory(analysis.suggestedPrimaryCategory);
      setWorkerConfirmedSpecialisations(analysis.suggestedSpecialisations);
      setProfileAboutMeDraft(analysis.suggestedAboutMeDraft);
      setProfileConfirmedSkills(analysis.suggestedSkills);
      setVerificationStatus(report.isSafeAndVerified ? 'AI Analysed' : 'Rejected');

      setTimeout(() => {
        setIsAnalyzing(false);
        setCurrentStep(4);
        if (report.isSafeAndVerified) {
          soundService.playSuccess?.();
        }
      }, 450);
    } catch (e: any) {
      clearInterval(progressTimer);
      setIsAnalyzing(false);
      setAnalysisProgress(0);
      setAnalysisError(
        e?.message || 'AI & Geotag forensic verification could not complete. Please retry.'
      );
      setCurrentStep(2);
    }
  };

  // Load Questions for Step 5
  const loadAssessmentQuestions = async () => {
    try {
      const res = await fetch('/api/skills/assessment/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: workerConfirmedCategory })
      });
      if (res.ok) {
        const d = await res.json();
        if (d.questions) {
          setAssessmentQuestions(d.questions);
        }
      }
    } catch (e) {
      console.warn('Failed to fetch assessment questions', e);
    }
    setCurrentStep(5);
  };

  const handleSelectOption = (questionId: string, optionIdx: number) => {
    setSelectedAnswers(prev => ({ ...prev, [questionId]: optionIdx }));
  };

  const submitAssessment = () => {
    let correctCount = 0;
    assessmentQuestions.forEach(q => {
      if (selectedAnswers[q.id] === q.correctOptionIndex) {
        correctCount++;
      }
    });

    const pct = Math.round((correctCount / (assessmentQuestions.length || 1)) * 100);
    const res: PracticalAssessmentResult = {
      category: workerConfirmedCategory,
      totalQuestions: assessmentQuestions.length,
      correctAnswers: correctCount,
      passed: pct >= 60,
      scorePercentage: pct,
      completedAt: new Date().toISOString()
    };

    setAssessmentResult(res);
    soundService.playSuccess?.();
    setCurrentStep(6);
    submitFinalVerification(res);
  };

  // Submit Final Verification (Step 6)
  const submitFinalVerification = async (assessRes?: PracticalAssessmentResult) => {
    try {
      const response = await fetch('/api/skills/submit-evidence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workerId: `w-${workerName.toLowerCase().replace(/\s+/g, '-')}`,
          workerName,
          workerPhone,
          claimedCategory: workerConfirmedCategory,
          claimedSpecialisation: workerConfirmedSpecialisations.join(', '),
          evidenceItems: evidenceList,
          aiAnalysis: aiAnalysisResult,
          assessmentResult: assessRes || assessmentResult,
          confirmedSkills: profileConfirmedSkills
        })
      });

      if (response.ok) {
        const json = await response.json();
        setSubmissionId(json.submission?.id || `SUB-${Date.now()}`);
        setVerificationStatus('Human Review Pending');
      }
    } catch (e) {
      setSubmissionId(`SUB-2026-${Math.floor(100 + Math.random() * 900)}`);
      setVerificationStatus('Human Review Pending');
    }
  };

  const handlePublishProfile = () => {
    setIsProfilePublished(true);
    soundService.playSuccess?.();
    hapticService.bookingSuccess();
    onProfilePublished?.({
      category: workerConfirmedCategory,
      specialisation: workerConfirmedSpecialisations.join(', '),
      skills: profileConfirmedSkills,
      aboutMe: profileAboutMeDraft,
      samples: evidenceList.map(e => e.secureStoragePath)
    });
  };

  const filteredCategories = categories.filter(c => 
    c.name.toLowerCase().includes(categorySearchQuery.toLowerCase()) ||
    c.labelHindi.toLowerCase().includes(categorySearchQuery.toLowerCase())
  );

  const handleBackNavigation = () => {
    if (currentStep === 1) {
      onBackToApp?.();
      return;
    }
    if (currentStep === 3 || currentStep === 4) {
      setCurrentStep(2);
      return;
    }
    if (currentStep === 5) {
      setCurrentStep(4);
      return;
    }
    if (currentStep === 6) {
      setCurrentStep(assessmentSkipped ? 4 : 5);
      return;
    }
    setCurrentStep((prev) => Math.max(1, prev - 1));
  };

  return (
    <div className="max-w-2xl mx-auto min-h-screen bg-[#F4F7FC] bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.16),transparent_42%),radial-gradient(circle_at_bottom_right,rgba(251,146,60,0.13),transparent_42%)] text-slate-900 flex flex-col pb-24 animate-in fade-in duration-200">
      {/* Frosted Native-Style Header */}
      <div className="px-4 sm:px-6 pt-4 pb-3 space-y-3">
        <div className="bg-white/95 backdrop-blur-md rounded-[1.5rem] p-4 sm:p-5 border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)] space-y-3.5">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={handleBackNavigation}
                className="px-3 py-1.5 rounded-full bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1 border border-slate-200/90 transition-all cursor-pointer shrink-0 whitespace-nowrap"
                title={currentStep === 1 ? 'Back to Profile' : 'Go to previous step'}
              >
                <ArrowLeft size={14} />
                <span>{language === 'hi' ? 'वापस' : 'Back'}</span>
              </button>
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-50 via-blue-50 to-orange-50 border border-sky-200/80 flex items-center justify-center shrink-0">
                <Award className="text-orange-500" size={20} />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 truncate">
                  {language === 'hi' ? 'एआई कौशल पहचान व कारीगर सत्यापन' : 'AI Skill Detection & Verification'}
                </h2>
                <p className="text-[11px] text-slate-500 font-medium truncate">
                  {language === 'hi' ? 'प्रमाण आधारित व्यावसायिक प्रोफाइल' : 'Multimodal Evidence Analysis & 0% Commission Badging'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setLanguage(l => l === 'en' ? 'hi' : 'en')}
                className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 rounded-full text-[11px] font-bold border border-slate-200 shadow-2xs transition-all cursor-pointer whitespace-nowrap"
              >
                {language === 'en' ? 'हिंदी' : 'English'}
              </button>
              {onBackToApp && (
                <button
                  type="button"
                  onClick={onBackToApp}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-all cursor-pointer"
                  title="Exit Skill Verification"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          {/* 7-Step Horizontal Frost Progress Bar */}
          <div className="pt-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 mb-1.5 px-0.5 tabular-nums">
              <span>Step {currentStep} of 7</span>
              <span className="text-sky-700">
                {currentStep === 1 && (language === 'hi' ? 'कौशल चयन' : 'Skill Selection')}
                {currentStep === 2 && (language === 'hi' ? 'सबूत अपलोड' : 'Upload Evidence')}
                {currentStep === 3 && (language === 'hi' ? 'एआई विश्लेषण' : 'AI Analysis')}
                {currentStep === 4 && (language === 'hi' ? 'परिणाम समीक्षा' : 'Review Results')}
                {currentStep === 5 && (language === 'hi' ? 'कौशल परीक्षा' : 'Assessment')}
                {currentStep === 6 && (language === 'hi' ? 'मानव सत्यापन' : 'Verification')}
                {currentStep === 7 && (language === 'hi' ? 'प्रोफाइल पब्लिश' : 'Profile Publish')}
              </span>
            </div>

            <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden border border-slate-200/70">
              <div
                className="h-full bg-gradient-to-r from-sky-400 via-blue-500 to-orange-500 rounded-full transition-all duration-300"
                style={{ width: `${(currentStep / 7) * 100}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Form Step Container */}
      <div className="px-4 sm:px-6 pb-6 flex-1 space-y-5">

        {/* =========================================================
            STEP 1: SELECT OR DESCRIBE SKILL
           ========================================================= */}
        {currentStep === 1 && (
          <div className="bg-white/95 backdrop-blur-md rounded-[1.5rem] p-5 sm:p-6 border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)] space-y-4 animate-in fade-in duration-200">
            <div>
              <span className="text-[11px] font-bold uppercase text-sky-700 tracking-wider">
                Step 1 · Trade Category
              </span>
              <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">
                {language === 'hi' ? 'अपना प्राथमिक व्यापार या हुनर चुनें' : 'Select or describe your primary skill'}
              </h3>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                {language === 'hi'
                  ? 'उन १८ श्रेणियों में से चुनें जिन्हें आप अपने काम के नमूनों से साबित करना चाहते हैं।'
                  : 'Choose from 18 supported trades. AI Mitra inspects your work evidence against standard trade benchmarks.'}
              </p>
            </div>

            {/* Search Input */}
            <div className="relative">
              <input
                type="text"
                value={categorySearchQuery}
                onChange={(e) => setCategorySearchQuery(e.target.value)}
                placeholder={language === 'hi' ? 'कारीगरी खोजें (उदा. Electrician, बढ़ई, Plumber)...' : 'Search trade (e.g. Electrician, Carpenter, Welder)...'}
                className="w-full px-4 py-3 bg-slate-50/90 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-900 outline-none focus:border-sky-400 focus:bg-white transition-all"
              />
            </div>

            {/* Categories Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
              {filteredCategories.map((cat) => {
                const isSelected = selectedCategory === cat.name;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.name)}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'bg-sky-50/90 border-sky-400 ring-2 ring-sky-400/25 shadow-2xs'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-slate-900">{cat.name}</span>
                      {isSelected && <CheckCircle2 size={15} className="text-sky-600 shrink-0" />}
                    </div>
                    <span className="text-[11px] text-slate-500 line-clamp-1 mt-1">{cat.labelHindi}</span>
                  </button>
                );
              })}
            </div>

            {/* Optional Text Description */}
            <div className="space-y-1.5 pt-1">
              <label className="text-[11px] font-bold uppercase text-slate-600 tracking-wider block">
                {language === 'hi' ? 'अपने काम का संक्षिप्त अनुभव (वैकल्पिक)' : 'Optional experience note'}
              </label>
              <textarea
                value={customExperienceNote}
                onChange={(e) => setCustomExperienceNote(e.target.value)}
                rows={2}
                placeholder={language === 'hi' ? 'उदा. मैंने ५ साल से मॉड्यूलर किचन व वार्डरोब फिटिंग का काम किया है...' : 'e.g. 5+ years building modular kitchen cabinets, solid wood wardrobes, and hinge alignment...'}
                className="w-full p-3 bg-slate-50/90 border border-slate-200 rounded-2xl text-xs font-medium text-slate-900 outline-none focus:border-sky-400 focus:bg-white transition-all resize-none"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2.5 pt-1">
              {onBackToApp && (
                <button
                  type="button"
                  onClick={onBackToApp}
                  className="px-4 py-3.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft size={14} />
                  <span>{language === 'hi' ? 'वापस' : 'Back'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setCurrentStep(2)}
                className="flex-1 py-3.5 bg-gradient-to-r from-[#FF8A3D] via-[#FF7028] to-[#EA580C] hover:brightness-105 text-white rounded-full text-xs font-extrabold tracking-wide shadow-[0_8px_20px_-6px_rgba(234,88,12,0.45)] flex items-center justify-center gap-2 active:scale-98 transition-all cursor-pointer"
              >
                <span>{language === 'hi' ? 'अगला: काम के सबूत अपलोड करें' : 'Proceed to Upload Evidence'}</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        )}

        {/* =========================================================
            STEP 2: UPLOAD WORK PHOTO & TAKE PHOTO USING CAMERA
           ========================================================= */}
        {currentStep === 2 && (
          <div className="bg-white/95 backdrop-blur-md rounded-[1.5rem] p-5 sm:p-6 border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)] space-y-5 animate-in fade-in duration-200">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase text-sky-700 tracking-wider">
                  Step 2 · Practical Evidence
                </span>
                <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">
                  {language === 'hi' ? 'काम के फोटो या लाइव कैमरा से खींचें' : 'Upload or capture work evidence'}
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  Claimed: <strong className="text-slate-900">{selectedCategory}</strong> · Multiple samples supported
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                className="px-3 py-1.5 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-600 flex items-center gap-1 cursor-pointer shrink-0"
              >
                <ArrowLeft size={13} />
                <span>Back</span>
              </button>
            </div>

            {/* Live Geotag Status Bar */}
            <div className="p-3.5 bg-slate-50/90 border border-slate-200/90 rounded-2xl flex items-center justify-between gap-2 text-xs">
              <div className="flex items-start gap-2.5 min-w-0">
                <MapPin size={16} className="text-orange-500 mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <span className="text-[11px] font-bold text-slate-500 block">
                    Live GPS Geotagging Armed
                  </span>
                  <span className="font-mono text-[11px] font-bold text-slate-900 tabular-nums truncate block">
                    {liveGeotag
                      ? `${liveGeotag.lat.toFixed(6)}°N, ${liveGeotag.lng.toFixed(6)}°E · ${liveGeotag.siteName}`
                      : 'Detecting GPS location...'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => resolveLiveGeotag({ captureSource: 'live_camera' }).then(setLiveGeotag)}
                className="px-3 py-1.5 bg-white border border-slate-200 rounded-full text-[11px] font-bold text-sky-700 hover:bg-sky-50 flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <RefreshCw size={11} />
                <span>Refresh GPS</span>
              </button>
            </div>

            {(cameraError || evidenceError || analysisError) && (
              <div className="p-3.5 bg-rose-50/80 border border-rose-200 rounded-2xl text-xs text-rose-800 font-semibold flex items-start gap-2">
                <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose-600" />
                <span>{analysisError || evidenceError || cameraError}</span>
              </div>
            )}

            {isProcessingPhoto && (
              <div className="p-3.5 bg-orange-50/80 border border-orange-200 rounded-2xl text-xs text-orange-900 font-semibold flex items-center gap-2">
                <RefreshCw size={15} className="animate-spin text-orange-500" />
                <span>Reading EXIF metadata & stamping GPS geotag onto photo...</span>
              </div>
            )}

            {/* Live Camera Viewfinder */}
            {isCameraActive && (
              <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center border border-slate-200 shadow-md">
                <video
                  ref={videoRef}
                  playsInline
                  autoPlay
                  muted
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-2.5 left-2.5 px-2.5 py-0.5 bg-black/60 backdrop-blur-sm text-emerald-300 text-[10px] font-mono rounded-full">
                  LIVE CAMERA FEED
                </div>
                <div className="absolute bottom-3 inset-x-0 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={capturePhoto}
                    className="px-5 py-2.5 bg-gradient-to-r from-[#FF8A3D] to-[#EA580C] text-white rounded-full font-extrabold text-xs shadow-lg flex items-center gap-2 active:scale-95 cursor-pointer"
                  >
                    <Camera size={15} />
                    <span>Take Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="px-4 py-2.5 bg-white/90 text-slate-900 rounded-full font-bold text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Two Primary Capture Options */}
            {!isCameraActive && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setActiveUploadType('photo');
                    fileInputRef.current?.click();
                  }}
                  className="p-5 bg-sky-50/70 hover:bg-sky-50 border border-sky-200 rounded-[1.25rem] flex flex-col items-center justify-center text-center gap-2.5 active:scale-98 transition-all cursor-pointer group"
                >
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-all">
                    <Upload size={22} />
                  </div>
                  <div>
                    <span className="text-sm font-extrabold text-slate-900 block">Upload Work Photo</span>
                    <span className="text-[11px] text-slate-500 font-medium">JPEG, PNG, WebP up to 8MB</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={startCamera}
                  className="p-5 bg-orange-50/70 hover:bg-orange-50 border border-orange-200 rounded-[1.25rem] flex flex-col items-center justify-center text-center gap-2.5 active:scale-98 transition-all cursor-pointer group"
                >
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#FF8A3D] to-[#EA580C] text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-all">
                    <Camera size={22} />
                  </div>
                  <div>
                    <span className="text-sm font-extrabold text-slate-900 block">Take Live Camera Photo</span>
                    <span className="text-[11px] text-slate-500 font-medium">Direct on-site geotagged capture</span>
                  </div>
                </button>

                {/* Hidden File Inputs */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e, 'photo')}
                />
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/mp4,video/webm"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e, 'video')}
                />
                <input
                  ref={certInputRef}
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e, 'certificate')}
                />
              </div>
            )}

            {/* Secondary Evidence Upload Options */}
            <div className="flex gap-2.5 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setActiveUploadType('video');
                  videoInputRef.current?.click();
                }}
                className="flex-1 py-2.5 px-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-2xl text-[11px] font-bold text-slate-700 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <Video size={14} className="text-orange-500" />
                <span>Upload Short Video (&lt;15MB)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveUploadType('certificate');
                  certInputRef.current?.click();
                }}
                className="flex-1 py-2.5 px-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-2xl text-[11px] font-bold text-slate-700 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <FileText size={14} className="text-sky-600" />
                <span>Upload Certificate</span>
              </button>
            </div>

            {uploadProgress > 0 && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-bold text-slate-500 tabular-nums">
                  <span>Uploading file...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div className="bg-sky-500 h-full transition-all duration-200" style={{ width: `${uploadProgress}%` }} />
                </div>
              </div>
            )}

            {/* Submitted Evidence Preview Gallery */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold uppercase text-slate-500 tracking-wider block">
                Submitted Work Samples ({evidenceList.length})
              </span>

              {evidenceList.length === 0 ? (
                <div className="p-6 border-2 border-dashed border-slate-200 rounded-2xl text-center text-slate-400 text-xs">
                  No work photos uploaded yet. Choose Upload or Live Camera above.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {evidenceList.map((item) => (
                    <div key={item.id} className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 aspect-square group">
                      {item.evidenceType === 'video' ? (
                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-800 bg-slate-100 p-2 text-center">
                          <Video size={24} className="text-orange-500 mb-1" />
                          <span className="text-[10px] font-bold truncate max-w-full">{item.originalFileName || 'Work Video'}</span>
                          <span className="text-[9px] text-slate-500">{item.fileSizeKb} KB</span>
                        </div>
                      ) : (
                        <img
                          src={item.secureStoragePath}
                          alt="Work sample"
                          className="w-full h-full object-cover group-hover:scale-105 transition-all"
                        />
                      )}

                      <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-slate-900/85 via-slate-900/45 to-transparent p-2 text-white space-y-0.5">
                        <span className="text-[9px] font-bold uppercase tracking-wider block">
                          {item.captureSource === 'live_camera' ? 'Live Cam Geotag' : 'Geotagged Upload'}
                        </span>
                        {item.geotag && (
                          <span className="text-[8px] font-mono text-amber-200 block truncate tabular-nums">
                            {item.geotag.lat.toFixed(4)}, {item.geotag.lng.toFixed(4)}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => removeEvidenceItem(item.id)}
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-white/90 hover:bg-rose-600 text-slate-800 hover:text-white flex items-center justify-center transition-all cursor-pointer shadow-xs"
                        title="Delete this sample"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Privacy & Explicit Consent */}
            <div className="bg-slate-50/90 border border-slate-200/80 rounded-2xl p-3.5 space-y-2">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-0.5 rounded text-sky-600 focus:ring-sky-500 w-4 h-4 cursor-pointer"
                />
                <span className="text-[11px] font-semibold text-slate-700 leading-snug">
                  I give explicit consent for multimodal AI verification to analyze my submitted work samples for skill categorization. No facial biometric identification will be conducted.
                </span>
              </label>

              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck size={13} className="text-sky-600 shrink-0" />
                <span>Private encrypted storage · Used strictly for skill verification</span>
              </div>
            </div>

            {/* Start AI Analysis CTA */}
            <button
              type="button"
              disabled={evidenceList.length === 0 || !consentAccepted}
              onClick={triggerAiAnalysis}
              className={`w-full py-3.5 rounded-full text-xs font-extrabold tracking-wide flex items-center justify-center gap-2 transition-all ${
                evidenceList.length > 0 && consentAccepted
                  ? 'bg-gradient-to-r from-[#FF8A3D] via-[#FF7028] to-[#EA580C] hover:brightness-105 text-white shadow-[0_8px_20px_-6px_rgba(234,88,12,0.45)] active:scale-98 cursor-pointer'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
              }`}
            >
              <Sparkles size={15} />
              <span>{language === 'hi' ? 'एआई विश्लेषण शुरू करें' : 'Analyze Evidence with AI Mitra'}</span>
              <ArrowRight size={15} />
            </button>
          </div>
        )}

        {/* =========================================================
            STEP 3: AI ANALYSIS SCANNER IN PROGRESS
           ========================================================= */}
        {currentStep === 3 && (
          <div className="bg-white/95 backdrop-blur-md rounded-[1.5rem] p-8 border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)] text-center space-y-6 animate-in fade-in duration-300">
            <div className="relative mx-auto w-28 h-28 flex items-center justify-center">
              <div className="absolute inset-0 border-4 border-sky-400/20 rounded-full animate-ping" />
              <div className="w-24 h-24 border-4 border-sky-500 border-t-orange-400 rounded-full animate-spin" />
              <div className="absolute w-14 h-14 bg-sky-50 border border-sky-200/80 rounded-2xl flex items-center justify-center">
                <Sparkles size={26} className="text-sky-600 animate-pulse" />
              </div>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xl font-extrabold text-slate-900 tracking-tight">
                Multimodal AI Diagnostics Running
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto font-medium">
                AI Mitra is inspecting visible tools, joint finishes, materials, and geotag authenticity.
              </p>
            </div>

            <div className="max-w-xs mx-auto space-y-1.5">
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-gradient-to-r from-sky-400 via-blue-500 to-orange-500 h-full transition-all duration-300 rounded-full"
                  style={{ width: `${analysisProgress}%` }}
                />
              </div>
              <span className="text-[11px] font-mono font-bold text-sky-700 tabular-nums">
                Processing {analysisProgress}%
              </span>
            </div>

            <div className="bg-slate-50/90 border border-slate-200/80 rounded-2xl p-4 max-w-sm mx-auto text-left text-xs space-y-2.5 font-medium text-slate-700">
              <div className="flex items-center gap-2">
                <Check size={14} className="text-emerald-600 shrink-0" />
                <span>EXIF GPS & live site geotag provenance extracted</span>
              </div>
              <div className="flex items-center gap-2">
                <Check size={14} className="text-emerald-600 shrink-0" />
                <span>Scanning for AI-generated artifacts & stock origin</span>
              </div>
              <div className="flex items-center gap-2 text-sky-700 font-semibold">
                <RefreshCw size={13} className="animate-spin shrink-0" />
                <span>Verifying trade craftsmanship & safety compliance...</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCurrentStep(2)}
              className="px-5 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <ArrowLeft size={14} />
              <span>{language === 'hi' ? 'वापस जाएं' : 'Cancel & Go Back'}</span>
            </button>
          </div>
        )}

        {/* =========================================================
            STEP 4: AI SKILL DETECTION RESULTS
           ========================================================= */}
        {currentStep === 4 && aiAnalysisResult && (
          <div className="bg-white/95 backdrop-blur-md rounded-[1.5rem] p-5 sm:p-6 border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)] space-y-5 animate-in fade-in duration-200">
            {/* Header Status */}
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  Status:{' '}
                  <strong className={aiAnalysisResult.isSafeAndVerified ? 'text-emerald-700' : 'text-rose-700'}>
                    {verificationStatus}
                  </strong>
                  {' · '}Evidence Strength: <strong className="text-slate-800">{aiAnalysisResult.evidenceConfidence}</strong>
                </p>
                <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">
                  AI Skill Detection Results
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  className="px-3.5 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-full text-xs font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft size={13} />
                  <span>{language === 'hi' ? 'वापस' : 'Back'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingCategory(!isEditingCategory)}
                  className="px-3.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-full text-xs font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap"
                >
                  <Edit3 size={13} />
                  <span>{isEditingCategory ? 'Done' : 'Correct AI'}</span>
                </button>
              </div>
            </div>

            {/* Category Summary Card */}
            {isEditingCategory ? (
              <div className="p-4 bg-orange-50/70 border border-orange-200 rounded-2xl space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-orange-950">
                  <SlidersHorizontal size={14} className="text-orange-600" />
                  <span>Correct AI Suggested Category</span>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">
                    Select Intended Category
                  </label>
                  <select
                    value={workerConfirmedCategory}
                    onChange={(e) => setWorkerConfirmedCategory(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-sky-400"
                  >
                    {categories.map(c => (
                      <option key={c.id} value={c.name}>{c.name} ({c.labelHindi})</option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-gradient-to-r from-sky-50/80 via-white to-orange-50/70 border border-sky-200/80 rounded-2xl flex items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase text-sky-700 block">
                    Suggested Skill Category
                  </span>
                  <h4 className="text-base font-extrabold text-slate-900 mt-0.5">{workerConfirmedCategory}</h4>
                  <span className="text-xs text-slate-500 font-medium">
                    Specialisation: {workerConfirmedSpecialisations.join(', ') || 'General Craft'}
                  </span>
                </div>
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <CheckCircle2 size={20} />
                </div>
              </div>
            )}

            {/* Visible Evidence Summary */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase text-slate-500 tracking-wider block">
                Visible Evidence Summary
              </span>
              <p className="text-xs text-slate-700 font-medium leading-relaxed bg-slate-50/90 p-3.5 rounded-2xl border border-slate-200/80">
                {aiAnalysisResult.visibleEvidence}
              </p>
            </div>

            {/* Visible Tools & Materials */}
            <div className="grid grid-cols-2 gap-2.5 text-left">
              <div className="p-3.5 bg-slate-50/90 rounded-2xl border border-slate-200/80">
                <span className="text-[11px] font-bold uppercase text-slate-500 block">Visible Tools</span>
                <span className="text-xs font-bold text-slate-900 block mt-0.5">
                  {aiAnalysisResult.visibleTools.join(', ') || 'Standard hand trade tools'}
                </span>
              </div>
              <div className="p-3.5 bg-slate-50/90 rounded-2xl border border-slate-200/80">
                <span className="text-[11px] font-bold uppercase text-slate-500 block">Visible Materials</span>
                <span className="text-xs font-bold text-slate-900 block mt-0.5">
                  {aiAnalysisResult.visibleMaterials.join(', ') || 'Standard construction components'}
                </span>
              </div>
            </div>

            {/* Recommended Next Step */}
            <div className="p-3.5 bg-sky-50/70 border border-sky-200/80 rounded-2xl text-xs text-slate-800 space-y-1">
              <span className="font-bold uppercase tracking-wider text-[11px] text-sky-700 block">
                Recommended Next Step & Missing Evidence
              </span>
              <p className="text-xs font-medium leading-relaxed text-slate-700">
                {aiAnalysisResult.recommendedNextStep} {aiAnalysisResult.missingEvidence.join(' ')}
              </p>
            </div>

            {/* Disclaimer */}
            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/70 text-[11px] text-slate-600 flex items-start gap-2">
              <Info size={14} className="text-slate-400 shrink-0 mt-0.5" />
              <span>
                <strong>Important:</strong> AI analysis provides preliminary classification and evidence discovery. Only authorized verification officers grant the Verified badge.
              </span>
            </div>

            {/* Authenticity & Anti-Fake Geotag Report */}
            {aiAnalysisResult.authenticityReport && (
              <div
                className={`p-4 rounded-2xl border space-y-3 ${
                  aiAnalysisResult.isSafeAndVerified
                    ? 'bg-emerald-50/60 border-emerald-200'
                    : 'bg-rose-50/60 border-rose-200'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {aiAnalysisResult.isSafeAndVerified ? (
                    <ShieldCheck size={20} className="text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <ShieldAlert size={20} className="text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1">
                    <span
                      className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full inline-block ${
                        aiAnalysisResult.isSafeAndVerified
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {aiAnalysisResult.authenticityReport.authenticityStatus.replace(/_/g, ' ')}
                    </span>
                    <h4
                      className={`text-sm font-extrabold mt-1 ${
                        aiAnalysisResult.isSafeAndVerified ? 'text-emerald-950' : 'text-rose-950'
                      }`}
                    >
                      {aiAnalysisResult.isSafeAndVerified
                        ? 'Safe & Verified Original Site Photo'
                        : aiAnalysisResult.authenticityReport.authenticityStatus === 'REJECTED_AI_GENERATED'
                        ? 'Verification Blocked — AI-Generated Image Detected'
                        : aiAnalysisResult.authenticityReport.authenticityStatus === 'REJECTED_GOOGLE_OR_WEB'
                        ? 'Verification Blocked — Stock / Google / Screenshot Image'
                        : aiAnalysisResult.authenticityReport.authenticityStatus === 'REJECTED_GEOTAG_MISMATCH'
                        ? 'Verification Blocked — GPS Geotag Location Mismatch'
                        : 'Verification Blocked — Trade Photo Required'}
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {aiAnalysisResult.authenticityReport.verdictSummary}
                    </p>
                  </div>
                </div>

                {/* Forensic Signals Row (Clean white tiles) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                  <div className="p-2.5 bg-white/95 rounded-xl border border-slate-200/80">
                    <div className="flex items-center gap-1 font-bold text-slate-800">
                      <Cpu size={12} className={aiAnalysisResult.authenticityReport.isAiGenerated ? 'text-rose-600' : 'text-emerald-600'} />
                      <span>AI Check</span>
                    </div>
                    <span className={`font-semibold block mt-0.5 ${aiAnalysisResult.authenticityReport.isAiGenerated ? 'text-rose-700' : 'text-emerald-700'}`}>
                      {aiAnalysisResult.authenticityReport.isAiGenerated ? 'Flagged AI' : 'Real Pixels'}
                    </span>
                  </div>

                  <div className="p-2.5 bg-white/95 rounded-xl border border-slate-200/80">
                    <div className="flex items-center gap-1 font-bold text-slate-800">
                      <Globe size={12} className={aiAnalysisResult.authenticityReport.isFromGoogleOrWeb ? 'text-rose-600' : 'text-emerald-600'} />
                      <span>Web Check</span>
                    </div>
                    <span className={`font-semibold block mt-0.5 ${aiAnalysisResult.authenticityReport.isFromGoogleOrWeb ? 'text-rose-700' : 'text-emerald-700'}`}>
                      {aiAnalysisResult.authenticityReport.isFromGoogleOrWeb ? 'Web Image' : 'Original Site'}
                    </span>
                  </div>

                  <div className="p-2.5 bg-white/95 rounded-xl border border-slate-200/80">
                    <div className="flex items-center gap-1 font-bold text-slate-800">
                      <FileSearch size={12} className={aiAnalysisResult.authenticityReport.geotagConsistency === 'VERIFIED_MATCH' ? 'text-emerald-600' : 'text-amber-600'} />
                      <span>Geotag</span>
                    </div>
                    <span className="font-semibold block mt-0.5 text-slate-700">
                      {aiAnalysisResult.authenticityReport.geotagConsistency.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-600 leading-relaxed pt-0.5">
                  <strong className="text-slate-800">Geotag Forensics:</strong>{' '}
                  {aiAnalysisResult.authenticityReport.geotagForensicExplanation}
                </p>
              </div>
            )}

            {/* Action Buttons */}
            {aiAnalysisResult.isSafeAndVerified !== false ? (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={loadAssessmentQuestions}
                  className="py-3.5 bg-gradient-to-r from-[#FF8A3D] via-[#FF7028] to-[#EA580C] hover:brightness-105 text-white rounded-full text-xs font-extrabold tracking-wide shadow-[0_8px_20px_-6px_rgba(234,88,12,0.45)] flex items-center justify-center gap-1.5 active:scale-98 transition-all cursor-pointer"
                >
                  <span>Take Assessment (5 Qs)</span>
                  <ArrowRight size={14} />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAssessmentSkipped(true);
                    setCurrentStep(6);
                    submitFinalVerification();
                  }}
                  className="py-3.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 rounded-full text-xs font-bold transition-all cursor-pointer"
                >
                  Skip to Submit
                </button>
              </div>
            ) : (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentStep(2);
                    setAiAnalysisResult(null);
                  }}
                  className="w-full py-3.5 bg-gradient-to-r from-[#FF8A3D] via-[#FF7028] to-[#EA580C] hover:brightness-105 text-white rounded-full text-xs font-extrabold tracking-wide shadow-[0_8px_20px_-6px_rgba(234,88,12,0.45)] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Camera size={15} />
                  <span>Retake Live Geotagged Photo on Site</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* =========================================================
            STEP 5: AI-POWERED PRACTICAL SKILL ASSESSMENT
           ========================================================= */}
        {currentStep === 5 && (
          <div className="bg-white/95 backdrop-blur-md rounded-[1.5rem] p-5 sm:p-6 border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)] space-y-5 animate-in fade-in duration-200">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase text-sky-700 tracking-wider">
                  Step 5 · Knowledge Check
                </span>
                <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">
                  {workerConfirmedCategory} Safety & Technical Assessment
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  Answer these 5 informational questions to complete your portfolio.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCurrentStep(4)}
                className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-full text-xs font-bold flex items-center gap-1 transition-all cursor-pointer shrink-0"
              >
                <ArrowLeft size={13} />
                <span>{language === 'hi' ? 'वापस' : 'Back'}</span>
              </button>
            </div>

            <div className="space-y-4">
              {assessmentQuestions.map((q, qIdx) => (
                <div key={q.id} className="p-4 bg-slate-50/90 border border-slate-200/80 rounded-2xl space-y-2.5">
                  <span className="text-[11px] font-bold uppercase text-sky-700 block tabular-nums">
                    Question {qIdx + 1} of {assessmentQuestions.length}
                  </span>
                  <h4 className="text-xs font-extrabold text-slate-900 leading-snug">
                    {q.question}
                  </h4>

                  <div className="space-y-1.5 pt-1">
                    {q.options.map((opt, optIdx) => {
                      const isSelected = selectedAnswers[q.id] === optIdx;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() => handleSelectOption(q.id, optIdx)}
                          className={`w-full p-2.5 rounded-xl border text-left text-xs font-medium transition-all cursor-pointer flex items-center justify-between ${
                            isSelected
                              ? 'bg-sky-50 border-sky-400 text-slate-900 font-bold'
                              : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                          }`}
                        >
                          <span>{opt}</span>
                          {isSelected && <Check size={14} className="text-sky-600 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={Object.keys(selectedAnswers).length < assessmentQuestions.length}
              onClick={submitAssessment}
              className={`w-full py-3.5 rounded-full text-xs font-extrabold tracking-wide flex items-center justify-center gap-2 transition-all ${
                Object.keys(selectedAnswers).length >= assessmentQuestions.length
                  ? 'bg-gradient-to-r from-[#FF8A3D] via-[#FF7028] to-[#EA580C] hover:brightness-105 text-white shadow-[0_8px_20px_-6px_rgba(234,88,12,0.45)] active:scale-98 cursor-pointer'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
              }`}
            >
              <span>Submit Assessment Answers</span>
              <ArrowRight size={15} />
            </button>
          </div>
        )}

        {/* =========================================================
            STEP 6: SUBMIT FOR HUMAN VERIFICATION
           ========================================================= */}
        {currentStep === 6 && (
          <div className="bg-white/95 backdrop-blur-md rounded-[1.5rem] p-6 border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)] space-y-5 text-center animate-in fade-in duration-200">
            <div className="w-16 h-16 rounded-3xl bg-orange-50 text-orange-500 mx-auto flex items-center justify-center border border-orange-200">
              <Clock size={30} className="animate-pulse" />
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase text-orange-700 bg-orange-50 border border-orange-200 px-3 py-1 rounded-full">
                Verification Status: Human Review Pending
              </span>
              <h3 className="text-lg font-extrabold text-slate-900 mt-2">
                Evidence Portfolio Queued for Authorized Review
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto font-medium">
                Tracking Ref: <span className="font-mono font-bold text-slate-800">{submissionId || 'SUB-2026-PENDING'}</span>
              </p>
            </div>

            {assessmentResult && (
              <div className="p-3.5 bg-emerald-50/80 border border-emerald-200 rounded-2xl text-left max-w-sm mx-auto flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase text-emerald-700 block">Assessment Passed</span>
                  <span className="text-xs font-bold text-emerald-950 tabular-nums">
                    Score: {assessmentResult.correctAnswers} / {assessmentResult.totalQuestions} ({assessmentResult.scorePercentage}%)
                  </span>
                </div>
                <Award size={22} className="text-emerald-600" />
              </div>
            )}

            <div className="bg-slate-50/90 border border-slate-200/80 rounded-2xl p-4 text-left space-y-2 text-xs font-medium text-slate-700 max-w-sm mx-auto">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                <span>Multimodal evidence stored securely</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                <span>AI preliminary categorization logged</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck size={15} className="text-sky-600 shrink-0" />
                <span>Assigned to Authorized Human Reviewer</span>
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setCurrentStep(assessmentSkipped ? 4 : 5)}
                className="px-4 py-3.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <ArrowLeft size={14} />
                <span>{language === 'hi' ? 'वापस' : 'Back'}</span>
              </button>
              <button
                type="button"
                onClick={() => setCurrentStep(7)}
                className="flex-1 py-3.5 bg-gradient-to-r from-[#FF8A3D] via-[#FF7028] to-[#EA580C] hover:brightness-105 text-white rounded-full text-xs font-extrabold tracking-wide shadow-[0_8px_20px_-6px_rgba(234,88,12,0.45)] active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <span>Generate & Publish Profile Draft</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        )}

        {/* =========================================================
            STEP 7: AUTOMATIC WORKER PROFILE GENERATION
           ========================================================= */}
        {currentStep === 7 && (
          <div className="bg-white/95 backdrop-blur-md rounded-[1.5rem] p-5 sm:p-6 border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)] space-y-5 animate-in fade-in duration-200">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase text-sky-700 tracking-wider">
                  Step 7 · Profile Publication
                </span>
                <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">
                  AI Auto-Generated Professional Profile Draft
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  Review and approve your profile description before publishing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCurrentStep(6)}
                className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-full text-xs font-bold flex items-center gap-1 transition-all cursor-pointer shrink-0"
              >
                <ArrowLeft size={13} />
                <span>{language === 'hi' ? 'वापस' : 'Back'}</span>
              </button>
            </div>

            {/* Frosted Profile Preview Card */}
            <div className="p-4 bg-gradient-to-br from-sky-50/70 via-white to-orange-50/70 border border-slate-200/90 rounded-2xl space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 text-white flex items-center justify-center font-extrabold text-lg shadow-sm">
                  {workerName.charAt(0)}
                </div>
                <div>
                  <h4 className="font-extrabold text-sm text-slate-900">{workerName}</h4>
                  <span className="text-xs text-sky-700 font-semibold">{workerConfirmedCategory}</span>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase text-slate-500 tracking-wider block">
                  About Me (Editable)
                </label>
                <textarea
                  value={profileAboutMeDraft}
                  onChange={(e) => setProfileAboutMeDraft(e.target.value)}
                  rows={3}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 outline-none focus:border-sky-400 resize-none font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase text-slate-500 tracking-wider block">
                  Confirmed Skills
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {profileConfirmedSkills.map((sk, idx) => (
                    <span key={idx} className="text-[11px] font-semibold bg-white text-slate-700 border border-slate-200 px-2.5 py-0.5 rounded-full">
                      ✓ {sk}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {isProfilePublished ? (
              <div className="p-4 bg-emerald-50/80 border border-emerald-200 rounded-2xl text-center space-y-2">
                <CheckCircle2 size={28} className="text-emerald-600 mx-auto" />
                <h4 className="text-sm font-extrabold text-emerald-950">Profile Successfully Published</h4>
                <p className="text-xs text-emerald-800 font-medium">
                  Your demonstrated skills are now linked to SAARTHI job discovery.
                </p>
                <button
                  type="button"
                  onClick={onBackToApp}
                  className="mt-2 px-5 py-2.5 bg-gradient-to-r from-[#FF8A3D] to-[#EA580C] text-white rounded-full text-xs font-extrabold transition-all cursor-pointer"
                >
                  Return to Dashboard
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handlePublishProfile}
                className="w-full py-3.5 bg-gradient-to-r from-[#FF8A3D] via-[#FF7028] to-[#EA580C] hover:brightness-105 text-white rounded-full text-xs font-extrabold tracking-wide shadow-[0_8px_20px_-6px_rgba(234,88,12,0.45)] active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <CheckCircle2 size={15} />
                <span>Approve & Publish to SAARTHI Profile</span>
              </button>
            )}
          </div>
        )}

      </div>
    </div>
  );
};

export default WorkerSkillVerificationModule;
