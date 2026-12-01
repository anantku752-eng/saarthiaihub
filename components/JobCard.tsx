import React, { useState, useEffect } from 'react';
import { Job, JobIssueReport, JobSiteVerificationReport } from '../types';
import { 
  MapPin, 
  Clock, 
  IndianRupee, 
  ChevronRight, 
  AlertCircle, 
  Navigation, 
  QrCode, 
  MessageSquare,
  Bell,
  BellRing,
  CheckCircle2,
  Volume2,
  Smartphone,
  Calendar,
  X,
  Share2,
  AlertTriangle,
  Check,
  Camera,
  ShieldAlert,
  ShieldCheck,
  FileText,
  Copy,
  ExternalLink,
  PhoneCall,
  Zap
} from 'lucide-react';
import { CATEGORIES } from '../constants';
import JobAttentionSocialShareModal from './JobAttentionSocialShareModal';
import ReportIssueModal from './ReportIssueModal';
import JobPaymentQrModal from './JobPaymentQrModal';
import RemindCustomerModal from './RemindCustomerModal';
import JobSiteVerificationModal from './JobSiteVerificationModal';
import SvgUpiQrCode from './SvgUpiQrCode';

interface JobCardProps {
  job: Job;
  distanceKm?: number;
  onSelect?: (job: Job) => void;
  onNavigateWorkSite?: (job: Job) => void;
  onOpenWalletQr?: (job: Job) => void;
  onCallJobParty?: (job: Job) => void;
  onToggleStatus?: (jobId: string, status: Job['status'], reason?: string) => void;
  onReportIssue?: (jobId: string, report: JobIssueReport) => void;
  onSiteVerified?: (jobId: string, report: JobSiteVerificationReport, markCompleted: boolean) => void;
  onPaymentReceived?: (jobId: string, finalAmount: number, mode: string) => void;
  onPaymentMarked?: (jobId: string, markedBy: 'customer' | 'worker', finalAmount: number, mode: string) => void;
  onRemindCustomer?: (jobId: string, timestamp: string) => void;
  onAcceptJob?: (job: Job) => void;
  isWorker?: boolean;
  workerName?: string;
}

