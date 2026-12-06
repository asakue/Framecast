import { useEffect, useRef, useState } from 'react';
import {
  Circle,
  Mic,
  MicOff,
  MonitorOff,
  RotateCcw,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatDuration, RecordingPhase } from '../types/studio';

interface ClickRipple {
  id: number;
  xPercent: number;
  yPercent: number;
  zoomingIn: boolean;
}

interface CanvasStageProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  canvasWidth: number;
  canvasHeight: number;
  isScreenConnected: boolean;
  hasSystemAudioTrack: boolean;
  includeSystemAudio: boolean;
  includeMic: boolean;
  isZoomed: boolean;
  recordingPhase: RecordingPhase;
  countdownValue: number;
  elapsedSeconds: number;
  onCanvasZoomClick: (nx: number, ny: number) => boolean;
  onResetZoom: () => void;
  onToggleSystemAudio: () => void;
  onToggleMic: () => void;
  onStartRecording: () => void;
  onCancelCountdown: () => void;
  onStopRecording: () => void;
  onDisconnectScreen: () => void;
}

export function CanvasStage({
  canvasRef,
  canvasWidth,
  canvasHeight,
  isScreenConnected,
  hasSystemAudioTrack,
  includeSystemAudio,
  includeMic,
  isZoomed,
  recordingPhase,
  countdownValue,
  elapsedSeconds,
  onCanvasZoomClick,
  onResetZoom,
  onToggleSystemAudio,
  onToggleMic,
  onStartRecording,
  onCancelCountdown,
  onStopRecording,
  onDisconnectScreen,
}: CanvasStageProps) {
  const stageBoundsRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 960,
    height: 540,
  });
  const [ripples, setRipples] = useState<ClickRipple[]>([]);

  // Dynamically fit the canvas inside the available viewport while preserving exact aspect ratio
  useEffect(() => {
    const el = stageBoundsRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const aspect = canvasWidth / canvasHeight;
  let displayW = stageSize.width;
  let displayH = displayW / aspect;
  if (displayH > stageSize.height) {
    displayH = stageSize.height;
    displayW = displayH * aspect;
  }
  displayW = Math.max(240, Math.floor(displayW));
  displayH = Math.max(180, Math.floor(displayH));

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (recordingPhase === 'countdown') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    const nowZoomed = onCanvasZoomClick(nx, ny);

    const rippleId = Date.now() + Math.random();
    setRipples((prev) => [
      ...prev.slice(-2),
      {
        id: rippleId,
        xPercent: nx * 100,
        yPercent: ny * 100,
        zoomingIn: nowZoomed,
      },
    ]);

    window.setTimeout(() => {
      setRipples((prev) => prev.filter((item) => item.id !== rippleId));
    }, 460);
  };

  const isRecording = recordingPhase === 'recording';
  const isCountingDown = recordingPhase === 'countdown';

  const systemAudioTitle = isScreenConnected
    ? hasSystemAudioTrack
      ? includeSystemAudio
        ? 'Звук вкладки включён в запись'
        : 'Звук вкладки выключен'
      : 'Выбранный источник не передаёт аудиодорожку (выберите вкладку с опцией звука)'
    : includeSystemAudio
      ? 'Звук вкладки будет запрошен при выборе экрана'
      : 'Звук вкладки отключён';

  return (
    <main className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#090A0D] relative overflow-hidden">
      {/* Subtle neutral stage vignette so the canvas stands as the singular focal anchor */}
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.03)_0%,transparent_70%)]"
        aria-hidden="true"
      />

      {/* Responsive fitted Canvas stage */}
      <div className="flex-1 min-h-0 w-full px-5 pt-5 pb-3 lg:px-8 lg:pt-7 lg:pb-4 flex items-center justify-center relative">
        <div
          ref={stageBoundsRef}
          className="w-full h-full flex items-center justify-center"
        >
          <div
            className="relative rounded-xl overflow-hidden shadow-[0_28px_80px_rgba(0,0,0,0.7)] ring-1 ring-white/[0.09] transition-[box-shadow] duration-200"
            style={{
              width: `${displayW}px`,
              height: `${displayH}px`,
            }}
          >
            <canvas
              ref={canvasRef}
              width={canvasWidth}
              height={canvasHeight}
              onClick={handleCanvasClick}
              aria-label="Холст предпросмотра. Нажмите на любую точку для плавного зума 1.75x"
              className={`w-full h-full block select-none ${
                isCountingDown
                  ? 'cursor-default'
                  : isZoomed
                    ? 'cursor-zoom-out'
                    : 'cursor-zoom-in'
              }`}
            />

            {/* Transient click-focus ripple (DOM overlay only — never recorded into video) */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {ripples.map((ripple) => (
                <span
                  key={ripple.id}
                  style={{
                    left: `${ripple.xPercent}%`,
                    top: `${ripple.yPercent}%`,
                  }}
                  className={`absolute w-10 h-10 rounded-full border-2 animate-zoom-ripple ${
                    ripple.zoomingIn ? 'border-white/90' : 'border-white/60'
                  }`}
                />
              ))}
            </div>

            {/* 3-2-1 Countdown UI Overlay (not recorded onto Canvas) */}
            {isCountingDown && (
              <div
                role="status"
                aria-live="assertive"
                className="absolute inset-0 bg-[#090A0D]/75 backdrop-blur-xs flex flex-col items-center justify-center gap-4 z-10"
              >
                <span className="font-mono tabular-nums text-7xl sm:text-8xl font-semibold text-[#F2F3F5] leading-none">
                  {countdownValue}
                </span>
                <p className="text-sm text-[#B4B9C2]">Подготовка к записи</p>
                <button
                  type="button"
                  onClick={onCancelCountdown}
                  className="mt-1 h-9 px-4 rounded-lg bg-[#181B22] hover:bg-[#21252F] border border-white/[0.1] text-[13px] font-medium text-[#F2F3F5] inline-flex items-center gap-2 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E6AD2]"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Отмена (Esc)</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Studio Control Dock */}
      <div className="shrink-0 px-5 pb-5 pt-1 flex items-center justify-center relative z-10">
        <div className="bg-[#111318] border border-white/[0.09] rounded-xl px-2.5 py-2 flex flex-wrap items-center justify-center gap-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.45)]">
          {/* Audio controls */}
          <button
            type="button"
            onClick={onToggleSystemAudio}
            disabled={isRecording || isCountingDown}
            title={systemAudioTitle}
            aria-pressed={includeSystemAudio}
            className={`h-9 px-3 rounded-lg text-[13px] font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-2 transition-colors duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E6AD2] ${
              includeSystemAudio
                ? 'bg-[#1D212B] text-[#F2F3F5] hover:bg-[#252A36]'
                : 'text-[#8A8F98] hover:text-[#F2F3F5] hover:bg-white/[0.04]'
            }`}
          >
            {includeSystemAudio ? (
              <Volume2
                className={`w-4 h-4 ${
                  isScreenConnected && !hasSystemAudioTrack
                    ? 'text-[#8A8F98]'
                    : 'text-[#5E6AD2]'
                }`}
                aria-hidden="true"
              />
            ) : (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Звук вкладки</span>
          </button>

          <button
            type="button"
            onClick={onToggleMic}
            disabled={isRecording || isCountingDown}
            aria-pressed={includeMic}
            title={includeMic ? 'Выключить микрофон' : 'Включить запись с микрофона'}
            className={`h-9 px-3 rounded-lg text-[13px] font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-2 transition-colors duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E6AD2] ${
              includeMic
                ? 'bg-[#1D212B] text-[#F2F3F5] hover:bg-[#252A36]'
                : 'text-[#8A8F98] hover:text-[#F2F3F5] hover:bg-white/[0.04]'
            }`}
          >
            {includeMic ? (
              <Mic className="w-4 h-4 text-[#30A46C]" aria-hidden="true" />
            ) : (
              <MicOff className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Микрофон</span>
          </button>

          <div className="h-5 w-px bg-white/[0.08] mx-1 hidden sm:block" aria-hidden="true" />

          {/* Primary Start / Stop Recording Action */}
          {isRecording ? (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onStopRecording}
                title="Остановить запись (⌘⇧Space / Ctrl+Shift+Space)"
                className="h-9 px-4 rounded-lg text-[13px] font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 bg-[#E5484D] hover:bg-[#F2555A] text-white transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5484D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111318]"
              >
                <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span>Стоп</span>
              </button>
              <span className="font-mono tabular-nums text-[13px] font-medium text-[#F2F3F5] pr-1 whitespace-nowrap shrink-0">
                {formatDuration(elapsedSeconds)}
              </span>
            </div>
          ) : isCountingDown ? (
            <button
              type="button"
              onClick={onCancelCountdown}
              title="Отменить отсчёт (Esc или ⌘⇧Space)"
              className="h-9 px-4 rounded-lg text-[13px] font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-2 bg-[#21252F] hover:bg-[#2A2F3D] text-[#F2F3F5] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E6AD2]"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Отменить ({countdownValue})</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartRecording}
              title="Начать запись (⌘⇧Space / Ctrl+Shift+Space)"
              className="h-9 px-4 rounded-lg text-[13px] font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 bg-[#E5484D] hover:bg-[#F2555A] text-white transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5484D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111318]"
            >
              <Circle className="w-3 h-3 fill-current" aria-hidden="true" />
              <span>Начать запись</span>
            </button>
          )}

          <div className="h-5 w-px bg-white/[0.08] mx-1 hidden sm:block" aria-hidden="true" />

          {/* Smooth Zoom indicator / reset */}
          {isZoomed ? (
            <button
              type="button"
              onClick={onResetZoom}
              className="h-9 px-3 rounded-lg text-[13px] font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-2 bg-[#5E6AD2]/20 text-[#C7CEFF] hover:bg-[#5E6AD2]/30 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E6AD2]"
              title="Вернуть масштаб 1× (клавиша R)"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="font-mono tabular-nums">1.75×</span>
              <span>Сбросить</span>
            </button>
          ) : (
            <span className="h-9 px-2.5 inline-flex items-center gap-1.5 text-[12px] text-[#8A8F98] whitespace-nowrap shrink-0 select-none">
              <span className="font-mono tabular-nums text-[#B4B9C2]">1.0×</span>
              <span className="text-white/20" aria-hidden="true">
                ·
              </span>
              <span>Клик по холсту — зум</span>
            </span>
          )}

          {/* Disconnect real screen capture button */}
          {isScreenConnected && !isRecording && !isCountingDown && (
            <>
              <div className="h-5 w-px bg-white/[0.08] mx-0.5 hidden sm:block" aria-hidden="true" />
              <button
                type="button"
                onClick={onDisconnectScreen}
                title="Остановить захват экрана и вернуться в демо-режим"
                className="h-9 px-2.5 rounded-lg text-[13px] font-medium text-[#8A8F98] hover:text-[#F2F3F5] hover:bg-white/[0.05] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E6AD2]"
              >
                <MonitorOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden md:inline">Отключить</span>
              </button>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
