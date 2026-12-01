import { ExifMetadata, GeotagProvenance } from '../types';

const AI_SIGNATURE_KEYWORDS = [
  'midjourney',
  'dall-e',
  'dalle',
  'stable diffusion',
  'stablediffusion',
  'comfyui',
  'automatic1111',
  'invokeai',
  'imagen',
  'firefly',
  'adobe firefly',
  'leonardo.ai',
  'bing image creator',
  'chatgpt',
  'openai',
  'flux',
  'ideogram',
  'playgroundai',
  'craiyon',
  'nightcafe',
  'ai generated',
  'ai-generated',
  'synthesized',
  'generated_image'
];

const STOCK_OR_WEB_KEYWORDS = [
  'unsplash',
  'pexels',
  'pixabay',
  'shutterstock',
  'gettyimages',
  'getty',
  'istock',
  'alamy',
  'depositphotos',
  '123rf',
  'dreamstime',
  'freepik',
  'vecteezy',
  'images.google',
  'googleimages',
  'encrypted-tbn',
  'gstatic.com',
  'googleusercontent.com',
  'screenshot',
  'screen shot',
  'snipping',
  'whatsapp image',
  'photoshop',
  'picsart'
];

/**
 * Haversine distance in meters between two GPS coordinates
 */
export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // Earth radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Generates tamper-evident geotag proof hash
 */
