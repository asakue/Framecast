import { useEffect, useState } from 'react';
import { Check, Download, Film, X } from 'lucide-react';
import {
  AspectRatioKey,
  BackgroundMode,
  CanvasSettings,
  DEFAULT_SETTINGS,
  formatDuration,
  formatFileSize,
  getCanvasDimensions,
  getTargetBitrate,
  GRADIENT_PRESETS,
  MAX_GIF_DURATION_SEC,
  ResolutionKey,
  SavedGif,
  SavedRecording,
  SOLID_PRESETS,
} from '../types/studio';

interface InspectorSidebarProps {
  settings: CanvasSettings;
  isFormatLocked: boolean;
  lastRecording: SavedRecording | null;
  isExportingGif: boolean;
  gifProgress: number;
  gifError: string | null;
  lastGif: SavedGif | null;
  recordShortcutLabel: string;
  onChange: (patch: Partial<CanvasSettings>) => void;
  onExportGif: (params: { startSec: number; durationSec: number; maxWidth: number }) => void;
  onCancelGifExport: () => void;
}

const ASPECT_OPTIONS: AspectRatioKey[] = ['16:9', '4:3', '1:1'];
const RESOLUTION_OPTIONS: Array<{ key: ResolutionKey; label: string }> = [
  { key: '720p', label: '720p' },
  { key: '1080p', label: '1080p' },
  { key: '4k', label: '4K' },
];
const GIF_WIDTH_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 480, label: '480px' },
  { value: 720, label: '720px' },
];

