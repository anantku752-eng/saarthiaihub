import React, { useState, useRef, useEffect } from 'react';
import {
  Award,
  Upload,
  CheckCircle2,
  X,
  FileText,
  Trash2,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Sparkles
} from 'lucide-react';
import { NationalSkillCertificate } from '../types';
import { saveWorkerSkillCertificate } from '../lib/firebase';

interface NationalSkillCertModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingCert?: NationalSkillCertificate | null;
  onSaveCertificate: (cert: NationalSkillCertificate | null) => void;
}

const SKILL_SCHEMES = [
  'NSDC / Skill India',
  'PMKVY (Pradhan Mantri Kaushal Vikas Yojana)',
  'NCVT / ITI Trade Certificate',
  'Sector Skill Council (SSC)',
  'State Skill Development Mission',
  'Other Recognized Trade Certificate'
];

const NationalSkillCertModal: React.FC<NationalSkillCertModalProps> = ({
  isOpen,
  onClose,
  existingCert,
  onSaveCertificate
}) => {
  const [scheme, setScheme] = useState(existingCert?.scheme || SKILL_SCHEMES[0]);
  const [certificateNumber, setCertificateNumber] = useState(existingCert?.certificateNumber || '');
  const [fileName, setFileName] = useState(existingCert?.fileName || '');
  const [mimeType, setMimeType] = useState(existingCert?.mimeType || '');
  const [fileDataUrl, setFileDataUrl] = useState(existingCert?.fileDataUrl || '');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setScheme(existingCert?.scheme || SKILL_SCHEMES[0]);
      setCertificateNumber(existingCert?.certificateNumber || '');
      setFileName(existingCert?.fileName || '');
      setMimeType(existingCert?.mimeType || '');
      setFileDataUrl(existingCert?.fileDataUrl || '');
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  }, [isOpen, existingCert]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(file.type)) {
      setErrorMsg('Please upload a JPG, PNG, WebP image or PDF certificate.');
      return;
    }

    if (file.size > 1.8 * 1024 * 1024) {
      setErrorMsg('File size must be under 1.8 MB for fast cloud verification.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFileDataUrl(reader.result);
        setFileName(file.name);
        setMimeType(file.type);
      }
    };
    reader.onerror = () => {
      setErrorMsg('Could not read the selected file. Please try another file.');
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanCertNo = certificateNumber.trim();
    if (!cleanCertNo && !fileDataUrl) {
      setErrorMsg('Enter a Certificate / Roll Number or attach a file — or tap "Skip (Optional)" to continue without one.');
      return;
    }

    setIsSaving(true);
    const newCert: NationalSkillCertificate = {
      scheme,
      certificateNumber: cleanCertNo || undefined,
      fileName: fileName || undefined,
      mimeType: mimeType || undefined,
      fileDataUrl: fileDataUrl || undefined,
      uploadedAt: new Date().toISOString()
    };

    try {
      const apiRes = await saveWorkerSkillCertificate({
        scheme: newCert.scheme,
        certificateNumber: newCert.certificateNumber,
        fileName: newCert.fileName,
        mimeType: newCert.mimeType,
        fileDataUrl: newCert.fileDataUrl
      });

      const saved = apiRes.success && apiRes.certificate ? apiRes.certificate : newCert;
      onSaveCertificate(saved);
      setSuccessMsg('National Skill Certification saved to your Worker profile!');
      setTimeout(() => {
        onClose();
      }, 900);
    } catch {
      onSaveCertificate(newCert);
      setSuccessMsg('National Skill Certification saved locally to your Worker profile!');
      setTimeout(() => {
        onClose();
      }, 900);
    } finally {
      setIsSaving(false);
    }
  };

  const handleClear = async () => {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      await saveWorkerSkillCertificate({ clear: true }).catch(() => null);
      onSaveCertificate(null);
      setCertificateNumber('');
      setFileName('');
      setMimeType('');
      setFileDataUrl('');
      setSuccessMsg('Optional certificate removed. Your account remains 100% active.');
      setTimeout(() => onClose(), 700);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-200 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 p-5 text-slate-950 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-slate-950 text-amber-400 flex items-center justify-center shadow-md flex-shrink-0">
              <Award size={22} />
            </div>
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-base font-black tracking-tight">National Skill Certificate</h3>
                <span className="px-2 py-0.5 rounded-full bg-white/90 text-amber-950 text-[9px] font-black uppercase tracking-wider">
                  Optional
                </span>
              </div>
              <p className="text-[11px] font-bold text-slate-900/80 mt-0.5">
                NSDC • Skill India • PMKVY • NCVT / ITI
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-950/15 hover:bg-slate-950/25 text-slate-950 flex items-center justify-center cursor-pointer flex-shrink-0"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSave} className="p-5 space-y-4 overflow-y-auto">
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-2.5 text-xs text-amber-950">
            <Sparkles size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-black block">100% Optional Boost</span>
              <span className="text-[11px] text-amber-900/85">
                Adding a National Skill Certification displays a trust badge on your Worker card, but you can skip this anytime and still accept 0% commission jobs.
              </span>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 font-semibold flex items-start gap-2">
              <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-800 font-bold flex items-start gap-2">
              <CheckCircle2 size={15} className="text-emerald-600 flex-shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
              Certification Body / Scheme (Optional)
            </label>
            <select
              value={scheme}
              onChange={(e) => setScheme(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 focus:border-amber-500 focus:bg-white rounded-xl text-xs font-bold text-slate-900 outline-none"
            >
              {SKILL_SCHEMES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
              Certificate / Roll Number (Optional)
            </label>
            <input
              type="text"
              maxLength={80}
              value={certificateNumber}
              onChange={(e) => {
                setCertificateNumber(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="e.g. NSDC-2026-EL-88421 (optional)"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 focus:border-amber-500 focus:bg-white rounded-xl text-xs font-mono font-bold text-slate-900 outline-none"
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
              Upload Certificate Photo or PDF (Optional)
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              className="hidden"
              onChange={handleFileChange}
            />

            {fileDataUrl ? (
              <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-2xl space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText size={16} className="text-emerald-700 flex-shrink-0" />
                    <span className="text-xs font-bold text-emerald-950 truncate">
                      {fileName || 'Attached Certificate'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFileDataUrl('');
                      setFileName('');
                      setMimeType('');
                    }}
                    className="text-[10px] font-black uppercase text-red-600 hover:underline flex items-center gap-1 cursor-pointer flex-shrink-0"
                  >
                    <Trash2 size={12} />
                    <span>Remove</span>
                  </button>
                </div>
                {mimeType.startsWith('image/') && (
                  <img
                    src={fileDataUrl}
                    alt="National Skill Certificate preview"
                    className="w-full max-h-40 object-contain rounded-xl border border-emerald-200 bg-white"
                  />
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full p-4 border-2 border-dashed border-slate-300 hover:border-amber-500 bg-slate-50 hover:bg-amber-50/40 rounded-2xl flex flex-col items-center justify-center gap-1.5 text-center transition-all cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <Upload size={18} />
                </div>
                <span className="text-xs font-bold text-slate-800">Tap to Upload Certificate (JPG, PNG, PDF)</span>
                <span className="text-[10px] text-slate-500">Optional • Max 1.8 MB</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 py-3 bg-slate-900 hover:bg-black text-white rounded-2xl text-xs font-black uppercase tracking-wider shadow-md flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {isSaving ? <Loader2 size={15} className="animate-spin" /> : <ShieldCheck size={15} className="text-amber-400" />}
              <span>Save Certificate</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl text-xs font-bold cursor-pointer"
            >
              Skip (Optional)
            </button>
          </div>

          {existingCert && (
            <button
              type="button"
              onClick={handleClear}
              disabled={isSaving}
              className="w-full py-2 text-[11px] font-bold text-red-600 hover:text-red-700 flex items-center justify-center gap-1 cursor-pointer"
            >
              <Trash2 size={12} />
              <span>Remove Existing Certificate</span>
            </button>
          )}
        </form>
      </div>
    </div>
  );
};

export default NationalSkillCertModal;
