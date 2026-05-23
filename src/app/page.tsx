'use client';

import React, { useState, useEffect, useRef } from 'react';
import { InstrumentId, DrumGrid as DrumGridType, createEmptyGrid, Step } from '@/types';
import { PRESETS, GENRE_PRESETS, buildPresetGrid } from '@/utils/presets';
import { AudioEngine } from '@/utils/audioEngine';
import { humanize, applyBarVariation, applyFill, simplify, randomize, swing, density, resizeGrid } from '@/utils/variations';
import { exportToMidi } from '@/utils/midiExport';
import {
  clampOffset,
  resetOffsets,
  applySwing,
  applyHumanizeTiming,
  applyLaidBackGroove,
  applyPushGroove,
  applyGroovePreset,
  GroovePresetId
} from '@/utils/groove';
import DrumGrid from '@/components/DrumGrid';
import ControlPanel from '@/components/ControlPanel';
import StickyCompactGrid from '@/components/StickyCompactGrid';
import { Sparkles, Music, HelpCircle, ArrowRight } from 'lucide-react';

/**
 * Sanitizes and upgrades old or legacy drum grid storage schemas.
 * Ensures the timing offsets exist and are properly clamped.
 */
const sanitizeGrid = (loadedGrid: unknown): DrumGridType => {
  const defaultGrid = createEmptyGrid();
  const cleanGrid = {} as DrumGridType;
  const instruments: InstrumentId[] = ['kick', 'snare', 'closedHat', 'openHat', 'clap'];

  const gridObj = loadedGrid && typeof loadedGrid === 'object' ? (loadedGrid as Record<string, unknown>) : null;

  instruments.forEach(inst => {
    const loadedSteps = gridObj?.[inst];
    if (Array.isArray(loadedSteps)) {
      cleanGrid[inst] = loadedSteps.map((stepItem: unknown) => {
        const stepObj = stepItem && typeof stepItem === 'object' ? (stepItem as Record<string, unknown>) : null;
        return {
          active: !!stepObj?.active,
          velocity: typeof stepObj?.velocity === 'number' ? Math.max(0, Math.min(127, stepObj.velocity)) : 100,
          offset: clampOffset(stepObj?.offset)
        };
      });
    } else {
      cleanGrid[inst] = defaultGrid[inst];
    }
  });

  return cleanGrid;
};

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const [grid, setGrid] = useState<DrumGridType>(createEmptyGrid());
  const [bpm, setBpm] = useState(120);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentStep, setCurrentStep] = useState<number | null>(null);
  const [selectedPresetId, setSelectedPresetId] = useState('');
  
  // Seed & Variation Params
  const [seed, setSeed] = useState(42);
  const [swingAmount, setSwingAmount] = useState(0);
  const [densityFactor, setDensityFactor] = useState(0);
  const [patternLength, setPatternLength] = useState(16);
  const [currentBar, setCurrentBar] = useState(0);
  const [copiedBarData, setCopiedBarData] = useState<Record<InstrumentId, Step[]> | null>(null);
  const [appliedTimingLabel, setAppliedTimingLabel] = useState('Standard (Clean)');
  const [completedSteps, setCompletedSteps] = useState({
    preset: false,
    groove: false,
    variation: false,
    fill: false,
    export: false,
  });
  const [lastExportPassed, setLastExportPassed] = useState<boolean | null>(null);

  // Manual Storage State & Feedback Toast
  const [hasSavedPattern, setHasSavedPattern] = useState(false);
  const [lastAutoSaveTime, setLastAutoSaveTime] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);

  // Audio Preview State
  const [previewVolume, setPreviewVolume] = useState(85);
  const [previewKit, setPreviewKit] = useState<'clean' | 'punchy'>('punchy');

  const audioEngineRef = useRef<AudioEngine | null>(null);

  // Load saved volume and kit on mount
  useEffect(() => {
    if (mounted) {
      const savedVolume = localStorage.getItem('midi_drum_preview_volume');
      const savedKit = localStorage.getItem('midi_drum_preview_kit');

      if (savedVolume !== null) {
        const vol = parseInt(savedVolume, 10);
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setPreviewVolume(vol);
        if (audioEngineRef.current) {
          audioEngineRef.current.setVolume(vol);
        }
      }
      if (savedKit === 'clean' || savedKit === 'punchy') {
        setPreviewKit(savedKit);
        if (audioEngineRef.current) {
          audioEngineRef.current.setKit(savedKit);
        }
      }
    }
  }, [mounted]);

  // Sync state changes with AudioEngine
  useEffect(() => {
    if (audioEngineRef.current) {
      audioEngineRef.current.setVolume(previewVolume);
      audioEngineRef.current.setKit(previewKit);
    }
  }, [previewVolume, previewKit]);

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value, 10);
    setPreviewVolume(val);
    localStorage.setItem('midi_drum_preview_volume', val.toString());
  };

  const handleKitChange = (kit: 'clean' | 'punchy') => {
    setPreviewKit(kit);
    localStorage.setItem('midi_drum_preview_kit', kit);
  };

  // Toast trigger helper
  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToast({ message, type });
    // Auto close toast after 3 seconds
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  };

  // Set mounted client side
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
    
    // Initialize Audio Engine once
    audioEngineRef.current = new AudioEngine();

    // Check if manual save pattern exists
    const savedPattern = localStorage.getItem('midi_drum_beat_generator_saved_pattern');
    if (savedPattern) {
      setHasSavedPattern(true);
    }

        // Load active draft state from localStorage on mount (fallback to legacy state key for seamless transition)
    const savedDraft = localStorage.getItem('midi_drum_beat_generator_draft') || localStorage.getItem('midi_drum_beat_generator_state');
    if (savedDraft) {
      try {
        const parsed = JSON.parse(savedDraft);
        if (parsed.grid) setGrid(sanitizeGrid(parsed.grid));
        if (parsed.bpm) setBpm(parsed.bpm);
        if (parsed.seed) setSeed(parsed.seed);
        if (parsed.swingAmount) setSwingAmount(parsed.swingAmount);
        if (parsed.densityFactor) setDensityFactor(parsed.densityFactor);
        if (parsed.appliedTimingLabel) setAppliedTimingLabel(parsed.appliedTimingLabel);
        
        // Restore selectedPresetId with safety check
        if (parsed.selectedPresetId) {
          const isValid = PRESETS.some(p => p.id === parsed.selectedPresetId);
          setSelectedPresetId(isValid ? parsed.selectedPresetId : '');
        } else {
          setSelectedPresetId('');
        }
        
        // Restore patternLength or fallback to 16
        const restoredLength = parsed.patternLength || (parsed.grid?.kick?.length) || 16;
        setPatternLength(restoredLength);
        
        const maxBars = Math.ceil(restoredLength / 16);
        const restoredBar = parsed.currentBar !== undefined && parsed.currentBar < maxBars ? parsed.currentBar : 0;
        setCurrentBar(restoredBar);
      } catch (e) {
        console.error('Error parsing localStorage draft state:', e);
      }
    }

    // Initialize the auto-save display clock
    const timeStr = new Date().toLocaleTimeString('ko-KR', { hour12: false });
    setLastAutoSaveTime(timeStr);

    return () => {
      // Stop engine on unmount
      if (audioEngineRef.current) {
        audioEngineRef.current.stop();
      }
    };
  }, []);

  // Auto-save active draft to localStorage on modifications
  useEffect(() => {
    if (mounted) {
      const stateToSave = { grid, bpm, seed, swingAmount, densityFactor, selectedPresetId, patternLength, currentBar, appliedTimingLabel };
      localStorage.setItem('midi_drum_beat_generator_draft', JSON.stringify(stateToSave));
      
      const timeStr = new Date().toLocaleTimeString('ko-KR', { hour12: false });
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLastAutoSaveTime(timeStr);
    }
  }, [grid, bpm, seed, swingAmount, densityFactor, selectedPresetId, patternLength, currentBar, appliedTimingLabel, mounted]);

  // Sync grid & bpm changes with AudioEngine during active playback
  useEffect(() => {
    if (audioEngineRef.current && isPlaying) {
      audioEngineRef.current.updateParams(grid, bpm);
    }
  }, [grid, bpm, isPlaying]);

  // Actions
  const handlePlayToggle = () => {
    const engine = audioEngineRef.current;
    if (!engine) return;

    if (isPlaying) {
      engine.stop();
      setIsPlaying(false);
      setCurrentStep(null);
    } else {
      setIsPlaying(true);
      engine.start(grid, bpm, (step) => {
        setCurrentStep(step);
      });
    }
  };

  const handleClear = () => {
    if (window.confirm('정말로 시퀀서 그리드를 전체 초기화하시겠습니까?')) {
      setGrid(createEmptyGrid(patternLength));
      setSelectedPresetId('');
      setAppliedTimingLabel('Standard (Clean)');
      setCompletedSteps({
        preset: false,
        groove: false,
        variation: false,
        fill: false,
        export: false,
      });
      setLastExportPassed(null);
      showToast('그리드를 초기화했습니다.', 'info');
    }
  };

  // Manual Storage Handlers
  const handleSavePattern = () => {
    const stateToSave = { grid, bpm, seed, swingAmount, densityFactor, selectedPresetId, patternLength, currentBar, appliedTimingLabel };
    localStorage.setItem('midi_drum_beat_generator_saved_pattern', JSON.stringify(stateToSave));
    setHasSavedPattern(true);
    showToast('비트 패턴을 수동 저장했습니다! (체크포인트 생성)', 'success');
  };

  const handleLoadPattern = () => {
    const saved = localStorage.getItem('midi_drum_beat_generator_saved_pattern');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.grid) setGrid(sanitizeGrid(parsed.grid));
        if (parsed.bpm) setBpm(parsed.bpm);
        if (parsed.seed) setSeed(parsed.seed);
        if (parsed.swingAmount) setSwingAmount(parsed.swingAmount);
        if (parsed.densityFactor) setDensityFactor(parsed.densityFactor);
        if (parsed.appliedTimingLabel) setAppliedTimingLabel(parsed.appliedTimingLabel);
        
        // Restore selectedPresetId with safety check
        if (parsed.selectedPresetId) {
          const isValid = PRESETS.some(p => p.id === parsed.selectedPresetId);
          setSelectedPresetId(isValid ? parsed.selectedPresetId : '');
        } else {
          setSelectedPresetId('');
        }
        
        const restoredLength = parsed.patternLength || (parsed.grid?.kick?.length) || 16;
        setPatternLength(restoredLength);
        const maxBars = Math.ceil(restoredLength / 16);
        const restoredBar = parsed.currentBar !== undefined && parsed.currentBar < maxBars ? parsed.currentBar : 0;
        setCurrentBar(restoredBar);
        setCompletedSteps({
          preset: false,
          groove: false,
          variation: false,
          fill: false,
          export: false,
        });
        setLastExportPassed(null);

        showToast('저장된 비트 패턴을 성공적으로 불러왔습니다!', 'success');
      } catch (e) {
        console.error('Error loading manual saved pattern:', e);
        showToast('비트 패턴을 불러오는데 실패했습니다.', 'error');
      }
    } else {
      showToast('불러올 저장된 패턴이 없습니다.', 'info');
    }
  };

  const handleClearSave = () => {
    if (window.confirm('정말로 수동 저장된 비트 패턴을 영구 삭제하고 기본 프리셋(Hip-hop) 상태로 되돌리시겠습니까?')) {
      localStorage.removeItem('midi_drum_beat_generator_saved_pattern');
      setHasSavedPattern(false);

      // Reset to the default preset (Hip-hop)
      const defaultPreset = GENRE_PRESETS.find(p => p.id === 'hiphop') || GENRE_PRESETS[0];
      setPatternLength(16); // Reset length to 16
      setCurrentBar(0);     // Reset bar to 0
      
      const newGrid = buildPresetGrid(defaultPreset.pattern, 16);
      setGrid(newGrid);
      setBpm(defaultPreset.recommendedTempo);
      setSelectedPresetId(defaultPreset.id);
      setSeed(42);
      setSwingAmount(0);
      setDensityFactor(0);
      setAppliedTimingLabel('Standard (Clean)');
      setCompletedSteps({
        preset: true,
        groove: false,
        variation: false,
        fill: false,
        export: false,
      });
      setLastExportPassed(null);

      showToast('수동 저장 데이터를 삭제하고 기본 프리셋(Hip-hop)으로 초기화했습니다.', 'info');
    }
  };

  const handleExportMidi = () => {
    try {
      const success = exportToMidi(grid, bpm, selectedPresetId);
      setLastExportPassed(success);
      setCompletedSteps(prev => ({
        ...prev,
        export: true,
      }));
      showToast('MIDI file exported', 'success');
    } catch (e) {
      console.error('MIDI export error:', e);
      setLastExportPassed(false);
      showToast('MIDI export failed', 'error');
    }
  };

  const handleStepToggle = (instId: InstrumentId, stepIdx: number, active: boolean) => {
    setGrid(prev => {
      const newGrid = { ...prev };
      newGrid[instId] = [...prev[instId]];
      newGrid[instId][stepIdx] = {
        ...prev[instId][stepIdx],
        active
      };
      return newGrid;
    });
  };

  const handleCopyCurrentBar = () => {
    const startIdx = currentBar * 16;
    const barData = {} as Record<InstrumentId, Step[]>;
    
    (Object.keys(grid) as InstrumentId[]).forEach((instId) => {
      barData[instId] = grid[instId].slice(startIdx, startIdx + 16).map(step => ({ ...step }));
    });
    
    setCopiedBarData(barData);
    showToast(`Bar ${currentBar + 1} pattern copied.`, 'success');
  };

  const handlePasteToCurrentBar = () => {
    if (!copiedBarData) return;
    
    const startIdx = currentBar * 16;
    setGrid(prev => {
      const newGrid = { ...prev };
      (Object.keys(newGrid) as InstrumentId[]).forEach((instId) => {
        newGrid[instId] = [...prev[instId]];
        for (let i = 0; i < 16; i++) {
          newGrid[instId][startIdx + i] = { ...copiedBarData[instId][i] };
        }
      });
      return newGrid;
    });
    showToast(`Pasted to Bar ${currentBar + 1}.`, 'success');
  };

  const handleDuplicateBar1ToAll = () => {
    if (patternLength !== 32 && patternLength !== 64) return;
    
    setGrid(prev => {
      const newGrid = { ...prev };
      const totalBars = patternLength / 16;
      
      (Object.keys(newGrid) as InstrumentId[]).forEach((instId) => {
        newGrid[instId] = [...prev[instId]];
        const bar1Data = prev[instId].slice(0, 16).map(step => ({ ...step }));
        
        for (let bar = 1; bar < totalBars; bar++) {
          const startIdx = bar * 16;
          for (let i = 0; i < 16; i++) {
            newGrid[instId][startIdx + i] = { ...bar1Data[i] };
          }
        }
      });
      return newGrid;
    });
    showToast(`Bar 1 duplicated to all bars.`, 'success');
  };

  const handleClearCurrentBar = () => {
    const startIdx = currentBar * 16;
    setGrid(prev => {
      const newGrid = { ...prev };
      (Object.keys(newGrid) as InstrumentId[]).forEach((instId) => {
        newGrid[instId] = [...prev[instId]];
        for (let i = 0; i < 16; i++) {
          newGrid[instId][startIdx + i] = {
            active: false,
            velocity: 100,
            offset: 0
          };
        }
      });
      return newGrid;
    });
    showToast(`Bar ${currentBar + 1} cleared.`, 'info');
  };

  const handleAudition = (instId: InstrumentId) => {
    if (audioEngineRef.current) {
      audioEngineRef.current.audition(instId);
    }
  };

  const handlePresetSelect = (presetId: string) => {
    setSelectedPresetId(presetId);
  };

  const handleApplyPreset = () => {
    if (!selectedPresetId) return;
    
    const preset = GENRE_PRESETS.find(p => p.id === selectedPresetId);
    if (!preset) return;

    const confirmed = window.confirm('현재 전체 패턴이 덮어쓰기 됩니다. 계속하시겠습니까?');
    if (!confirmed) return;

    const newGrid = buildPresetGrid(preset.pattern, patternLength);
    setGrid(newGrid);
    setBpm(preset.recommendedTempo);
    setAppliedTimingLabel('Standard (Clean)');
    setCompletedSteps({
      preset: true,
      groove: false,
      variation: false,
      fill: false,
      export: false,
    });
    setLastExportPassed(null);
    showToast(`"${preset.name}" 프리셋이 적용되었습니다.`, 'success');

    // Option 1: Dev-only console.table output of active steps with velocities after Preset Apply
    if (process.env.NODE_ENV === 'development') {
      interface PresetSummaryItem {
        instrument: InstrumentId;
        count: number;
        avgVelocity: number;
        minVelocity: number;
        maxVelocity: number;
        offsetCount: number;
        ghostCount: number;
      }
      const summaryLog: PresetSummaryItem[] = [];

      (Object.keys(newGrid) as InstrumentId[]).forEach((instId) => {
        const steps = newGrid[instId];
        const activeSteps = steps.filter(s => s.active);

        const count = activeSteps.length;
        const velocities = activeSteps.map(s => s.velocity);
        const avgVelocity = count > 0 ? Math.round(velocities.reduce((a, b) => a + b, 0) / count) : 0;
        const minVelocity = count > 0 ? Math.min(...velocities) : 0;
        const maxVelocity = count > 0 ? Math.max(...velocities) : 0;
        const offsetCount = activeSteps.filter(s => s.offset !== 0).length;
        const ghostCount = activeSteps.filter(s => s.velocity <= 50).length;

        summaryLog.push({
          instrument: instId,
          count,
          avgVelocity,
          minVelocity,
          maxVelocity,
          offsetCount,
          ghostCount
        });
      });

      console.log(`=== DEV PRESET APPLY SUMMARY: "${preset.name}" ===`);
      console.log(`Pattern Length: ${patternLength} steps | BPM: ${preset.recommendedTempo}`);
      console.table(summaryLog);
    }
  };

  const handlePatternLengthChange = (newLength: number) => {
    setPatternLength(newLength);
    setGrid(prev => resizeGrid(prev, newLength));
    
    // Fallback currentBar if it exceeds the new bounds
    const maxBars = Math.ceil(newLength / 16);
    setCurrentBar(prev => (prev >= maxBars ? 0 : prev));
    
    showToast(`패턴 길이를 ${newLength} 스텝으로 변경했습니다.`, 'info');
  };

  const handleRandomizeSeed = () => {
    const newSeed = Math.floor(Math.random() * 9999) + 1;
    setSeed(newSeed);
    showToast(`새로운 무작위 시드(${newSeed})가 롤링되었습니다.`, 'info');
  };

  // Deterministic Variation Handlers
  const handleApplyHumanize = () => {
    setGrid(prev => humanize(prev, seed));
    showToast('Humanize 변형을 비트에 결합했습니다.', 'success');
  };

  const logGridDiff = (action: string, oldGrid: DrumGridType, newGrid: DrumGridType) => {
    if (process.env.NODE_ENV !== 'development') return;

    interface DiffLogItem {
      action: string;
      instrument: InstrumentId;
      globalStep: number;
      bar: number;
      localStep: number;
      beforeActive: boolean;
      afterActive: boolean;
      beforeVelocity: number;
      afterVelocity: number;
    }

    const diffs: DiffLogItem[] = [];
    const instruments = Object.keys(newGrid) as InstrumentId[];

    instruments.forEach(inst => {
      const oldSteps = oldGrid[inst];
      const newSteps = newGrid[inst];
      const length = Math.max(oldSteps.length, newSteps.length);

      for (let i = 0; i < length; i++) {
        const oldStep = oldSteps[i];
        const newStep = newSteps[i];

        if (!oldStep || !newStep) continue;

        if (
          oldStep.active !== newStep.active ||
          oldStep.velocity !== newStep.velocity
        ) {
          diffs.push({
            action: action,
            instrument: inst,
            globalStep: i + 1,
            bar: Math.floor(i / 16) + 1,
            localStep: (i % 16) + 1,
            beforeActive: oldStep.active,
            afterActive: newStep.active,
            beforeVelocity: oldStep.velocity,
            afterVelocity: newStep.velocity,
          });
        }
      }
    });

    console.log(`=== DEV VARIATION DEBUG: ${action} ===`);
    if (diffs.length > 0) {
      console.table(diffs);
    } else {
      console.log('No steps were changed.');
    }

    if (action === 'Apply Bar Variation') {
      const hasBar2Diff = diffs.some(item => item.bar === 2);
      if (!hasBar2Diff) {
        console.warn('WARNING: Apply Bar Variation executed, but NO changes were detected in Bar 2 (steps 17-32).');
      }
    }
  };

  const handleApplyBarVariation = () => {
    setGrid(prev => {
      const nextGrid = applyBarVariation(prev, patternLength, seed, selectedPresetId);
      logGridDiff('Apply Bar Variation', prev, nextGrid);
      return nextGrid;
    });
    setCompletedSteps(prev => ({
      ...prev,
      variation: true,
      export: false,
    }));
    showToast('마디별 변형(Bar Variation)을 적용했습니다.', 'success');
  };

  const handleApplyFill = () => {
    setGrid(prev => {
      const nextGrid = applyFill(prev, patternLength, seed, selectedPresetId);
      logGridDiff('Apply Fill', prev, nextGrid);
      return nextGrid;
    });
    setCompletedSteps(prev => ({
      ...prev,
      fill: true,
      export: false,
    }));
    showToast('드럼 필(Drum Fill)을 적용했습니다.', 'success');
  };

  const handleApplySimplify = () => {
    setGrid(prev => simplify(prev, seed));
    showToast('비트를 미니멀하게 정리(Simplify)했습니다.', 'success');
  };

  const handleApplyRandomize = () => {
    setGrid(prev => randomize(prev, seed));
    showToast('일부 스텝을 무작위 토글(Randomize)했습니다.', 'success');
  };

  const logTimingDiff = (action: string, oldGrid: DrumGridType, newGrid: DrumGridType) => {
    if (process.env.NODE_ENV !== 'development') return;

    interface TimingDiffItem {
      action: string;
      instrument: InstrumentId;
      globalStep: number;
      bar: number;
      localStep: number;
      beforeOffset: number;
      afterOffset: number;
      beforeActive: boolean;
      afterActive: boolean;
      beforeVelocity: number;
      afterVelocity: number;
    }

    const diffs: TimingDiffItem[] = [];
    const instruments = Object.keys(newGrid) as InstrumentId[];

    instruments.forEach(inst => {
      const oldSteps = oldGrid[inst];
      const newSteps = newGrid[inst];
      const length = Math.max(oldSteps.length, newSteps.length);

      for (let i = 0; i < length; i++) {
        const oldStep = oldSteps[i];
        const newStep = newSteps[i];

        if (!oldStep || !newStep) continue;

        if (oldStep.offset !== newStep.offset) {
          diffs.push({
            action,
            instrument: inst,
            globalStep: i,
            bar: Math.floor(i / 16) + 1,
            localStep: (i % 16) + 1,
            beforeOffset: oldStep.offset,
            afterOffset: newStep.offset,
            beforeActive: oldStep.active,
            afterActive: newStep.active,
            beforeVelocity: oldStep.velocity,
            afterVelocity: newStep.velocity,
          });
        }

        if (oldStep.active !== newStep.active || oldStep.velocity !== newStep.velocity) {
          console.error(
            `ERROR: Active or Velocity state was changed in timing handler! ` +
            `Instrument: ${inst}, Step: ${i}. ` +
            `Active: ${oldStep.active} -> ${newStep.active}, ` +
            `Velocity: ${oldStep.velocity} -> ${newStep.velocity}`
          );
        }
      }
    });

    console.log(`=== DEV TIMING DIFF: ${action} ===`);
    if (diffs.length > 0) {
      console.table(diffs);
    } else {
      console.log('No timing offsets were changed.');
    }
  };

  const handleApplySwing = (swingTicks?: number) => {
    if (typeof swingTicks === 'number') {
      const labels: Record<number, string> = { 4: 'Light Swing', 7: 'Medium Swing', 10: 'Heavy Swing' };
      const label = labels[swingTicks] || `Swing (${swingTicks} Ticks)`;
      setAppliedTimingLabel(`Basic: ${label}`);
      setGrid(prev => {
        const nextGrid = applySwing(prev, patternLength, swingTicks);
        logTimingDiff(`Apply Swing: ${label}`, prev, nextGrid);
        return nextGrid;
      });
      setCompletedSteps(prev => ({
        ...prev,
        groove: true,
        export: false,
      }));
      showToast(`Swing(${swingTicks} ticks)을 적용했습니다.`, 'success');
    } else {
      setAppliedTimingLabel(`Basic: Swing (${swingAmount}%)`);
      setGrid(prev => {
        const nextGrid = swing(prev, swingAmount, bpm);
        logTimingDiff('Apply Swing (Slider)', prev, nextGrid);
        return nextGrid;
      });
      setCompletedSteps(prev => ({
        ...prev,
        groove: true,
        export: false,
      }));
      showToast(`Swing 강도(${swingAmount}%)를 비트에 적용했습니다.`, 'success');
    }
  };

  const handleApplyHumanizeTiming = () => {
    setAppliedTimingLabel('Basic: Humanize Timing');
    setGrid(prev => {
      const nextGrid = applyHumanizeTiming(prev, patternLength, 4, seed);
      logTimingDiff('Apply Humanize Timing', prev, nextGrid);
      return nextGrid;
    });
    setCompletedSteps(prev => ({
      ...prev,
      groove: true,
      export: false,
    }));
    showToast('Humanize Timing을 적용했습니다.', 'success');
  };

  const handleResetTiming = () => {
    setAppliedTimingLabel('Standard (Clean)');
    setGrid(prev => {
      const nextGrid = resetOffsets(prev);
      logTimingDiff('Reset Timing', prev, nextGrid);
      return nextGrid;
    });
    setCompletedSteps(prev => ({
      ...prev,
      groove: true,
      export: false,
    }));
    showToast('모든 타이밍 오프셋을 초기화했습니다.', 'info');
  };

  const handleApplyLaidBackGroove = () => {
    setAppliedTimingLabel('Basic: Laid-Back');
    setGrid(prev => {
      const nextGrid = applyLaidBackGroove(prev, patternLength);
      logTimingDiff('Apply Laid-back Groove', prev, nextGrid);
      return nextGrid;
    });
    setCompletedSteps(prev => ({
      ...prev,
      groove: true,
      export: false,
    }));
    showToast('Laid-back Groove를 적용했습니다.', 'success');
  };

  const handleApplyPushGroove = () => {
    setAppliedTimingLabel('Basic: Push Groove');
    setGrid(prev => {
      const nextGrid = applyPushGroove(prev, patternLength);
      logTimingDiff('Apply Push Groove', prev, nextGrid);
      return nextGrid;
    });
    setCompletedSteps(prev => ({
      ...prev,
      groove: true,
      export: false,
    }));
    showToast('Push Groove를 적용했습니다.', 'success');
  };

  const handleApplyGroovePreset = (presetId: GroovePresetId) => {
    const labels: Record<GroovePresetId, string> = {
      'kpop-tight': 'K-pop Tight',
      'kpop-bounce': 'K-pop Bounce',
      'jersey-bounce': 'Jersey Bounce',
      'trap-loose': 'Trap Loose',
      'funk-pocket': 'Funk Pocket',
      'reggaeton-push': 'Reggaeton Push',
      'ballad-human': 'Ballad Human'
    };
    const label = labels[presetId] || presetId;
    setAppliedTimingLabel(`Groove: ${label}`);
    setGrid(prev => {
      const nextGrid = applyGroovePreset(prev, patternLength, presetId, seed);
      logTimingDiff(`Apply Groove: ${label}`, prev, nextGrid);
      return nextGrid;
    });
    setCompletedSteps(prev => ({
      ...prev,
      groove: true,
      export: false,
    }));
    showToast(`Groove Preset "${presetId}"을 적용했습니다.`, 'success');
  };

  const handleApplyDensity = () => {
    setGrid(prev => density(prev, densityFactor, seed));
    showToast(`Density 강도(${densityFactor > 0 ? '+' : ''}${densityFactor})를 비트에 적용했습니다.`, 'success');
  };

  // Avoid hydration mismatch by rendering a loader skeleton
  if (!mounted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
          <span className="text-sm font-medium tracking-wide">Loading Audio Engine...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-slate-950 text-slate-100 font-sans pb-16">
      
      {/* Decorative gradient background glows */}
      <div className="pointer-events-none absolute -top-40 -left-40 h-96 w-96 rounded-full bg-indigo-500/10 blur-3xl" />
      <div className="pointer-events-none absolute top-1/3 -right-40 h-96 w-96 rounded-full bg-rose-500/10 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 left-1/4 h-[500px] w-[500px] rounded-full bg-indigo-900/5 blur-3xl" />

      {/* Main Container */}
      <main className="mx-auto max-w-6xl px-4 pt-20 md:px-6 md:pt-28">
        
        {/* Sticky Compact Grid Floating Preview */}
        <StickyCompactGrid
          grid={grid}
          patternLength={patternLength}
          currentBar={currentBar}
          currentStep={currentStep}
          isPlaying={isPlaying}
          bpm={bpm}
          onBarChange={setCurrentBar}
          onTogglePlayback={handlePlayToggle}
          onSavePattern={handleSavePattern}
          onLoadPattern={handleLoadPattern}
          onBpmChange={setBpm}
        />

        {/* Header Title Section */}
        <div className="mb-10 text-center md:text-left flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/10 border border-indigo-500/20 px-3.5 py-1 text-xs font-semibold text-indigo-400">
              <Music size={12} />
              <span>Next.js Drum Machine v1.0 (MVP)</span>
            </div>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight md:text-5xl bg-gradient-to-r from-indigo-400 via-purple-400 to-rose-400 bg-clip-text text-transparent">
              MIDI Drum Beat Generator
            </h1>
            <p className="mt-2 text-sm text-slate-400 max-w-xl">
              AI API나 백엔드 없이, 프리셋과 결정론적 변주 규칙만으로 드럼 MIDI 패턴을 생성하는 브라우저 전용 비트 생성기입니다.
            </p>
          </div>
          
          {/* Audio State & Preview Settings Badge */}
          <div className="flex flex-wrap items-center justify-center md:justify-end gap-4 text-xs font-medium text-slate-400 bg-slate-900/60 border border-slate-800/80 px-4 py-2.5 rounded-xl backdrop-blur-md animate-fade-in">
            {/* Kit Selection */}
            <div className="flex items-center gap-1.5 border-r border-slate-800 pr-3">
              <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Kit</span>
              <button
                onClick={() => handleKitChange('punchy')}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${previewKit === 'punchy' ? 'bg-indigo-600 text-indigo-100 shadow-sm shadow-indigo-600/30' : 'bg-slate-800 text-slate-400 hover:text-slate-200'}`}
              >
                PUNCHY
              </button>
              <button
                onClick={() => handleKitChange('clean')}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${previewKit === 'clean' ? 'bg-slate-700 text-slate-100' : 'bg-slate-800 text-slate-400 hover:text-slate-200'}`}
              >
                CLEAN
              </button>
            </div>

            {/* Preview Master Volume */}
            <div className="flex items-center gap-2 border-r border-slate-800 pr-3">
              <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Vol</span>
              <input
                type="range"
                min="0"
                max="100"
                value={previewVolume}
                onChange={handleVolumeChange}
                className="w-16 md:w-20 h-1 rounded-lg bg-slate-800 appearance-none cursor-pointer accent-indigo-500"
              />
              <span className="w-8 text-[10px] text-slate-400 text-right">{previewVolume}%</span>
            </div>

            {/* Audio Context Status */}
            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${isPlaying ? 'bg-emerald-500 animate-pulse' : 'bg-slate-600'}`} />
              <span>Audio Context: {mounted ? 'Active' : 'Offline'}</span>
            </div>
          </div>
        </div>

        {/* Outer Sequencer Layout */}
        <div className="space-y-6">
          
          {/* 16-Step Drum Grid Component */}
          <DrumGrid
            grid={grid}
            currentStep={currentStep}
            isPlaying={isPlaying}
            onStepToggle={handleStepToggle}
            onAudition={handleAudition}
            currentBar={currentBar}
            onBarChange={setCurrentBar}
            hasCopiedBar={copiedBarData !== null}
            onCopyBar={handleCopyCurrentBar}
            onPasteBar={handlePasteToCurrentBar}
            onDuplicateBar1={handleDuplicateBar1ToAll}
            onClearBar={handleClearCurrentBar}
            appliedTimingLabel={appliedTimingLabel}
          />

          {/* Controls & Variations Panel */}
          <ControlPanel
            bpm={bpm}
            onBpmChange={setBpm}
            isPlaying={isPlaying}
            onPlayToggle={handlePlayToggle}
            onClear={handleClear}
            selectedPresetId={selectedPresetId}
            onPresetSelect={handlePresetSelect}
            onApplyPreset={handleApplyPreset}
            patternLength={patternLength}
            onPatternLengthChange={handlePatternLengthChange}
            onSavePattern={handleSavePattern}
            onLoadPattern={handleLoadPattern}
            onClearSave={handleClearSave}
            hasSavedPattern={hasSavedPattern}
            lastAutoSaveTime={lastAutoSaveTime}
            onExportMidi={handleExportMidi}
            seed={seed}
            onSeedChange={setSeed}
            onRandomizeSeed={handleRandomizeSeed}
            onApplyHumanize={handleApplyHumanize}
            onApplyFill={handleApplyFill}
            onApplyBarVariation={handleApplyBarVariation}
            onApplySimplify={handleApplySimplify}
            onApplyRandomize={handleApplyRandomize}
            swingAmount={swingAmount}
            onSwingAmountChange={setSwingAmount}
            onApplySwing={handleApplySwing}
            densityFactor={densityFactor}
            onDensityFactorChange={setDensityFactor}
            onApplyDensity={handleApplyDensity}
            onApplyBasicSwing={handleApplySwing}
            onApplyHumanizeTiming={handleApplyHumanizeTiming}
            onResetTiming={handleResetTiming}
            onApplyGroovePreset={handleApplyGroovePreset}
            onApplyLaidBackGroove={handleApplyLaidBackGroove}
            onApplyPushGroove={handleApplyPushGroove}
            completedSteps={completedSteps}
            lastExportPassed={lastExportPassed}
            appliedTimingLabel={appliedTimingLabel}
          />

          {/* Informational Section (Korean instructions) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-8">
            
            <div className="rounded-xl border border-slate-800/60 bg-slate-900/20 p-5 backdrop-blur-md">
              <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                <Sparkles size={14} className="text-indigo-400" />
                <span>규칙 기반 변주 (Smart Variations) 가이드</span>
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                이 앱의 모든 비트 변주는 외부 API나 AI 서버 없이, **로컬 규칙 기반 알고리즘(Rule-based Engine)과 시드(Seed) 값**에 의해 100% 로컬 환경에서 안정적으로 동작합니다.
                동일한 원본 비트에 **같은 Seed 값**을 입력하고 변주 버튼을 누르면 **항상 100% 동일한 결과**가 보장됩니다.
              </p>
              <ul className="mt-3.5 space-y-1.5 text-[11px] text-slate-400 font-medium">
                <li className="flex items-start gap-1.5">
                  <ArrowRight size={11} className="mt-0.5 text-indigo-400" />
                  <span><strong>Roll Seed (🎲):</strong> 시드 값을 무작위로 변경하여 매번 색다른 변형 그루브를 만들어냅니다.</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <ArrowRight size={11} className="mt-0.5 text-indigo-400" />
                  <span><strong>Swing & Density:</strong> 슬라이더로 강도를 조절한 뒤 <strong>Apply</strong> 버튼을 누르면 비트에 즉시 합성/반영됩니다.</span>
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-slate-800/60 bg-slate-900/20 p-5 backdrop-blur-md">
              <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                <HelpCircle size={14} className="text-indigo-400" />
                <span>저장 및 백업 가이드</span>
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                두 가지 방식의 저장 메커니즘을 지원합니다:
              </p>
              <ul className="mt-3 space-y-2 text-[11px] text-slate-400">
                <li className="flex items-start gap-1.5">
                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                  <span><strong>실시간 자동 저장 (Draft):</strong> 작업 중인 드럼 패턴과 템포가 브라우저 임시 스토리지에 실시간 동기화되어 창을 닫아도 복구됩니다. (우측에 마지막 자동 저장 시간 표시)</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-sky-500 shrink-0" />
                  <span><strong>수동 패턴 저장 (Checkpoint):</strong> 마음에 드는 비트가 완성되었을 때 <strong>Save Pattern</strong>을 누르면 고유 체크포인트로 저장되며, 편집 도중 언제든 <strong>Load Pattern</strong>으로 되돌아갈 수 있습니다.</span>
                </li>
              </ul>
            </div>

          </div>

        </div>

      </main>

      {/* Toast Notification */}
      {toast && (
        <div className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl px-4 py-3.5 text-xs font-semibold shadow-lg transition-all duration-300 border backdrop-blur-md animate-bounce
          ${toast.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 shadow-emerald-500/10' : 
            toast.type === 'error' ? 'bg-rose-500/10 border-rose-500/30 text-rose-400 shadow-rose-500/10' : 
            'bg-sky-500/10 border-sky-500/30 text-sky-400 shadow-sky-500/10'}`}
        >
          <span className={`h-2 w-2 rounded-full ${
            toast.type === 'success' ? 'bg-emerald-500 animate-pulse' : 
            toast.type === 'error' ? 'bg-rose-500 animate-pulse' : 
            'bg-sky-500 animate-pulse'
          }`} />
          <span>{toast.message}</span>
        </div>
      )}

    </div>
  );
}
