import { MonitorUp, RefreshCw } from 'lucide-react';
import { formatDuration, RecordingPhase } from '../types/studio';

interface TopBarProps {
  isScreenConnected: boolean;
  screenLabel: string | null;
  canvasWidth: number;
  canvasHeight: number;
  recordingPhase: RecordingPhase;
  elapsedSeconds: number;
  onSelectScreen: () => void;
}

export function TopBar({
  isScreenConnected,
  screenLabel,
  canvasWidth,
  canvasHeight,
  recordingPhase,
  elapsedSeconds,
  onSelectScreen,
}: TopBarProps) {
  const isBusy = recordingPhase !== 'idle';

  return (
    <header className="h-14 shrink-0 bg-[#111318] border-b border-white/[0.08] px-5 flex items-center justify-between gap-8">
      {/* Zone 1: Single-element brand wordmark */}
      <span className="text-[15px] font-semibold tracking-tight text-[#F2F3F5] whitespace-nowrap shrink-0">
        Framecast
      </span>

      {/* Zone 2: Clean unboxed session metadata */}
      <div className="hidden sm:flex items-center gap-2.5 text-[13px] text-[#8A8F98] min-w-0">
        {recordingPhase === 'recording' ? (
          <span className="flex items-center gap-2 text-[#F2F3F5] whitespace-nowrap shrink-0">
            <span
              className="w-2 h-2 rounded-full bg-[#E5484D] animate-pulse"
              aria-hidden="true"
            />
            <span>Запись</span>
            <span className="font-mono tabular-nums text-[#E5484D]">
              {formatDuration(elapsedSeconds)}
            </span>
          </span>
        ) : (
          <span
            className={`truncate max-w-[240px] ${
              isScreenConnected ? 'text-[#30A46C]' : 'text-[#8A8F98]'
            }`}
            title={screenLabel ?? undefined}
          >
            {isScreenConnected ? 'Экран подключён' : 'Демо-режим'}
          </span>
        )}
        <span className="text-white/20" aria-hidden="true">
          ·
        </span>
        <span className="font-mono tabular-nums text-[#B4B9C2] whitespace-nowrap shrink-0">
          {canvasWidth} × {canvasHeight}
        </span>
        <span className="text-white/20" aria-hidden="true">
          ·
        </span>
        <span className="font-mono tabular-nums whitespace-nowrap shrink-0">60 FPS</span>
      </div>

      {/* Zone 3: Single primary capture action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onSelectScreen}
          disabled={isBusy}
          className="h-9 px-3.5 rounded-lg text-[13px] font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-2 transition-colors duration-150 bg-[#F2F3F5] text-[#090A0D] hover:bg-white active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E6AD2] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111318] cursor-pointer"
        >
          {isScreenConnected ? (
            <>
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Сменить экран</span>
            </>
          ) : (
            <>
              <MonitorUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Выбрать экран</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
