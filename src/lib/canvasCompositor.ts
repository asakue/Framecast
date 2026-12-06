import {
  CameraZoomState,
  CanvasSettings,
  GRADIENT_PRESETS,
  ZOOM_ANIM_DURATION_MS,
  ZOOM_TARGET_SCALE,
} from '../types/studio';
import { renderDemoWindow } from './demoRenderer';

export function createInitialCameraState(): CameraZoomState {
  return {
    isZoomed: false,
    startScale: 1,
    targetScale: 1,
    currentScale: 1,
    startX: 0.5,
    startY: 0.5,
    targetX: 0.5,
    targetY: 0.5,
    currentX: 0.5,
    currentY: 0.5,
    animStartTime: 0,
    animDuration: ZOOM_ANIM_DURATION_MS,
  };
}

/**
 * Smooth ease-in-out cubic curve matching Screen Studio camera pans.
 */
export function easeInOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

/**
 * Clamps the focal center so the zoomed viewport never reveals empty space
 * beyond the canvas boundaries.
 */
function clampFocalCoordinate(value: number, scale: number): number {
  if (scale <= 1) return 0.5;
  const halfView = 0.5 / scale;
  return Math.max(halfView, Math.min(1 - halfView, value));
}

/**
 * Advances camera scale and focal point based on elapsed animation time.
 */
export function stepCameraZoom(camera: CameraZoomState, nowMs: number): void {
  if (camera.animStartTime === 0) {
    return;
  }

  const elapsed = nowMs - camera.animStartTime;
  const rawProgress = camera.animDuration > 0 ? elapsed / camera.animDuration : 1;

  if (rawProgress >= 1) {
    camera.currentScale = camera.targetScale;
    camera.currentX = camera.targetX;
    camera.currentY = camera.targetY;
    camera.animStartTime = 0;
    return;
  }

  const eased = easeInOutCubic(rawProgress);
  camera.currentScale =
    camera.startScale + (camera.targetScale - camera.startScale) * eased;
  camera.currentX = camera.startX + (camera.targetX - camera.startX) * eased;
  camera.currentY = camera.startY + (camera.targetY - camera.startY) * eased;
}

/**
 * Toggles Smooth Zoom (1x <-> 1.75x) toward a normalized click point (nx, ny)
 * in [0, 1] canvas coordinates.
 */
export function toggleCameraZoom(
  camera: CameraZoomState,
  nx: number,
  ny: number,
  nowMs: number
): boolean {
  stepCameraZoom(camera, nowMs);

  const nextZoomed = !camera.isZoomed;
  camera.isZoomed = nextZoomed;
  camera.startScale = camera.currentScale;
  camera.startX = camera.currentX;
  camera.startY = camera.currentY;
  camera.animStartTime = nowMs;
  camera.animDuration = ZOOM_ANIM_DURATION_MS;

  if (nextZoomed) {
    camera.targetScale = ZOOM_TARGET_SCALE;
    camera.targetX = clampFocalCoordinate(nx, ZOOM_TARGET_SCALE);
    camera.targetY = clampFocalCoordinate(ny, ZOOM_TARGET_SCALE);
  } else {
    camera.targetScale = 1;
    camera.targetX = 0.5;
    camera.targetY = 0.5;
  }

  return nextZoomed;
}

/**
 * Smoothly returns camera zoom back to 1x if currently zoomed.
 */