export function InspectorSidebar({
  settings,
  isFormatLocked,
  lastRecording,
  isExportingGif,
  gifProgress,
  gifError,
  lastGif,
  recordShortcutLabel,
  onChange,
  onExportGif,
  onCancelGifExport,
}: InspectorSidebarProps) {
  const dims = getCanvasDimensions(settings.aspectRatio, settings.resolution);
  const bitrateMbps = Math.round(getTargetBitrate(settings.resolution) / 1_000_000);

  const [gifStartSec, setGifStartSec] = useState(0);
  const [gifDurationSec, setGifDurationSec] = useState(5);
  const [gifMaxWidth, setGifMaxWidth] = useState(720);

  // Reset GIF clip range cleanly whenever a new recording completes
  useEffect(() => {
    if (!lastRecording) return;
    setGifStartSec(0);
    setGifDurationSec(Math.min(MAX_GIF_DURATION_SEC, Math.max(1, lastRecording.durationSec)));
  }, [lastRecording]);

  const totalRecDuration = lastRecording ? Math.max(1, lastRecording.durationSec) : 1;
  const maxStartSec = Math.max(0, totalRecDuration - 1);
  const maxFragmentDuration = Math.min(
    MAX_GIF_DURATION_SEC,
    Math.max(1, totalRecDuration - gifStartSec)
  );
  const clampedFragmentDuration = Math.min(gifDurationSec, maxFragmentDuration);

  const handleStartChange = (nextStart: number) => {
    setGifStartSec(nextStart);
    const nextMaxDur = Math.min(MAX_GIF_DURATION_SEC, Math.max(1, totalRecDuration - nextStart));
    if (gifDurationSec > nextMaxDur) {
      setGifDurationSec(nextMaxDur);
    }
  };

  const hasModifiedComposition =
    settings.padding !== DEFAULT_SETTINGS.padding ||
    settings.borderRadius !== DEFAULT_SETTINGS.borderRadius ||
    settings.shadow !== DEFAULT_SETTINGS.shadow;

  const setBackgroundMode = (mode: BackgroundMode) => {
    onChange({ backgroundMode: mode });
  };

  return (
    <aside
      aria-label="Настройки холста"
      className="w-full lg:w-[304px] shrink-0 bg-[#111318] border-t lg:border-t-0 lg:border-l border-white/[0.08] overflow-y-auto flex flex-col"
    >
      {/* Section 1: Background */}
      <section className="p-5 border-b border-white/[0.07]">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-[13px] font-semibold text-[#F2F3F5]">Фон</h2>

          <div
            role="tablist"
            aria-label="Тип фона"
            className="inline-flex items-center p-0.5 rounded-lg bg-[#181B22] border border-white/[0.06]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={settings.backgroundMode === 'gradient'}
              onClick={() => setBackgroundMode('gradient')}
              className={`px-2.5 py-1 text-[12px] font-medium rounded-md whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E6AD2] ${
                settings.backgroundMode === 'gradient'
                  ? 'bg-[#262B37] text-[#F2F3F5]'
                  : 'text-[#8A8F98] hover:text-[#F2F3F5]'
              }`}
            >
              Градиент
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={settings.backgroundMode === 'solid'}
              onClick={() => setBackgroundMode('solid')}
              className={`px-2.5 py-1 text-[12px] font-medium rounded-md whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E6AD2] ${
                settings.backgroundMode === 'solid'
                  ? 'bg-[#262B37] text-[#F2F3F5]'
                  : 'text-[#8A8F98] hover:text-[#F2F3F5]'
              }`}
            >
              Цвет
            </button>
          </div>
        </div>

        {settings.backgroundMode === 'gradient' ? (
          <div className="grid grid-cols-5 gap-2">
            {GRADIENT_PRESETS.map((preset) => {
              const isSelected = settings.gradientId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onChange({ backgroundMode: 'gradient', gradientId: preset.id })
                  }
                  title={preset.name}
                  aria-label={`Градиент ${preset.name}`}
                  aria-pressed={isSelected}
                  className="group flex flex-col items-center gap-1.5 cursor-pointer focus-visible:outline-none"
                >
                  <span
                    className={`w-full aspect-square rounded-lg relative flex items-center justify-center transition-transform duration-150 group-hover:scale-[1.04] group-focus-visible:ring-2 group-focus-visible:ring-[#5E6AD2] ${
                      isSelected
                        ? 'ring-2 ring-[#F2F3F5] ring-offset-2 ring-offset-[#111318]'
                        : 'ring-1 ring-white/15'
                    }`}
                    style={{ background: preset.css }}
                  >
                    {isSelected && (
                      <Check
                        className="w-3.5 h-3.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  <span
                    className={`text-[11px] truncate max-w-full ${
                      isSelected ? 'text-[#F2F3F5] font-medium' : 'text-[#8A8F98]'
                    }`}
                  >
                    {preset.name}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3.5">
            <div className="grid grid-cols-6 gap-2">
              {SOLID_PRESETS.map((preset) => {
                const isSelected =
                  settings.solidColor.toLowerCase() === preset.color.toLowerCase();
                const isLight =
                  preset.id === 'warm-stone' || preset.id === 'pure-ivory';
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onChange({ backgroundMode: 'solid', solidColor: preset.color })
                    }
                    title={preset.name}
                    aria-label={`Цвет ${preset.name}`}
                    aria-pressed={isSelected}
                    className={`w-full aspect-square rounded-lg flex items-center justify-center transition-transform duration-150 hover:scale-[1.05] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E6AD2] ${
                      isSelected
                        ? 'ring-2 ring-[#F2F3F5] ring-offset-2 ring-offset-[#111318]'
                        : 'ring-1 ring-white/15'
                    }`}
                    style={{ backgroundColor: preset.color }}
                  >
                    {isSelected && (
                      <Check
                        className={`w-3.5 h-3.5 ${
                          isLight ? 'text-[#090A0D]' : 'text-white'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <label className="flex items-center justify-between h-9 px-3 rounded-lg bg-[#181B22] border border-white/[0.07] cursor-pointer hover:border-white/[0.15] transition-colors">
              <span className="text-[12px] text-[#8A8F98]">Свой оттенок</span>
              <span className="flex items-center gap-2.5">
                <span className="font-mono tabular-nums text-[12px] text-[#F2F3F5] uppercase">
                  {settings.solidColor}
                </span>
                <input
                  type="color"
                  value={settings.solidColor}
                  onChange={(e) =>
                    onChange({ backgroundMode: 'solid', solidColor: e.target.value })
                  }
                  aria-label="Выбрать произвольный цвет фона"
                  className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer p-0"
                />
              </span>
            </label>
          </div>
        )}
      </section>

      {/* Section 2: Composition sliders */}
      <section className="p-5 border-b border-white/[0.07] space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-semibold text-[#F2F3F5]">Композиция</h2>
          {hasModifiedComposition && (
            <button
              type="button"
              onClick={() =>
                onChange({
                  padding: DEFAULT_SETTINGS.padding,
                  borderRadius: DEFAULT_SETTINGS.borderRadius,
                  shadow: DEFAULT_SETTINGS.shadow,
                })
              }
              className="text-[12px] text-[#8A8F98] hover:text-[#F2F3F5] transition-colors cursor-pointer focus-visible:outline-none focus-visible:underline"
            >
              Сбросить
            </button>
          )}
        </div>

        {/* Padding slider */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-[13px]">
            <label htmlFor="slider-padding" className="text-[#C7CBD4]">
              Отступы
            </label>
            <span className="font-mono tabular-nums text-[12px] text-[#8A8F98]">
              {settings.padding} px
            </span>
          </div>
          <input
            id="slider-padding"
            type="range"
            min={0}
            max={160}
            step={2}
            value={settings.padding}
            onChange={(e) => onChange({ padding: Number(e.target.value) })}
            className="studio-slider"
          />
        </div>

        {/* Border Radius slider */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-[13px]">
            <label htmlFor="slider-radius" className="text-[#C7CBD4]">
              Скругление углов
            </label>
            <span className="font-mono tabular-nums text-[12px] text-[#8A8F98]">
              {settings.borderRadius} px
            </span>
          </div>
          <input
            id="slider-radius"
            type="range"
            min={0}
            max={40}
            step={1}
            value={settings.borderRadius}
            onChange={(e) => onChange({ borderRadius: Number(e.target.value) })}
            className="studio-slider"
          />
        </div>

        {/* Shadow slider */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-[13px]">
            <label htmlFor="slider-shadow" className="text-[#C7CBD4]">
              Тень
            </label>
            <span className="font-mono tabular-nums text-[12px] text-[#8A8F98]">
              {settings.shadow}%
            </span>
          </div>
          <input
            id="slider-shadow"
            type="range"
            min={0}
            max={100}
            step={1}
            value={settings.shadow}
            onChange={(e) => onChange({ shadow: Number(e.target.value) })}
            className="studio-slider"
          />
        </div>
      </section>

      {/* Section 3: Canvas Aspect Ratio & Export Quality */}
      <section className="p-5 border-b border-white/[0.07] space-y-4">
        <h2 className="text-[13px] font-semibold text-[#F2F3F5]">Холст и экспорт</h2>

        {/* Aspect Ratio */}
        <div className="space-y-2">
          <span className="block text-[12px] text-[#8A8F98]">Соотношение сторон</span>
          <div
            role="group"
            aria-label="Соотношение сторон холста"
            className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#181B22] border border-white/[0.06]"
          >
            {ASPECT_OPTIONS.map((ratio) => {
              const isSelected = settings.aspectRatio === ratio;
              return (
                <button
                  key={ratio}
                  type="button"
                  disabled={isFormatLocked}
                  aria-pressed={isSelected}
                  onClick={() => onChange({ aspectRatio: ratio })}
                  className={`h-8 rounded-md font-mono tabular-nums text-[12px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E6AD2] ${
                    isSelected
                      ? 'bg-[#262B37] text-[#F2F3F5]'
                      : 'text-[#8A8F98] hover:text-[#F2F3F5]'
                  }`}
                >
                  {ratio}
                </button>
              );
            })}
          </div>
        </div>

        {/* Resolution */}
        <div className="space-y-2">
          <span className="block text-[12px] text-[#8A8F98]">Разрешение видео</span>
          <div
            role="group"
            aria-label="Разрешение экспорта"
            className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#181B22] border border-white/[0.06]"
          >
            {RESOLUTION_OPTIONS.map((option) => {
              const isSelected = settings.resolution === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  disabled={isFormatLocked}
                  aria-pressed={isSelected}
                  onClick={() => onChange({ resolution: option.key })}
                  className={`h-8 rounded-md font-mono tabular-nums text-[12px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E6AD2] ${
                    isSelected
                      ? 'bg-[#262B37] text-[#F2F3F5]'
                      : 'text-[#8A8F98] hover:text-[#F2F3F5]'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Clean unboxed export summary */}
        <div className="pt-1 flex items-center justify-between text-[12px] text-[#8A8F98]">
          <span className="font-mono tabular-nums">
            {dims.width} × {dims.height}
          </span>
          <span className="font-mono tabular-nums">
            60 FPS · {bitrateMbps} Мбит/с
          </span>
        </div>

        {isFormatLocked && (
          <p className="text-[12px] text-[#8A8F98] leading-snug">
            Размер холста зафиксирован до завершения записи.
          </p>
        )}
      </section>

      {/* Section 4: Post-Recording GIF Fragment Export (up to 15s) */}
      {lastRecording && (
        <section className="p-5 border-b border-white/[0.07] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[13px] font-semibold text-[#F2F3F5]">
              Экспорт в GIF
            </h2>
            <span className="font-mono tabular-nums text-[11px] text-[#8A8F98]">
              до {MAX_GIF_DURATION_SEC} с · 12 FPS
            </span>
          </div>

          <p className="text-[12px] text-[#8A8F98] leading-snug">
            Последняя запись:{' '}
            <span className="font-mono tabular-nums text-[#C7CBD4]">
              {formatDuration(lastRecording.durationSec)}
            </span>{' '}
            ·{' '}
            <span className="font-mono tabular-nums text-[#C7CBD4]">
              {formatFileSize(lastRecording.sizeBytes)}
            </span>
          </p>

          {/* Clip start & duration sliders when clip > 1s */}
          {totalRecDuration > 1 && (
            <div className="space-y-3.5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[12px]">
                  <label htmlFor="slider-gif-start" className="text-[#C7CBD4]">
                    Начало фрагмента
                  </label>
                  <span className="font-mono tabular-nums text-[#8A8F98]">
                    {formatDuration(gifStartSec)}
                  </span>
                </div>
                <input
                  id="slider-gif-start"
                  type="range"
                  min={0}
                  max={maxStartSec}
                  step={1}
                  disabled={isExportingGif}
                  value={gifStartSec}
                  onChange={(e) => handleStartChange(Number(e.target.value))}
                  className="studio-slider disabled:opacity-50"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-[12px]">
                  <label htmlFor="slider-gif-duration" className="text-[#C7CBD4]">
                    Длительность
                  </label>
                  <span className="font-mono tabular-nums text-[#8A8F98]">
                    {clampedFragmentDuration} с ({formatDuration(gifStartSec)}–
                    {formatDuration(gifStartSec + clampedFragmentDuration)})
                  </span>
                </div>
                <input
                  id="slider-gif-duration"
                  type="range"
                  min={1}
                  max={maxFragmentDuration}
                  step={1}
                  disabled={isExportingGif || maxFragmentDuration <= 1}
                  value={clampedFragmentDuration}
                  onChange={(e) => setGifDurationSec(Number(e.target.value))}
                  className="studio-slider disabled:opacity-50"
                />
              </div>
            </div>
          )}

          {/* GIF Width quality selector */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] text-[#8A8F98]">Ширина GIF</span>
            <div
              role="group"
              aria-label="Ширина GIF"
              className="inline-flex items-center p-0.5 rounded-lg bg-[#181B22] border border-white/[0.06]"
            >
              {GIF_WIDTH_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  disabled={isExportingGif}
                  aria-pressed={gifMaxWidth === opt.value}
                  onClick={() => setGifMaxWidth(opt.value)}
                  className={`px-2.5 py-1 rounded-md font-mono tabular-nums text-[11px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer disabled:opacity-45 ${
                    gifMaxWidth === opt.value
                      ? 'bg-[#262B37] text-[#F2F3F5]'
                      : 'text-[#8A8F98] hover:text-[#F2F3F5]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Export / Progress controls */}
          {isExportingGif ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-[#C7CBD4]">Кодирование GIF…</span>
                <span className="font-mono tabular-nums text-[#F2F3F5]">
                  {gifProgress}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full bg-[#5E6AD2] transition-[width] duration-150"
                  style={{ width: `${gifProgress}%` }}
                />
              </div>
              <button
                type="button"
                onClick={onCancelGifExport}
                className="w-full h-8 rounded-lg bg-[#181B22] hover:bg-[#21252F] border border-white/[0.08] text-[12px] font-medium text-[#C7CBD4] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Отменить экспорт</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() =>
                onExportGif({
                  startSec: gifStartSec,
                  durationSec: clampedFragmentDuration,
                  maxWidth: gifMaxWidth,
                })
              }
              className="w-full h-9 px-3.5 rounded-lg bg-[#5E6AD2] hover:bg-[#6E7BF2] text-white text-[13px] font-medium whitespace-nowrap inline-flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E6AD2] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111318]"
            >
              <Film className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Сохранить GIF ({clampedFragmentDuration} с)</span>
            </button>
          )}

          {gifError && (
            <p role="alert" className="text-[12px] text-[#E5484D] leading-snug">
              {gifError}
            </p>
          )}

          {lastGif && !isExportingGif && (
            <div className="pt-0.5 flex items-center justify-between gap-2 text-[12px]">
              <span className="font-mono tabular-nums text-[#30A46C] truncate">
                GIF · {formatFileSize(lastGif.sizeBytes)}
              </span>
              <a
                href={lastGif.url}
                download={lastGif.filename}
                className="inline-flex items-center gap-1 text-[#8E9BFF] hover:text-[#B4BDFF] whitespace-nowrap shrink-0 transition-colors"
              >
                <Download className="w-3 h-3" aria-hidden="true" />
                <span>Скачать ещё раз</span>
              </a>
            </div>
          )}
        </section>
      )}

      {/* Quiet keyboard & zoom reference */}
      <div className="mt-auto p-5 space-y-2 text-[12px] text-[#6E7480]">
        <p>Клик по холсту плавно приближает кадр в 1.75×, повторный клик возвращает 1×.</p>
        <div className="space-y-1 text-[#5C626E]">
          <p className="flex items-center justify-between gap-2">
            <span>Старт / стоп записи</span>
            <span className="font-mono text-[#8A8F98]">{recordShortcutLabel}</span>
          </p>
          <p className="flex items-center justify-between gap-2">
            <span>Сбросить масштаб</span>
            <span className="font-mono text-[#8A8F98]">R</span>
          </p>
          <p className="flex items-center justify-between gap-2">
            <span>Отменить отсчёт</span>
            <span className="font-mono text-[#8A8F98]">Esc</span>
          </p>
        </div>
      </div>
    </aside>
  );
}
