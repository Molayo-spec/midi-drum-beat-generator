import React, { useState, useEffect } from 'react';
import { BassStep, BassScale } from '@/utils/bassTypes';
import { Language, t } from '@/utils/i18n';
import { Volume2, RotateCcw, Clock } from 'lucide-react';

interface BassGridProps {
  steps: BassStep[];
  currentStep: number | null;
  isPlaying: boolean;
  onStepToggle: (stepIdx: number, active: boolean) => void;
  onClearBass: () => void;
  currentBar: number;
  onBarChange: (barIdx: number) => void;
  patternLength: 16 | 32 | 64;
  lang: Language;
  onAudition: () => void;
  keyVal: string;
  scale: BassScale;
}

function getScaleLabel(scale: BassScale, lang: Language): string {
  const labels: Record<BassScale, Record<Language, string>> = {
    minor: { ko: '단음계 (Minor)', en: 'Minor' },
    major: { ko: '장음계 (Major)', en: 'Major' },
    minorPentatonic: { ko: '마이너 펜타토닉', en: 'Minor Pentatonic' },
    majorPentatonic: { ko: '메이저 펜타토닉', en: 'Major Pentatonic' }
  };
  return labels[scale]?.[lang] || scale;
}

export default function BassGrid({
  steps,
  currentStep,
  isPlaying,
  onStepToggle,
  onClearBass,
  currentBar,
  onBarChange,
  patternLength,
  lang,
  onAudition,
  keyVal,
  scale
}: BassGridProps) {
  const [isMouseDown, setIsMouseDown] = useState(false);
  const [dragMode, setDragMode] = useState<boolean | null>(null);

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

  const handleStepMouseDown = (stepIdx: number, active: boolean) => {
    setIsMouseDown(true);
    const nextState = !active;
    setDragMode(nextState);
    onStepToggle(stepIdx, nextState);
  };

  const handleStepMouseEnter = (stepIdx: number, active: boolean) => {
    if (isMouseDown && dragMode !== null && active !== dragMode) {
      onStepToggle(stepIdx, dragMode);
    }
  };

  return (
    <div className="w-full overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B1220] p-4 backdrop-blur-xl md:p-6">
      
      {/* Top Header: Bar Selector & Reset Actions */}
      <div className="mb-4 flex items-center justify-between border-b border-white/[0.06] pb-3 flex-wrap gap-3">
        
        {/* Left: Bar Pagination Selectors */}
        <div className="flex items-center flex-wrap gap-3">
          {patternLength > 16 ? (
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
                    {t('barLabel', lang)} {barIdx + 1}
                    <span className="ml-1 text-[9px] opacity-60 font-normal">
                      ({startStep}-{endStep})
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="text-xs font-semibold text-[#9AA4B5] bg-[#101726]/[0.4] border border-white/[0.06] px-3.5 py-1.5 rounded-xl">
              1 {t('barLabel', lang)} (16 Steps)
            </div>
          )}
        </div>

        {/* Right: Clear/Reset Action */}
        <button
          onClick={onClearBass}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/[0.15] bg-rose-500/[0.05] px-3.5 py-2.5 text-xs font-semibold text-rose-400 transition-all hover:bg-rose-500/[0.12]"
        >
          <RotateCcw size={13} />
          <span>{lang === 'ko' ? '베이스 비우기' : 'Clear Bass'}</span>
        </button>
      </div>

      {/* Grid Sequencer Row */}
      <div className="flex items-center py-2 overflow-x-auto select-none no-scrollbar">
        
        {/* Instrument Trigger / Audition Button */}
        <button
          onClick={onAudition}
          className="flex w-28 flex-shrink-0 items-center justify-between pr-3 text-left font-medium text-[#9AA4B5] transition-colors hover:text-[#E9EDF5] group/row"
          title={lang === 'ko' ? '클릭 시 베이스 사운드를 테스트합니다' : 'Click to test bass sound'}
        >
          <span className="text-xs md:text-sm tracking-wide font-bold">{lang === 'ko' ? '베이스라인' : 'Bassline'}</span>
          <Volume2 size={13} className="opacity-40 transition-opacity group-hover/row:opacity-100 text-[#9AA4B5]" />
        </button>

        {/* Step Buttons (16 viewport columns) */}
        <div 
          className="grid gap-1.5"
          style={{ gridTemplateColumns: 'repeat(16, 36px)' }}
        >
          {Array.from({ length: 16 }).map((_, idx) => {
            const globalIdx = startIdx + idx;
            const step = steps[globalIdx] || { active: false, midiNote: 36, noteName: 'C', octave: 2, velocity: 95, lengthSteps: 1, offset: 0 };
            const isActive = step.active;
            const isCurrentStep = currentStep === globalIdx && isPlaying;
            
            // Alternating Shading logic for beat groupings
            const beatIndex = Math.floor(globalIdx / 4);
            const isEvenBeat = beatIndex % 2 === 0;

            const velocity = step.velocity ?? 95;
            const normalized = Math.max(0, Math.min(1, velocity / 127));
            const alpha = 0.5 + normalized * 0.5; // range: 0.5 ~ 1.0

            const buttonStyle: React.CSSProperties = { touchAction: 'none' };
            if (isActive) {
              buttonStyle.backgroundColor = `rgba(216, 181, 106, ${alpha})`; // Luxury Gold
              buttonStyle.boxShadow = `0 4px 14px -1px rgba(216, 181, 106, ${normalized * 0.3})`;
            }

            const offsetSign = (step.offset ?? 0) > 0 ? `+${step.offset}` : `${step.offset ?? 0}`;
            const scaleLabel = getScaleLabel(scale, lang);

            let tooltipText = '';
            if (isActive) {
              tooltipText = lang === 'ko'
                ? `${step.noteName}${step.octave} (조: ${keyVal} ${scaleLabel}) | 벨로시티: ${velocity} | 길이: ${step.lengthSteps}스텝 | 오프셋: ${offsetSign}틱`
                : `${step.noteName}${step.octave} (Key: ${keyVal} ${scaleLabel}) | Velocity: ${velocity} | Length: ${step.lengthSteps} ${step.lengthSteps > 1 ? 'steps' : 'step'} | Offset: ${offsetSign} ${Math.abs(step.offset ?? 0) === 1 ? 'tick' : 'ticks'}`;
            } else {
              tooltipText = lang === 'ko'
                ? `베이스 스텝 ${globalIdx + 1} (조: ${keyVal} ${scaleLabel})`
                : `Bass Step ${globalIdx + 1} (Key: ${keyVal} ${scaleLabel})`;
            }

            return (
              <button
                key={idx}
                onMouseDown={() => handleStepMouseDown(globalIdx, isActive)}
                onMouseEnter={() => handleStepMouseEnter(globalIdx, isActive)}
                className={`relative w-9 h-9 flex-shrink-0 rounded-md md:rounded-lg border box-border transition-colors duration-150 flex items-center justify-center ${
                  isActive
                    ? 'border-transparent text-slate-950 font-bold'
                    : isEvenBeat
                      ? 'bg-white/[0.03] border-white/[0.08] hover:bg-white/[0.06]'
                      : 'bg-white/[0.01] border-white/[0.04] hover:bg-white/[0.03]'
                }`}
                style={buttonStyle}
                title={tooltipText}
                aria-label={`Toggle bass step ${globalIdx + 1}`}
              >
                {/* Note Name visual inside active cell */}
                {isActive ? (
                  <span className="text-[10px] tracking-tighter select-none pointer-events-none">
                    {step.noteName}{step.octave}
                  </span>
                ) : (
                  /* Soft dot playing indicator for inactive cell */
                  isCurrentStep && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#E7C98A]/70 animate-pulse" />
                  )
                )}

                {/* Tiny Amber Offset Indicator dot */}
                {isActive && step.offset !== 0 && (
                  <span className="absolute top-0.5 right-1 h-1 w-1 rounded-full bg-amber-400 animate-pulse" />
                )}

                {/* Playing step highlighter ring */}
                {isCurrentStep && (
                  <span className="absolute inset-0 rounded-md md:rounded-lg ring-2 ring-[#E7C98A] pointer-events-none" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tip guide */}
      <div className="mt-3 text-[10px] md:text-xs text-[#9AA4B5] flex items-center gap-1.5">
        <Clock size={12} className="text-[#E7C98A] shrink-0" />
        <span>
          {lang === 'ko'
            ? '마우스 드래그로 노트를 빠르게 토글할 수 있습니다. 활성화된 셀 위에 마우스를 올리면 벨로시티, 오프셋, 노트 길이 등 세부 정보가 표시됩니다.'
            : 'Click and drag to toggle steps. Hover over active cells to view velocity, offset, and note length details.'}
        </span>
      </div>
    </div>
  );
}
