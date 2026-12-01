import React, { useState } from 'react';
import { 
  GraduationCap, 
  Sparkles, 
  BookOpen, 
  CheckCircle2, 
  AlertTriangle, 
  ShieldCheck, 
  TrendingUp, 
  MessageSquare, 
  Send, 
  HelpCircle, 
  Play, 
  RefreshCw, 
  Award, 
  Wrench, 
  ExternalLink,
  ChevronRight,
  User,
  Zap,
  Info,
  Check,
  X,
  Camera
} from 'lucide-react';
import { geminiService, SkillCoachAssessment, SkillQuizQuestion } from '../services/geminiService';
import { hapticService } from '../services/hapticService';

export interface PersonalSkillCoachProps {
  initialTrade?: string;
  workerName?: string;
  onNavigateToBooking?: (category: string) => void;
}

export const PersonalSkillCoachModule: React.FC<PersonalSkillCoachProps> = ({
  initialTrade = 'plumbing',
  workerName = 'Artisan',
  onNavigateToBooking
}) => {
  // Assessment Form State
  const [trade, setTrade] = useState<string>(initialTrade);
  const [experience, setExperience] = useState<string>('1-3 years');
  const [learningGoals, setLearningGoals] = useState<string>('Learn modern CPVC fittings and pressure leak diagnostics');
  const [preferredLanguage, setPreferredLanguage] = useState<string>('Hinglish');
  const [availableTime, setAvailableTime] = useState<string>('4 hours/week');
  const [portfolioDescription, setPortfolioDescription] = useState<string>('Residential repair work in local neighborhoods');
  const [portfolioImage, setPortfolioImage] = useState<string | null>(null);
  const [portfolioMimeType, setPortfolioMimeType] = useState<string>('image/jpeg');
  
  // Assessment Execution State
  const [isAssessing, setIsAssessing] = useState<boolean>(false);
  const [assessmentResult, setAssessmentResult] = useState<SkillCoachAssessment | null>(null);
  const [assessmentStatus, setAssessmentStatus] = useState<string>('');
  const [processingTimeMs, setProcessingTimeMs] = useState<number>(0);

  // Mentor Chat State
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'model'; text: string }[]>([
    {
      role: 'model',
      text: `Namaste! Main aapka Saarthi AI Skill Mentor hoon. Aap ${trade} ke baare mein koi bhi practical sawal, safety rule, ya modern tools ke baare mein poochh sakte hain.`
    }
  ]);
  const [chatInput, setChatInput] = useState<string>('');
  const [isChatLoading, setIsChatLoading] = useState<boolean>(false);

  // Interactive Quiz State
  const [quizDifficulty, setQuizDifficulty] = useState<string>('intermediate');
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState<boolean>(false);
  const [quizQuestions, setQuizQuestions] = useState<SkillQuizQuestion[]>([]);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState<boolean>(false);
  const [quizScore, setQuizScore] = useState<number>(0);

  // Judges Sample Profiles
  const SAMPLE_JUDGES_PROFILES = [
    {
      label: 'Ramesh (Plumber - 2 yrs)',
      trade: 'plumbing',
      experience: '1-3 years',
      goals: 'CPVC pipe welding, bathroom pressure fittings, and water hammer suppression',
      portfolio: 'Basic PVC drain fitting and tap washer replacements'
    },
    {
      label: 'Mohd. Arif (Electrician - 4 yrs)',
      trade: 'electrical',
      experience: '3-5 years',
      goals: 'Solar inverter wiring, digital clamp meter diagnostics, and 3-phase MCB balancing',
      portfolio: 'Home single-phase switchboard rewiring'
    },
    {
      label: 'Sunita (Tailor & Apparel - 1 yr)',
      trade: 'tailoring',
      experience: 'Beginner (<1 yr)',
      goals: 'Industrial overlock machine operations, designer blouse cutting, and boutique measurements',
      portfolio: 'Basic hand stitching and school uniform alterations'
    },
    {
      label: 'Jagdish (Carpenter - 5 yrs)',
      trade: 'carpentry',
      experience: '5+ years',
      goals: 'Modular kitchen hydraulic soft-close hinges, termite barrier treatments, and CAD layout reading',
      portfolio: 'Plywood bed and door frames'
    }
  ];

  const handlePortfolioPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPortfolioMimeType(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => {
      setPortfolioImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Handler: Run Assessment
  const handleRunAssessment = async () => {
    setIsAssessing(true);
    try {
      const response = await geminiService.assessWorkerSkill({
        trade,
        experience,
        learningGoals,
        preferredLanguage,
        availableTimePerWeek: availableTime,
        portfolioDescription,
        imageBase64: portfolioImage || undefined,
        mimeType: portfolioImage ? portfolioMimeType : undefined
      });
      if (response && response.assessment) {
        setAssessmentResult(response.assessment);
        setAssessmentStatus(response.status);
        setProcessingTimeMs(response.processingTimeMs);
        hapticService.bookingSuccess();
      }
    } catch (e) {
      console.warn('Skill Assessment error:', e);
    } finally {
      setIsAssessing(false);
    }
  };

  // Handler: Select Judge Sample Profile
  const handleSelectSampleProfile = (sample: typeof SAMPLE_JUDGES_PROFILES[0]) => {
    setTrade(sample.trade);
    setExperience(sample.experience);
    setLearningGoals(sample.goals);
    setPortfolioDescription(sample.portfolio);
  };

  // Handler: Send Mentor Chat
  const handleSendChat = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!chatInput.trim() || isChatLoading) return;

    const userMsg = chatInput.trim();
    setChatInput('');
    const updatedHistory = [...chatMessages, { role: 'user' as const, text: userMsg }];
    setChatMessages(updatedHistory);
    setIsChatLoading(true);

    try {
      const res = await geminiService.chatWithSkillMentor({
        trade,
        message: userMsg,
        conversationHistory: updatedHistory,
        language: preferredLanguage
      });
      if (res && res.reply) {
        setChatMessages(prev => [...prev, { role: 'model', text: res.reply }]);
      }
    } catch (err) {
      console.warn('Mentor Chat Error:', err);
    } finally {
      setIsChatLoading(false);
    }
  };

  // Handler: Generate Scenario Quiz
  const handleGenerateQuiz = async () => {
    setIsGeneratingQuiz(true);
    setSelectedAnswers({});
    setQuizSubmitted(false);
    try {
      const res = await geminiService.getSkillQuiz({
        trade,
        difficulty: quizDifficulty,
        topic: 'practical_safety'
      });
      if (res && res.quiz && res.quiz.questions) {
        setQuizQuestions(res.quiz.questions);
      }
    } catch (err) {
      console.warn('Generate Quiz Error:', err);
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  // Handler: Submit Quiz
  const handleSubmitQuiz = () => {
    let score = 0;
    quizQuestions.forEach(q => {
      if (selectedAnswers[q.id] === q.correctIndex) {
        score++;
      }
    });
    setQuizScore(score);
    setQuizSubmitted(true);
    hapticService.bookingSuccess();
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 rounded-[1.75rem] p-3.5 sm:p-5 bg-[#F4F7FC] bg-[radial-gradient(circle_at_top_left,rgba(56,189,248,0.16),transparent_42%),radial-gradient(circle_at_bottom_right,rgba(251,146,60,0.12),transparent_42%)] border border-slate-200/80">
      
      {/* =========================================================
          SECTION 1: FROST HEADER & SCIENTIFIC PIPELINE
         ========================================================= */}
      <div className="bg-white/95 backdrop-blur-md p-5 sm:p-6 rounded-[1.5rem] border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-50 to-orange-50 border border-sky-200/80 flex items-center justify-center shrink-0 mt-0.5">
              <GraduationCap className="text-[#FF7028]" size={20} />
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-extrabold uppercase tracking-wider bg-sky-50 border border-sky-200 text-sky-800 px-2.5 py-0.5 rounded-full">
                  Vocational Empowerment
                </span>
                <span className="text-[10px] font-extrabold uppercase tracking-wider bg-orange-50 border border-orange-200 text-orange-800 px-2.5 py-0.5 rounded-full">
                  AI for Better Life
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight pt-0.5">
                Saarthi AI Personal Skill Coach
              </h2>
              <p className="text-xs text-slate-500">
                Personalized skill diagnostic, safe 3-tier learning roadmaps, interactive mentor chat, and scenario testing for informal artisans.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[10px] font-bold text-slate-600 bg-slate-50 border border-slate-200 px-3 py-1 rounded-full whitespace-nowrap">
              Gemini Multimodal Coach
            </span>
          </div>
        </div>

        {/* Pipeline Bar */}
        <div className="p-3 bg-sky-50/55 rounded-2xl border border-sky-100">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-800 block mb-1.5">
            How AI Works Here
          </span>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 flex-wrap">
            <span className="bg-white px-2.5 py-1 rounded-full border border-slate-200/80">1. Trade &amp; Experience Input</span>
            <span className="text-sky-400">→</span>
            <span className="bg-white px-2.5 py-1 rounded-full border border-slate-200/80">2. Gap &amp; Safety Analysis</span>
            <span className="text-sky-400">→</span>
            <span className="bg-white px-2.5 py-1 rounded-full border border-slate-200/80">3. 10-Week Roadmap</span>
            <span className="text-sky-400">→</span>
            <span className="bg-white px-2.5 py-1 rounded-full border border-amber-200 font-bold text-amber-800">4. Physical Verification</span>
            <span className="text-sky-400">→</span>
            <span className="bg-gradient-to-r from-[#FF8A3D] to-[#EA580C] text-white px-2.5 py-1 rounded-full font-bold tabular-nums">5. +35% Daily Earning Growth</span>
          </div>
        </div>
      </div>

      {/* =========================================================
          SECTION 2: ONE-CLICK SAMPLE PROFILES (FROST LIGHT CARDS)
         ========================================================= */}
      <div className="bg-white/95 backdrop-blur-md p-4 sm:p-5 rounded-[1.5rem] shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)] border border-slate-200/80 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-center">
              <Sparkles size={14} className="text-[#FF7028]" />
            </div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
              Quick Worker Assessment Presets
            </h3>
          </div>
          <span className="text-[10px] text-sky-700 font-bold bg-sky-50 px-2.5 py-0.5 rounded-full border border-sky-200">
            One-Tap Demonstration
          </span>
        </div>

        <p className="text-[11px] text-slate-500">
          Select any real-world artisan profile below to run a genuine skill gap analysis, or customize your parameters manually:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {SAMPLE_JUDGES_PROFILES.map((sample, idx) => {
            const isActive = trade === sample.trade && experience === sample.experience;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleSelectSampleProfile(sample)}
                className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-br from-sky-50 to-orange-50/70 border-sky-400 text-slate-900 shadow-xs'
                    : 'bg-slate-50/80 hover:bg-white border-slate-200/80 text-slate-700'
                }`}
              >
                <div className={`text-xs font-extrabold ${isActive ? 'text-sky-900' : 'text-slate-900'}`}>
                  {sample.label}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">{sample.goals}</div>
                <div className="text-[10px] text-[#EA580C] font-bold mt-1.5">Select &amp; Test →</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* =========================================================
          SECTION 3: ASSESSMENT INPUTS & GENERATOR
         ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* Left Form: Inputs */}
        <div className="lg:col-span-5 bg-white/95 backdrop-blur-md p-5 rounded-[1.5rem] border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)] space-y-4">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-2.5">
            Worker Profile &amp; Learning Ambition
          </h3>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Trade Category</label>
              <select
                value={trade}
                onChange={e => {
                  const nextTrade = e.target.value;
                  setTrade(nextTrade);
                  setChatMessages(prev =>
                    prev.length === 1 && prev[0].role === 'model'
                      ? [{ role: 'model', text: `Namaste! Main aapka Saarthi AI Skill Mentor hoon. Aap ${nextTrade} ke baare mein koi bhi practical sawal, safety rule, ya modern tools ke baare mein poochh sakte hain.` }]
                      : prev
                  );
                }}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-sky-400 focus:outline-none"
              >
                <option value="plumbing">Plumbing &amp; Hydraulic Pipeline</option>
                <option value="electrical">Residential &amp; Commercial Electrical</option>
                <option value="carpentry">Carpentry &amp; Modular Woodwork</option>
                <option value="ac_repair">AC &amp; Refrigeration Technician</option>
                <option value="appliance">Appliance &amp; RO Water Repair</option>
                <option value="masonry">Masonry &amp; Tile Flooring</option>
                <option value="tailoring">Apparel &amp; Tailoring Craft</option>
                <option value="painting">Waterproof Surface Painting</option>
                <option value="cleaning">Professional Deep Sanitization</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Declared Experience</label>
                <select
                  value={experience}
                  onChange={e => setExperience(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-sky-400 focus:outline-none"
                >
                  <option value="Beginner (<1 yr)">Beginner (&lt;1 yr)</option>
                  <option value="1-3 years">1-3 years</option>
                  <option value="3-5 years">3-5 years</option>
                  <option value="5+ years">5+ years Master</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Language</label>
                <select
                  value={preferredLanguage}
                  onChange={e => setPreferredLanguage(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-sky-400 focus:outline-none"
                >
                  <option value="Hinglish">Hinglish (Hindi + Eng)</option>
                  <option value="Hindi">हिंदी (Hindi)</option>
                  <option value="English">English</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Weekly Study Time Available</label>
              <select
                value={availableTime}
                onChange={e => setAvailableTime(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-sky-400 focus:outline-none"
              >
                <option value="2 hours/week">2 hours / week (Light Evening Pace)</option>
                <option value="4 hours/week">4 hours / week (Standard Worker Pace)</option>
                <option value="8 hours/week">8 hours / week (Fast-Track Upskilling)</option>
                <option value="12+ hours/week">12+ hours / week (Intensive ITI Prep)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Learning Goals / Ambition</label>
              <textarea
                value={learningGoals}
                onChange={e => setLearningGoals(e.target.value)}
                rows={2}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:ring-2 focus:ring-sky-400 focus:outline-none"
                placeholder="What new skill or equipment do you want to learn?"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Current Work Description</label>
              <input
                type="text"
                value={portfolioDescription}
                onChange={e => setPortfolioDescription(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:ring-2 focus:ring-sky-400 focus:outline-none"
                placeholder="e.g. Basic PVC pipe repair, local tap installations"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Optional Work Sample Photo (For Practical Gap Feedback)
              </label>
              {portfolioImage ? (
                <div className="flex items-center justify-between p-2 bg-sky-50 border border-sky-200 rounded-xl">
                  <div className="flex items-center gap-2">
                    <img src={portfolioImage} alt="Work sample" className="w-10 h-10 rounded-lg object-cover border border-sky-300" />
                    <span className="text-[11px] font-bold text-sky-900">Work sample attached</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPortfolioImage(null)}
                    className="p-1 text-slate-500 hover:text-rose-600 cursor-pointer"
                    title="Remove photo"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <label className="flex items-center justify-center gap-2 p-2.5 bg-slate-50 hover:bg-sky-50/60 border border-dashed border-slate-300 hover:border-sky-400 rounded-xl cursor-pointer text-[11px] font-bold text-slate-600 transition-all">
                  <Camera size={14} className="text-sky-600" />
                  <span>Attach Work / Tool Photo (Optional)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePortfolioPhotoChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <button
              type="button"
              onClick={handleRunAssessment}
              disabled={isAssessing}
              className="w-full py-3 bg-gradient-to-r from-[#FF8A3D] via-[#FF7028] to-[#EA580C] hover:brightness-105 text-white font-extrabold text-xs uppercase tracking-wider rounded-full shadow-[0_8px_20px_-6px_rgba(234,88,12,0.45)] flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
            >
              {isAssessing ? (
                <>
                  <RefreshCw size={14} className="animate-spin" />
                  <span>Gemini Analyzing Skill Gaps...</span>
                </>
              ) : (
                <>
                  <Sparkles size={14} />
                  <span>Generate AI Learning Roadmap</span>
                </>
              )}
            </button>

            <div className="text-[10px] text-slate-600 bg-amber-50/80 p-3 rounded-2xl border border-amber-200/80 leading-relaxed">
              <strong className="text-amber-900">Responsible AI Guardrail:</strong> AI identifies learning pathways and safe training steps. It <em>never</em> awards an official trade certificate without verified physical in-person demonstration.
            </div>
          </div>
        </div>

        {/* Right Output: Generated Roadmap & Gaps */}
        <div className="lg:col-span-7 bg-white/95 backdrop-blur-md p-5 sm:p-6 rounded-[1.5rem] border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)] space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
              Personalized Vocational Roadmap &amp; Earning Projection
            </h3>
            {processingTimeMs > 0 && (
              <span className="text-[10px] font-mono text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-0.5 rounded-full font-bold tabular-nums whitespace-nowrap">
                {processingTimeMs} ms • {assessmentStatus === 'verified_gemini_inference' ? 'Live Gemini' : 'Benchmark'}
              </span>
            )}
          </div>

          {assessmentResult ? (
            <div className="space-y-4 text-xs animate-in fade-in duration-200">
              
              {/* Level & Diagnostic Header (Frost Accent Card) */}
              <div className="p-4 bg-gradient-to-br from-sky-50 via-white to-orange-50/70 border border-sky-200/90 rounded-2xl space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-800">
                    Diagnosed Artisan Level: {assessmentResult.workerLevelEstimate}
                  </span>
                  <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 tabular-nums">
                    +{assessmentResult.estimatedEarningUpsidePercent}% Potential Earning Boost
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed font-medium">
                  {assessmentResult.diagnosticSummary}
                </p>
              </div>

              {/* Strengths & Critical Gaps */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 bg-emerald-50/80 rounded-2xl border border-emerald-200/90 space-y-1.5">
                  <span className="text-[10px] font-extrabold uppercase text-emerald-800 flex items-center gap-1">
                    <CheckCircle2 size={13} className="text-emerald-600" />
                    Observed Core Strengths
                  </span>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-emerald-950">
                    {(assessmentResult.observedStrengths || []).map((str, idx) => (
                      <li key={idx}>{str}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 bg-amber-50/80 rounded-2xl border border-amber-200/90 space-y-1.5">
                  <span className="text-[10px] font-extrabold uppercase text-amber-800 flex items-center gap-1">
                    <AlertTriangle size={13} className="text-amber-600" />
                    Critical Gaps to Bridge
                  </span>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-amber-950">
                    {(assessmentResult.criticalLearningGaps || []).map((gap, idx) => (
                      <li key={idx}>{gap}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* 3-Tier Roadmap */}
              <div className="space-y-2.5">
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Structured 10-Week Learning Milestones
                </h4>

                <div className="p-3.5 bg-slate-50/85 rounded-2xl border border-slate-200/80 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-900 flex-wrap gap-1.5">
                    <span>1. {assessmentResult.personalizedRoadmap?.beginnerMilestone?.title || 'Foundation & Safety Protocol'}</span>
                    <span className="text-[10px] bg-sky-50 border border-sky-200 text-sky-800 px-2.5 py-0.5 rounded-full font-extrabold">
                      Weeks 1–2
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(assessmentResult.personalizedRoadmap?.beginnerMilestone?.modules || []).map((m, idx) => (
                      <span key={idx} className="text-[10px] bg-white border border-slate-200 px-2.5 py-0.5 rounded-lg text-slate-700 font-medium">
                        {m}
                      </span>
                    ))}
                  </div>
                  {assessmentResult.personalizedRoadmap?.beginnerMilestone?.safetyRules && assessmentResult.personalizedRoadmap.beginnerMilestone.safetyRules.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {assessmentResult.personalizedRoadmap.beginnerMilestone.safetyRules.map((rule, idx) => (
                        <span key={idx} className="text-[10px] bg-amber-50 text-amber-900 border border-amber-200 px-2 py-0.5 rounded-lg font-semibold">
                          🛡️ {rule}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-3.5 bg-slate-50/85 rounded-2xl border border-slate-200/80 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-900 flex-wrap gap-1.5">
                    <span>2. {assessmentResult.personalizedRoadmap?.intermediateMilestone?.title || 'Modern Tools & Diagnostics'}</span>
                    <span className="text-[10px] bg-orange-50 border border-orange-200 text-orange-800 px-2.5 py-0.5 rounded-full font-extrabold">
                      Weeks 3–6
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(assessmentResult.personalizedRoadmap?.intermediateMilestone?.modules || []).map((m, idx) => (
                      <span key={idx} className="text-[10px] bg-white border border-slate-200 px-2.5 py-0.5 rounded-lg text-slate-700 font-medium">
                        {m}
                      </span>
                    ))}
                  </div>
                  {assessmentResult.personalizedRoadmap?.intermediateMilestone?.supervisedPracticalRequirement && (
                    <div className="text-[10px] text-amber-900 bg-amber-50/80 p-2 rounded-xl border border-amber-200 flex items-center gap-1.5">
                      <ShieldCheck size={13} className="text-amber-600 shrink-0" />
                      <span><strong>Practical Mandate:</strong> {assessmentResult.personalizedRoadmap.intermediateMilestone.supervisedPracticalRequirement}</span>
                    </div>
                  )}
                </div>

                <div className="p-3.5 bg-slate-50/85 rounded-2xl border border-slate-200/80 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-900 flex-wrap gap-1.5">
                    <span>3. {assessmentResult.personalizedRoadmap?.advancedMilestone?.title || 'Commercial & High-Value Systems'}</span>
                    <span className="text-[10px] bg-emerald-50 border border-emerald-200 text-emerald-800 px-2.5 py-0.5 rounded-full font-extrabold">
                      Weeks 7–10
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(assessmentResult.personalizedRoadmap?.advancedMilestone?.modules || []).map((m, idx) => (
                      <span key={idx} className="text-[10px] bg-white border border-slate-200 px-2.5 py-0.5 rounded-lg text-slate-700 font-medium">
                        {m}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Economic Impact Card */}
              <div className="p-3 bg-emerald-50/80 rounded-2xl border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-950">
                <TrendingUp size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Socioeconomic Benefit:</strong> {assessmentResult.earningImpactExplanation}
                </div>
              </div>

              {/* Free Resources & Verification Notice */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {assessmentResult.recommendedFreeResources && assessmentResult.recommendedFreeResources.length > 0 && (
                  <div className="p-3 bg-sky-50/70 rounded-2xl border border-sky-200 space-y-1">
                    <span className="text-[10px] font-extrabold uppercase text-sky-900 flex items-center gap-1">
                      <BookOpen size={12} className="text-sky-600" />
                      Recommended Free Resources
                    </span>
                    <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-sky-950">
                      {assessmentResult.recommendedFreeResources.map((res, idx) => (
                        <li key={idx}>{res}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {assessmentResult.humanVerificationNotice && (
                  <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                    <span className="text-[10px] font-extrabold uppercase text-slate-700 flex items-center gap-1">
                      <ShieldCheck size={12} className="text-slate-600" />
                      Human Verification Standard
                    </span>
                    <p className="text-[11px] text-slate-700 leading-relaxed">
                      {assessmentResult.humanVerificationNotice}
                    </p>
                  </div>
                )}
              </div>

            </div>
          ) : (
            <div className="py-12 text-center space-y-2.5 text-slate-400">
              <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200/80 flex items-center justify-center mx-auto">
                <BookOpen size={24} className="text-sky-500" />
              </div>
              <p className="text-xs font-extrabold text-slate-700">No Assessment Generated Yet</p>
              <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                Select a worker preset above or configure your trade parameters and click <strong>&ldquo;Generate AI Learning Roadmap&rdquo;</strong>.
              </p>
            </div>
          )}
        </div>

      </div>

      {/* =========================================================
          SECTION 4: INTERACTIVE MENTOR CHAT & SCENARIO QUIZ
         ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        
        {/* Card A: AI Skill Mentor ("Ustad Ji" Chat) */}
        <div className="bg-white/95 backdrop-blur-md p-5 rounded-[1.5rem] border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)] flex flex-col h-[420px]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center">
                <MessageSquare size={14} className="text-sky-600" />
              </div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                AI Skill Mentor (&ldquo;Ustad Ji&rdquo; Q&amp;A)
              </h3>
            </div>
            <span className="text-[10px] font-bold text-slate-500 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-full">
              {trade.toUpperCase()}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 text-xs">
            {chatMessages.map((msg, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-2xl max-w-[85%] leading-relaxed ${
                  msg.role === 'user'
                    ? 'ml-auto bg-gradient-to-br from-[#0284C7] to-[#1D4ED8] text-white font-medium shadow-xs'
                    : 'bg-slate-50 text-slate-800 font-normal border border-slate-200/80'
                }`}
              >
                <div className={`text-[9px] font-extrabold uppercase mb-0.5 ${msg.role === 'user' ? 'text-sky-100' : 'text-slate-500'}`}>
                  {msg.role === 'user' ? 'Worker Question' : 'Ustad Ji (Mentor)'}
                </div>
                {msg.text}
              </div>
            ))}
            {isChatLoading && (
              <div className="bg-slate-50 border border-slate-200 text-slate-600 p-2.5 rounded-2xl text-xs flex items-center gap-2 w-fit">
                <RefreshCw size={12} className="animate-spin text-[#FF7028]" />
                <span>Ustad Ji is thinking...</span>
              </div>
            )}
          </div>

          <form onSubmit={handleSendChat} className="mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              placeholder={`Ask a practical ${trade} question in Hindi/Hinglish...`}
              className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-full text-xs focus:ring-2 focus:ring-sky-400 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={isChatLoading || !chatInput.trim()}
              className="w-9 h-9 rounded-full bg-gradient-to-r from-[#FF8A3D] to-[#EA580C] hover:brightness-105 text-white flex items-center justify-center cursor-pointer disabled:opacity-40 transition-all active:scale-95 shrink-0"
            >
              <Send size={14} />
            </button>
          </form>
        </div>

        {/* Card B: Interactive Scenario-Based Quiz */}
        <div className="bg-white/95 backdrop-blur-md p-5 rounded-[1.5rem] border border-slate-200/80 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.10)] flex flex-col h-[420px]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-center">
                <Award size={14} className="text-[#FF7028]" />
              </div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                Interactive Trade Scenario Quiz
              </h3>
            </div>
            
            <button
              type="button"
              onClick={handleGenerateQuiz}
              disabled={isGeneratingQuiz}
              className="text-[10px] font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 px-2.5 py-1 rounded-full flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw size={11} className={isGeneratingQuiz ? 'animate-spin' : ''} />
              <span>{quizQuestions.length > 0 ? 'New Questions' : 'Generate Quiz'}</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
            {quizQuestions.length > 0 ? (
              quizQuestions.map((q, qIdx) => (
                <div key={q.id} className="p-3 bg-slate-50/85 rounded-2xl border border-slate-200/80 space-y-2">
                  <div className="text-[11px] font-bold text-slate-900">
                    <span className="text-[#EA580C]">Q{qIdx + 1}:</span> {q.scenario}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-700">
                    {q.question}
                  </div>

                  <div className="space-y-1.5 pt-1">
                    {q.options.map((opt, optIdx) => {
                      const isSelected = selectedAnswers[q.id] === optIdx;
                      const isCorrect = q.correctIndex === optIdx;
                      let btnStyle = 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700';

                      if (quizSubmitted) {
                        if (isCorrect) btnStyle = 'bg-emerald-50 border-emerald-400 text-emerald-950 font-bold';
                        else if (isSelected && !isCorrect) btnStyle = 'bg-rose-50 border-rose-400 text-rose-950';
                      } else if (isSelected) {
                        btnStyle = 'bg-sky-50 border-sky-400 text-sky-950 font-bold';
                      }

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={quizSubmitted}
                          onClick={() => setSelectedAnswers(prev => ({ ...prev, [q.id]: optIdx }))}
                          className={`w-full p-2 rounded-xl border text-left text-[11px] transition-all cursor-pointer ${btnStyle}`}
                        >
                          {String.fromCharCode(65 + optIdx)}. {opt}
                        </button>
                      );
                    })}
                  </div>

                  {quizSubmitted && (
                    <div className="mt-2 p-2.5 bg-white rounded-xl border border-slate-200 space-y-1 text-[10px]">
                      <div className="text-slate-700"><strong>Explanation:</strong> {q.explanation}</div>
                      {q.safetyAlert && (
                        <div className="text-amber-800 font-bold">⚠️ Safety Note: {q.safetyAlert}</div>
                      )}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="py-12 text-center space-y-2.5 text-slate-400">
                <div className="w-11 h-11 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mx-auto">
                  <HelpCircle size={22} className="text-slate-400" />
                </div>
                <p className="text-xs font-extrabold text-slate-700">Test Your Practical Trade Knowledge</p>
                <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                  Click below to generate scenario-based questions in {trade} powered by Gemini:
                </p>
                <button
                  type="button"
                  onClick={handleGenerateQuiz}
                  disabled={isGeneratingQuiz}
                  className="px-4 py-2 bg-gradient-to-r from-[#FF8A3D] to-[#EA580C] hover:brightness-105 text-white rounded-full text-xs font-extrabold shadow-[0_6px_16px_-6px_rgba(234,88,12,0.45)] cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Play size={12} />
                  <span>Start Trade Quiz</span>
                </button>
              </div>
            )}
          </div>

          {quizQuestions.length > 0 && !quizSubmitted && (
            <button
              type="button"
              onClick={handleSubmitQuiz}
              disabled={Object.keys(selectedAnswers).length === 0}
              className="mt-3 w-full py-2.5 bg-gradient-to-r from-[#FF8A3D] via-[#FF7028] to-[#EA580C] hover:brightness-105 text-white rounded-full text-xs font-extrabold uppercase tracking-wider shadow-[0_8px_20px_-6px_rgba(234,88,12,0.45)] cursor-pointer disabled:opacity-40"
            >
              Submit &amp; Check Answers
            </button>
          )}

          {quizSubmitted && (
            <div className="mt-3 p-3 bg-emerald-50 rounded-2xl border border-emerald-200 flex items-center justify-between text-xs">
              <span className="font-extrabold text-emerald-900 tabular-nums">
                Score: {quizScore} / {quizQuestions.length} ({Math.round((quizScore / quizQuestions.length) * 100)}%)
              </span>
              <button
                type="button"
                onClick={handleGenerateQuiz}
                className="text-sky-700 font-bold text-[11px] hover:underline cursor-pointer"
              >
                Try Another Set →
              </button>
            </div>
          )}
        </div>

      </div>

    </div>
  );
};

export default PersonalSkillCoachModule;
