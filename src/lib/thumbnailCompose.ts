/**
 * Fallback compositor when the image model cannot accept a reference photo.
 * Blends the portrait into the left side of the frame (not a boxed panel).
 */
export async function composeThumbnailWithReference(
  backgroundDataUrl: string,
  portraitDataUrl: string,
) {
  if (typeof window === 'undefined') {
    return backgroundDataUrl;
  }

  const [backgroundImage, portraitImage] = await Promise.all([
    loadImage(backgroundDataUrl),
    loadImage(portraitDataUrl),
  ]);

  const width = backgroundImage.naturalWidth || backgroundImage.width || 1280;
  const height = backgroundImage.naturalHeight || backgroundImage.height || 720;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return backgroundDataUrl;
  }

  ctx.drawImage(backgroundImage, 0, 0, width, height);

  const subjectWidth = width * 0.46;
  const subjectHeight = height * 0.92;
  const subjectX = width * 0.03;
  const subjectY = height * 0.04;

  const scale = Math.max(
    subjectWidth / portraitImage.width,
    subjectHeight / portraitImage.height,
  );
  const drawWidth = portraitImage.width * scale;
  const drawHeight = portraitImage.height * scale;
  const drawX = subjectX + (subjectWidth - drawWidth) / 2;
  const drawY = subjectY + (subjectHeight - drawHeight) / 2;

  const offscreen = document.createElement('canvas');
  offscreen.width = width;
  offscreen.height = height;
  const offCtx = offscreen.getContext('2d');
  if (!offCtx) {
    return backgroundDataUrl;
  }

  offCtx.drawImage(portraitImage, drawX, drawY, drawWidth, drawHeight);

  const fadeStart = subjectX + subjectWidth * 0.55;
  const fadeEnd = subjectX + subjectWidth * 1.05;
  const fade = offCtx.createLinearGradient(fadeStart, 0, fadeEnd, 0);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  offCtx.globalCompositeOperation = 'destination-in';
  offCtx.fillStyle = fade;
  offCtx.fillRect(0, 0, width, height);
  offCtx.globalCompositeOperation = 'source-over';

  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.drawImage(offscreen, 0, 0);
  ctx.restore();

  const vignette = ctx.createRadialGradient(
    width * 0.28,
    height * 0.5,
    height * 0.15,
    width * 0.28,
    height * 0.5,
    height * 0.75,
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  const rim = ctx.createLinearGradient(subjectX, 0, subjectX + subjectWidth, 0);
  rim.addColorStop(0, 'rgba(255, 248, 240, 0.08)');
  rim.addColorStop(0.65, 'rgba(255, 248, 240, 0)');
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, width, height);

  return canvas.toDataURL('image/jpeg', 0.93);
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Image could not be loaded for thumbnail composition.'));
    image.src = src;
  });
}
