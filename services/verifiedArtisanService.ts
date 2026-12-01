import {
  ArtisanVideoAssessmentRecord,
  VerifiedArtisanBadge
} from '../types';
import {
  auth,
  db,
  doc,
  setDoc,
  collection,
  query,
  where,
  serverTimestamp,
  apiFetch,
  testConnection,
  handleFirestoreError,
  OperationType
} from '../lib/firebase';
import { getDocs } from 'firebase/firestore';

const BADGE_STORAGE_KEY = 'saarthi_verified_artisan_badge';
const HISTORY_STORAGE_KEY = 'saarthi_verified_artisan_history';

export function getCachedVerifiedArtisanBadge(): VerifiedArtisanBadge | null {
  try {
    const raw = localStorage.getItem(BADGE_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as VerifiedArtisanBadge) : null;
  } catch {
    return null;
  }
}

export function setCachedVerifiedArtisanBadge(badge: VerifiedArtisanBadge | null) {
  try {
    if (badge) {
      localStorage.setItem(BADGE_STORAGE_KEY, JSON.stringify(badge));
    } else {
      localStorage.removeItem(BADGE_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota
  }
}

export function getCachedAssessmentHistory(): ArtisanVideoAssessmentRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCachedAssessmentHistory(list: ArtisanVideoAssessmentRecord[]) {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(list.slice(0, 20)));
  } catch {
    // ignore storage quota
  }
}

/**
 * Persist assessment metadata (no raw video binaries) to Firestore when authenticated via Firebase Auth.
 */
export async function persistAssessmentMetadataToFirestore(
  assessment: ArtisanVideoAssessmentRecord
): Promise<boolean> {
  const currentUser = auth.currentUser;
  if (!currentUser) return false;

  const isConnected = await testConnection();
  if (!isConnected) return false;

  const docId = assessment.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `artisanVideoAssessments/${docId}`;

  try {
    const payload = {
      workerUid: currentUser.uid,
      workerName: String(assessment.workerName || 'Saarthi Artisan').slice(0, 120),
      tradeCategory: String(assessment.tradeCategory || 'General Trade').slice(0, 80),
      taskDemonstrated: String(assessment.taskDemonstrated || 'Practical Trade Demo').slice(0, 200),
      durationSeconds: Math.max(1, Math.min(180, Math.round(assessment.durationSeconds || 10))),
      videoSizeKb: Math.max(1, Math.min(25000, Math.round(assessment.videoSizeKb || 100))),
      overallScore: Math.max(0, Math.min(100, Math.round(assessment.overallScore || 0))),
      badgeTier: assessment.badgeTier,
      credentialId: String(assessment.credentialId || 'VA-TRAD-2026-0001').slice(0, 64),
      status: assessment.status,
      aiSummary: String(assessment.aiSummary || '').slice(0, 1000),
      observedTools: (assessment.observedTools || []).join(', ').slice(0, 400),
      safetyPassed: Boolean(assessment.safetyPassed),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    await setDoc(doc(db, 'artisanVideoAssessments', docId), payload);
    return true;
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.CREATE, path);
    } catch {
      return false;
    }
    return false;
  }
}

export async function fetchAssessmentsFromFirestore(): Promise<ArtisanVideoAssessmentRecord[]> {
  const currentUser = auth.currentUser;
  if (!currentUser) return [];

  const path = 'artisanVideoAssessments';
  try {
    const q = query(
      collection(db, path),
      where('workerUid', '==', currentUser.uid)
    );
    const snap = await getDocs(q);
    const items: ArtisanVideoAssessmentRecord[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as any;
      const createdAtIso =
        d.createdAt?.toDate?.()?.toISOString?.() ||
        (typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString());
      const updatedAtIso =
        d.updatedAt?.toDate?.()?.toISOString?.() ||
        (typeof d.updatedAt === 'string' ? d.updatedAt : createdAtIso);

      items.push({
        id: docSnap.id,
        workerUid: d.workerUid || currentUser.uid,
        workerName: d.workerName || 'Saarthi Artisan',
        tradeCategory: d.tradeCategory || 'General Trade',
        taskDemonstrated: d.taskDemonstrated || 'Practical Trade Demo',
        durationSeconds: Number(d.durationSeconds) || 10,
        videoSizeKb: Number(d.videoSizeKb) || 100,
        overallScore: Number(d.overallScore) || 0,
        technicalExecutionScore: Number(d.overallScore) || 0,
        toolHandlingScore: Number(d.overallScore) || 0,
        safetyComplianceScore: d.safetyPassed ? Math.max(70, Number(d.overallScore) || 70) : 45,
        communicationClarityScore: Number(d.overallScore) || 0,
        badgeTier: d.badgeTier || 'Verified Artisan',
        credentialId: d.credentialId || docSnap.id,
        status: d.status === 'awarded' ? 'awarded' : 'needs_retry',
        safetyPassed: Boolean(d.safetyPassed),
        observedTools: typeof d.observedTools === 'string' && d.observedTools.trim()
          ? d.observedTools.split(',').map((s: string) => s.trim()).filter(Boolean)
          : [],
        strengths: [],
        improvements: [],
        aiSummary: d.aiSummary || '',
        honestConfidence: 'Moderate',
        uncertaintyNotes: '',
        modelUsed: 'gemini-4-hydrogen',
        createdAt: createdAtIso,
        updatedAt: updatedAtIso
      });
    });
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.LIST, path);
    } catch {
      return [];
    }
    return [];
  }
}