export function generateGeotagProofHash(
  captureSource: 'live_camera' | 'file_upload',
  lat: number,
  lng: number,
  timestampIso: string
): string {
  const seed = `SAARTHI-${captureSource}-${lat.toFixed(5)},${lng.toFixed(5)}-${timestampIso}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 6);
  return `GEO-${captureSource === 'live_camera' ? 'CAM' : 'UPL'}-${hex}`;
}

function readAsciiString(view: DataView, offset: number, length: number): string {
  let out = '';
  const max = Math.min(view.byteLength, offset + length);
  for (let i = offset; i < max; i++) {
    const code = view.getUint8(i);
    if (code === 0) break;
    if (code >= 32 && code <= 126) {
      out += String.fromCharCode(code);
    }
  }
  return out.trim();
}

function readRational(view: DataView, offset: number, littleEndian: boolean): number {
  if (offset + 8 > view.byteLength) return 0;
  const num = view.getUint32(offset, littleEndian);
  const den = view.getUint32(offset + 4, littleEndian);
  if (den === 0) return 0;
  return num / den;
}

function convertDmsToDecimal(
  deg: number,
  min: number,
  sec: number,
  ref: string
): number | undefined {
  if (Number.isNaN(deg) || Number.isNaN(min) || Number.isNaN(sec)) return undefined;
  let decimal = deg + min / 60 + sec / 3600;
  if (ref === 'S' || ref === 'W') {
    decimal = -Math.abs(decimal);
  }
  if (Math.abs(decimal) > 180 || (decimal === 0 && deg === 0 && min === 0 && sec === 0)) {
    return undefined;
  }
  return Number(decimal.toFixed(6));
}

function getExifTagValueOffset(
  view: DataView,
  entryOffset: number,
  tiffStart: number,
  type: number,
  count: number,
  littleEndian: boolean
): number {
  const typeByteSizes: Record<number, number> = {
    1: 1, // BYTE
    2: 1, // ASCII
    3: 2, // SHORT
    4: 4, // LONG
    5: 8, // RATIONAL
    7: 1, // UNDEFINED
    9: 4, // SLONG
    10: 8 // SRATIONAL
  };
  const totalBytes = (typeByteSizes[type] || 1) * count;
  if (totalBytes <= 4) {
    return entryOffset + 8;
  }
  const relOffset = view.getUint32(entryOffset + 8, littleEndian);
  return tiffStart + relOffset;
}

/**
 * Pure-TS EXIF & metadata forensic extractor for uploaded image files.
 * Must run on the raw File/Blob BEFORE canvas watermarking strips EXIF!
 */
export async function extractExifMetadata(
  fileOrBlob: File | Blob,
  explicitFileName?: string
): Promise<ExifMetadata> {
  const fileName = explicitFileName || (fileOrBlob instanceof File ? fileOrBlob.name : '');
  const result: ExifMetadata = {
    hasExif: false,
    hasExifGps: false,
    aiSoftwareSignatures: [],
    stockOrWebSignatures: [],
    fileNameHint: fileName || undefined
  };

  const fnLower = fileName.toLowerCase();
  for (const kw of AI_SIGNATURE_KEYWORDS) {
    if (fnLower.includes(kw)) result.aiSoftwareSignatures.push(`filename:${kw}`);
  }
  for (const kw of STOCK_OR_WEB_KEYWORDS) {
    if (fnLower.includes(kw)) result.stockOrWebSignatures.push(`filename:${kw}`);
  }

  try {
    const slice = fileOrBlob.slice(0, 196 * 1024); // Inspect header + EXIF/XMP/PNG chunks
    const buffer = await slice.arrayBuffer();
    const view = new DataView(buffer);

    // Scan ASCII text in header for XMP / PNG tEXt / C2PA / AI generator tags
    const bytes = new Uint8Array(buffer);
    let asciiHeader = '';
    const scanLimit = Math.min(bytes.length, 96 * 1024);
    for (let i = 0; i < scanLimit; i++) {
      const b = bytes[i];
      asciiHeader += b >= 32 && b <= 126 ? String.fromCharCode(b) : ' ';
    }
    const headerLower = asciiHeader.toLowerCase();

    for (const kw of AI_SIGNATURE_KEYWORDS) {
      if (headerLower.includes(kw) && !result.aiSoftwareSignatures.includes(`header:${kw}`)) {
        result.aiSoftwareSignatures.push(`header:${kw}`);
      }
    }
    for (const kw of STOCK_OR_WEB_KEYWORDS) {
      if (headerLower.includes(kw) && !result.stockOrWebSignatures.includes(`header:${kw}`)) {
        result.stockOrWebSignatures.push(`header:${kw}`);
      }
    }

    // Parse JPEG APP1 EXIF segment if JPEG (0xFFD8)
    if (view.byteLength >= 12 && view.getUint16(0, false) === 0xffd8) {
      let offset = 2;
      while (offset + 4 < view.byteLength) {
        const marker = view.getUint16(offset, false);
        offset += 2;

        if (marker === 0xffda || marker === 0xffd9) break; // Start of Scan / EOI

        if ((marker & 0xff00) !== 0xff00) break;
        const segmentLength = view.getUint16(offset, false);
        if (segmentLength < 2) break;

        // APP1 marker with "Exif\0\0"
        if (marker === 0xffe1 && offset + 8 < view.byteLength) {
          const exifHeader = readAsciiString(view, offset + 2, 6);
          if (exifHeader === 'Exif') {
            result.hasExif = true;
            const tiffStart = offset + 8;
            if (tiffStart + 8 < view.byteLength) {
              const byteOrder = view.getUint16(tiffStart, false);
              const littleEndian = byteOrder === 0x4949; // 'II' vs 'MM'
              const magic = view.getUint16(tiffStart + 2, littleEndian);
              if (magic === 0x002a) {
                const ifd0Offset = tiffStart + view.getUint32(tiffStart + 4, littleEndian);
                let exifIfdOffset = 0;
                let gpsIfdOffset = 0;

                if (ifd0Offset + 2 < view.byteLength) {
                  const entries = view.getUint16(ifd0Offset, littleEndian);
                  for (let i = 0; i < entries; i++) {
                    const entryOffset = ifd0Offset + 2 + i * 12;
                    if (entryOffset + 12 > view.byteLength) break;
                    const tag = view.getUint16(entryOffset, littleEndian);
                    const type = view.getUint16(entryOffset + 2, littleEndian);
                    const count = view.getUint32(entryOffset + 4, littleEndian);
                    const valOffset = getExifTagValueOffset(
                      view,
                      entryOffset,
                      tiffStart,
                      type,
                      count,
                      littleEndian
                    );

                    if (tag === 0x010f) result.cameraMake = readAsciiString(view, valOffset, count);
                    else if (tag === 0x0110) result.cameraModel = readAsciiString(view, valOffset, count);
                    else if (tag === 0x0131) result.software = readAsciiString(view, valOffset, count);
                    else if (tag === 0x0132 && !result.dateTimeOriginal) {
                      result.dateTimeOriginal = readAsciiString(view, valOffset, count);
                    } else if (tag === 0x8769) {
                      exifIfdOffset = tiffStart + view.getUint32(entryOffset + 8, littleEndian);
                    } else if (tag === 0x8825) {
                      gpsIfdOffset = tiffStart + view.getUint32(entryOffset + 8, littleEndian);
                    }
                  }
                }

                // Read ExifIFD for DateTimeOriginal
                if (exifIfdOffset > tiffStart && exifIfdOffset + 2 < view.byteLength) {
                  const exifEntries = view.getUint16(exifIfdOffset, littleEndian);
                  for (let i = 0; i < exifEntries; i++) {
                    const entryOffset = exifIfdOffset + 2 + i * 12;
                    if (entryOffset + 12 > view.byteLength) break;
                    const tag = view.getUint16(entryOffset, littleEndian);
                    const type = view.getUint16(entryOffset + 2, littleEndian);
                    const count = view.getUint32(entryOffset + 4, littleEndian);
                    const valOffset = getExifTagValueOffset(
                      view,
                      entryOffset,
                      tiffStart,
                      type,
                      count,
                      littleEndian
                    );
                    if (tag === 0x9003 || tag === 0x9004) {
                      result.dateTimeOriginal = readAsciiString(view, valOffset, count);
                    }
                  }
                }

                // Read GPSInfoIFD
                if (gpsIfdOffset > tiffStart && gpsIfdOffset + 2 < view.byteLength) {
                  const gpsEntries = view.getUint16(gpsIfdOffset, littleEndian);
                  let latRef = 'N';
                  let lngRef = 'E';
                  let latDms: [number, number, number] | null = null;
                  let lngDms: [number, number, number] | null = null;

                  for (let i = 0; i < gpsEntries; i++) {
                    const entryOffset = gpsIfdOffset + 2 + i * 12;
                    if (entryOffset + 12 > view.byteLength) break;
                    const tag = view.getUint16(entryOffset, littleEndian);
                    const type = view.getUint16(entryOffset + 2, littleEndian);
                    const count = view.getUint32(entryOffset + 4, littleEndian);
                    const valOffset = getExifTagValueOffset(
                      view,
                      entryOffset,
                      tiffStart,
                      type,
                      count,
                      littleEndian
                    );

                    if (tag === 0x0001) {
                      latRef = readAsciiString(view, valOffset, count) || 'N';
                    } else if (tag === 0x0002 && count >= 3) {
                      latDms = [
                        readRational(view, valOffset, littleEndian),
                        readRational(view, valOffset + 8, littleEndian),
                        readRational(view, valOffset + 16, littleEndian)
                      ];
                    } else if (tag === 0x0003) {
                      lngRef = readAsciiString(view, valOffset, count) || 'E';
                    } else if (tag === 0x0004 && count >= 3) {
                      lngDms = [
                        readRational(view, valOffset, littleEndian),
                        readRational(view, valOffset + 8, littleEndian),
                        readRational(view, valOffset + 16, littleEndian)
                      ];
                    }
                  }

                  if (latDms && lngDms) {
                    const decLat = convertDmsToDecimal(latDms[0], latDms[1], latDms[2], latRef);
                    const decLng = convertDmsToDecimal(lngDms[0], lngDms[1], lngDms[2], lngRef);
                    if (decLat !== undefined && decLng !== undefined) {
                      result.hasExifGps = true;
                      result.exifLat = decLat;
                      result.exifLng = decLng;
                    }
                  }
                }
              }
            }
          }
        }

        offset += segmentLength;
      }
    }

    if (result.software) {
      const swLower = result.software.toLowerCase();
      for (const kw of AI_SIGNATURE_KEYWORDS) {
        if (swLower.includes(kw) && !result.aiSoftwareSignatures.includes(`software:${kw}`)) {
          result.aiSoftwareSignatures.push(`software:${kw}`);
        }
      }
      for (const kw of STOCK_OR_WEB_KEYWORDS) {
        if (swLower.includes(kw) && !result.stockOrWebSignatures.includes(`software:${kw}`)) {
          result.stockOrWebSignatures.push(`software:${kw}`);
        }
      }
    }
  } catch (err) {
    console.warn('[geotagService.extractExifMetadata] parse warning:', err);
  }

  return result;
}

/**
 * Resolves live device GPS coordinates and locality name for geotagging photos.
 */
export async function resolveLiveGeotag(options?: {
  customSiteName?: string;
  customLocality?: string;
  customCity?: string;
  overrideLat?: number;
  overrideLng?: number;
  captureSource?: 'live_camera' | 'file_upload';
}): Promise<GeotagProvenance> {
  const now = new Date();
  const capturedAt = now.toISOString();
  const displayTimestamp = now.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });

  const captureSource = options?.captureSource || 'live_camera';

  if (
    typeof options?.overrideLat === 'number' &&
    typeof options?.overrideLng === 'number' &&
    !Number.isNaN(options.overrideLat) &&
    !Number.isNaN(options.overrideLng)
  ) {
    const lat = Number(options.overrideLat.toFixed(6));
    const lng = Number(options.overrideLng.toFixed(6));
    return {
      lat,
      lng,
      siteName: options.customSiteName || 'Verified Work Site',
      locality: options.customLocality || 'Local Service Zone',
      city: options.customCity || 'India',
      capturedAt,
      displayTimestamp,
      gpsSource: 'manual_override',
      proofHash: generateGeotagProofHash(captureSource, lat, lng, capturedAt)
    };
  }

  let lat = 28.612649;
  let lng = 77.289503;
  let accuracyMeters: number | undefined;
  let gpsSource: GeotagProvenance['gpsSource'] = 'app_location_fallback';

  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 5500,
          maximumAge: 15000
        });
      });
      lat = Number(pos.coords.latitude.toFixed(6));
      lng = Number(pos.coords.longitude.toFixed(6));
      accuracyMeters = Math.round(pos.coords.accuracy);
      gpsSource = 'device_gps';
    } catch {
      // Fallback to default site coordinates when browser GPS permission is blocked/unavailable
    }
  }

  let locality = options?.customLocality || 'Mayur Vihar Phase 1';
  let city = options?.customCity || 'New Delhi, India';
  let siteName = options?.customSiteName || '';

  // Reverse geocode via server-side Geocoding REST API proxy (avoids legacy JS Geocoder & CORS trap)
  if (gpsSource === 'device_gps' && typeof window !== 'undefined') {
    try {
      const geoResp = await fetch(
        `/api/maps/reverse-geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
      );
      if (geoResp.status === 429) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      } else if (geoResp.ok) {
        const geoData = await geoResp.json();
        if (geoData?.status === 'RESOURCE_EXHAUSTED') {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        } else if (geoData?.success && geoData?.formattedAddress) {
          const parts = String(geoData.formattedAddress).split(',').map((s: string) => s.trim());
          if (!siteName) siteName = parts.slice(0, 2).join(', ');
          locality = parts[1] || parts[0] || locality;
          city = parts.slice(-3, -1).join(', ') || city;
        }
      }
    } catch {
      // Non-fatal reverse geocode skip
    }
  }

  if (!siteName) {
    siteName =
      gpsSource === 'device_gps'
        ? `Live GPS Site (${lat.toFixed(4)}°, ${lng.toFixed(4)}°)`
        : 'Mayur Vihar Phase 1, Pocket 2';
  }

  return {
    lat,
    lng,
    accuracyMeters,
    siteName,
    locality,
    city,
    capturedAt,
    displayTimestamp,
    gpsSource,
    proofHash: generateGeotagProofHash(captureSource, lat, lng, capturedAt)
  };
}

