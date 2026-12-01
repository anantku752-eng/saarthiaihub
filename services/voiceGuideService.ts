import {
  getAppTranslations,
  getLanguageConfig,
  getLanguageSpokenAnnouncement
} from './localizationService';

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

export function stopVoiceGuide(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore speech cancellation errors
  }
}

function selectBestVoice(bcp47: string): SpeechSynthesisVoice | null {
  if (!isSpeechSynthesisSupported()) return null;
  try {
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;
    const norm = bcp47.toLowerCase();
    const prefix = norm.split('-')[0];
    return (
      voices.find((v) => v.lang.toLowerCase() === norm) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(prefix + '-')) ||
      voices.find((v) => v.lang.toLowerCase() === prefix) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en-')) ||
      voices[0] ||
      null
    );
  } catch {
    return null;
  }
}

export function speakWithVoiceGuide(
  text: string,
  bcp47: string,
  opts?: { rate?: number; pitch?: number }
): boolean {
  if (!isSpeechSynthesisSupported() || !text.trim()) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = bcp47 || 'en-IN';
    utterance.rate = opts?.rate ?? 1;
    utterance.pitch = opts?.pitch ?? 1;

    const matchedVoice = selectBestVoice(utterance.lang);
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function announceLanguageOption(
  langId: string,
  opts?: { isPreview?: boolean; activeSection?: string }
): boolean {
  const cfg = getLanguageConfig(langId);
  const tr = getAppTranslations(cfg.id);
  const sectionText = opts?.activeSection
    ? ` ${opts.activeSection}.`
    : ` ${tr.home}, ${tr.mapRadar}, ${tr.kalaaBazaar}, ${tr.bookings}.`;

  const spokenText = opts?.isPreview
    ? `${cfg.native} — ${cfg.label}`
    : `${getLanguageSpokenAnnouncement(cfg.id)}${sectionText}`;

  return speakWithVoiceGuide(spokenText, cfg.bcp47);
}

export function announceVoiceGuideToggle(enabled: boolean, currentLanguage: string): boolean {
  const cfg = getLanguageConfig(currentLanguage);
  const tr = getAppTranslations(cfg.id);
  if (!enabled) {
    stopVoiceGuide();
    return false;
  }
  const text = `${tr.voiceGuideOn}. ${cfg.native}. ${tr.aiVoiceGuideDesc}.`;
  return speakWithVoiceGuide(text, cfg.bcp47);
}

export function announceDashboardOption(optionText: string, currentLanguage: string): boolean {
  const cfg = getLanguageConfig(currentLanguage);
  if (!optionText.trim()) return false;
  return speakWithVoiceGuide(optionText, cfg.bcp47);
}

export interface NearbyJobVoiceItem {
  id: string;
  title: string;
  location: string;
  price: number;
  distanceKm: number;
  isEmergency?: boolean;
}

export function buildNearbyJobsVoiceScript(params: {
  areaLabel: string;
  within5KmTop3: NearbyJobVoiceItem[];
  nearestPrimaryJob: NearbyJobVoiceItem | null;
}): string {
  const { areaLabel, within5KmTop3, nearestPrimaryJob } = params;
  if (within5KmTop3.length > 0) {
    const primary = within5KmTop3[0];
    const itemsText = within5KmTop3
      .map(
        (item, idx) =>
          `Option ${idx + 1}: ${item.title} at ${item.location}, ${item.distanceKm.toFixed(1)} kilometers away, payout ${item.price} rupees${item.isEmergency ? ', urgent emergency' : ''}`
      )
      .join('. ');
    return `Near ${areaLabel}, found ${within5KmTop3.length} closest job${within5KmTop3.length > 1 ? 's' : ''} within 5 kilometers. Primary nearest task is ${primary.title} at ${primary.distanceKm.toFixed(1)} kilometers for ${primary.price} rupees. ${itemsText}.`;
  }

  if (nearestPrimaryJob) {
    return `No jobs are strictly inside 5 kilometers of ${areaLabel}, but the nearest available primary task is ${nearestPrimaryJob.title} at ${nearestPrimaryJob.location}, ${nearestPrimaryJob.distanceKm.toFixed(1)} kilometers away for ${nearestPrimaryJob.price} rupees.`;
  }

  return `Checking live GPS radar near ${areaLabel}. Post a new service request or refresh GPS to discover newly arriving tasks.`;
}

export function announceNearbyJobsViaVoiceService(
  params: {
    areaLabel: string;
    within5KmTop3: NearbyJobVoiceItem[];
    nearestPrimaryJob: NearbyJobVoiceItem | null;
  },
  currentLanguage: string
): { spokenScript: string; didSpeak: boolean } {
  const cfg = getLanguageConfig(currentLanguage);
  const spokenScript = buildNearbyJobsVoiceScript(params);
  const didSpeak = speakWithVoiceGuide(spokenScript, cfg.bcp47, { rate: 1, pitch: 1 });
  return { spokenScript, didSpeak };
}
