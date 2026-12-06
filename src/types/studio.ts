export type AspectRatioKey = '16:9' | '4:3' | '1:1';
export type ResolutionKey = '720p' | '1080p' | '4k';
export type BackgroundMode = 'gradient' | 'solid';
export type RecordingPhase = 'idle' | 'countdown' | 'recording';

export interface GradientPreset {
  id: string;
  name: string;
  angle: number; // degrees
  stops: Array<{ offset: number; color: string }>;
  css: string;
}

export interface SolidPreset {
  id: string;
  name: string;
  color: string;
}

export interface CanvasSettings {
  backgroundMode: BackgroundMode;
  gradientId: string;
  solidColor: string;
  padding: number; // 0 to 160 (normalized against 1080p height)
  borderRadius: number; // 0 to 40 (normalized against 1080p height)
  shadow: number; // 0 to 100 percent
  aspectRatio: AspectRatioKey;
  resolution: ResolutionKey;
}

export interface CameraZoomState {
  isZoomed: boolean;
  startScale: number;
  targetScale: number;
  currentScale: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  currentX: number;
  currentY: number;
  animStartTime: number;
  animDuration: number;
}

export interface SavedRecording {
  url: string;
  filename: string;
  sizeBytes: number;
  durationSec: number;
  resolutionLabel: string;
  mimeType: string;
}

export interface SavedGif {
  url: string;
  filename: string;
  sizeBytes: number;
  durationSec: number;
  width: number;
  height: number;
}

export const ZOOM_TARGET_SCALE = 1.75;
export const ZOOM_ANIM_DURATION_MS = 520;
export const MAX_GIF_DURATION_SEC = 15;

export const GRADIENT_PRESETS: GradientPreset[] = [
  {
    id: 'midnight-indigo',
    name: 'Индиго',
    angle: 135,
    stops: [
      { offset: 0, color: '#1E1B4B' },
      { offset: 0.48, color: '#3730A3' },
      { offset: 1, color: '#0F172A' },
    ],
    css: 'linear-gradient(135deg, #1E1B4B 0%, #3730A3 48%, #0F172A 100%)',
  },
  {
    id: 'sunset-amber',
    name: 'Закат',
    angle: 132,
    stops: [
      { offset: 0, color: '#F97316' },
      { offset: 0.52, color: '#E11D48' },
      { offset: 1, color: '#4C1D95' },
    ],
    css: 'linear-gradient(132deg, #F97316 0%, #E11D48 52%, #4C1D95 100%)',
  },
  {
    id: 'nordic-ocean',
    name: 'Фьорд',
    angle: 138,
    stops: [
      { offset: 0, color: '#0F172A' },
      { offset: 0.5, color: '#0369A1' },
      { offset: 1, color: '#14B8A6' },
    ],
    css: 'linear-gradient(138deg, #0F172A 0%, #0369A1 50%, #14B8A6 100%)',
  },
  {
    id: 'rose-quartz',
    name: 'Кварц',
    angle: 135,
    stops: [
      { offset: 0, color: '#312E81' },
      { offset: 0.52, color: '#7C3AED' },
      { offset: 1, color: '#EC4899' },
    ],
    css: 'linear-gradient(135deg, #312E81 0%, #7C3AED 52%, #EC4899 100%)',
  },
  {
    id: 'emerald-carbon',
    name: 'Изумруд',
    angle: 140,
    stops: [
      { offset: 0, color: '#090D0B' },
      { offset: 0.55, color: '#065F46' },
      { offset: 1, color: '#10B981' },
    ],
    css: 'linear-gradient(140deg, #090D0B 0%, #065F46 55%, #10B981 100%)',
  },
];

export const SOLID_PRESETS: SolidPreset[] = [
  { id: 'obsidian', name: 'Обсидиан', color: '#14161D' },
  { id: 'graphite', name: 'Графит', color: '#272A34' },
  { id: 'slate-blue', name: 'Сланец', color: '#1E293B' },
  { id: 'cobalt', name: 'Кобальт', color: '#2E3A8C' },
  { id: 'warm-stone', name: 'Камень', color: '#D6D3CD' },
  { id: 'pure-ivory', name: 'Светлый', color: '#F1F3F5' },
];

export const DEFAULT_SETTINGS: CanvasSettings = {
  backgroundMode: 'gradient',
  gradientId: 'midnight-indigo',
  solidColor: '#14161D',
  padding: 72,
  borderRadius: 18,
  shadow: 65,
  aspectRatio: '16:9',
  resolution: '1080p',
};

export function getCanvasDimensions(
  aspectRatio: AspectRatioKey,
  resolution: ResolutionKey
): { width: number; height: number } {
  const baseHeights: Record<ResolutionKey, number> = {
    '720p': 720,
    '1080p': 1080,
    '4k': 2160,
  };

  const height = baseHeights[resolution];
  let width = height;

  if (aspectRatio === '16:9') {
    width = Math.round((height * 16) / 9);
  } else if (aspectRatio === '4:3') {
    width = Math.round((height * 4) / 3);
  }

  // Ensure even dimensions for hardware video encoders
  width = width % 2 === 0 ? width : width + 1;
  return { width, height };
}

export function getTargetBitrate(resolution: ResolutionKey): number {
  switch (resolution) {
    case '720p':
      return 6_000_000;
    case '1080p':
      return 12_000_000;
    case '4k':
      return 24_000_000;
  }
}

export function pickSupportedMimeType(): { mimeType: string; extension: string } {
  const candidates = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4' },
    { mimeType: 'video/mp4;codecs=avc1', extension: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp9', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
  ];

  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', extension: 'webm' };
  }

  for (const candidate of candidates) {
    if (MediaRecorder.isTypeSupported(candidate.mimeType)) {
      return candidate;
    }
  }

  return { mimeType: '', extension: 'webm' };
}

export function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} КБ`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export function buildRecordingFilename(extension: string): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(
    now.getHours()
  )}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `framecast-${stamp}.${extension}`;
}
