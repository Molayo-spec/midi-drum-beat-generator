import React, { useState, useEffect } from 'react';
import { InstrumentId, DrumGrid as DrumGridType, INSTRUMENTS } from '@/types';
import { Volume2, Copy, Clipboard, CopyPlus, Trash2, Clock } from 'lucide-react';
import { Language, t } from '@/utils/i18n';

const getInstrumentRgb = (id: InstrumentId): string => {
  switch (id) {
    case 'kick': return '124, 132, 222';
    case 'snare': return '229, 124, 144';
    case 'closedHat': return '229, 169, 106';
    case 'openHat': return '110, 190, 159';
    case 'clap': return '98, 177, 194';
    default: return '255, 255, 255';
  }
};

interface DrumGridProps {
  grid: DrumGridType;
  currentStep: number | null;
  isPlaying: boolean;
  onStepToggle: (instId: InstrumentId, stepIdx: number, active: boolean) => void;
  onAudition: (instId: InstrumentId) => void;
  currentBar: number;
  onBarChange: (barIdx: number) => void;
  hasCopiedBar: boolean;
  onCopyBar: () => void;
  onPasteBar: () => void;
  onDuplicateBar1: () => void;
  onClearBar: () => void;
  appliedTimingLabel: string;
  lang: Language;
}