export async function submitArtisanVideoAssessment(payload: {
  videoBase64?: string;
  videoMimeType?: string;
  keyframes: string[];
  tradeCategory: string;
  taskDemonstrated: string;
  durationSeconds: number;
  workerName: string;
  workerUid?: string;
  workerNotes?: string;
}): Promise<{
  assessment: ArtisanVideoAssessmentRecord;
  awardedBadge: VerifiedArtisanBadge | null;
  firestoreSynced: boolean;
}> {
  const resp = await apiFetch('/api/verified-artisan/assess-video', {
    method: 'POST',
    body: JSON.stringify(payload)
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.success || !data?.assessment) {
    throw new Error(data?.error || `Video assessment failed (HTTP ${resp.status}). Please retry.`);
  }

  const assessment = data.assessment as ArtisanVideoAssessmentRecord;
  const awardedBadge = (data.awardedBadge || null) as VerifiedArtisanBadge | null;

  if (awardedBadge) {
    setCachedVerifiedArtisanBadge(awardedBadge);
  }

  const currentHist = getCachedAssessmentHistory();
  saveCachedAssessmentHistory([assessment, ...currentHist.filter((h) => h.id !== assessment.id)]);

  const firestoreSynced = await persistAssessmentMetadataToFirestore(assessment);

  return {
    assessment,
    awardedBadge,
    firestoreSynced
  };
}

export async function loadArtisanAssessments(workerUid?: string): Promise<{
  assessments: ArtisanVideoAssessmentRecord[];
  activeBadge: VerifiedArtisanBadge | null;
}> {
  let backendAssessments: ArtisanVideoAssessmentRecord[] = [];
  let backendBadge: VerifiedArtisanBadge | null = null;

  try {
    const queryStr = workerUid ? `?workerUid=${encodeURIComponent(workerUid)}` : '';
    const resp = await apiFetch(`/api/verified-artisan/assessments${queryStr}`);
    if (resp.ok) {
      const data = await resp.json();
      if (Array.isArray(data?.assessments)) {
        backendAssessments = data.assessments;
      }
      if (data?.activeBadge) {
        backendBadge = data.activeBadge;
      }
    }
  } catch {
    // fallback to Firestore & local cache
  }

  const firestoreAssessments = await fetchAssessmentsFromFirestore();
  const cachedHistory = getCachedAssessmentHistory();

  const mergedMap = new Map<string, ArtisanVideoAssessmentRecord>();
  [...cachedHistory, ...firestoreAssessments, ...backendAssessments].forEach((item) => {
    if (item?.id) mergedMap.set(item.id, item);
  });

  const mergedList = Array.from(mergedMap.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );

  let activeBadge = backendBadge || getCachedVerifiedArtisanBadge();
  if (!activeBadge) {
    const awarded = mergedList.find((item) => item.status === 'awarded');
    if (awarded) {
      activeBadge = {
        credentialId: awarded.credentialId,
        workerUid: awarded.workerUid,
        workerName: awarded.workerName,
        tradeCategory: awarded.tradeCategory,
        taskDemonstrated: awarded.taskDemonstrated,
        badgeTier: awarded.badgeTier,
        overallScore: awarded.overallScore,
        safetyPassed: awarded.safetyPassed,
        observedTools: awarded.observedTools,
        strengths: awarded.strengths,
        aiSummary: awarded.aiSummary,
        durationSeconds: awarded.durationSeconds,
        awardedAt: awarded.createdAt,
        modelUsed: awarded.modelUsed
      };
    }
  }

  if (activeBadge) {
    setCachedVerifiedArtisanBadge(activeBadge);
  }
  if (mergedList.length > 0) {
    saveCachedAssessmentHistory(mergedList);
  }

  return {
    assessments: mergedList,
    activeBadge
  };
}
