import { useCallback, useEffect, useRef, useState } from 'react';
import {
  buildRecordingFilename,
  getCanvasDimensions,
  getTargetBitrate,
  pickSupportedMimeType,
  RecordingPhase,
  ResolutionKey,
  AspectRatioKey,
  SavedRecording,
} from '../types/studio';

interface UseStudioRecorderParams {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  aspectRatio: AspectRatioKey;
  resolution: ResolutionKey;
}

export interface StudioRecorderController {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  isScreenConnected: boolean;
  screenLabel: string | null;
  hasSystemAudioTrack: boolean;
  includeSystemAudio: boolean;
  includeMic: boolean;
  recordingPhase: RecordingPhase;
  countdownValue: number;
  elapsedSeconds: number;
  errorMessage: string | null;
  lastRecording: SavedRecording | null;
  startScreenCapture: () => Promise<void>;
  stopScreenCapture: () => void;
  toggleSystemAudio: () => void;
  toggleMic: () => Promise<void>;
  startRecordingFlow: () => void;
  cancelCountdown: () => void;
  stopRecording: () => void;
  clearError: () => void;
  dismissLastRecording: () => void;
}

function triggerFileDownload(url: string, filename: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function useStudioRecorder({
  canvasRef,
  aspectRatio,
  resolution,
}: UseStudioRecorderParams): StudioRecorderController {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const displayStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const canvasStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const countdownTimerRef = useRef<number | null>(null);
  const elapsedTimerRef = useRef<number | null>(null);
  const recordingStartMsRef = useRef<number>(0);

  const [isScreenConnected, setIsScreenConnected] = useState(false);
  const [screenLabel, setScreenLabel] = useState<string | null>(null);
  const [hasSystemAudioTrack, setHasSystemAudioTrack] = useState(false);
  const [includeSystemAudio, setIncludeSystemAudio] = useState(true);
  const [includeMic, setIncludeMic] = useState(false);
  const [recordingPhase, setRecordingPhase] = useState<RecordingPhase>('idle');
  const [countdownValue, setCountdownValue] = useState<number>(3);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastRecording, setLastRecording] = useState<SavedRecording | null>(null);

  // Keep refs in sync for callbacks
  const includeSystemAudioRef = useRef(includeSystemAudio);
  includeSystemAudioRef.current = includeSystemAudio;

  const includeMicRef = useRef(includeMic);
  includeMicRef.current = includeMic;

  const resolutionRef = useRef(resolution);
  resolutionRef.current = resolution;

  const aspectRatioRef = useRef(aspectRatio);
  aspectRatioRef.current = aspectRatio;

  const recordingPhaseRef = useRef(recordingPhase);
  recordingPhaseRef.current = recordingPhase;

  const lastRecordingUrlRef = useRef<string | null>(null);

  const clearTimers = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    if (elapsedTimerRef.current !== null) {
      window.clearInterval(elapsedTimerRef.current);
      elapsedTimerRef.current = null;
    }
  }, []);

  const cleanupRecordingResources = useCallback(() => {
    if (elapsedTimerRef.current !== null) {
      window.clearInterval(elapsedTimerRef.current);
      elapsedTimerRef.current = null;
    }
    if (canvasStreamRef.current) {
      canvasStreamRef.current.getTracks().forEach((track) => track.stop());
      canvasStreamRef.current = null;
    }
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, []);

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        cleanupRecordingResources();
        setRecordingPhase('idle');
      }
    } else {
      cleanupRecordingResources();
      setRecordingPhase('idle');
    }
  }, [cleanupRecordingResources]);

  const cancelCountdown = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setRecordingPhase('idle');
    setCountdownValue(3);
  }, []);

  const stopScreenCapture = useCallback(() => {
    if (recordingPhaseRef.current === 'countdown') {
      cancelCountdown();
    } else if (recordingPhaseRef.current === 'recording') {
      stopRecording();
    }

    if (displayStreamRef.current) {
      displayStreamRef.current.getTracks().forEach((track) => track.stop());
      displayStreamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }

    setIsScreenConnected(false);
    setScreenLabel(null);
    setHasSystemAudioTrack(false);
  }, [cancelCountdown, stopRecording]);

  const startScreenCapture = useCallback(async () => {
    setErrorMessage(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      setErrorMessage(
        'Ваш браузер не поддерживает захват экрана (getDisplayMedia). Откройте приложение в актуальном Chrome, Edge или Safari.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: { ideal: 60, max: 60 },
        },
        audio: includeSystemAudioRef.current,
      });

      // Release previous screen stream cleanly
      if (displayStreamRef.current) {
        displayStreamRef.current.getTracks().forEach((t) => t.stop());
      }

      displayStreamRef.current = stream;

      const videoTrack = stream.getVideoTracks()[0];
      const audioTracks = stream.getAudioTracks();
      setHasSystemAudioTrack(audioTracks.length > 0);
      setScreenLabel(videoTrack?.label || 'Экран');

      // Attach stream to offscreen video element
      if (!videoRef.current) {
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.autoplay = true;
        videoRef.current = video;
      }

      videoRef.current.srcObject = stream;
      await videoRef.current.play();

      setIsScreenConnected(true);

      // Handle native browser "Stop sharing" button
      if (videoTrack) {
        videoTrack.addEventListener(
          'ended',
          () => {
            if (recordingPhaseRef.current === 'countdown') {
              cancelCountdown();
            } else if (recordingPhaseRef.current === 'recording') {
              stopRecording();
            }
            if (displayStreamRef.current === stream) {
              stream.getTracks().forEach((t) => t.stop());
              displayStreamRef.current = null;
              if (videoRef.current) {
                videoRef.current.pause();
                videoRef.current.srcObject = null;
              }
              setIsScreenConnected(false);
              setScreenLabel(null);
              setHasSystemAudioTrack(false);
            }
          },
          { once: true }
        );
      }
    } catch (err) {
      const error = err as DOMException | Error;
      if (error.name === 'NotAllowedError' || error.name === 'AbortError') {
        // User dismissed picker or denied access
        setErrorMessage('Доступ к захвату экрана не предоставлен. Выберите вкладку или окно для записи.');
      } else {
        setErrorMessage(`Не удалось запустить захват экрана: ${error.message || 'неизвестная ошибка'}`);
      }
    }
  }, [cancelCountdown, stopRecording]);

  const toggleSystemAudio = useCallback(() => {
    setIncludeSystemAudio((prev) => !prev);
  }, []);

  const toggleMic = useCallback(async () => {
    setErrorMessage(null);

    if (includeMicRef.current) {
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach((track) => track.stop());
        micStreamRef.current = null;
      }
      setIncludeMic(false);
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMessage('Браузер не поддерживает запись с микрофона.');
      return;
    }

    try {
      const micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });

      micStreamRef.current = micStream;
      setIncludeMic(true);

      const micTrack = micStream.getAudioTracks()[0];
      if (micTrack) {
        micTrack.addEventListener(
          'ended',
          () => {
            if (micStreamRef.current === micStream) {
              micStreamRef.current = null;
              setIncludeMic(false);
            }
          },
          { once: true }
        );
      }
    } catch (err) {
      const error = err as DOMException | Error;
      if (error.name === 'NotAllowedError') {
        setErrorMessage('Доступ к микрофону запрещён. Разрешите микрофон в настройках браузера.');
      } else if (error.name === 'NotFoundError') {
        setErrorMessage('Микрофон не найден. Подключите устройство ввода звука.');
      } else {
        setErrorMessage(`Ошибка подключения микрофона: ${error.message || 'неизвестная ошибка'}`);
      }
      setIncludeMic(false);
    }
  }, []);

  const beginActualRecording = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) {
      setErrorMessage('Холст для записи не готов.');
      setRecordingPhase('idle');
      return;
    }

    if (typeof MediaRecorder === 'undefined') {
      setErrorMessage('Этот браузер не поддерживает MediaRecorder для локального экспорта видео.');
      setRecordingPhase('idle');
      return;
    }

    try {
      const canvasStream = canvas.captureStream(60);
      canvasStreamRef.current = canvasStream;

      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

      // Collect active audio tracks to mix via Web Audio API
      const audioTracksToMix: MediaStreamTrack[] = [];

      if (includeSystemAudioRef.current && displayStreamRef.current) {
        const sysTracks = displayStreamRef.current
          .getAudioTracks()
          .filter((t) => t.readyState === 'live');
        if (sysTracks.length > 0) {
          audioTracksToMix.push(sysTracks[0]);
        }
      }

      if (includeMicRef.current && micStreamRef.current) {
        const micTracks = micStreamRef.current
          .getAudioTracks()
          .filter((t) => t.readyState === 'live');
        if (micTracks.length > 0) {
          audioTracksToMix.push(micTracks[0]);
        }
      }

      if (audioTracksToMix.length > 0) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const audioCtx = new AudioCtx();
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume();
        }
        const destination = audioCtx.createMediaStreamDestination();

        for (const audioTrack of audioTracksToMix) {
          const source = audioCtx.createMediaStreamSource(new MediaStream([audioTrack]));
          source.connect(destination);
        }

        audioContextRef.current = audioCtx;
        const mixedAudioTrack = destination.stream.getAudioTracks()[0];
        if (mixedAudioTrack) {
          tracks.push(mixedAudioTrack);
        }
      }

      const combinedStream = new MediaStream(tracks);
      const { mimeType, extension } = pickSupportedMimeType();
      const targetBitrate = getTargetBitrate(resolutionRef.current);

      let recorder: MediaRecorder;
      try {
        const options: MediaRecorderOptions = {
          videoBitsPerSecond: targetBitrate,
        };
        if (mimeType) {
          options.mimeType = mimeType;
        }
        recorder = new MediaRecorder(combinedStream, options);
      } catch {
        recorder = new MediaRecorder(combinedStream);
      }

      recordedChunksRef.current = [];
      recordingStartMsRef.current = Date.now();
      setElapsedSeconds(0);

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        setErrorMessage('Во время записи произошла ошибка кодирования видео.');
        cleanupRecordingResources();
        setRecordingPhase('idle');
      };

      recorder.onstop = () => {
        const durationSec = Math.max(
          1,
          Math.round((Date.now() - recordingStartMsRef.current) / 1000)
        );
        const actualMime = recorder.mimeType || mimeType || 'video/webm';
        const finalExt = actualMime.includes('mp4') ? 'mp4' : extension;
        const blob = new Blob(recordedChunksRef.current, { type: actualMime });
        recordedChunksRef.current = [];

        cleanupRecordingResources();
        setRecordingPhase('idle');

        if (blob.size > 0) {
          if (lastRecordingUrlRef.current) {
            URL.revokeObjectURL(lastRecordingUrlRef.current);
          }
          const objectUrl = URL.createObjectURL(blob);
          lastRecordingUrlRef.current = objectUrl;

          const filename = buildRecordingFilename(finalExt);
          const dims = getCanvasDimensions(aspectRatioRef.current, resolutionRef.current);

          triggerFileDownload(objectUrl, filename);

          setLastRecording({
            url: objectUrl,
            filename,
            sizeBytes: blob.size,
            durationSec,
            resolutionLabel: `${dims.width} × ${dims.height}`,
            mimeType: actualMime,
          });
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecordingPhase('recording');

      elapsedTimerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - recordingStartMsRef.current) / 1000);
        setElapsedSeconds(elapsed);
      }, 250);
    } catch (err) {
      const error = err as Error;
      setErrorMessage(`Не удалось начать запись: ${error.message || 'ошибка MediaRecorder'}`);
      cleanupRecordingResources();
      setRecordingPhase('idle');
    }
  }, [canvasRef, cleanupRecordingResources]);

  const startRecordingFlow = useCallback(() => {
    if (recordingPhaseRef.current !== 'idle') return;
    setErrorMessage(null);
    setRecordingPhase('countdown');
    setCountdownValue(3);

    let remaining = 3;
    countdownTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        setCountdownValue(remaining);
      } else {
        if (countdownTimerRef.current !== null) {
          window.clearInterval(countdownTimerRef.current);
          countdownTimerRef.current = null;
        }
        void beginActualRecording();
      }
    }, 1000);
  }, [beginActualRecording]);

  const clearError = useCallback(() => setErrorMessage(null), []);

  const dismissLastRecording = useCallback(() => {
    setLastRecording(null);
  }, []);

  // Full cleanup on unmount
  useEffect(() => {
    return () => {
      clearTimers();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (displayStreamRef.current) {
        displayStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (canvasStreamRef.current) {
        canvasStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (audioContextRef.current) {
        void audioContextRef.current.close().catch(() => {});
      }
      if (lastRecordingUrlRef.current) {
        URL.revokeObjectURL(lastRecordingUrlRef.current);
      }
    };
  }, [clearTimers]);

  return {
    videoRef,
    isScreenConnected,
    screenLabel,
    hasSystemAudioTrack,
    includeSystemAudio,
    includeMic,
    recordingPhase,
    countdownValue,
    elapsedSeconds,
    errorMessage,
    lastRecording,
    startScreenCapture,
    stopScreenCapture,
    toggleSystemAudio,
    toggleMic,
    startRecordingFlow,
    cancelCountdown,
    stopRecording,
    clearError,
    dismissLastRecording,
  };
}