export default function DrumGrid({
  grid,
  currentStep,
  isPlaying,
  onStepToggle,
  onAudition,
  currentBar,
  onBarChange,
  hasCopiedBar,
  onCopyBar,
  onPasteBar,
  onDuplicateBar1,
  onClearBar,
  appliedTimingLabel,
  lang
}: DrumGridProps) {
  const [isMouseDown, setIsMouseDown] = useState(false);
  const [dragMode, setDragMode] = useState<boolean | null>(null);

  const patternLength = grid['kick']?.length || 16;
  const startIdx = currentBar * 16;

  // Global mouse up event listener to cancel drag-selection safely
  useEffect(() => {
    const handleMouseUp = () => {
      setIsMouseDown(false);
      setDragMode(null);
    };
    window.addEventListener('mouseup', handleMouseUp);
    return () => window.removeEventListener('mouseup', handleMouseUp);
  }, []);

  const handleStepMouseDown = (instId: InstrumentId, stepIdx: number, active: boolean) => {
    setIsMouseDown(true);
    const nextState = !active;
    setDragMode(nextState);
    onStepToggle(instId, stepIdx, nextState);
  };

  const handleStepMouseEnter = (instId: InstrumentId, stepIdx: number, active: boolean) => {
    if (isMouseDown && dragMode !== null && active !== dragMode) {
      onStepToggle(instId, stepIdx, dragMode);
    }
  };

  return (
    <div className="w-full overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B1220] p-4 backdrop-blur-xl md:p-6">
      
      {/* Top Header Row (Always visible for Timing Feel badge & Step index descriptor) */}
      <div className="mb-4 flex items-center justify-between border-b border-white/[0.06] pb-3 flex-wrap gap-3">
        {/* Left Side: Switcher / Actions (if patternLength > 16) or title info */}
        <div className="flex items-center flex-wrap gap-3">
          {patternLength > 16 ? (
            <>
              {/* Bar Selector */}
              <div className="flex items-center gap-1.5 bg-[#101726]/[0.6] p-1 rounded-xl border border-white/[0.08]">
                {Array.from({ length: Math.ceil(patternLength / 16) }).map((_, barIdx) => {
                  const isActive = currentBar === barIdx;
                  const startStep = barIdx * 16 + 1;
                  const endStep = (barIdx + 1) * 16;
                  return (
                    <button
                      key={barIdx}
                      onClick={() => onBarChange(barIdx)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold tracking-wide transition-all duration-200 ${
                        isActive
                          ? 'bg-[#D8B56A]/[0.2] text-[#E7C98A] border border-[#D8B56A]/[0.25]'
                          : 'text-[#9AA4B5] hover:text-[#E9EDF5] hover:bg-white/[0.04]'
                      }`}
                    >
                      {t('barLabel', lang)} {barIdx + 1} <span className="opacity-60 font-medium">({startStep}-{endStep})</span>
                    </button>
                  );
                })}
              </div>

              {/* Bar Actions Toolkit */}
              <div className="flex items-center gap-1 bg-[#101726]/[0.6] p-1 rounded-xl border border-white/[0.08]">
                <button
                  onClick={onCopyBar}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold tracking-wide text-[#9AA4B5] hover:text-[#E9EDF5] hover:bg-white/[0.04] transition-all duration-200 flex items-center gap-1"
                  title="Copy current bar pattern"
                >
                  <Copy size={13} />
                  <span>{t('copyBar', lang)}</span>
                </button>

                <button
                  onClick={onPasteBar}
                  disabled={!hasCopiedBar}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold tracking-wide transition-all duration-200 flex items-center gap-1 ${
                    hasCopiedBar
                      ? 'text-[#9AA4B5] hover:text-[#E9EDF5] hover:bg-white/[0.04] cursor-pointer'
                      : 'text-slate-600 cursor-not-allowed opacity-50'
                  }`}
                  title="Paste copied pattern to current bar"
                >
                  <Clipboard size={13} />
                  <span>{t('pasteBar', lang)}</span>
                </button>

                <button
                  onClick={onDuplicateBar1}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold tracking-wide text-[#9AA4B5] hover:text-[#E9EDF5] hover:bg-white/[0.04] transition-all duration-200 flex items-center gap-1"
                  title="Duplicate Bar 1 to all other bars"
                >
                  <CopyPlus size={13} />
                  <span>{t('duplicateBar1', lang)}</span>
                </button>

                <div className="w-px h-4 bg-white/[0.08] mx-0.5" />

                <button
                  onClick={onClearBar}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold tracking-wide text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-all duration-200 flex items-center gap-1"
                  title="Clear current bar steps (No confirm)"
                >
                  <Trash2 size={13} />
                  <span>{t('clearBar', lang)}</span>
                </button>
              </div>
            </>
          ) : (
            <div className="text-xs font-bold text-[#9AA4B5] uppercase tracking-wider pl-1.5">
              {t('sequencerTitle', lang)}
            </div>
          )}
        </div>

        {/* Right Side: Groove/Timing badge & step details */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#9AA4B5] bg-[#101726]/[0.6] border border-white/[0.08] px-3 py-1.5 rounded-xl">
            <Clock size={12} className="text-[#E7C98A]" />
            <span>{t('grooveTiming', lang)}</span>
            <span className="text-[#E7C98A] font-bold">{appliedTimingLabel}</span>
          </div>
          <span className="text-xs font-medium text-[#9AA4B5] bg-white/[0.02] border border-white/[0.06] px-2.5 py-1.5 rounded-xl">
            {t('viewingSteps', lang)}{startIdx + 1} - {startIdx + 16}{t('ofSteps', lang)}{patternLength}
          </span>
        </div>
      </div>

      {/* Scrollable Container (Locks at 756px max content minWidth, preventing scrollbar jitter) */}
      <div 
        className="overflow-x-auto overflow-y-hidden scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent pb-3"
        style={{ scrollbarGutter: 'stable' }}
      >
        <div 
          className="select-none space-y-3"
          style={{ minWidth: '756px' }}
        >
          
          {/* Header step numbers */}
          <div className="flex items-center h-10 md:h-12 gap-2">
            {/* Left spacing to align with instrument labels */}
            <div className="w-28 flex-shrink-0 text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t('instruments', lang)}
            </div>
            
            {/* Step numbers (Fixed 16 Columns) */}
            <div 
              className="grid flex-1 gap-1"
              style={{ gridTemplateColumns: 'repeat(16, 36px)' }}
            >
              {Array.from({ length: 16 }).map((_, idx) => {
                const globalIdx = startIdx + idx;
                const isCurrent = currentStep === globalIdx && isPlaying;
                const isBeatStart = globalIdx % 4 === 0;
                
                return (
                  <div
                    key={idx}
                    className={`flex flex-col items-center justify-center py-0.5 w-9 flex-shrink-0 transition-colors duration-250 ${
                      isCurrent 
                        ? 'text-amber-400' 
                        : 'text-slate-500'
                    }`}
                  >
                    {/* Local index */}
                    <span className={`text-[10px] md:text-xs font-semibold leading-tight ${isBeatStart ? 'text-slate-400' : ''}`}>
                      {idx + 1}
                    </span>
                    {/* Global index tracker */}
                    <span className="text-[8px] text-slate-600 tracking-tighter leading-none mt-0.5">
                      {globalIdx + 1}
                    </span>
                    <div 
                      className={`mt-1 h-1 w-1 rounded-full transition-colors duration-250 ${
                        isCurrent 
                          ? 'bg-amber-400 shadow-md shadow-amber-400/50' 
                          : 'bg-transparent'
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Drum instrument rows */}
          {INSTRUMENTS.map((inst) => {
            return (
              <div key={inst.id} className="flex items-center group/row h-10 md:h-12 gap-2">
                
                {/* Instrument Label button (Audition sound on click) */}
                <button
                  onClick={() => onAudition(inst.id)}
                  className="flex w-28 flex-shrink-0 items-center justify-between pr-3 text-left font-medium text-[#9AA4B5] transition-colors hover:text-[#E9EDF5]"
                  title={`Click to test ${inst.name}`}
                >
                  <span className="text-xs md:text-sm tracking-wide">{inst.name}</span>
                  <Volume2 size={13} className="opacity-0 transition-opacity group-hover/row:opacity-50 hover:opacity-100 text-[#9AA4B5]" />
                </button>

                {/* Step grid buttons (Fixed 16 columns mapped to global indices) */}
                <div 
                  className="grid flex-1 gap-1"
                  style={{ gridTemplateColumns: 'repeat(16, 36px)' }}
                >
                  {Array.from({ length: 16 }).map((_, idx) => {
                    const globalIdx = startIdx + idx;
                    const step = grid[inst.id][globalIdx] || { active: false, velocity: 100, offset: 0 };
                    const isActive = step.active;
                    const isCurrentStep = currentStep === globalIdx && isPlaying;
                    
                    // Style helpers for grouping beats based on global beat index
                    const beatIndex = Math.floor(globalIdx / 4);
                    const isEvenBeat = beatIndex % 2 === 0;
                    
                    // Dynamic styling based on velocity and offset
                    const velocity = step.velocity ?? 100;
                    const normalized = Math.max(0, Math.min(1, velocity / 127));
                    const alpha = 0.45 + normalized * 0.55;
                    const rgb = getInstrumentRgb(inst.id);
                    const hasOffset = (step.offset ?? 0) !== 0;

                    const buttonStyle: React.CSSProperties = { touchAction: 'none' };
                    if (isActive) {
                      buttonStyle.backgroundColor = `rgba(${rgb}, ${alpha})`;
                      buttonStyle.boxShadow = `0 4px 14px -1px rgba(${rgb}, ${normalized * 0.25})`;
                    }

                    // Localized tooltip text
                    const localizedInstName = t(inst.id, lang);
                    const offsetSign = (step.offset ?? 0) > 0 ? `+${step.offset}` : `${step.offset ?? 0}`;
                    const tooltipText = lang === 'ko'
                      ? `${localizedInstName} ${globalIdx + 1}${t('step', lang)} | ${t('velocity', lang)}: ${velocity} | ${t('offset', lang)}: ${offsetSign}${t('ticks', lang)}`
                      : `${localizedInstName} ${t('step', lang)} ${globalIdx + 1} | ${t('velocity', lang)}: ${velocity} | ${t('offset', lang)}: ${offsetSign} ${t('ticks', lang)}`;
                    
                    return (
                      <button
                        key={idx}
                        onMouseDown={() => handleStepMouseDown(inst.id, globalIdx, isActive)}
                        onMouseEnter={() => handleStepMouseEnter(inst.id, globalIdx, isActive)}
                        className={`relative w-9 h-9 flex-shrink-0 rounded-md md:rounded-lg border box-border transition-colors duration-150 ${
                          isActive
                            ? 'border-transparent text-white'
                            : isEvenBeat
                              ? 'bg-white/[0.03] border-white/[0.08] hover:bg-white/[0.06]'
                              : 'bg-white/[0.01] border-white/[0.04] hover:bg-white/[0.03]'
                        }`}
                        style={buttonStyle} // Prevents mobile touch scrolling interference during drag
                        title={tooltipText}
                        aria-label={`Toggle ${inst.name} step ${globalIdx + 1}`}
                      >
                        {/* Dot light indicator */}
                        <span 
                          className={`absolute inset-0 m-auto h-2 w-2 rounded-full transition-colors duration-150 ${
                            isActive 
                              ? 'bg-white opacity-85' 
                              : isCurrentStep
                                ? 'bg-[#E7C98A] opacity-70'
                                : 'bg-transparent'
                          }`}
                        />
                        {/* Velocity Mini-Bar */}
                        {isActive && (
                          <div className="absolute bottom-1 left-1.5 right-1.5 h-0.5 bg-white/10 rounded-full overflow-hidden pointer-events-none">
                            <div
                               className="h-full bg-white/70 rounded-full"
                               style={{ width: `${25 + normalized * 75}%` }}
                            />
                          </div>
                        )}

                        {/* Offset Indicator Dot */}
                        {isActive && hasOffset && (
                          <span className="absolute top-1 right-1 w-1 h-1 rounded-full bg-amber-400 opacity-80 pointer-events-none" />
                        )}

                        {/* Current Step Highlight Overlay */}
                        {isCurrentStep && (
                          <div className="absolute inset-0 rounded-md md:rounded-lg pointer-events-none ring-2 ring-[#E7C98A] ring-offset-1 ring-offset-[#0B1220] z-10" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      
      {/* Grid instruction footer */}
      <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-[10px] md:text-xs text-[#9AA4B5]">
        <div className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-sm bg-white/[0.06] border border-white/[0.08]" />
          <span>{t('beatGroupTip', lang)}</span>
        </div>
        <p>{t('clickDragTip', lang)}</p>
      </div>
    </div>
  );
}
export type { DrumGridProps };

