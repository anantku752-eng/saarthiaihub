import React, { useState, useRef } from 'react';
import {
  Camera,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  X,
  RefreshCw,
  Upload,
  Sparkles,
  Wrench,
  FileCheck2,
  MapPin
} from 'lucide-react';
import { Job, JobSiteVerificationReport } from '../types';
import { geminiService } from '../services/geminiService';
import { processUploadedProofFile } from '../services/cameraService';
import { soundService } from '../services/soundService';
import LiveCameraModal from './LiveCameraModal';

interface JobSiteVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  job: Job;
  workerName?: string;
  onVerificationComplete: (
    jobId: string,
    report: JobSiteVerificationReport,
    markCompleted: boolean
  ) => void;
}

const JobSiteVerificationModal: React.FC<JobSiteVerificationModalProps> = ({
  isOpen,
  onClose,
  job,
  workerName = 'Saarthi Artisan',
  onVerificationComplete
}) => {
  const [photoDataUrl, setPhotoDataUrl] = useState<string>(job.siteVerification?.photoUrl || '');
  const [isCameraOpen, setIsCameraOpen] = useState<boolean>(false);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [report, setReport] = useState<JobSiteVerificationReport | null>(
    job.siteVerification || null
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const runAiVerification = async (targetPhotoUrl: string) => {
    if (!targetPhotoUrl) return;
    setIsAnalyzing(true);
    setErrorMsg(null);
    setReport(null);

    try {
      const result = await geminiService.verifyJobSiteCompletion({
        jobId: job.id,
        jobTitle: job.title,
        jobDescription: job.description,
        jobCategory: job.category,
        photoDataUrl: targetPhotoUrl,
        workerName,
        locationName: job.location,
        gpsCoordinates: job.coordinates
      });
      setReport(result);
      soundService.triggerHaptic(result.overallStatus === 'verified_safe' ? [40, 30, 70] : [60, 40, 60]);
      if (result.overallStatus === 'verified_safe') {
        soundService.playSuccess();
      } else {
        soundService.playAlert();
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not verify photo with AI. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCameraCapture = (capturedUrl: string) => {
    setPhotoDataUrl(capturedUrl);
    setIsCameraOpen(false);
    runAiVerification(capturedUrl);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const processed = await processUploadedProofFile(file, {
        proofMode: 'job_completion_proof',
        workerName,
        locationName: job.location,
        gpsCoordinates: job.coordinates,
        watermarkText: `Site Verify • ${job.title.slice(0, 34)}`,
        quality: 0.9
      });
      setPhotoDataUrl(processed.dataUrl);
      runAiVerification(processed.dataUrl);
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        const url = String(reader.result || '');
        if (url) {
          setPhotoDataUrl(url);
          runAiVerification(url);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const statusMeta = report
    ? report.overallStatus === 'verified_safe'
      ? {
          badge: 'Verified Complete & Safe',
          container: 'bg-emerald-50 border-emerald-300 text-emerald-950',
          pill: 'bg-emerald-600 text-white'
        }
      : report.overallStatus === 'action_required'
      ? {
          badge: 'Safety Action Required',
          container: 'bg-amber-50 border-amber-300 text-amber-950',
          pill: 'bg-amber-500 text-slate-950'
        }
      : {
          badge: 'Incomplete / Re-Check',
          container: 'bg-rose-50 border-rose-300 text-rose-950',
          pill: 'bg-rose-600 text-white'
        }
    : null;

  return (
    <>
      <div
        className="fixed inset-0 z-[240] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200"
        onClick={onClose}
      >
        <div
          className="bg-white rounded-3xl max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="p-4 sm:p-5 bg-slate-950 text-white flex items-center justify-between gap-3 sticky top-0 z-10 rounded-t-3xl">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0">
                <ShieldCheck size={20} />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-300 block">
                  AI Job-Site Verification
                </span>
                <h3 className="text-sm font-black text-white truncate">{job.title}</h3>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
              aria-label="Close site verification"
            >
              <X size={16} />
            </button>
          </div>

          {/* Body */}
          <div className="p-4 sm:p-5 space-y-4">
            {/* Site Context */}
            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-700 flex items-center gap-1.5">
                  <Wrench size={13} className="text-blue-600" />
                  <span>Task Scope ({job.category})</span>
                </span>
                <span className="font-mono text-[10px] text-slate-500 font-bold">₹{job.price}</span>
              </div>
              <p className="text-slate-600 leading-snug">{job.description}</p>
              <p className="text-[11px] text-slate-500 flex items-center gap-1 pt-0.5">
                <MapPin size={11} className="text-rose-500 shrink-0" />
                <span className="truncate">{job.location}</span>
              </p>
            </div>

            {/* Photo Capture Area */}
            {photoDataUrl ? (
              <div className="relative rounded-2xl overflow-hidden border-2 border-slate-200 bg-slate-900">
                <img
                  src={photoDataUrl}
                  alt="Work-site verification capture"
                  className="w-full max-h-64 object-cover"
                />
                {isAnalyzing && (
                  <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs flex flex-col items-center justify-center text-white gap-2 p-4 text-center">
                    <RefreshCw size={28} className="animate-spin text-emerald-400" />
                    <span className="text-xs font-black uppercase tracking-wider">
                      AI Inspecting Task Completion &amp; Safety Protocols...
                    </span>
                    <span className="text-[11px] text-slate-300">
                      Checking finished workmanship, wiring/pipe safety, and site cleanup
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="border-2 border-dashed border-slate-300 rounded-2xl p-6 text-center bg-slate-50/70 space-y-3">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Camera size={26} />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-900">
                    Capture Finished Work-Site Photo
                  </h4>
                  <p className="text-xs text-slate-500 mt-1">
                    Take a clear photo showing completed repair work and clean, hazard-free surroundings.
                  </p>
                </div>
              </div>
            )}

            {/* Capture Controls */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setIsCameraOpen(true)}
                disabled={isAnalyzing}
                className="py-3 px-3 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-sm cursor-pointer active:scale-95 transition-all"
              >
                <Camera size={15} className="text-emerald-400" />
                <span>{photoDataUrl ? 'Retake Live Photo' : 'Open Live Camera'}</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isAnalyzing}
                className="py-3 px-3 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 border border-slate-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all"
              >
                <Upload size={14} />
                <span>Upload / Phone Cam</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {photoDataUrl && !isAnalyzing && !report && (
              <button
                type="button"
                onClick={() => runAiVerification(photoDataUrl)}
                className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
              >
                <Sparkles size={15} />
                <span>Analyze Photo with AI Inspector</span>
              </button>
            )}

            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800 font-semibold flex items-start gap-2">
                <AlertTriangle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* AI Inspection Verdict Card */}
            {report && statusMeta && (
              <div className={`p-4 rounded-2xl border space-y-3 ${statusMeta.container}`}>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${statusMeta.pill}`}>
                    {statusMeta.badge}
                  </span>
                  <span className="text-[11px] font-mono font-bold opacity-80">
                    ID: {report.id} • {report.capturedAt}
                  </span>
                </div>

                {/* Scores */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 bg-white/80 rounded-xl border border-black/10">
                    <span className="text-[10px] font-black uppercase tracking-wider opacity-70 block">
                      Task Completion
                    </span>
                    <div className="flex items-center justify-between mt-0.5">
                      <span className="text-sm font-black">
                        {report.taskCompleted ? 'Complete' : 'Unfinished'}
                      </span>
                      <span className="text-xs font-mono font-black">
                        {report.completionConfidence}%
                      </span>
                    </div>
                  </div>
                  <div className="p-2.5 bg-white/80 rounded-xl border border-black/10">
                    <span className="text-[10px] font-black uppercase tracking-wider opacity-70 block">
                      Safety Protocol
                    </span>
                    <div className="flex items-center justify-between mt-0.5">
                      <span className="text-sm font-black">
                        {report.safetyCompliant ? 'Compliant' : 'Hazard Flag'}
                      </span>
                      <span className="text-xs font-mono font-black">
                        {report.safetyScore}%
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-xs font-semibold leading-relaxed">{report.verdictSummary}</p>

                {report.completedChecklist.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[10px] font-black uppercase tracking-wider opacity-75 block">
                      Workmanship Checks
                    </span>
                    <ul className="space-y-1 text-xs">
                      {report.completedChecklist.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <CheckCircle2 size={13} className="text-emerald-600 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {report.safetyObservations.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[10px] font-black uppercase tracking-wider opacity-75 block">
                      Safety Observations
                    </span>
                    <ul className="space-y-1 text-xs">
                      {report.safetyObservations.map((obs, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <ShieldCheck size={13} className="text-blue-600 shrink-0 mt-0.5" />
                          <span>{obs}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="p-2.5 bg-white/80 rounded-xl border border-black/10 text-xs">
                  <span className="text-[10px] font-black uppercase tracking-wider opacity-70 block">
                    Recommended Next Step
                  </span>
                  <span className="font-bold">{report.recommendedAction}</span>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 bg-slate-50 border-t border-slate-200 rounded-b-3xl flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>

            {report && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onVerificationComplete(job.id, report, false);
                    onClose();
                  }}
                  className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <FileCheck2 size={14} />
                  <span>Save Audit</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onVerificationComplete(job.id, report, true);
                    onClose();
                  }}
                  className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider text-white shadow-md flex items-center justify-center gap-1.5 cursor-pointer ${
                    report.overallStatus === 'verified_safe'
                      ? 'bg-emerald-600 hover:bg-emerald-500'
                      : 'bg-amber-600 hover:bg-amber-500'
                  }`}
                >
                  <CheckCircle2 size={15} />
                  <span>
                    {report.overallStatus === 'verified_safe'
                      ? 'Confirm & Complete Job'
                      : 'Save & Mark Complete'}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <LiveCameraModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={handleCameraCapture}
        proofMode="job_completion_proof"
        title="Verify Completed Work Site"
        subtitle={`Capture ${job.category} completion & safety surroundings`}
        watermarkText={`${job.title.slice(0, 32)} • ${job.location.slice(0, 26)}`}
        workerName={workerName}
        locationName={job.location}
        gpsCoordinates={job.coordinates}
      />
    </>
  );
};

export default JobSiteVerificationModal;
