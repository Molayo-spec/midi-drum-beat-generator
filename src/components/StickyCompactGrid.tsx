'use client';

import React from 'react';
import { DrumGrid as DrumGridType, INSTRUMENTS } from '@/types';

export interface StickyCompactGridProps {
  grid: DrumGridType;
  patternLength: number;
  currentBar: number;
  currentStep: number | null;
  isPlaying: boolean;
  onBarChange: (barIdx: number) => void;
}

export default function StickyCompactGrid({
  grid,
  patternLength,
  currentBar,
  currentStep,
  isPlaying,
  onBarChange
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
    <div className="fixed top-0 left-0 right-0 z-50 w-full border-b border-slate-800/80 bg-slate-950/85 py-2 px-4 backdrop-blur-xl shadow-md shadow-slate-950/30 transition-all duration-300">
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
                                ? 'bg-slate-800/30 border-slate-700/40'
                                : 'bg-slate-900/40 border-slate-800/30'
                          } ${
                            isCurrent
                              ? 'ring-[1px] ring-amber-400 scale-105 z-10'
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

        {/* Right Side: Micro Bar Selector */}
        {totalBars > 1 ? (
          <div className="flex items-center gap-1.5 bg-slate-900/40 p-1 rounded-lg border border-slate-800/60 shrink-0">
            {Array.from({ length: totalBars }).map((_, barIdx) => {
              const isActive = currentBar === barIdx;
              const isPlayingBar = isPlaying && currentStep !== null && Math.floor(currentStep / 16) === barIdx;

              return (
                <button
                  key={barIdx}
                  onClick={() => onBarChange(barIdx)}
                  className={`relative px-2 py-0.5 rounded text-[10px] font-bold transition-all duration-200 ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                  }`}
                >
                  Bar {barIdx + 1}
                  {/* Amber dot for currently playing bar */}
                  {isPlayingBar && (
                    <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-amber-400 shadow-sm animate-pulse" />
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="text-[10px] font-bold text-slate-500 bg-slate-900/20 border border-slate-850 px-2 py-0.5 rounded-lg shrink-0">
            Bar 1/1
          </div>
        )}

      </div>
    </div>
  );
}
