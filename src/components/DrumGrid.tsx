'use client';

import React, { useState, useEffect } from 'react';
import { InstrumentId, DrumGrid as DrumGridType, INSTRUMENTS } from '@/types';
import { Volume2 } from 'lucide-react';

interface DrumGridProps {
  grid: DrumGridType;
  currentStep: number | null;
  isPlaying: boolean;
  onStepToggle: (instId: InstrumentId, stepIdx: number, active: boolean) => void;
  onAudition: (instId: InstrumentId) => void;
}

export default function DrumGrid({
  grid,
  currentStep,
  isPlaying,
  onStepToggle,
  onAudition
}: DrumGridProps) {
  const [isMouseDown, setIsMouseDown] = useState(false);
  const [dragMode, setDragMode] = useState<boolean | null>(null);

  const patternLength = grid['kick']?.length || 16;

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
    <div className="w-full overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/40 p-4 backdrop-blur-xl md:p-6">
      {/* Scrollable Container for mobile devices */}
      <div 
        className="overflow-x-auto overflow-y-hidden scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent pb-3"
        style={{ scrollbarGutter: 'stable' }}
      >
        <div 
          className="select-none space-y-3"
          style={{ minWidth: `${120 + patternLength * 40 - 4}px` }}
        >
          
          {/* Header step numbers */}
          <div className="flex items-center h-10 md:h-12 gap-2">
            {/* Left spacing to align with instrument labels */}
            <div className="w-28 flex-shrink-0 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Instruments
            </div>
            
            {/* Step numbers */}
            <div 
              className="grid flex-1 gap-1"
              style={{ gridTemplateColumns: `repeat(${patternLength}, 36px)` }}
            >
              {Array.from({ length: patternLength }).map((_, idx) => {
                const isCurrent = currentStep === idx && isPlaying;
                // Grouping steps in beats (1-4, 5-8, 9-12, 13-16) for visual clarity
                const isBeatStart = idx % 4 === 0;
                
                return (
                  <div
                    key={idx}
                    className={`flex flex-col items-center justify-center py-1 w-9 flex-shrink-0 transition-colors duration-250 ${
                      isCurrent 
                        ? 'text-amber-400' 
                        : 'text-slate-500'
                    }`}
                  >
                    <span className={`text-[10px] md:text-xs font-semibold ${isBeatStart ? 'text-slate-400' : ''}`}>
                      {idx + 1}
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
                  className="flex w-28 flex-shrink-0 items-center justify-between pr-3 text-left font-medium text-slate-300 transition-colors hover:text-white"
                  title={`Click to test ${inst.name}`}
                >
                  <span className="text-xs md:text-sm tracking-wide">{inst.name}</span>
                  <Volume2 size={13} className="opacity-0 transition-opacity group-hover/row:opacity-50 hover:opacity-100 text-slate-400" />
                </button>

                {/* Step grid buttons */}
                <div 
                  className="grid flex-1 gap-1"
                  style={{ gridTemplateColumns: `repeat(${patternLength}, 36px)` }}
                >
                  {grid[inst.id].map((step, idx) => {
                    const isActive = step.active;
                    const isCurrentStep = currentStep === idx && isPlaying;
                    
                    // Style helpers for grouping beats
                    const beatIndex = Math.floor(idx / 4);
                    const isEvenBeat = beatIndex % 2 === 0;
                    
                    // Color customization per instrument
                    const activeColorClass = inst.color;
                    
                    return (
                      <button
                        key={idx}
                        onMouseDown={() => handleStepMouseDown(inst.id, idx, isActive)}
                        onMouseEnter={() => handleStepMouseEnter(inst.id, idx, isActive)}
                        className={`relative w-9 h-9 flex-shrink-0 rounded-md md:rounded-lg border box-border transition-colors duration-150 ${
                          isActive
                            ? `${activeColorClass} border-transparent shadow-lg text-white`
                            : isEvenBeat
                              ? 'bg-slate-800/30 border-slate-700/50 hover:bg-slate-800/60'
                              : 'bg-slate-800/10 border-slate-700/30 hover:bg-slate-800/40'
                        }`}
                        style={{ touchAction: 'none' }} // Prevents mobile touch scrolling interference during drag
                        aria-label={`Toggle ${inst.name} step ${idx + 1}`}
                      >
                        {/* Dot light indicator */}
                        <span 
                          className={`absolute inset-0 m-auto h-2 w-2 rounded-full transition-colors duration-150 ${
                            isActive 
                              ? 'bg-white opacity-85' 
                              : isCurrentStep
                                ? 'bg-amber-400 opacity-70'
                                : 'bg-transparent'
                          }`}
                        />
                        {/* Current Step Highlight Overlay */}
                        {isCurrentStep && (
                          <div className="absolute inset-0 rounded-md md:rounded-lg pointer-events-none ring-2 ring-white ring-offset-1 ring-offset-slate-900 z-10" />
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
      <div className="mt-4 flex items-center justify-between border-t border-slate-800/60 pt-3 text-[10px] md:text-xs text-slate-500">
        <div className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-sm bg-slate-800 border border-slate-700/50" />
          <span>Beat groupings are shaded alternately</span>
        </div>
        <p>💡 Tip: Click and drag across steps to toggle them quickly.</p>
      </div>
    </div>
  );
}
export type { DrumGridProps };
