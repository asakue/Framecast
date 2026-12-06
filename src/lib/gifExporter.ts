import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import { MAX_GIF_DURATION_SEC } from '../types/studio';

export interface ExportGifOptions {
  videoUrl: string;
  totalDurationSec: number;
  startSec: number;
  durationSec: number;
  fps?: number;
  maxWidth?: number;
  signal?: AbortSignal;
  onProgress?: (percent: number) => void;
}

export interface ExportGifResult {
  blob: Blob;
  width: number;
  height: number;
  frameCount: number;
}

function waitForEvent(
  target: EventTarget,
  eventName: string,
  timeoutMs: number
): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        resolve();
      }
    }, timeoutMs);

    const onSuccess = () => {
      if (!settled) {
        settled = true;
        cleanup();
        resolve();
      }
    };

    const onError = () => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(new Error('Не удалось декодировать видеопоток для экспорта GIF.'));
      }
    };

    const cleanup = () => {
      window.clearTimeout(timer);
      target.removeEventListener(eventName, onSuccess);
      target.removeEventListener('error', onError);
    };

    target.addEventListener(eventName, onSuccess, { once: true });
    target.addEventListener('error', onError, { once: true });
  });
}

async function seekVideo(video: HTMLVideoElement, timeSec: number): Promise<void> {
  const safeTime = Math.max(0, timeSec);
  if (Math.abs(video.currentTime - safeTime) < 0.002 && video.readyState >= 2) {
    return;
  }
  const wait = waitForEvent(video, 'seeked', 1200);
  video.currentTime = safeTime;
  await wait;
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

/**
 * Decodes a short video fragment (up to 15 seconds) from a locally recorded Blob URL
 * and encodes a smooth looping GIF89a completely client-side via gifenc.
 */
export async function exportVideoFragmentToGif({
  videoUrl,
  totalDurationSec,
  startSec,
  durationSec,
  fps = 12,
  maxWidth = 720,
  signal,
  onProgress,
}: ExportGifOptions): Promise<ExportGifResult> {
  if (signal?.aborted) {
    throw new DOMException('Экспорт GIF отменён', 'AbortError');
  }

  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = videoUrl;

  try {
    if (video.readyState < 2) {
      await waitForEvent(video, 'loadeddata', 4000);
    }

    // Chromium MediaRecorder WebM files can initially report Infinity duration until seeked once
    if (!Number.isFinite(video.duration) || video.duration === 0) {
      await seekVideo(video, 1e6);
      await seekVideo(video, 0);
    }

    const effectiveTotalDuration =
      Number.isFinite(video.duration) && video.duration > 0
        ? video.duration
        : Math.max(0.5, totalDurationSec);

    const clampedStart = Math.max(0, Math.min(startSec, Math.max(0, effectiveTotalDuration - 0.3)));
    const maxAllowed = Math.min(MAX_GIF_DURATION_SEC, Math.max(0.3, effectiveTotalDuration - clampedStart));
    const clampedDuration = Math.max(0.3, Math.min(durationSec, maxAllowed));

    const srcW = video.videoWidth || 1280;
    const srcH = video.videoHeight || 720;
    const scale = Math.min(1, maxWidth / srcW);
    let gifW = Math.max(160, Math.round(srcW * scale));
    let gifH = Math.max(120, Math.round(srcH * scale));
    gifW = gifW % 2 === 0 ? gifW : gifW - 1;
    gifH = gifH % 2 === 0 ? gifH : gifH - 1;

    const canvas = document.createElement('canvas');
    canvas.width = gifW;
    canvas.height = gifH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Не удалось инициализировать 2D-контекст для кодирования GIF.');
    }

    const frameCount = Math.max(2, Math.round(clampedDuration * fps));
    const frameDelayMs = Math.round(1000 / fps);
    const gif = GIFEncoder();

    for (let i = 0; i < frameCount; i++) {
      if (signal?.aborted) {
        throw new DOMException('Экспорт GIF отменён', 'AbortError');
      }

      const targetTime = Math.min(
        effectiveTotalDuration - 0.02,
        clampedStart + i / fps
      );
      await seekVideo(video, Math.max(0, targetTime));

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(video, 0, 0, gifW, gifH);

      const imageData = ctx.getImageData(0, 0, gifW, gifH);
      const palette = quantize(imageData.data, 256, { format: 'rgb565' });
      const index = applyPalette(imageData.data, palette, 'rgb565');

      gif.writeFrame(index, gifW, gifH, {
        palette,
        delay: frameDelayMs,
        repeat: 0,
      });

      const pct = Math.min(99, Math.round(((i + 1) / frameCount) * 100));
      onProgress?.(pct);

      // Keep UI responsive and cancelable during multi-frame encoding
      await yieldToMainThread();
    }

    gif.finish();
    onProgress?.(100);

    const bytes = gif.bytes();
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const blob = new Blob([copy], { type: 'image/gif' });
    return {
      blob,
      width: gifW,
      height: gifH,
      frameCount,
    };
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
}
