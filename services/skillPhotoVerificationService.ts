import { ExifMetadata, GeotagProvenance, PhotoAuthenticityReport } from '../types';
import { processPhotoWithGeotag, resolveLiveGeotag } from './geotagService';

export type CameraPermissionStatus = 'prompt' | 'granted' | 'denied' | 'unsupported';

export interface WorkerPhotoAnalysisPayload {
  imageBase64: string;
  cleanImageBase64?: string;
  mimeType?: string;
  captureSource: 'live_camera' | 'file_upload';
  claimedCategory: string;
  claimedSpecialisation?: string;
  description?: string;
  workerName?: string;
  geotag: GeotagProvenance;
  exifMetadata?: ExifMetadata;
}

export interface WorkerPhotoAnalysisResponse {
  success: boolean;
  data: {
    isSafeAndVerified: boolean;
    detectedCategory: string;
    skillTitle: string;
    possibleSpecialisations?: string[];
    visibleEvidenceSummary: string;
    visibleTools: string[];
    visibleMaterials: string[];
    standardsMet: string[];
    evidenceConfidence: 'Low' | 'Moderate' | 'High';
    proficiencyScore: number;
    qualityGrade: 'A+' | 'A' | 'B+' | 'REJECTED';
    isRelevantToClaimedSkill: boolean;
    missingEvidence?: string[];
    uncertaintyNotes?: string;
    recommendedNextStep?: string;
    suggestedProfileSkills?: string[];
    suggestedAboutMe?: string;
  };
  authenticityReport: PhotoAuthenticityReport;
}

/**
 * Checks browser camera permission state if Permissions API is available.
 */
export async function checkCameraPermission(): Promise<CameraPermissionStatus> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return 'unsupported';
  }
  try {
    if (navigator.permissions?.query) {
      const status = await navigator.permissions.query({ name: 'camera' as PermissionName });
      if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') {
        return status.state;
      }
    }
  } catch {
    // Permissions API for 'camera' isn't supported in all browsers (e.g. Safari/Firefox)
  }
  return 'prompt';
}

/**
 * Requests rear/environment camera access (falling back to any available camera)
 * and warms up live GPS coordinates so the captured frame is immediately geotaggable.
 */
export async function requestCameraAndGpsAccess(): Promise<{
  stream: MediaStream;
  geotag: GeotagProvenance;
}> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera hardware API is not available in this browser.');
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1920 },
        height: { ideal: 1080 }
      },
      audio: false
    });
  } catch {
    // Fallback to default camera if rear camera constraint fails (e.g. desktop webcam)
    stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: false
    });
  }

  const geotag = await resolveLiveGeotag({ captureSource: 'live_camera' });
  return { stream, geotag };
}

/**
 * Captures a full-resolution frame from an active <video> element, attaches a live GPS geotag
 * strip + EXIF metadata, and produces both a stamped display image and clean forensic JPEG.
 */
export async function captureGeotaggedPhotoFromVideo(
  videoEl: HTMLVideoElement,
  options: {
    workerName?: string;
    tradeCategory: string;
    customSiteName?: string;
    overrideLat?: number;
    overrideLng?: number;
  }
) {
  const width = videoEl.videoWidth || 1280;
  const height = videoEl.videoHeight || 720;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas for camera capture.');
  }

  ctx.drawImage(videoEl, 0, 0, width, height);
  const rawDataUrl = canvas.toDataURL('image/jpeg', 0.92);

  return processPhotoWithGeotag({
    rawDataUrl,
    captureSource: 'live_camera',
    workerName: options.workerName,
    tradeCategory: options.tradeCategory,
    customSiteName: options.customSiteName,
    overrideLat: options.overrideLat,
    overrideLng: options.overrideLng
  });
}

/**
 * Service layer: Sends a worker's geotagged photo (from live camera or upload) to the backend
 * Gemini multimodal API to detect whether it is an authentic on-site trade photo
 * (checking specific tools, workplace settings, and EXIF/GPS geotag) or AI-generated / web-sourced.
 */
export async function analyzeWorkerSkillPhoto(
  payload: WorkerPhotoAnalysisPayload
): Promise<WorkerPhotoAnalysisResponse> {
  const res = await fetch('/api/skills/verify-photo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.success) {
    throw new Error(
      json?.message || json?.error || 'Gemini photo authenticity & skill verification failed.'
    );
  }
  return json as WorkerPhotoAnalysisResponse;
}

export const skillPhotoVerificationService = {
  checkCameraPermission,
  requestCameraAndGpsAccess,
  captureGeotaggedPhotoFromVideo,
  analyzeWorkerSkillPhoto
};
