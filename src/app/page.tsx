'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Language, t } from '@/utils/i18n';
import { InstrumentId, DrumGrid as DrumGridType, createEmptyGrid, Step } from '@/types';
import { saveDrumSnapshot } from '@/utils/bassStorage';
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
import { Sparkles, HelpCircle, ArrowRight } from 'lucide-react';

const safeStorage = {
  getItem(key: string): string | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return localStorage.getItem(key);
      }
    } catch (e) {
      console.warn(`localStorage read failed for key "${key}":`, e);
    }
    return null;
  },
  setItem(key: string, value: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.setItem(key, value);
      }
    } catch (e) {
      console.warn(`localStorage write failed for key "${key}":`, e);
    }
  },
  removeItem(key: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.removeItem(key);
      }
    } catch (e) {
      console.warn(`localStorage remove failed for key "${key}":`, e);
    }
  }
};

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
  const router = useRouter();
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

  // Multi-language Translation State
  const [lang, setLang] = useState<Language>('ko');
  const [showWorkflow, setShowWorkflow] = useState(true);

  const audioEngineRef = useRef<AudioEngine | null>(null);

  // Load saved settings and initialize on client mount
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    // 1. Initialize Audio Engine once
    const engine = new AudioEngine();
    audioEngineRef.current = engine;

    // 2. Load basic settings (volume, kit, language)
    const savedVolume = safeStorage.getItem('midi_drum_preview_volume');
    const savedKit = safeStorage.getItem('midi_drum_preview_kit');
    const savedLanguage = safeStorage.getItem('midi_drum_language');

    if (savedVolume !== null) {
      const vol = parseInt(savedVolume, 10);
      if (!isNaN(vol)) {
        setPreviewVolume(vol);
        engine.setVolume(vol);
      }
    }
    if (savedKit === 'clean' || savedKit === 'punchy') {
      setPreviewKit(savedKit);
      engine.setKit(savedKit);
    }
    if (savedLanguage === 'ko' || savedLanguage === 'en') {
      setLang(savedLanguage);
    }

    // 3. Check if manual save pattern exists
    const savedPattern = safeStorage.getItem('midi_drum_beat_generator_saved_pattern');
    if (savedPattern) {
      setHasSavedPattern(true);
    }

    // 4. Load active draft state from localStorage on mount (fallback to legacy state key for seamless transition)
    const savedDraft = safeStorage.getItem('midi_drum_beat_generator_draft') || safeStorage.getItem('midi_drum_beat_generator_state');
    if (savedDraft) {
      try {
        const parsed = JSON.parse(savedDraft);
        if (parsed && typeof parsed === 'object') {
          if (parsed.grid) setGrid(sanitizeGrid(parsed.grid));
          if (parsed.bpm) {
            const parsedBpm = Math.max(60, Math.min(200, Math.round(parsed.bpm) || 120));
            setBpm(parsedBpm);
          }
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
        }
      } catch (e) {
        console.error('Error parsing localStorage draft state:', e);
      }
    }

    // 5. Initialize the auto-save display clock
    const timeStr = new Date().toLocaleTimeString('ko-KR', { hour12: false });
    setLastAutoSaveTime(timeStr);

    // 6. Set mounted client side to render page content
    setMounted(true);

    return () => {
      // Dispose engine on unmount
      engine.dispose();
      audioEngineRef.current = null;
    };
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // Sync state changes with AudioEngine
  useEffect(() => {
    if (audioEngineRef.current) {
      audioEngineRef.current.setVolume(previewVolume);
      audioEngineRef.current.setKit(previewKit);
    }
  }, [previewVolume, previewKit]);

  const handleLanguageChange = (newLang: Language) => {
    setLang(newLang);
    safeStorage.setItem('midi_drum_language', newLang);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value, 10);
    if (!isNaN(val)) {
      setPreviewVolume(val);
      safeStorage.setItem('midi_drum_preview_volume', val.toString());
    }
  };

  const handleKitChange = (kit: 'clean' | 'punchy') => {
    setPreviewKit(kit);
    safeStorage.setItem('midi_drum_preview_kit', kit);
  };

  const handleBpmChange = (newBpm: number) => {
    const clamped = Math.max(60, Math.min(200, Math.round(newBpm) || 120));
    setBpm(clamped);
  };

  // Toast trigger helper
  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToast({ message, type });
    // Auto close toast after 3 seconds
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  };

  // Auto-save active draft to localStorage on modifications
  useEffect(() => {
    if (mounted) {
      const stateToSave = { grid, bpm, seed, swingAmount, densityFactor, selectedPresetId, patternLength, currentBar, appliedTimingLabel };
      safeStorage.setItem('midi_drum_beat_generator_draft', JSON.stringify(stateToSave));
      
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

    if (engine.getPlayingStatus()) {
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
    if (window.confirm(lang === 'ko' ? '정말로 시퀀서 그리드를 전체 초기화하시겠습니까?' : 'Are you sure you want to clear the entire sequencer grid?')) {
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
      showToast(lang === 'ko' ? '그리드를 초기화했습니다.' : 'Sequencer grid cleared.', 'info');
    }
  };

  // Manual Storage Handlers
  const handleSavePattern = () => {
    const stateToSave = { grid, bpm, seed, swingAmount, densityFactor, selectedPresetId, patternLength, currentBar, appliedTimingLabel };
    safeStorage.setItem('midi_drum_beat_generator_saved_pattern', JSON.stringify(stateToSave));
    setHasSavedPattern(true);
    showToast(lang === 'ko' ? '비트 패턴을 브라우저에 임시 저장했습니다! (체크포인트 생성)' : 'Beat pattern saved in this browser! (checkpoint created)', 'success');
  };

  const handleLoadPattern = () => {
    const saved = safeStorage.getItem('midi_drum_beat_generator_saved_pattern');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          if (parsed.grid) setGrid(sanitizeGrid(parsed.grid));
          if (parsed.bpm) {
            const parsedBpm = Math.max(60, Math.min(200, Math.round(parsed.bpm) || 120));
            setBpm(parsedBpm);
          }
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

          showToast(lang === 'ko' ? '저장된 비트 패턴을 성공적으로 불러왔습니다!' : 'Saved beat pattern loaded successfully!', 'success');
        }
      } catch (e) {
        console.error('Error loading manual saved pattern:', e);
        showToast(lang === 'ko' ? '비트 패턴을 불러오는데 실패했습니다.' : 'Failed to load beat pattern.', 'error');
      }
    } else {
      showToast(lang === 'ko' ? '불러올 저장된 패턴이 없습니다.' : 'No saved pattern available to load.', 'info');
    }
  };

  const handleClearSave = () => {
    if (window.confirm(lang === 'ko' ? '정말로 임시 저장된 비트 패턴을 영구 삭제하고 기본 프리셋(Hip-hop) 상태로 되돌리시겠습니까?' : 'Are you sure you want to delete the saved pattern and reset to the default preset (Hip-hop)?')) {
      safeStorage.removeItem('midi_drum_beat_generator_saved_pattern');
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

      showToast(lang === 'ko' ? '임시 저장 데이터를 삭제하고 기본 프리셋(Hip-hop)으로 초기화했습니다.' : 'Deleted saved pattern and reset to the default preset (Hip-hop).', 'info');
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
      showToast(lang === 'ko' ? 'MIDI 파일 내보내기 성공!' : 'MIDI file exported successfully!', 'success');
    } catch (e) {
      console.error('MIDI export error:', e);
      setLastExportPassed(false);
      showToast(lang === 'ko' ? 'MIDI 파일 내보내기 실패!' : 'MIDI export failed!', 'error');
    }
  };

  const handleCreateBassline = () => {
    try {
      if (audioEngineRef.current) {
        audioEngineRef.current.stop();
      }
      setIsPlaying(false);
      setCurrentStep(null);

      saveDrumSnapshot({
        patternLength: patternLength as 16 | 32 | 64,
        bpm,
        selectedPresetId,
        appliedTimingLabel,
        previewKit,
        grid
      });
      router.push('/bass');
    } catch (e) {
      console.error('Failed to create bassline snapshot:', e);
      showToast(lang === 'ko' ? '베이스라인 생성 전환 중 오류 발생' : 'Error navigating to bassline synth page', 'error');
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
    showToast(lang === 'ko' ? `${currentBar + 1}마디 패턴 복사됨.` : `Bar ${currentBar + 1} pattern copied.`, 'success');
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
    showToast(lang === 'ko' ? `${currentBar + 1}마디에 패턴 붙여넣음.` : `Pasted to Bar ${currentBar + 1}.`, 'success');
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
    showToast(lang === 'ko' ? '1마디 패턴이 모든 마디로 복제됨.' : 'Bar 1 pattern duplicated to all bars.', 'success');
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
    showToast(lang === 'ko' ? `${currentBar + 1}마디 패턴 초기화됨.` : `Bar ${currentBar + 1} cleared.`, 'info');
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

    const confirmed = window.confirm(lang === 'ko' ? '현재 전체 패턴이 덮어쓰기 됩니다. 계속하시겠습니까?' : 'This will overwrite your entire pattern. Proceed?');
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
    showToast(lang === 'ko' ? `"${preset.name}" 프리셋이 적용되었습니다.` : `"${preset.name}" preset applied.`, 'success');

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
    
    showToast(lang === 'ko' ? `패턴 길이를 ${newLength} 스텝으로 변경했습니다.` : `Pattern length changed to ${newLength} steps.`, 'info');
  };

  const handleRandomizeSeed = () => {
    const newSeed = Math.floor(Math.random() * 9999) + 1;
    setSeed(newSeed);
    showToast(lang === 'ko' ? `새로운 무작위 시드(${newSeed})가 생성되었습니다.` : `New random seed (${newSeed}) rolled.`, 'info');
  };

  // Deterministic Variation Handlers
  const handleApplyHumanize = () => {
    setGrid(prev => humanize(prev, seed));
    showToast(lang === 'ko' ? 'Humanize 변형을 비트에 결합했습니다.' : 'Humanize variation applied.', 'success');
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
    showToast(lang === 'ko' ? '마디별 변주(Bar Variation)를 적용했습니다.' : 'Bar variation applied.', 'success');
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
    showToast(lang === 'ko' ? '드럼 필인(Drum Fill)을 적용했습니다.' : 'Drum fill-in applied.', 'success');
  };

  const handleApplySimplify = () => {
    setGrid(prev => simplify(prev, seed));
    showToast(lang === 'ko' ? '비트를 단순화(Simplify)했습니다.' : 'Beat simplified.', 'success');
  };

  const handleApplyRandomize = () => {
    setGrid(prev => randomize(prev, seed));
    showToast(lang === 'ko' ? '일부 스텝을 무작위화(Randomize)했습니다.' : 'Randomized some steps.', 'success');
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
      showToast(lang === 'ko' ? `스윙(${swingTicks} 틱)을 적용했습니다.` : `Swing (${swingTicks} ticks) applied.`, 'success');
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
      showToast(lang === 'ko' ? `스윙 강도(${swingAmount}%)를 적용했습니다.` : `Swing (${swingAmount}%) applied.`, 'success');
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
    showToast(lang === 'ko' ? 'Humanize Timing을 적용했습니다.' : 'Humanize Timing applied.', 'success');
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
    showToast(lang === 'ko' ? '모든 타이밍 오프셋을 초기화했습니다.' : 'All timing offsets reset to zero.', 'info');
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
    showToast(lang === 'ko' ? 'Laid-back 그루브를 적용했습니다.' : 'Laid-back groove applied.', 'success');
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
    showToast(lang === 'ko' ? 'Push 그루브를 적용했습니다.' : 'Push groove applied.', 'success');
  };

  const handleApplyGroovePreset = (presetId: GroovePresetId) => {
    const labels: Record<GroovePresetId, string> = {
      'kpop-tight': 'K-pop Tight',
      'kpop-bounce': 'K-pop Bounce',
      'pop-tight': 'Pop Tight',
      'pop-bounce': 'Pop Bounce',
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
    showToast(lang === 'ko' ? `그루브 프리셋 "${presetId}"을 적용했습니다.` : `Groove Preset "${presetId}" applied.`, 'success');
  };

  const handleApplyDensity = () => {
    setGrid(prev => density(prev, densityFactor, seed));
    showToast(lang === 'ko' ? `밀도 강도(${densityFactor > 0 ? '+' : ''}${densityFactor})를 적용했습니다.` : `Density (${densityFactor > 0 ? '+' : ''}${densityFactor}) applied.`, 'success');
  };

  // Avoid hydration mismatch by rendering a loader skeleton
  if (!mounted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#060912] text-[#9AA4B5]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#D8B56A] border-t-transparent" />
          <span className="text-sm font-medium tracking-wide">Loading Audio Engine...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#060912] text-[#E9EDF5] font-sans pb-16">
      
      {/* Decorative gradient background glows */}
      <div className="pointer-events-none absolute -top-40 -left-40 h-96 w-96 rounded-full bg-[#D8B56A]/[0.04] blur-3xl" />
      <div className="pointer-events-none absolute top-1/3 -right-40 h-96 w-96 rounded-full bg-[#F0A9C2]/[0.04] blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 left-1/4 h-[500px] w-[500px] rounded-full bg-[#D8B56A]/[0.02] blur-3xl" />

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
          lang={lang}
          onBarChange={setCurrentBar}
          onTogglePlayback={handlePlayToggle}
          onSavePattern={handleSavePattern}
          onLoadPattern={handleLoadPattern}
          onBpmChange={handleBpmChange}
        />

        {/* Header Title Section */}
        <div className="mb-8 text-center md:text-left flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col items-center md:flex-row md:items-center gap-4 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="MIDI Drum Beat Generator Logo"
              className="h-16 w-16 md:h-[72px] md:w-[72px] object-contain rounded-xl border border-white/[0.08] p-1 bg-white/[0.02] shadow-md shadow-black/[0.2]"
            />
            <div className="flex flex-col items-center md:items-start">
              <h1 className="text-3xl font-extrabold tracking-tight md:text-5xl bg-gradient-to-r from-[#D8B56A] via-[#E7C98A] to-[#F0A9C2] bg-clip-text text-transparent md:whitespace-nowrap">
                {t('appTitle', lang)}
              </h1>
              <p className="mt-1.5 text-sm text-[#9AA4B5] max-w-xl">
                {t('appSub', lang)}
              </p>
            </div>
          </div>
          
          {/* Audio State, Preview Settings & Language toggle Badge */}
          <div className="flex flex-wrap items-center justify-center md:justify-end gap-3 text-xs font-medium text-[#9AA4B5] bg-[#0B1220] border border-white/[0.08] px-3 py-2 rounded-xl backdrop-blur-md animate-fade-in max-w-full md:max-w-lg shrink">
            {/* Language Selector */}
            <div className="flex items-center gap-1 bg-[#101726]/[0.4] p-0.5 rounded-lg border border-white/[0.06] shrink-0">
              <button
                onClick={() => handleLanguageChange('ko')}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all duration-200 ${
                  lang === 'ko'
                    ? 'bg-[#D8B56A]/[0.2] text-[#E7C98A] border border-[#D8B56A]/[0.25]'
                    : 'text-[#9AA4B5] hover:text-[#E9EDF5]'
                }`}
              >
                KO
              </button>
              <button
                onClick={() => handleLanguageChange('en')}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all duration-200 ${
                  lang === 'en'
                    ? 'bg-[#D8B56A]/[0.2] text-[#E7C98A] border border-[#D8B56A]/[0.25]'
                    : 'text-[#9AA4B5] hover:text-[#E9EDF5]'
                }`}
              >
                EN
              </button>
            </div>

            <span className="h-4 w-px bg-white/[0.08] shrink-0" />

            {/* Kit Selection */}
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">{t('kit', lang)}</span>
              <button
                onClick={() => handleKitChange('punchy')}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                  previewKit === 'punchy'
                    ? 'bg-[#D8B56A]/[0.2] text-[#E7C98A] border border-[#D8B56A]/[0.25]'
                    : 'bg-[#101726] border border-white/[0.04] text-[#9AA4B5] hover:text-[#E9EDF5]'
                }`}
              >
                {t('punchy', lang)}
              </button>
              <button
                onClick={() => handleKitChange('clean')}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                  previewKit === 'clean'
                    ? 'bg-[#D8B56A]/[0.2] text-[#E7C98A] border border-[#D8B56A]/[0.25]'
                    : 'bg-[#101726] border border-white/[0.04] text-[#9AA4B5] hover:text-[#E9EDF5]'
                }`}
              >
                {t('clean', lang)}
              </button>
            </div>

            <span className="h-4 w-px bg-white/[0.08] shrink-0" />

            {/* Preview Master Volume */}
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">{t('vol', lang)}</span>
              <input
                type="range"
                min="0"
                max="100"
                value={previewVolume}
                onChange={handleVolumeChange}
                className="w-12 md:w-16 h-1 rounded-lg bg-[#101726] appearance-none cursor-pointer accent-[#D8B56A] border border-white/[0.04]"
              />
              <span className="w-8 text-[10px] text-[#9AA4B5] text-right">{previewVolume}%</span>
            </div>

            <span className="h-4 w-px bg-white/[0.08] shrink-0" />

            {/* Audio Context Status */}
            <div className="flex items-center gap-2 shrink-0">
              <span className={`h-2 w-2 rounded-full ${isPlaying ? 'bg-[#E5A96A] animate-pulse' : 'bg-slate-650'}`} />
              <span>{lang === 'ko' ? '오디오' : 'Audio'}: {mounted ? t('audioActive', lang) : t('audioOffline', lang)}</span>
            </div>
          </div>
        </div>

        {/* Collapsible Workflow Guide Card */}
        <div className="mb-6 rounded-xl border border-white/[0.08] bg-[#0B1220] p-4 shadow-lg backdrop-blur-xl transition-all duration-300">
          <button
            onClick={() => setShowWorkflow(!showWorkflow)}
            className="flex w-full items-center justify-between text-left focus:outline-none"
            aria-expanded={showWorkflow}
          >
            <div className="flex items-center gap-2">
              <HelpCircle size={15} className="text-[#E7C98A] animate-pulse" />
              <span className="text-sm font-bold text-slate-200 uppercase tracking-wider">
                {t('workflowTitle', lang)}
              </span>
              <span className="text-[10px] text-[#9AA4B5] font-medium hidden sm:inline">
                {t('workflowSub', lang)}
              </span>
            </div>
            <span className="text-xs font-semibold text-[#E7C98A] hover:text-[#F0A9C2] transition-colors">
              {showWorkflow ? t('hideGuide', lang) : t('showGuide', lang)}
            </span>
          </button>

          {showWorkflow && (
            <div className="mt-4 grid grid-cols-1 gap-2.5 border-t border-white/[0.06] pt-4 sm:grid-cols-2 md:grid-cols-3 text-xs leading-relaxed text-[#9AA4B5]">
              <div className="p-2.5 rounded-lg bg-[#101726]/[0.4] border border-white/[0.05] flex flex-col gap-0.5 hover:bg-[#101726]/[0.7] transition-all">
                <span className="font-bold text-[#E7C98A]">{lang === 'ko' ? '1. 길이 선택' : '1. Select Length'}</span>
                <span>{t('workflowStep1', lang).replace(/^1\.\s*/, '')}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#101726]/[0.4] border border-white/[0.05] flex flex-col gap-0.5 hover:bg-[#101726]/[0.7] transition-all">
                <span className="font-bold text-[#E7C98A]">{lang === 'ko' ? '2. 프리셋 적용' : '2. Apply Preset'}</span>
                <span>{t('workflowStep2', lang).replace(/^2\.\s*/, '')}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#101726]/[0.4] border border-white/[0.05] flex flex-col gap-0.5 hover:bg-[#101726]/[0.7] transition-all">
                <span className="font-bold text-[#E7C98A]">{lang === 'ko' ? '3. 마디 모니터' : '3. Inspect Bars'}</span>
                <span>{t('workflowStep3', lang).replace(/^3\.\s*/, '')}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#101726]/[0.4] border border-white/[0.05] flex flex-col gap-0.5 hover:bg-[#101726]/[0.7] transition-all">
                <span className="font-bold text-[#E7C98A]">{lang === 'ko' ? '4. 마디 변주' : '4. Apply Variation'}</span>
                <span>{t('workflowStep4', lang).replace(/^4\.\s*/, '')}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#101726]/[0.4] border border-white/[0.05] flex flex-col gap-0.5 hover:bg-[#101726]/[0.7] transition-all">
                <span className="font-bold text-[#E7C98A]">{lang === 'ko' ? '5. 필인 빌드업' : '5. Add Fills'}</span>
                <span>{t('workflowStep5', lang).replace(/^5\.\s*/, '')}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#101726]/[0.4] border border-white/[0.05] flex flex-col gap-0.5 hover:bg-[#101726]/[0.7] transition-all">
                <span className="font-bold text-[#E7C98A]">{lang === 'ko' ? '6. 미세 그루브' : '6. Timing & Groove'}</span>
                <span>{t('workflowStep6', lang).replace(/^6\.\s*/, '')}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#101726]/[0.4] border border-white/[0.05] flex flex-col gap-0.5 hover:bg-[#101726]/[0.7] transition-all">
                <span className="font-bold text-[#E7C98A]">{lang === 'ko' ? '7. 미리듣기' : '7. Real-time Preview'}</span>
                <span>{t('workflowStep7', lang).replace(/^7\.\s*/, '')}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#101726]/[0.4] border border-white/[0.05] flex flex-col gap-0.5 hover:bg-[#101726]/[0.7] transition-all">
                <span className="font-bold text-[#E7C98A]">{lang === 'ko' ? '8. 로컬 체크포인트' : '8. Local Checkpoint'}</span>
                <span>{t('workflowStep8', lang).replace(/^8\.\s*/, '')}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#101726]/[0.4] border border-white/[0.05] flex flex-col gap-0.5 hover:bg-[#101726]/[0.7] transition-all">
                <span className="font-bold text-[#E7C98A]">{lang === 'ko' ? '9. MIDI 추출' : '9. Export MIDI'}</span>
                <span>{t('workflowStep9', lang).replace(/^9\.\s*/, '')}</span>
              </div>
            </div>
          )}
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
            lang={lang}
          />

          {/* Controls & Variations Panel */}
          <ControlPanel
            bpm={bpm}
            onBpmChange={handleBpmChange}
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
            onCreateBassline={handleCreateBassline}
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
            lang={lang}
          />

          {/* Informational Section (Multi-lingual instructions) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-8">
            
            <div className="rounded-xl border border-white/[0.08] bg-[#0B1220] p-5 backdrop-blur-md">
              <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                <Sparkles size={14} className="text-[#E7C98A]" />
                <span>{t('rulesGuideTitle', lang)}</span>
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#9AA4B5]">
                {t('rulesGuideDesc', lang)}
              </p>
              <ul className="mt-3.5 space-y-1.5 text-[11px] text-[#9AA4B5] font-medium">
                <li className="flex items-start gap-1.5">
                  <ArrowRight size={11} className="mt-0.5 text-[#E7C98A]" />
                  <span><strong>{t('rollSeed', lang)}:</strong> {t('rulesGuideBullet1', lang)}</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <ArrowRight size={11} className="mt-0.5 text-[#E7C98A]" />
                  <span><strong>Swing & Density:</strong> {t('rulesGuideBullet2', lang)}</span>
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0B1220] p-5 backdrop-blur-md">
              <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                <HelpCircle size={14} className="text-[#E7C98A]" />
                <span>{t('storageGuideTitle', lang)}</span>
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#9AA4B5]">
                {t('storageGuideDesc', lang)}
              </p>
              <ul className="mt-3 space-y-2 text-[11px] text-[#9AA4B5]">
                <li className="flex items-start gap-1.5">
                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                  <span><strong>{lang === 'ko' ? '실시간 자동 저장 (Draft)' : 'Real-time Auto-save (Draft)'}:</strong> {t('storageGuideAuto', lang)}</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-sky-500 shrink-0" />
                  <span><strong>{lang === 'ko' ? '수동 패턴 저장 (Checkpoint)' : 'Manual Pattern Save (Checkpoint)'}:</strong> {t('storageGuideManual', lang)}</span>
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
