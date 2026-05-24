'use client';

import React from 'react';
import { DrumGrid as DrumGridType, INSTRUMENTS } from '@/types';
import { Language, t } from '@/utils/i18n';

export interface StickyCompactGridProps {
  grid: DrumGridType;
  patternLength: number;
  currentBar: number;
  currentStep: number | null;
  isPlaying: boolean;
  bpm: number;
  lang: Language;
  onBarChange: (barIdx: number) => void;
  onTogglePlayback: () => void;
  onSavePattern: () => void;
  onLoadPattern: () => void;
  onBpmChange: (bpm: number) => void;
}

export default function StickyCompactGrid({
  grid,
  patternLength,
  currentBar,
  currentStep,
  isPlaying,
  bpm,
  lang,
  onBarChange,
  onTogglePlayback,
  onSavePattern,
  onLoadPattern,
  onBpmChange
}: StickyCompactGridProps) {
  const startIdx = currentBar * 16;
  const totalBars = Math.ceil(patternLength / 16);

  const rowLabels: Record<string, string> = {
    kick: 'K',
    snare: 'S',
    closedHat: 'CH',
    openHat: 'OH',
    clap: 'CL'
  };

  return (
    <div className="fixed top-0 left-0 right-0 z-50 w-full border-b border-white/[0.08] bg-[#060912]/[0.9] py-2 px-4 backdrop-blur-xl shadow-md shadow-black/[0.3] transition-all duration-300">
      <div className="mx-auto max-w-6xl flex items-center justify-between gap-4 h-11 md:h-12">
        
        {/* Left/Center: Compact Grid Preview */}
        <div className="flex-1 overflow-x-auto scrollbar-none flex items-center justify-start min-w-0">
          <div className="flex flex-col gap-0.5 select-none min-w-[340px]">
            {INSTRUMENTS.map((inst) => {
              const rowSteps = grid[inst.id] || [];
              const instLabel = rowLabels[inst.id] || inst.name;

              return (
                <div key={inst.id} className="flex items-center gap-2 h-2.5">
                  {/* Ultra Miniature Label */}
                  <span className="w-5 text-[8px] font-extrabold text-slate-500 text-right pr-0.5">
                    {instLabel}
                  </span>

                  {/* 16 Cells Row */}
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: 16 }).map((_, idx) => {
                      const globalIdx = startIdx + idx;
                      const step = rowSteps[globalIdx] || { active: false, velocity: 100, offset: 0 };
                      const isActive = step.active;
                      const isCurrent = currentStep === globalIdx && isPlaying;
                      const hasOffset = step.offset !== 0;

                      // Shading for beat groupings (4-step groups)
                      const isEvenBeat = Math.floor(globalIdx / 4) % 2 === 0;

                      // Velocity scaling for active cell opacity
                      const cellOpacity = isActive ? 0.4 + (step.velocity / 127) * 0.6 : 1;

                      return (
                        <div
                          key={idx}
                          className={`relative w-4 h-2.5 rounded-[2px] border box-border cursor-default transition-all duration-100 ${
                            isActive
                              ? `${inst.color} border-transparent`
                              : isEvenBeat
                                ? 'bg-white/[0.03] border-white/[0.08]'
                                : 'bg-white/[0.01] border-white/[0.04]'
                          } ${
                            isCurrent
                              ? 'ring-[1px] ring-[#E7C98A] scale-105 z-10'
                              : ''
                          }`}
                          style={{ 
                            opacity: cellOpacity,
                            touchAction: 'none'
                          }}
                          title={`${inst.name} Step ${globalIdx + 1} | Velocity: ${step.velocity} | Offset: ${step.offset > 0 ? '+' : ''}${step.offset} ticks`}
                        >
                          {/* Offset indicator dot overlay */}
                          {isActive && hasOffset && (
                            <span 
                              className={`absolute left-1/2 -translate-x-1/2 w-0.5 h-0.5 rounded-full ${
                                step.offset > 0 
                                  ? 'bottom-[1px] bg-slate-950' 
                                  : 'top-[1px] bg-slate-950'
                              }`}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Center: Mini Transport, Checkpoint & BPM Controls */}
        <div className="flex items-center gap-2 bg-[#101726]/[0.4] px-2 py-1 rounded-xl border border-white/[0.08] mx-1 shrink-0">
          {/* Play/Stop */}
          <button
            onClick={onTogglePlayback}
            className={`flex items-center justify-center w-7 h-7 rounded-lg transition-all shrink-0 ${
              isPlaying
                ? 'bg-rose-500/[0.1] text-rose-400 border border-rose-500/[0.25]'
                : 'bg-[#D8B56A]/[0.1] text-[#E7C98A] border border-[#D8B56A]/[0.3] hover:bg-[#D8B56A]/[0.2]'
            }`}
            title={isPlaying ? t('stopTooltip', lang) : t('playTooltip', lang)}
          >
            {isPlaying ? (
              <span className="w-2 h-2 bg-rose-450 rounded-sm" />
            ) : (
              <span className="border-t-[4px] border-t-transparent border-b-[4px] border-b-transparent border-l-[7px] border-l-[#E7C98A] ml-0.5" />
            )}
          </button>

          <span className="h-4 w-px bg-white/[0.08] shrink-0" />

          {/* Save/Load Checkpoints */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={onSavePattern}
              className="px-1.5 py-1 rounded-lg bg-[#101726] hover:bg-white/[0.05] border border-white/[0.08] text-[9px] font-bold text-[#9AA4B5] hover:text-[#E9EDF5] transition-all"
              title={t('saveTooltip', lang)}
            >
              {lang === 'ko' ? '저장' : 'Save'}
            </button>
            <button
              onClick={onLoadPattern}
              className="px-1.5 py-1 rounded-lg bg-[#101726] hover:bg-white/[0.05] border border-white/[0.08] text-[9px] font-bold text-[#9AA4B5] hover:text-[#E9EDF5] transition-all"
              title={t('loadTooltip', lang)}
            >
              {lang === 'ko' ? '불러오기' : 'Load'}
            </button>
          </div>

          <span className="h-4 w-px bg-white/[0.08] shrink-0" />

          {/* BPM Mini Control */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[9px] font-extrabold text-slate-500 tracking-wider hidden xs:inline">BPM</span>

            {/* Range Slider for small devices and up */}
            <input
              type="range"
              min="60"
              max="200"
              value={bpm}
              onChange={(e) => onBpmChange(parseInt(e.target.value, 10))}
              className="w-12 sm:w-20 h-1 rounded bg-white/[0.06] border border-white/[0.04] appearance-none cursor-pointer accent-[#D8B56A] hidden sm:block"
            />

            {/* Number incrementers for mobile view */}
            <div className="flex items-center gap-1 sm:hidden">
              <button
                onClick={() => onBpmChange(Math.max(60, bpm - 1))}
                className="w-4 h-4 flex items-center justify-center bg-[#101726] hover:bg-white/[0.05] text-[#9AA4B5] rounded text-[9px] font-bold"
              >
                -
              </button>
              <span className="text-[10px] font-mono font-bold text-[#E7C98A] w-7 text-center">
                {bpm}
              </span>
              <button
                onClick={() => onBpmChange(Math.min(200, bpm + 1))}
                className="w-4 h-4 flex items-center justify-center bg-[#101726] hover:bg-white/[0.05] text-[#9AA4B5] rounded text-[9px] font-bold"
              >
                +
              </button>
            </div>

            <span className="text-[10px] font-mono font-bold text-[#E7C98A] w-7 text-right hidden sm:inline">
              {bpm}
            </span>
          </div>
        </div>

        {/* Right Side: Micro Bar Selector */}
        {totalBars > 1 ? (
          <div className="flex items-center gap-1.5 bg-[#101726]/[0.4] p-1 rounded-lg border border-white/[0.08] shrink-0">
            {Array.from({ length: totalBars }).map((_, barIdx) => {
              const isActive = currentBar === barIdx;
              const isPlayingBar = isPlaying && currentStep !== null && Math.floor(currentStep / 16) === barIdx;

              return (
                <button
                  key={barIdx}
                  onClick={() => onBarChange(barIdx)}
                  className={`relative px-2 py-0.5 rounded text-[10px] font-bold transition-all duration-200 ${
                    isActive
                      ? 'bg-[#D8B56A]/[0.2] text-[#E7C98A] border border-[#D8B56A]/[0.25] shadow-sm'
                      : 'text-[#9AA4B5] hover:text-[#E9EDF5] hover:bg-white/[0.04]'
                  }`}
                >
                  {t('barLabel', lang)} {barIdx + 1}
                  {/* Amber dot for currently playing bar */}
                  {isPlayingBar && (
                    <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[#E7C98A] shadow-sm animate-pulse" />
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="text-[10px] font-bold text-[#9AA4B5] bg-white/[0.02] border border-white/[0.06] px-2 py-0.5 rounded-lg shrink-0">
            {t('barLabel', lang)} 1/1
          </div>
        )}

      </div>
    </div>
  );
}
