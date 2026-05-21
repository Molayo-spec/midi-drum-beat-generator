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
      <div className="overflow-x-auto scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
        <div className="min-w-[640px] select-none space-y-3">
          
          {/* Header step numbers */}
          <div className="flex items-center">
            {/* Left spacing to align with instrument labels */}
            <div className="w-28 flex-shrink-0 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Instruments
            </div>
            
            {/* Step numbers */}
            <div 
              className="grid flex-1 gap-1 md:gap-1.5"
              style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}
            >
              {Array.from({ length: 16 }).map((_, idx) => {
                const isCurrent = currentStep === idx && isPlaying;
                // Grouping steps in beats (1-4, 5-8, 9-12, 13-16) for visual clarity
                const isBeatStart = idx % 4 === 0;
                
                return (
                  <div
                    key={idx}
                    className={`flex flex-col items-center py-1 transition-all duration-200 ${
                      isCurrent 
                        ? 'text-white scale-110 font-bold' 
                        : 'text-slate-500'
                    }`}
                  >
                    <span className={`text-[10px] md:text-xs ${isBeatStart ? 'text-slate-400 font-semibold' : ''}`}>
                      {idx + 1}
                    </span>
                    <div 
                      className={`mt-1 h-1 w-1 rounded-full transition-all duration-300 ${
                        isCurrent 
                          ? 'bg-amber-400 shadow-md shadow-amber-400/50 scale-125' 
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
              <div key={inst.id} className="flex items-center group/row">
                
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
                  className="grid flex-1 gap-1 md:gap-1.5"
                  style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}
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
                        className={`relative aspect-square w-full rounded-md md:rounded-lg border transition-all duration-150 ${
                          isActive
                            ? `${activeColorClass} border-transparent shadow-lg text-white`
                            : isEvenBeat
                              ? 'bg-slate-800/30 border-slate-700/50 hover:bg-slate-800/60'
                              : 'bg-slate-800/10 border-slate-700/30 hover:bg-slate-800/40'
                        } ${
                          isCurrentStep 
                            ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900 scale-105 z-10' 
                            : ''
                        }`}
                        style={{ touchAction: 'none' }} // Prevents mobile touch scrolling interference during drag
                        aria-label={`Toggle ${inst.name} step ${idx + 1}`}
                      >
                        {/* Dot light indicator */}
                        <span 
                          className={`absolute inset-0 m-auto h-2 w-2 rounded-full transition-all duration-300 ${
                            isActive 
                              ? 'bg-white opacity-80 scale-110' 
                              : isCurrentStep
                                ? 'bg-amber-400 opacity-60 scale-100'
                                : 'bg-transparent'
                          }`}
                        />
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