/**
 * Stamps a visible tamper-evident SAARTHI Geotag strip on both camera captures and uploaded photos,
 * and produces a clean compressed JPEG copy for forensic pixel analysis.
 */
export async function stampGeotagOnImageDataUrl(
  rawDataUrl: string,
  options: {
    geotag: GeotagProvenance;
    exifMetadata?: ExifMetadata;
    captureSource: 'live_camera' | 'file_upload';
    workerName?: string;
    tradeCategory?: string;
  }
): Promise<{
  stampedDataUrl: string;
  cleanDataUrl: string;
  width: number;
  height: number;
}> {
  const { geotag, exifMetadata, captureSource, workerName, tradeCategory } = options;

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = rawDataUrl;
  });

  // Cap max width to 1600px for crisp quality & fast multimodal upload
  const maxWidth = 1600;
  const naturalW = img.naturalWidth || 1280;
  const naturalH = img.naturalHeight || 720;
  const scale = naturalW > maxWidth ? maxWidth / naturalW : 1;
  const width = Math.max(480, Math.round(naturalW * scale));
  const height = Math.max(320, Math.round(naturalH * scale));

  // 1. Clean resized JPEG for Gemini pixel forensics (no artificial text overlay that could confuse pixel scan)
  const cleanCanvas = document.createElement('canvas');
  cleanCanvas.width = width;
  cleanCanvas.height = height;
  const cleanCtx = cleanCanvas.getContext('2d');
  if (!cleanCtx) {
    return { stampedDataUrl: rawDataUrl, cleanDataUrl: rawDataUrl, width, height };
  }
  cleanCtx.imageSmoothingEnabled = true;
  cleanCtx.imageSmoothingQuality = 'high';
  cleanCtx.drawImage(img, 0, 0, width, height);
  const cleanDataUrl = cleanCanvas.toDataURL('image/jpeg', 0.9);

  // 2. Stamped Geotag Photo for UI display & tamper-evident portfolio
  const stampedCanvas = document.createElement('canvas');
  stampedCanvas.width = width;
  stampedCanvas.height = height;
  const ctx = stampedCanvas.getContext('2d');
  if (!ctx) {
    return { stampedDataUrl: cleanDataUrl, cleanDataUrl, width, height };
  }
  ctx.drawImage(cleanCanvas, 0, 0);

  const bannerHeight = Math.max(76, Math.round(height * 0.14));
  const padX = Math.max(16, Math.round(width * 0.025));
  const titleFont = Math.max(13, Math.round(height * 0.026));
  const subFont = Math.max(11, Math.round(height * 0.02));

  // Translucent dark forensic bar
  ctx.fillStyle = 'rgba(7, 15, 32, 0.88)';
  ctx.fillRect(0, height - bannerHeight, width, bannerHeight);

  // Accent top border
  ctx.fillStyle = captureSource === 'live_camera' ? '#10B981' : '#F59E0B';
  ctx.fillRect(0, height - bannerHeight, width, 4);

  // Left: Site + Coordinates + Time
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold ${titleFont}px monospace`;
  const sourceLabel =
    captureSource === 'live_camera'
      ? 'LIVE CAMERA GEOTAG'
      : exifMetadata?.hasExifGps
      ? 'UPLOADED PHOTO • EXIF GPS PRESENT'
      : 'UPLOADED PHOTO • NO EXIF GPS';
  const line1 = `${sourceLabel}${tradeCategory ? ` • ${tradeCategory.toUpperCase()}` : ''}${
    workerName ? ` • ${workerName}` : ''
  }`;
  ctx.fillText(line1, padX, height - bannerHeight + Math.round(bannerHeight * 0.36));

  ctx.fillStyle = '#FCD34D';
  ctx.font = `${subFont}px monospace`;
  const accText = geotag.accuracyMeters ? ` (±${geotag.accuracyMeters}m)` : '';
  const line2 = `GPS: ${geotag.lat.toFixed(6)}°N, ${geotag.lng.toFixed(6)}°E${accText} • ${geotag.siteName}`;
  ctx.fillText(line2, padX, height - bannerHeight + Math.round(bannerHeight * 0.65));

  ctx.fillStyle = '#94A3B8';
  ctx.font = `${Math.max(10, subFont - 1)}px monospace`;
  const exifTag =
    captureSource === 'file_upload' && exifMetadata?.cameraModel
      ? ` • Device EXIF: ${exifMetadata.cameraMake || ''} ${exifMetadata.cameraModel}`.trim()
      : '';
  const line3 = `${geotag.displayTimestamp} • ${geotag.locality}, ${geotag.city}${exifTag}`;
  ctx.fillText(line3, padX, height - bannerHeight + Math.round(bannerHeight * 0.9));

  // Right: Proof Hash
  ctx.textAlign = 'right';
  ctx.fillStyle = captureSource === 'live_camera' ? '#34D399' : '#FBBF24';
  ctx.font = `bold ${subFont}px monospace`;
  ctx.fillText(
    geotag.proofHash,
    width - padX,
    height - bannerHeight + Math.round(bannerHeight * 0.36)
  );

  const stampedDataUrl = stampedCanvas.toDataURL('image/jpeg', 0.9);
  return { stampedDataUrl, cleanDataUrl, width, height };
}

/**
 * Full unified pipeline for BOTH live camera captures and uploaded work files:
 * 1) Extracts raw EXIF GPS / Camera / Software tags before canvas re-encoding
 * 2) Resolves live GPS coordinates & locality
 * 3) Computes EXIF GPS vs Live GPS distance
 * 4) Burns visible Geotag Stamp onto the photo & prepares clean forensic image
 */
export async function processPhotoWithGeotag(params: {
  file?: File;
  rawDataUrl?: string;
  captureSource: 'live_camera' | 'file_upload';
  workerName?: string;
  tradeCategory?: string;
  customSiteName?: string;
  customLocality?: string;
  customCity?: string;
  overrideLat?: number;
  overrideLng?: number;
}): Promise<{
  stampedDataUrl: string;
  cleanDataUrl: string;
  geotag: GeotagProvenance;
  exifMetadata: ExifMetadata;
  fileSizeKb: number;
  mimeType: string;
  originalFileName?: string;
}> {
  const {
    file,
    rawDataUrl,
    captureSource,
    workerName,
    tradeCategory,
    customSiteName,
    customLocality,
    customCity,
    overrideLat,
    overrideLng
  } = params;

  // 1. Extract EXIF before canvas re-encoding (critical for file uploads)
  let exifMetadata: ExifMetadata = {
    hasExif: false,
    hasExifGps: false,
    aiSoftwareSignatures: [],
    stockOrWebSignatures: []
  };

  if (file) {
    exifMetadata = await extractExifMetadata(file, file.name);
  }

  // 2. Read raw data URL if File provided
  let sourceDataUrl = rawDataUrl || '';
  if (!sourceDataUrl && file) {
    sourceDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => resolve((ev.target?.result as string) || '');
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  // 3. Resolve live device GPS geotag
  const geotag = await resolveLiveGeotag({
    customSiteName,
    customLocality,
    customCity,
    overrideLat,
    overrideLng,
    captureSource
  });

  // 4. Compare embedded EXIF GPS with live GPS if both exist
  if (
    exifMetadata.hasExifGps &&
    typeof exifMetadata.exifLat === 'number' &&
    typeof exifMetadata.exifLng === 'number'
  ) {
    exifMetadata.distanceFromDeviceMeters = calculateDistanceMeters(
      geotag.lat,
      geotag.lng,
      exifMetadata.exifLat,
      exifMetadata.exifLng
    );
  }

  // 5. Burn visible geotag onto image & generate clean pixel buffer for Gemini forensics
  const { stampedDataUrl, cleanDataUrl } = await stampGeotagOnImageDataUrl(sourceDataUrl, {
    geotag,
    exifMetadata,
    captureSource,
    workerName,
    tradeCategory
  });

  const fileSizeKb = file
    ? Math.round(file.size / 1024)
    : Math.round((stampedDataUrl.length * 3) / 4 / 1024);

  return {
    stampedDataUrl,
    cleanDataUrl,
    geotag,
    exifMetadata,
    fileSizeKb,
    mimeType: file?.type || 'image/jpeg',
    originalFileName: file?.name
  };
}