export function resetCameraZoom(camera: CameraZoomState, nowMs: number): void {
  stepCameraZoom(camera, nowMs);
  if (!camera.isZoomed && camera.targetScale === 1) return;

  camera.isZoomed = false;
  camera.startScale = camera.currentScale;
  camera.startX = camera.currentX;
  camera.startY = camera.currentY;
  camera.targetScale = 1;
  camera.targetX = 0.5;
  camera.targetY = 0.5;
  camera.animStartTime = nowMs;
  camera.animDuration = ZOOM_ANIM_DURATION_MS;
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  settings: CanvasSettings
): void {
  if (settings.backgroundMode === 'solid') {
    ctx.fillStyle = settings.solidColor;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  const preset =
    GRADIENT_PRESETS.find((g) => g.id === settings.gradientId) ?? GRADIENT_PRESETS[0];

  const rad = ((preset.angle - 90) * Math.PI) / 180;
  const cx = width / 2;
  const cy = height / 2;
  const halfDiag = Math.sqrt(width * width + height * height) / 2;
  const x0 = cx - Math.cos(rad) * halfDiag;
  const y0 = cy - Math.sin(rad) * halfDiag;
  const x1 = cx + Math.cos(rad) * halfDiag;
  const y1 = cy + Math.sin(rad) * halfDiag;

  const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const stop of preset.stops) {
    gradient.addColorStop(stop.offset, stop.color);
  }

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

/**
 * Renders a single 60 FPS frame onto the HTML5 Canvas: background, smooth camera
 * zoom transform, scaled drop shadow, rounded clipping mask, and live video or
 * interactive demo window.
 */
export function renderStudioFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  settings: CanvasSettings,
  camera: CameraZoomState,
  video: HTMLVideoElement | null,
  nowMs: number
): void {
  stepCameraZoom(camera, nowMs);

  ctx.save();

  // Apply smooth camera zoom transform (clamped cleanly within canvas bounds)
  const scale = camera.currentScale;
  if (scale > 1.0005) {
    const rawTx = width / 2 - camera.currentX * width * scale;
    const rawTy = height / 2 - camera.currentY * height * scale;
    const tx = Math.min(0, Math.max(width * (1 - scale), rawTx));
    const ty = Math.min(0, Math.max(height * (1 - scale), rawTy));
    ctx.translate(tx, ty);
    ctx.scale(scale, scale);
  }

  // 1. Background fill (gradient or solid)
  drawBackground(ctx, width, height, settings);

  // 2. Compute resolution-normalized geometry (consistent proportions across 720p/1080p/4K)
  const unitScale = height / 1080;
  const paddingPx = Math.round(settings.padding * unitScale);
  const availW = Math.max(64, width - paddingPx * 2);
  const availH = Math.max(64, height - paddingPx * 2);

  const hasLiveVideo =
    video !== null &&
    video.readyState >= 2 &&
    video.videoWidth > 0 &&
    video.videoHeight > 0;

  const sourceAspect = hasLiveVideo
    ? video.videoWidth / video.videoHeight
    : 16 / 10;

  let drawW = availW;
  let drawH = availW / sourceAspect;
  if (drawH > availH) {
    drawH = availH;
    drawW = availH * sourceAspect;
  }

  const drawX = (width - drawW) / 2;
  const drawY = (height - drawH) / 2;
  const radiusPx = Math.min(
    settings.borderRadius * unitScale,
    Math.min(drawW, drawH) / 4
  );

  // 3. Multi-layered studio drop shadow
  if (settings.shadow > 0) {
    const intensity = settings.shadow / 100;

    // Key deep shadow
    ctx.save();
    ctx.shadowColor = `rgba(0, 0, 0, ${(0.56 * intensity).toFixed(3)})`;
    ctx.shadowBlur = (28 + 68 * intensity) * unitScale;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = (10 + 26 * intensity) * unitScale;
    ctx.fillStyle = '#0B0D12';
    ctx.beginPath();
    ctx.roundRect(drawX, drawY, drawW, drawH, radiusPx);
    ctx.fill();
    ctx.restore();

    // Soft ambient contact shadow
    ctx.save();
    ctx.shadowColor = `rgba(0, 0, 0, ${(0.28 * intensity).toFixed(3)})`;
    ctx.shadowBlur = (10 + 18 * intensity) * unitScale;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = (2 + 6 * intensity) * unitScale;
    ctx.fillStyle = '#0B0D12';
    ctx.beginPath();
    ctx.roundRect(drawX, drawY, drawW, drawH, radiusPx);
    ctx.fill();
    ctx.restore();
  }

  // 4. Rounded frame clip & content render
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(drawX, drawY, drawW, drawH, radiusPx);
  ctx.clip();

  if (hasLiveVideo && video) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(video, drawX, drawY, drawW, drawH);
  } else {
    renderDemoWindow(ctx, drawX, drawY, drawW, drawH, nowMs);
  }
  ctx.restore();

  // 5. Crisp 1px studio edge highlight
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(drawX, drawY, drawW, drawH, radiusPx);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = Math.max(1, 1.25 * unitScale);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}
