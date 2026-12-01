/**
 * Client-side Canvas Image Compression Utility
 * Resizes uploaded/captured images to max dimension (1200px) and compresses to JPEG (0.78 quality)
 * so uploads stay fast, lightweight, and within payload limits.
 */
export async function compressImageFile(
  file: File,
  options: { maxDim?: number; quality?: number } = {}
): Promise<{ dataUrl: string; width: number; height: number; sizeKb: number }> {
  const maxDim = options.maxDim ?? 1200;
  const quality = options.quality ?? 0.78;

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.readAsDataURL(file);
  });

  return compressImageDataUrl(rawDataUrl, { maxDim, quality });
}

export async function compressImageDataUrl(
  rawDataUrl: string,
  options: { maxDim?: number; quality?: number } = {}
): Promise<{ dataUrl: string; width: number; height: number; sizeKb: number }> {
  const maxDim = options.maxDim ?? 1200;
  const quality = options.quality ?? 0.78;

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid image format.'));
    el.src = rawDataUrl;
  });

  let targetWidth = img.naturalWidth || img.width || 800;
  let targetHeight = img.naturalHeight || img.height || 600;

  if (targetWidth > maxDim || targetHeight > maxDim) {
    if (targetWidth >= targetHeight) {
      targetHeight = Math.round((targetHeight / targetWidth) * maxDim);
      targetWidth = maxDim;
    } else {
      targetWidth = Math.round((targetWidth / targetHeight) * maxDim);
      targetHeight = maxDim;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      dataUrl: rawDataUrl,
      width: targetWidth,
      height: targetHeight,
      sizeKb: Math.round((rawDataUrl.length * 0.75) / 1024)
    };
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const compressedUrl = canvas.toDataURL('image/jpeg', quality);
  const sizeKb = Math.round((compressedUrl.length * 0.75) / 1024);

  return {
    dataUrl: compressedUrl,
    width: targetWidth,
    height: targetHeight,
    sizeKb
  };
}
