import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, X } from 'lucide-react';
import { CanvasStage } from './components/CanvasStage';
import { InspectorSidebar } from './components/InspectorSidebar';
import { TopBar } from './components/TopBar';
import { useStudioRecorder } from './hooks/useStudioRecorder';
import {
  createInitialCameraState,
  renderStudioFrame,
  resetCameraZoom,
  toggleCameraZoom,
} from './lib/canvasCompositor';
import { exportVideoFragmentToGif } from './lib/gifExporter';
import {
  buildRecordingFilename,
  CanvasSettings,
  DEFAULT_SETTINGS,
  formatDuration,
  formatFileSize,
  getCanvasDimensions,
  SavedGif,
} from './types/studio';

function detectIsMac(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
}

function triggerDownload(url: string, filename: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function App() {
  const [settings, setSettings] = useState<CanvasSettings>(DEFAULT_SETTINGS);
  const [isZoomed, setIsZoomed] = useState(false);
  const [showSaveToast, setShowSaveToast] = useState(false);

  // GIF export state
  const [isExportingGif, setIsExportingGif] = useState(false);
  const [gifProgress, setGifProgress] = useState(0);
  const [gifError, setGifError] = useState<string | null>(null);
  const [lastGif, setLastGif] = useState<SavedGif | null>(null);
  const gifAbortRef = useRef<AbortController | null>(null);
  const lastGifUrlRef = useRef<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const settingsRef = useRef<CanvasSettings>(settings);
  settingsRef.current = settings;

  const cameraRef = useRef(createInitialCameraState());

  const recordShortcutLabel = useMemo(
    () => (detectIsMac() ? '⌘⇧Space' : 'Ctrl+Shift+Space'),
    []
  );

  const dimensions = useMemo(
    () => getCanvasDimensions(settings.aspectRatio, settings.resolution),
    [settings.aspectRatio, settings.resolution]
  );

  const recorder = useStudioRecorder({
    canvasRef,
    aspectRatio: settings.aspectRatio,
    resolution: settings.resolution,
  });

  // Show save toast & clear stale GIF preview whenever a new recording completes
  useEffect(() => {
    if (recorder.lastRecording) {
      setShowSaveToast(true);
      setGifError(null);
      setLastGif(null);
    }
  }, [recorder.lastRecording]);

  // Cleanup GIF object URL & active abort controller on unmount
  useEffect(() => {
    return () => {
      gifAbortRef.current?.abort();
      if (lastGifUrlRef.current) {
        URL.revokeObjectURL(lastGifUrlRef.current);
      }
    };
  }, []);

  const handleSettingsChange = useCallback((patch: Partial<CanvasSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleCanvasZoomClick = useCallback((nx: number, ny: number): boolean => {
    const nextZoomed = toggleCameraZoom(cameraRef.current, nx, ny, performance.now());
    setIsZoomed(nextZoomed);
    return nextZoomed;
  }, []);

  const handleResetZoom = useCallback(() => {
    resetCameraZoom(cameraRef.current, performance.now());
    setIsZoomed(false);
  }, []);

  const handleExportGif = useCallback(
    async ({
      startSec,
      durationSec,
      maxWidth,
    }: {
      startSec: number;
      durationSec: number;
      maxWidth: number;
    }) => {
      const recording = recorder.lastRecording;
      if (!recording || isExportingGif) return;

      gifAbortRef.current?.abort();
      const abortController = new AbortController();
      gifAbortRef.current = abortController;

      setGifError(null);
      setGifProgress(0);
      setIsExportingGif(true);

      try {
        const result = await exportVideoFragmentToGif({
          videoUrl: recording.url,
          totalDurationSec: recording.durationSec,
          startSec,
          durationSec,
          fps: 12,
          maxWidth,
          signal: abortController.signal,
          onProgress: (percent) => setGifProgress(percent),
        });

        if (lastGifUrlRef.current) {
          URL.revokeObjectURL(lastGifUrlRef.current);
        }
        const gifUrl = URL.createObjectURL(result.blob);
        lastGifUrlRef.current = gifUrl;

        const filename = buildRecordingFilename('gif');
        triggerDownload(gifUrl, filename);

        setLastGif({
          url: gifUrl,
          filename,
          sizeBytes: result.blob.size,
          durationSec,
          width: result.width,
          height: result.height,
        });
      } catch (err) {
        const error = err as DOMException | Error;
        if (error.name !== 'AbortError') {
          setGifError(error.message || 'Не удалось экспортировать GIF.');
        }
      } finally {
        if (gifAbortRef.current === abortController) {
          gifAbortRef.current = null;
        }
        setIsExportingGif(false);
      }
    },
    [isExportingGif, recorder.lastRecording]
  );

  const handleCancelGifExport = useCallback(() => {
    gifAbortRef.current?.abort();
    gifAbortRef.current = null;
    setIsExportingGif(false);
    setGifProgress(0);
  }, []);

  // Single 60 FPS Canvas compositing loop decoupled from React re-renders
  useEffect(() => {
    let rafId = 0;

    const tick = (nowMs: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d', { alpha: false });
        if (ctx) {
          renderStudioFrame(
            ctx,
            canvas.width,
            canvas.height,
            settingsRef.current,
            cameraRef.current,
            recorder.videoRef.current,
            nowMs
          );
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [recorder.videoRef]);

  // Global keyboard shortcuts:
  // - Cmd+Shift+Space (macOS) / Ctrl+Shift+Space (Win/Linux): Start / Stop recording
  // - Esc: Cancel 3-2-1 countdown
  // - R: Reset smooth zoom to 1x
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isRecordToggle =
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey &&
        !event.altKey &&
        event.code === 'Space';

      if (isRecordToggle) {
        event.preventDefault();
        event.stopPropagation();
        if (recorder.recordingPhase === 'idle') {
          recorder.startRecordingFlow();
        } else if (recorder.recordingPhase === 'countdown') {
          recorder.cancelCountdown();
        } else if (recorder.recordingPhase === 'recording') {
          recorder.stopRecording();
        }
        return;
      }

      const target = event.target as HTMLElement | null;
      const isEditable =
        target !== null &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (event.key === 'Escape' && recorder.recordingPhase === 'countdown') {
        event.preventDefault();
        recorder.cancelCountdown();
        return;
      }

      if (
        !isEditable &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        event.code === 'KeyR' &&
        cameraRef.current.isZoomed
      ) {
        event.preventDefault();
        handleResetZoom();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [handleResetZoom, recorder]);

  const isFormatLocked = recorder.recordingPhase !== 'idle';

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#090A0D] text-[#F2F3F5]">
      <TopBar
        isScreenConnected={recorder.isScreenConnected}
        screenLabel={recorder.screenLabel}
        canvasWidth={dimensions.width}
        canvasHeight={dimensions.height}
        recordingPhase={recorder.recordingPhase}
        elapsedSeconds={recorder.elapsedSeconds}
        onSelectScreen={recorder.startScreenCapture}
      />

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
        <CanvasStage
          canvasRef={canvasRef}
          canvasWidth={dimensions.width}
          canvasHeight={dimensions.height}
          isScreenConnected={recorder.isScreenConnected}
          hasSystemAudioTrack={recorder.hasSystemAudioTrack}
          includeSystemAudio={recorder.includeSystemAudio}
          includeMic={recorder.includeMic}
          isZoomed={isZoomed}
          recordingPhase={recorder.recordingPhase}
          countdownValue={recorder.countdownValue}
          elapsedSeconds={recorder.elapsedSeconds}
          onCanvasZoomClick={handleCanvasZoomClick}
          onResetZoom={handleResetZoom}
          onToggleSystemAudio={recorder.toggleSystemAudio}
          onToggleMic={recorder.toggleMic}
          onStartRecording={recorder.startRecordingFlow}
          onCancelCountdown={recorder.cancelCountdown}
          onStopRecording={recorder.stopRecording}
          onDisconnectScreen={recorder.stopScreenCapture}
        />

        <InspectorSidebar
          settings={settings}
          isFormatLocked={isFormatLocked}
          lastRecording={recorder.lastRecording}
          isExportingGif={isExportingGif}
          gifProgress={gifProgress}
          gifError={gifError}
          lastGif={lastGif}
          recordShortcutLabel={recordShortcutLabel}
          onChange={handleSettingsChange}
          onExportGif={handleExportGif}
          onCancelGifExport={handleCancelGifExport}
        />
      </div>

      {/* Non-blocking status notifications (errors / saved recording) */}
      {(recorder.errorMessage || (showSaveToast && recorder.lastRecording)) && (
        <div className="fixed bottom-5 left-5 z-30 flex flex-col gap-2.5 max-w-[380px] pointer-events-none">
          {recorder.errorMessage && (
            <div
              role="alert"
              className="pointer-events-auto bg-[#16181F] border border-[#E5484D]/35 rounded-xl px-4 py-3 shadow-[0_16px_40px_rgba(0,0,0,0.55)] flex items-start gap-3"
            >
              <AlertCircle
                className="w-4 h-4 text-[#E5484D] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <p className="text-[13px] text-[#E4E6EB] leading-snug flex-1">
                {recorder.errorMessage}
              </p>
              <button
                type="button"
                onClick={recorder.clearError}
                aria-label="Закрыть сообщение об ошибке"
                className="text-[#8A8F98] hover:text-[#F2F3F5] p-0.5 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {showSaveToast && recorder.lastRecording && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-auto bg-[#16181F] border border-white/[0.1] rounded-xl px-4 py-3 shadow-[0_16px_40px_rgba(0,0,0,0.55)] flex items-start gap-3"
            >
              <CheckCircle2
                className="w-4 h-4 text-[#30A46C] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-medium text-[#F2F3F5]">
                  Запись сохранена
                </p>
                <p className="mt-0.5 text-[12px] text-[#8A8F98] font-mono tabular-nums truncate">
                  {formatDuration(recorder.lastRecording.durationSec)} ·{' '}
                  {formatFileSize(recorder.lastRecording.sizeBytes)} ·{' '}
                  {recorder.lastRecording.resolutionLabel}
                </p>
                <a
                  href={recorder.lastRecording.url}
                  download={recorder.lastRecording.filename}
                  className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#8E9BFF] hover:text-[#B4BDFF] transition-colors"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Скачать ещё раз</span>
                </a>
              </div>
              <button
                type="button"
                onClick={() => setShowSaveToast(false)}
                aria-label="Закрыть уведомление о сохранении"
                className="text-[#8A8F98] hover:text-[#F2F3F5] p-0.5 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