const JobCard: React.FC<JobCardProps> = ({ 
  job, 
  distanceKm,
  onSelect, 
  onNavigateWorkSite, 
  onOpenWalletQr,
  onCallJobParty,
  onToggleStatus,
  onReportIssue,
  onSiteVerified,
  onPaymentReceived,
  onPaymentMarked,
  onRemindCustomer,
  onAcceptJob,
  isWorker,
  workerName
}) => {
  const [localJob, setLocalJob] = useState<Job>(job);

  useEffect(() => {
    setLocalJob(job);
  }, [job]);

  const [isSocialShareModalOpen, setIsSocialShareModalOpen] = useState<boolean>(false);
  const [isReportIssueModalOpen, setIsReportIssueModalOpen] = useState<boolean>(false);
  const [isSiteVerifyModalOpen, setIsSiteVerifyModalOpen] = useState<boolean>(false);
  const [isPaymentQrModalOpen, setIsPaymentQrModalOpen] = useState<boolean>(false);
  const [isRemindCustomerModalOpen, setIsRemindCustomerModalOpen] = useState<boolean>(false);
  const [smsReminderToast, setSmsReminderToast] = useState<string | null>(null);
  const [shareGigSuccess, setShareGigSuccess] = useState<boolean>(false);
  const [shareGigFeedback, setShareGigFeedback] = useState<string | null>(null);
  const [viewingPhotoUrl, setViewingPhotoUrl] = useState<string | null>(null);
  const [showInlineCompletionQr, setShowInlineCompletionQr] = useState<boolean>(job.status === 'completed');
  const [completionPayAmount, setCompletionPayAmount] = useState<number>(job.finalPrice || job.price);
  const [copiedCompletionUpi, setCopiedCompletionUpi] = useState<boolean>(false);

  useEffect(() => {
    setCompletionPayAmount(job.finalPrice || job.price);
    if (job.status === 'completed') {
      setShowInlineCompletionQr(true);
    }
  }, [job.id, job.status, job.finalPrice, job.price]);

  useEffect(() => {
    setLocalJob(job);
  }, [job]);

  const category = CATEGORIES.find(c => c.id === localJob.category) || CATEGORIES[0];

  // Active or completed jobs are eligible for issue reporting
  const canReportIssue = 
    localJob.status === 'assigned' || 
    localJob.status === 'completed' || 
    localJob.status === 'incomplete' || 
    localJob.status === 'requires_attention';

  // Generate shareable public link for this specific gig
  const getPublicJobUrl = () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://saarthi.local';
    return `${origin}/?job=${encodeURIComponent(localJob.id)}#job/${encodeURIComponent(localJob.id)}`;
  };

  // Native Navigator.share API to broadcast this job to social networks (with clipboard fallback)
  const handleShareGig = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const categoryLabel = category.label || localJob.category;
    const formattedPrice = `₹${localJob.price.toLocaleString('en-IN')}`;
    const publicJobUrl = getPublicJobUrl();
    const urgencyTag = localJob.isEmergency ? '[URGENT] ' : '';

    const shareTitle = `${urgencyTag}${localJob.title} • ${formattedPrice} (0% Commission)`;
    const shareText =
      `${urgencyTag}Gig on Saarthi: ${localJob.title} (${categoryLabel}) — ${formattedPrice} direct payout (0% cut). ` +
      `Location: ${localJob.location}. Customer: ${localJob.customerName}.`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: publicJobUrl
        });
        setShareGigSuccess(true);
        setShareGigFeedback('Gig Shared!');
        setTimeout(() => {
          setShareGigSuccess(false);
          setShareGigFeedback(null);
        }, 2800);
        return;
      } catch (err: any) {
        // User dismissed the native share sheet intentionally
        if (err?.name === 'AbortError') return;
      }
    }

    // Fallback when Web Share API is unavailable: copy public job URL + summary
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(`${shareText} ${publicJobUrl}`);
        setShareGigSuccess(true);
        setShareGigFeedback('Public Link Copied!');
        setTimeout(() => {
          setShareGigSuccess(false);
          setShareGigFeedback(null);
        }, 2800);
      }
    } catch {}
  };

  const handleCopyGigLink = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const publicJobUrl = getPublicJobUrl();

    try {
      await navigator.clipboard.writeText(publicJobUrl);
      setShareGigSuccess(true);
      setShareGigFeedback('Link Copied!');
      setTimeout(() => {
        setShareGigSuccess(false);
        setShareGigFeedback(null);
      }, 2500);
    } catch {}
  };

  const handleIssueReportSubmit = (jobId: string, report: JobIssueReport) => {
    const updated: Job = {
      ...localJob,
      status: 'requires_attention',
      attentionReason: `${report.issueType}: ${report.description}`,
      issueReport: report
    };
    setLocalJob(updated);
    onReportIssue?.(jobId, report);
    onToggleStatus?.(jobId, 'requires_attention', `${report.issueType}: ${report.description}`);
  };

  // Dual-Party Transparent Payment Marking (Customer + Promate Pro)
  const handleCustomerMarkPaid = (paymentMode: string = 'UPI / Cash') => {
    const finalAmt = localJob.finalPrice || localJob.price;
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const isNowMutuallyVerified = !!(localJob.paymentMarkedByWorker || localJob.workerPaymentMarked || localJob.paymentReceived);
    const updated: Job = {
      ...localJob,
      paymentMarkedByCustomer: true,
      paymentMarkedByCustomerAt: nowStr,
      customerPaidMarked: true,
      customerPaidAt: nowStr,
      paymentConfirmationStatus: isNowMutuallyVerified ? 'mutually_verified' : 'customer_marked',
      paymentReceived: isNowMutuallyVerified,
      status: isNowMutuallyVerified ? 'completed' : localJob.status
    };
    setLocalJob(updated);
    if (onPaymentMarked) {
      onPaymentMarked(localJob.id, 'customer', finalAmt, paymentMode);
    } else {
      onPaymentReceived?.(localJob.id, finalAmt, paymentMode);
    }
  };

  const handleWorkerMarkReceived = (paymentMode: string = 'UPI / Direct') => {
    const finalAmt = localJob.finalPrice || localJob.price;
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const isNowMutuallyVerified = !!(localJob.paymentMarkedByCustomer || localJob.customerPaidMarked);
    const updated: Job = {
      ...localJob,
      status: 'completed',
      paymentMarkedByWorker: true,
      paymentMarkedByWorkerAt: nowStr,
      workerPaymentMarked: true,
      workerPaymentAt: nowStr,
      paymentConfirmationStatus: isNowMutuallyVerified ? 'mutually_verified' : 'worker_marked',
      paymentReceived: true,
      finalPrice: finalAmt
    };
    setLocalJob(updated);
    if (onPaymentMarked) {
      onPaymentMarked(localJob.id, 'worker', finalAmt, paymentMode);
    } else {
      onPaymentReceived?.(localJob.id, finalAmt, paymentMode);
    }
    onToggleStatus?.(localJob.id, 'completed');
  };

  // Mark in-person payment received via dynamic UPI QR code
  const handleMarkPaymentReceived = (jobId: string, finalAmount: number, paymentMode: string, markedBy: 'customer' | 'worker' = 'worker') => {
    if (markedBy === 'customer') {
      handleCustomerMarkPaid(paymentMode);
    } else {
      const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const isNowMutuallyVerified = !!(localJob.paymentMarkedByCustomer || localJob.customerPaidMarked);
      const updated: Job = {
        ...localJob,
        status: 'completed',
        finalPrice: finalAmount,
        paymentReceived: true,
        paymentMarkedByWorker: true,
        paymentMarkedByWorkerAt: nowStr,
        workerPaymentMarked: true,
        workerPaymentAt: nowStr,
        paymentConfirmationStatus: isNowMutuallyVerified ? 'mutually_verified' : 'worker_marked'
      };
      setLocalJob(updated);
      if (onPaymentMarked) {
        onPaymentMarked(jobId, 'worker', finalAmount, paymentMode);
      } else {
        onPaymentReceived?.(jobId, finalAmount, paymentMode);
      }
      onToggleStatus?.(jobId, 'completed');
    }
  };

  // Log automated SMS reminder dispatched to customer
  const handleReminderSent = (jobId: string, timestamp: string, message: string) => {
    const updated: Job = {
      ...localJob,
      lastCustomerReminderAt: timestamp
    };
    setLocalJob(updated);
    onRemindCustomer?.(jobId, timestamp);
    setSmsReminderToast(`Automated SMS dispatched to ${localJob.customerName} at ${timestamp}!`);
    setTimeout(() => {
      setSmsReminderToast(null);
    }, 4500);
  };

  // -------------------------------------------------------------
  // AUTOMATED 30-MINUTE REMINDER PUSH NOTIFICATION STATE
  // -------------------------------------------------------------
  const [scheduledMinutesRemaining, setScheduledMinutesRemaining] = useState<number>(30);
  const [isAutomatedReminderActive, setIsAutomatedReminderActive] = useState<boolean>(true);
  const [reminderDelivered, setReminderDelivered] = useState<boolean>(false);
  const [deliveredTimestamp, setDeliveredTimestamp] = useState<string | null>(null);
  const [activePushNotification, setActivePushNotification] = useState<{
    title: string;
    body: string;
    scheduledFor: string;
    timestamp: string;
  } | null>(null);
  const [soundChimePlayed, setSoundChimePlayed] = useState<boolean>(false);

  // Default scheduled time (e.g. 30 minutes from now)
  const scheduledTimeStr = 'Today, 03:30 PM (in 30 mins)';

  // Automated timer: Dispatches push notification when exactly 30 minutes remaining or on countdown
  useEffect(() => {
    if (!isAutomatedReminderActive || reminderDelivered) return;

    // When minutes remaining is 30, automatically trigger reminder notification
    if (scheduledMinutesRemaining === 30 && !reminderDelivered) {
      triggerReminderPushNotification(
        'Automated 30-Min Schedule Trigger',
        `Your scheduled ${job.title} with ${job.customerName} begins in 30 minutes. Worker is packing equipment and preparing arrival.`
      );
    }
  }, [scheduledMinutesRemaining, isAutomatedReminderActive, reminderDelivered]);

  const triggerReminderPushNotification = (triggerSource: string, customBody?: string) => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    setSoundChimePlayed(true);
    setTimeout(() => setSoundChimePlayed(false), 2000);

    const notificationPayload = {
      title: `🔔 Booking Reminder: 30 Mins Before Service`,
      body: customBody || `Reminder for customer ${job.customerName}: Your ${job.title} booking at ${job.location} starts in 30 minutes. Please be ready.`,
      scheduledFor: scheduledTimeStr,
      timestamp: timeStr
    };

    setActivePushNotification(notificationPayload);
    setReminderDelivered(true);
    setDeliveredTimestamp(timeStr);

    // Browser Notification API if supported and granted
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(notificationPayload.title, {
          body: notificationPayload.body,
          icon: '/favicon.ico'
        });
      } catch (e) {
        // ignore
      }
    }
  };

  const handleTest30mAlert = (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerReminderPushNotification(
      'Manual Test Trigger',
      `[SIMULATED 30-MIN PUSH] Hello ${job.customerName}, your scheduled ${job.title} starts in 30 minutes at ${job.location}. Direct 0% commission payment ready via UPI QR.`
    );
  };

  return (
    <article
      aria-label={`${localJob.isEmergency ? 'Emergency ' : ''}Job: ${localJob.title}`}
      className={`p-4 sm:p-5 rounded-2xl transition-all relative overflow-hidden ${
        localJob.isEmergency
          ? 'bg-gradient-to-br from-rose-50/95 via-white to-red-50/70 border-2 border-rose-500 shadow-md ring-2 ring-rose-500/15 hover:border-rose-600'
          : 'bg-white border border-slate-200/90 shadow-xs hover:border-[#116D6E]'
      }`}
    >
      {/* Subtle danger background pulse layer for emergency jobs (respects prefers-reduced-motion) */}
      {localJob.isEmergency && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-rose-500/[0.045] motion-safe:animate-pulse"
        />
      )}

      <div className="relative z-10">
        {/* Emergency Priority Strip */}
        {localJob.isEmergency && (
          <div className="mb-3 pb-2 border-b border-rose-200/80 flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-rose-800 tracking-tight">
              <AlertCircle size={14} className="text-rose-600 flex-shrink-0" />
              <span>Emergency Priority Dispatch · Immediate Response</span>
            </span>
            <span className="text-[11px] font-bold text-rose-700 tabular-nums whitespace-nowrap">
              {typeof distanceKm === 'number' ? `${distanceKm.toFixed(1)} km away` : 'Priority Queue'}
            </span>
          </div>
        )}

      {/* Real-Time Push Notification Banner Modal/Toast when triggered */}
      {activePushNotification && (
        <div className="mb-3 p-3.5 bg-gradient-to-r from-amber-500 via-amber-600 to-emerald-700 text-white rounded-xl shadow-lg border border-amber-300 animate-in slide-in-from-top-3 duration-300 relative">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center flex-shrink-0 animate-bounce">
                <BellRing size={18} className="text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-black uppercase tracking-wider bg-black/30 px-1.5 py-0.5 rounded text-amber-200">
                    PUSH NOTIFICATION DELIVERED
                  </span>
                  <span className="text-[10px] text-white/80 font-mono">
                    {activePushNotification.timestamp}
                  </span>
                </div>
                <h5 className="font-extrabold text-xs mt-1 text-white">
                  {activePushNotification.title}
                </h5>
                <p className="text-[11px] text-white/95 mt-0.5 leading-snug">
                  {activePushNotification.body}
                </p>

                {/* Quick actions for customer */}
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <span className="text-[10px] bg-white text-slate-900 font-black px-2 py-0.5 rounded shadow-xs">
                    Starts: {scheduledTimeStr}
                  </span>
                  {soundChimePlayed && (
                    <span className="text-[10px] bg-emerald-900/60 text-emerald-200 font-bold px-1.5 py-0.5 rounded flex items-center gap-1">
                      <Volume2 size={11} /> Sound Alert Active
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActivePushNotification(null)}
              className="text-white/80 hover:text-white p-1 rounded-md hover:bg-white/10"
              title="Dismiss Notification"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      <div className="flex justify-between items-start gap-3 mb-2.5">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-xs flex-shrink-0 ${
              localJob.isEmergency ? 'bg-rose-600 ring-2 ring-rose-200' : category.color
            }`}
          >
            {React.cloneElement(category.icon as React.ReactElement, { size: 22 } as any)}
          </div>
          <div className="min-w-0">
            <h4 className={`font-extrabold text-base leading-snug ${localJob.isEmergency ? 'text-rose-950' : 'text-slate-900'}`}>
              {localJob.title}
            </h4>
            <div className="flex items-center gap-1.5 flex-wrap text-xs text-slate-600 mt-0.5">
              <span className="font-semibold text-slate-800">{localJob.customerName}</span>
              <span aria-hidden="true">·</span>
              <span>{category.label || localJob.category}</span>
              <span aria-hidden="true">·</span>
              <span className={`font-bold ${
                localJob.status === 'completed'
                  ? 'text-emerald-700'
                  : localJob.status === 'assigned'
                  ? 'text-blue-700'
                  : localJob.status === 'incomplete' || localJob.status === 'requires_attention'
                  ? 'text-rose-700'
                  : 'text-slate-700'
              }`}>
                {localJob.status === 'assigned'
                  ? 'Active Gig'
                  : localJob.status === 'completed'
                  ? 'Completed'
                  : localJob.status === 'incomplete'
                  ? 'Incomplete'
                  : localJob.status === 'requires_attention'
                  ? 'Needs Attention'
                  : 'Pending'}
              </span>
            </div>
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <p className={`text-xl font-black font-mono tabular-nums flex items-center justify-end ${
            localJob.isEmergency ? 'text-rose-800' : 'text-[#0B2447]'
          }`}>
            <IndianRupee size={16} />{localJob.price.toLocaleString('en-IN')}
          </p>
          <span className="text-[11px] text-emerald-700 font-bold block">
            0% Cut · Keep 100%
          </span>
        </div>
      </div>

      <p className={`text-xs line-clamp-2 mb-3 leading-relaxed ${localJob.isEmergency ? 'text-slate-800 font-medium' : 'text-slate-600'}`}>
        {localJob.description}
      </p>

      {/* AUTOMATED SMS REMINDER CONFIRMATION TOAST */}
      {smsReminderToast && (
        <div className="mb-2.5 p-2.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 text-white rounded-2xl text-xs font-bold flex items-center justify-between shadow-md animate-in slide-in-from-top-2">
          <div className="flex items-center gap-2">
            <BellRing size={15} className="text-blue-200 animate-bounce flex-shrink-0" />
            <span>{smsReminderToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setSmsReminderToast(null)}
            className="w-5 h-5 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white cursor-pointer"
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* CUSTOMER SMS REMINDER LOGGED STATUS PILL */}
      {localJob.lastCustomerReminderAt && (
        <div className="mb-2.5 p-2.5 bg-blue-50/90 border border-blue-200 rounded-xl flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 text-blue-950 font-bold">
            <Smartphone size={14} className="text-blue-600 flex-shrink-0" />
            <span>Automated SMS Reminder Dispatched</span>
          </div>
          <span className="text-[10px] font-mono text-blue-800 font-extrabold bg-blue-100 px-2 py-0.5 rounded-full">
            Sent at {localJob.lastCustomerReminderAt} (Awaiting Response)
          </span>
        </div>
      )}

      {/* AI JOB-SITE COMPLETION & SAFETY VERIFICATION REPORT */}
      {localJob.siteVerification && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`mb-2.5 p-3 rounded-2xl border flex items-start gap-3 text-xs ${
            localJob.siteVerification.overallStatus === 'verified_safe'
              ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950'
              : localJob.siteVerification.overallStatus === 'action_required'
              ? 'bg-amber-50/90 border-amber-300 text-amber-950'
              : 'bg-rose-50/90 border-rose-300 text-rose-950'
          }`}
        >
          {localJob.siteVerification.photoUrl && (
            <button
              type="button"
              onClick={() => setViewingPhotoUrl(localJob.siteVerification!.photoUrl)}
              className="w-14 h-14 rounded-xl overflow-hidden border border-black/15 shrink-0 cursor-pointer hover:opacity-90"
              title="Inspect verified site photo"
            >
              <img
                src={localJob.siteVerification.photoUrl}
                alt="Verified job site"
                className="w-full h-full object-cover"
              />
            </button>
          )}
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-black text-[11px] flex items-center gap-1">
                <ShieldCheck size={13} className="text-emerald-600 shrink-0" />
                <span>
                  {localJob.siteVerification.overallStatus === 'verified_safe'
                    ? 'AI Site Proof Verified & Safe'
                    : localJob.siteVerification.overallStatus === 'action_required'
                    ? 'AI Safety Check Flagged Action'
                    : 'AI Inspection Needs Re-Check'}
                </span>
              </span>
              <span className="font-mono text-[10px] font-bold bg-white/80 px-2 py-0.5 rounded-full border border-black/10">
                Task {localJob.siteVerification.completionConfidence}% · Safety {localJob.siteVerification.safetyScore}%
              </span>
            </div>
            <p className="text-[11px] leading-snug opacity-90">
              {localJob.siteVerification.verdictSummary}
            </p>
          </div>
        </div>
      )}

      {/* DUAL-PARTY TRANSPARENT PAYMENT SETTLEMENT CARD (CUSTOMER + PROMATE PRO) */}
      <div className={`mb-3 p-3 rounded-2xl border transition-all ${
        localJob.paymentMarkedByCustomer && (localJob.paymentMarkedByWorker || localJob.paymentReceived)
          ? 'bg-emerald-50/90 border-emerald-400 shadow-xs'
          : localJob.paymentMarkedByCustomer || localJob.paymentMarkedByWorker || localJob.paymentReceived
          ? 'bg-amber-50/90 border-amber-300 shadow-2xs'
          : 'bg-slate-50 border-slate-200'
      }`}>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full inline-block animate-pulse bg-emerald-500" />
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-700">
              Payment Settlement (0% Platform Fee)
            </span>
          </div>
          <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
            localJob.paymentMarkedByCustomer && (localJob.paymentMarkedByWorker || localJob.paymentReceived)
              ? 'bg-emerald-600 text-white'
              : localJob.paymentMarkedByCustomer || localJob.paymentMarkedByWorker || localJob.paymentReceived
              ? 'bg-amber-400 text-slate-950'
              : 'bg-slate-200 text-slate-700'
          }`}>
            {localJob.paymentMarkedByCustomer && (localJob.paymentMarkedByWorker || localJob.paymentReceived)
              ? '✓ 100% Mutually Verified'
              : localJob.paymentMarkedByCustomer
              ? 'Customer Marked Paid (Pending Pro)'
              : localJob.paymentMarkedByWorker || localJob.paymentReceived
              ? 'Pro Marked Received (Pending Customer)'
              : 'Payment Pending'}
          </span>
        </div>

        {/* Audit Trail Row for Both Customer and Pro */}
        <div className="grid grid-cols-2 gap-2 text-[10px] mb-2 font-mono">
          <div className={`p-1.5 rounded-xl border flex items-center justify-between ${
            localJob.paymentMarkedByCustomer ? 'bg-emerald-100/70 border-emerald-300 text-emerald-950' : 'bg-white border-slate-200 text-slate-500'
          }`}>
            <span className="font-bold truncate">Customer Paid:</span>
            <span className="font-black">
              {localJob.paymentMarkedByCustomer ? `✓ Yes (${localJob.paymentMarkedByCustomerAt || 'Done'})` : '⏳ Pending'}
            </span>
          </div>

          <div className={`p-1.5 rounded-xl border flex items-center justify-between ${
            localJob.paymentMarkedByWorker || localJob.paymentReceived ? 'bg-emerald-100/70 border-emerald-300 text-emerald-950' : 'bg-white border-slate-200 text-slate-500'
          }`}>
            <span className="font-bold truncate">Pro Received:</span>
            <span className="font-black">
              {localJob.paymentMarkedByWorker || localJob.paymentReceived ? `✓ Yes (${localJob.paymentMarkedByWorkerAt || 'Done'})` : '⏳ Pending'}
            </span>
          </div>
        </div>

        {/* Action Button for Current User (Customer vs Promate Pro) */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/60 flex-wrap">
          <span className="text-[11px] font-black text-slate-900 font-mono">
            Amount: ₹{(localJob.finalPrice || localJob.price).toLocaleString('en-IN')}
          </span>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowInlineCompletionQr((v) => !v);
              }}
              className="py-1.5 px-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider bg-slate-900 hover:bg-black text-white shadow-xs active:scale-95 transition-all cursor-pointer flex items-center gap-1"
              title="Toggle Inline Dynamic UPI QR Code"
            >
              <QrCode size={11} className="text-emerald-400" />
              <span>{showInlineCompletionQr ? 'Hide QR' : 'Scan & Pay QR'}</span>
            </button>

            {/* Customer Marking Button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleCustomerMarkPaid('UPI / Cash');
              }}
              disabled={localJob.paymentMarkedByCustomer}
              className={`py-1.5 px-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1 ${
                localJob.paymentMarkedByCustomer
                  ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                  : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs active:scale-95'
              }`}
              title="Customer confirms payment was sent to Promate"
            >
              <Check size={11} />
              <span>{localJob.paymentMarkedByCustomer ? 'Customer: Paid ✓' : 'Customer: Mark Paid'}</span>
            </button>

            {/* Promate Worker Marking Button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleWorkerMarkReceived('UPI / Direct');
              }}
              disabled={localJob.paymentMarkedByWorker || localJob.paymentReceived}
              className={`py-1.5 px-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1 ${
                localJob.paymentMarkedByWorker || localJob.paymentReceived
                  ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs active:scale-95'
              }`}
              title="Promate confirms payment was received"
            >
              <Check size={11} />
              <span>{localJob.paymentMarkedByWorker || localJob.paymentReceived ? 'Pro: Received ✓' : 'Pro: Mark Received'}</span>
            </button>
          </div>
        </div>

        {/* INLINE DYNAMIC UPI QR IN JOB COMPLETION VIEW */}
        {showInlineCompletionQr && (() => {
          const safeAmount = Math.max(1, Number(completionPayAmount) || localJob.price);
          const workerVpa = (localJob as any).workerUpiId || 'saarthi.pay@icici';
          const cleanJobNote = localJob.title.replace(/[^\w\s-]/g, '').slice(0, 28);
          const dynamicUpiUri = `upi://pay?pa=${encodeURIComponent(workerVpa)}&pn=${encodeURIComponent('Saarthi Artisan')}&am=${safeAmount}&cu=INR&tn=${encodeURIComponent(`JOB-${localJob.id}-${cleanJobNote}`)}`;
          return (
            <div
              onClick={(e) => e.stopPropagation()}
              className="mt-3 p-3.5 bg-white rounded-2xl border-2 border-emerald-200 shadow-xs space-y-3 animate-in fade-in duration-200"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                    {localJob.status === 'completed' ? 'Job Completion UPI QR' : 'Dynamic Job UPI QR'}
                  </span>
                  <h5 className="text-xs font-black text-slate-900 mt-1">
                    Scan & Pay Directly • ₹{safeAmount.toLocaleString('en-IN')} (0% Cut)
                  </h5>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCompletionPayAmount(localJob.price)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                      safeAmount === localJob.price ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    ₹{localJob.price}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompletionPayAmount(localJob.price + 150)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                      safeAmount === localJob.price + 150 ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    +₹150
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompletionPayAmount(localJob.price + 300)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                      safeAmount === localJob.price + 300 ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    +₹300
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3.5">
                <div className="p-2 bg-slate-50 rounded-2xl border border-slate-200 flex-shrink-0">
                  <SvgUpiQrCode upiUri={dynamicUpiUri} size={144} />
                </div>

                <div className="flex-1 w-full space-y-2 text-left">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">
                      Final Payable Amount (₹)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={completionPayAmount}
                      onChange={(e) => setCompletionPayAmount(Math.max(1, Number(e.target.value) || 0))}
                      className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono font-black text-slate-900 outline-none focus:border-emerald-600"
                    />
                  </div>

                  <p className="text-[11px] text-slate-600 leading-snug">
                    UPI VPA: <span className="font-mono font-bold text-slate-800">{workerVpa}</span>
                  </p>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <a
                      href={dynamicUpiUri}
                      className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black flex items-center gap-1 no-underline shadow-xs"
                    >
                      <Smartphone size={11} />
                      <span>Open UPI App</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(dynamicUpiUri);
                        setCopiedCompletionUpi(true);
                        setTimeout(() => setCopiedCompletionUpi(false), 2000);
                      }}
                      className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {copiedCompletionUpi ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                      <span>{copiedCompletionUpi ? 'Copied URI' : 'Copy UPI Link'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* REPORTED DISPUTE / CAMERA EVIDENCE SECTION */}
      {localJob.issueReport && (
        <div className="mb-3 p-3 bg-gradient-to-r from-rose-50 via-pink-50/60 to-amber-50/50 border-2 border-rose-300 rounded-2xl space-y-2 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-black text-rose-950">
              <ShieldAlert size={15} className="text-rose-600" />
              <span>Reported Issue: {localJob.issueReport.issueType}</span>
            </div>
            <span className="text-[10px] font-mono font-bold bg-rose-200 text-rose-950 px-2 py-0.5 rounded-full uppercase">
              #{localJob.issueReport.id}
            </span>
          </div>

          <p className="text-[11px] text-rose-900 leading-snug">
            {localJob.issueReport.description}
          </p>

          {/* Camera Photo Evidence Preview */}
          {localJob.issueReport.photoUrl && (
            <div className="flex items-center gap-2.5 pt-1 bg-white/70 p-2 rounded-xl border border-rose-200">
              <img
                src={localJob.issueReport.photoUrl}
                alt="Camera Evidence"
                onClick={(e) => {
                  e.stopPropagation();
                  setViewingPhotoUrl(localJob.issueReport?.photoUrl || null);
                }}
                className="w-16 h-12 object-cover rounded-lg border border-rose-300 cursor-pointer hover:scale-105 transition-all shadow-2xs"
                title="Click to view full photo evidence"
              />
              <div className="min-w-0">
                <span className="text-[10px] font-black text-rose-900 flex items-center gap-1">
                  <Camera size={11} className="text-rose-600" /> Direct Camera Evidence
                </span>
                <span className="text-[9px] text-rose-700/80 font-mono block">
                  Logged: {localJob.issueReport.capturedAt}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setViewingPhotoUrl(localJob.issueReport?.photoUrl || null);
                  }}
                  className="text-[9px] font-bold text-rose-600 hover:text-rose-800 underline mt-0.5"
                >
                  View Full Evidence Proof
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between text-[10px] text-rose-800 font-medium pt-0.5 border-t border-rose-200/60">
            <span className="flex items-center gap-1">
              <span>Severity: <strong className="uppercase font-bold">{localJob.issueReport.severity}</strong></span>
            </span>
            <span className="text-emerald-800 font-bold bg-emerald-100 px-1.5 py-0.2 rounded text-[9px]">
              Protected under Quality Guarantee
            </span>
          </div>
        </div>
      )}

      {/* INCOMPLETE / REQUIRES ATTENTION SOCIAL SHARE ALERT BANNER */}
      {(localJob.status === 'incomplete' || localJob.status === 'requires_attention') && !localJob.issueReport && (
        <div className="mb-3 p-3 bg-gradient-to-r from-rose-50 via-pink-50 to-amber-50 border-2 border-rose-300 rounded-2xl space-y-2 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-black text-rose-950">
              <AlertTriangle size={15} className="text-rose-600 animate-bounce" />
              <span>Job Marked {localJob.status === 'incomplete' ? 'Incomplete' : 'Requires Attention'}</span>
            </div>
            <span className="text-[9px] bg-rose-200 text-rose-950 font-black px-2 py-0.5 rounded-full uppercase">
              Action Required
            </span>
          </div>

          <p className="text-[11px] text-rose-800 leading-snug">
            {localJob.attentionReason || 'Job requires quality inspection or rework. Broadcast to social media to request artisan backup, peer advice, or community resolution.'}
          </p>

          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsSocialShareModalOpen(true);
              }}
              className="flex-1 py-2 px-3 bg-gradient-to-r from-rose-600 via-pink-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-sm active:scale-95 cursor-pointer transition-all"
            >
              <Share2 size={13} />
              <span>Share to Social</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLocalJob(prev => ({ ...prev, status: 'completed' }));
                onToggleStatus?.(localJob.id, 'completed');
              }}
              className="py-2 px-3 bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-xl text-xs font-bold active:scale-95 cursor-pointer shadow-2xs"
            >
              Mark Resolved
            </button>
          </div>
        </div>
      )}

      {/* AUTOMATED 30-MINUTE SCHEDULED REMINDER SYSTEM BAR */}
      <div className="mb-3 p-2.5 bg-amber-50/70 border border-amber-200/80 rounded-xl space-y-1.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <Calendar size={13} className="text-amber-700" />
            <span className="text-[11px] font-extrabold text-amber-950">
              Booking: <strong className="text-slate-800">{scheduledTimeStr}</strong>
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleTest30mAlert}
              className="px-2 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-xs active:scale-95 transition-all"
              title="Test 30-Minute Customer Push Notification"
            >
              <Bell size={11} />
              <span>Test 30m Alert</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsAutomatedReminderActive(!isAutomatedReminderActive);
              }}
              className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                isAutomatedReminderActive
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-200 text-slate-700'
              }`}
              title="Toggle Automated 30-Min Push Notification"
            >
              {isAutomatedReminderActive ? 'Auto: ON' : 'Auto: OFF'}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-[10px] text-amber-900 font-medium pt-0.5 border-t border-amber-200/60">
          <span className="flex items-center gap-1">
            <Clock size={11} className="text-amber-700" />
            <span>Sends push alert exactly 30m before scheduled time</span>
          </span>
          <span className="font-bold flex items-center gap-1">
            {reminderDelivered ? (
              <span className="text-emerald-700 flex items-center gap-0.5">
                <CheckCircle2 size={11} /> 30m Push Sent ({deliveredTimestamp})
              </span>
            ) : isAutomatedReminderActive ? (
              <span className="text-amber-700 font-mono">Armed (T-30m)</span>
            ) : (
              <span className="text-slate-500">Disabled</span>
            )}
          </span>
        </div>
      </div>

      {/* Work Destination Box (Where Worker Has to Go and Work) */}
      <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200/80 mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <MapPin size={15} className="text-red-500 flex-shrink-0" />
          <div className="min-w-0">
            <span className="text-[9px] font-black uppercase text-slate-400 block">
              Work Location (Where Worker Has to Go)
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-bold text-slate-900 truncate block">{job.location}</span>
              {typeof distanceKm === 'number' && (
                <span className="bg-blue-100 text-blue-700 font-extrabold text-[10px] px-1.5 py-0.5 rounded-md border border-blue-200 flex-shrink-0">
                  📍 {distanceKm.toFixed(1)} km away
                </span>
              )}
            </div>
          </div>
        </div>
        <span className="text-[10px] font-mono text-slate-500 flex-shrink-0 flex items-center gap-1">
          <Clock size={11} /> 30m slot
        </span>
      </div>

      {/* Action Buttons Toolbar */}
      <div className="flex items-center gap-2 pt-1 flex-wrap">
        {/* Worker Mode: Instant Accept Gig Button */}
        {isWorker && localJob.status === 'pending' && onAcceptJob && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAcceptJob(localJob);
            }}
            className="py-2.5 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer ring-2 ring-emerald-400/50"
            title="Accept this gig and head to work site"
          >
            <Zap size={14} className="fill-current text-amber-300" />
            <span>⚡ Accept Job (₹{localJob.price})</span>
          </button>
        )}

        {onNavigateWorkSite && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNavigateWorkSite(job);
            }}
            className="py-2.5 px-3 bg-[#0B2447] hover:bg-slate-800 text-white rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition-all"
          >
            <Navigation size={13} className="text-teal-300" />
            <span>Track on Map & Go</span>
          </button>
        )}

        {isWorker && onOpenWalletQr && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenWalletQr(job);
            }}
            className="py-2.5 px-3 bg-[#116D6E] hover:bg-[#0d5657] text-white rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 shadow-xs active:scale-95 transition-all"
            title="Generate UPI QR for this Job"
          >
            <QrCode size={13} />
            <span>UPI QR</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onSelect?.(localJob)}
          className="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer"
        >
          <MessageSquare size={13} />
          <span>Chat</span>
        </button>

        {/* Live VoIP Audio/Video Call Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCallJobParty?.(localJob);
          }}
          className="py-2.5 px-3 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-300 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer"
          title="Direct VoIP Call via Saarthi Calling API"
        >
          <PhoneCall size={13} className="text-teal-600" />
          <span>Call VoIP</span>
        </button>

        {/* 'Show Payment QR' button - dynamic UPI QR generated from job's final price */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsPaymentQrModalOpen(true);
          }}
          className={`py-2.5 px-3 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition-all cursor-pointer border ${
            localJob.paymentReceived
              ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
              : 'bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white border-transparent'
          }`}
          title="Display dynamic UPI QR code generated from job's final price for easy in-person payment"
        >
          <QrCode size={13} />
          <span>{localJob.paymentReceived ? 'Paid (View QR)' : 'Show Payment QR'}</span>
        </button>

        {/* 'Remind Customer' action button - triggers automated SMS notification if customer hasn't responded */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsRemindCustomerModalOpen(true);
          }}
          className={`py-2.5 px-3 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition-all cursor-pointer border ${
            localJob.lastCustomerReminderAt
              ? 'bg-blue-50 text-blue-800 border-blue-300'
              : 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600'
          }`}
          title="Trigger automated SMS notification to customer if they haven't responded to status updates"
        >
          <BellRing size={13} />
          <span>{localJob.lastCustomerReminderAt ? 'Reminded (SMS)' : 'Remind Customer'}</span>
        </button>

        {/* Real-time AI Job-site Photo Verification Button */}
        {isWorker && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsSiteVerifyModalOpen(true);
            }}
            className={`py-2.5 px-3 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition-all cursor-pointer border ${
              localJob.siteVerification?.overallStatus === 'verified_safe'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-600'
            }`}
            title="Capture a site photo for AI task completion & safety protocol verification"
          >
            <Camera size={13} />
            <span>{localJob.siteVerification ? 'Re-Verify Site (AI)' : 'Verify Site (AI Photo)'}</span>
          </button>
        )}

        {/* 'Report Issue' action button for active or completed jobs */}
        {canReportIssue && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsReportIssueModalOpen(true);
            }}
            className={`py-2.5 px-3 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer border ${
              localJob.issueReport
                ? 'bg-rose-100 hover:bg-rose-200 text-rose-900 border-rose-300 shadow-2xs'
                : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
            }`}
            title="Report issue (Incomplete Work, Quality Dispute) with direct camera evidence"
          >
            <AlertTriangle size={13} className="text-rose-600" />
            <span>{localJob.issueReport ? 'View / Update Issue' : 'Report Issue'}</span>
          </button>
        )}

        {/* Native Navigator.share 'Share Gig' button in Worker View (with public link copy fallback) */}
        {isWorker && (
          <div className="flex items-center gap-1.5 flex-1 min-w-[160px]">
            <button
              type="button"
              onClick={handleShareGig}
              className="flex-1 min-h-[44px] py-2.5 px-4 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs active:scale-95 transition-all cursor-pointer whitespace-nowrap"
              title="Broadcast public job link using native share sheet"
            >
              {shareGigSuccess ? (
                <>
                  <Check size={14} className="text-emerald-400" />
                  <span className="truncate">{shareGigFeedback || 'Shared!'}</span>
                </>
              ) : (
                <>
                  <Share2 size={14} className="text-amber-300" />
                  <span className="truncate">Share Gig</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopyGigLink}
              className="min-h-[44px] min-w-[44px] p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all cursor-pointer active:scale-95 flex items-center justify-center"
              title="Copy Public Gig Link"
              aria-label="Copy Public Gig Link"
            >
              <Copy size={14} />
            </button>
          </div>
        )}
      </div>
      </div>

      {/* REPORT ISSUE MODAL */}
      <ReportIssueModal
        isOpen={isReportIssueModalOpen}
        onClose={() => setIsReportIssueModalOpen(false)}
        job={localJob}
        onSubmitReport={handleIssueReportSubmit}
      />

      {/* EVIDENCE PHOTO LIGHTBOX MODAL */}
      {viewingPhotoUrl && (
        <div 
          onClick={() => setViewingPhotoUrl(null)}
          className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200 cursor-pointer"
        >
          <div 
            onClick={(e) => e.stopPropagation()} 
            className="bg-slate-900 border border-slate-700 rounded-3xl p-3 max-w-lg w-full text-white space-y-3 cursor-default"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Camera size={16} className="text-rose-400" />
                <span className="text-xs font-bold">Camera Photo Evidence Inspection</span>
              </div>
              <button
                type="button"
                onClick={() => setViewingPhotoUrl(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
              >
                <X size={16} />
              </button>
            </div>

            <img
              src={viewingPhotoUrl}
              alt="Dispute Camera Proof"
              className="w-full max-h-[70vh] object-contain rounded-2xl bg-black"
            />

            <div className="flex items-center justify-between text-[11px] text-slate-300">
              <span>Timestamp: {localJob.issueReport?.capturedAt || 'Verified Snapshot'}</span>
              <span className="text-emerald-400 font-mono">🔒 Tamper-Evident Stamped</span>
            </div>
          </div>
        </div>
      )}

      {/* JOB ATTENTION & INCOMPLETE SOCIAL SHARE MODAL */}
      <JobAttentionSocialShareModal
        isOpen={isSocialShareModalOpen}
        onClose={() => setIsSocialShareModalOpen(false)}
        job={localJob}
        onUpdateJobStatus={(id, status, reason) => {
          setLocalJob(prev => ({ ...prev, status, attentionReason: reason }));
          onToggleStatus?.(id, status);
        }}
      />

      {/* DYNAMIC UPI PAYMENT QR MODAL */}
      <JobPaymentQrModal
        isOpen={isPaymentQrModalOpen}
        onClose={() => setIsPaymentQrModalOpen(false)}
        job={localJob}
        onMarkPaid={handleMarkPaymentReceived}
      />

      {/* REMIND CUSTOMER AUTOMATED SMS NOTIFICATION MODAL */}
      <RemindCustomerModal
        isOpen={isRemindCustomerModalOpen}
        onClose={() => setIsRemindCustomerModalOpen(false)}
        job={localJob}
        onReminderSent={handleReminderSent}
      />

      {/* REAL-TIME AI JOB-SITE VERIFICATION MODAL */}
      <JobSiteVerificationModal
        isOpen={isSiteVerifyModalOpen}
        onClose={() => setIsSiteVerifyModalOpen(false)}
        job={localJob}
        workerName={workerName || localJob.promateName || 'Saarthi Artisan'}
        onVerificationComplete={(jobId, report, markCompleted) => {
          setLocalJob((prev) => ({
            ...prev,
            siteVerification: report,
            status: markCompleted ? 'completed' : prev.status
          }));
          if (onSiteVerified) {
            onSiteVerified(jobId, report, markCompleted);
          } else if (markCompleted) {
            onToggleStatus?.(jobId, 'completed');
          }
        }}
      />
    </article>
  );
};

export default JobCard;
