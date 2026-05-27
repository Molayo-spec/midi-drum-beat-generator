/* eslint-disable react-hooks/set-state-in-effect */
'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { BassScale, BassSoundPreset, BassStep, createEmptyBassSteps } from '@/utils/bassTypes';
import { BassStrategy, generateBassline } from '@/utils/bassGenerator';
import { loadDrumSnapshot, loadBassDraft, saveBassDraft, safeStorage, DrumSnapshot } from '@/utils/bassStorage';
import { getMidiNotesForScale } from '@/utils/bassTheory';
import { Language, t } from '@/utils/i18n';
import { DrumGrid } from '@/types';
import BassGrid from '@/components/BassGrid';
import BassControlPanel from '@/components/BassControlPanel';
import { bassSynthEngine } from '@/utils/bassSynthEngine';
import { exportBassToMidi } from '@/utils/bassMidiExport';
import { exportSessionMidi } from '@/utils/sessionMidiExport';
import { AudioEngine } from '@/utils/audioEngine';
import { CombinedPreviewMode, combinedPreviewEngine } from '@/utils/combinedPreviewEngine';
import { buildSessionMetadata } from '@/utils/sessionMetadata';
import { ArrowLeft, Music, Activity } from 'lucide-react';

export default function BassPage() {
  const [mounted, setMounted] = useState(false);
  const [lang, setLang] = useState<Language>('ko');

  // State matching snapshot parameters
  const [drumSnapshot, setDrumSnapshot] = useState<DrumSnapshot | null>(null);
  const [patternLength, setPatternLength] = useState<16 | 32 | 64>(16);
  const [bpm, setBpm] = useState<number>(104);

  // Bass parameters
  const [keyVal, setKeyVal] = useState<string>('C');
  const [scale, setScale] = useState<BassScale>('minor');
  const [soundPreset, setSoundPreset] = useState<BassSoundPreset>('sub');
  const [steps, setSteps] = useState<BassStep[]>([]);
  const [selectedBassStrategy, setSelectedBassStrategy] = useState<BassStrategy>('generate-drums');

  // Transport state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentStep, setCurrentStep] = useState<number | null>(null);
  const [currentBar, setCurrentBar] = useState<number>(0);
  const [volume, setVolume] = useState<number>(0.7);
  const [previewMode, setPreviewMode] = useState<CombinedPreviewMode>('bass-only');

  const playbackTokenRef = useRef(0);
  const currentBarRef = useRef(currentBar);

  useEffect(() => {
    currentBarRef.current = currentBar;
  }, [currentBar]);

  const hasPlayableDrumSnapshot = (() => {
    if (!drumSnapshot || !drumSnapshot.grid) return false;
    let count = 0;
    Object.values(drumSnapshot.grid).forEach(steps => {
      if (Array.isArray(steps)) {
        steps.forEach(step => {
          if (step && step.active) count++;
        });
      }
    });
    return count > 0;
  })();

  // Auto-fallback previewMode to bass-only if there are no playable drum notes
  useEffect(() => {
    if (mounted && !hasPlayableDrumSnapshot && previewMode === 'drum-bass') {
      setPreviewMode('bass-only');
    }
  }, [mounted, hasPlayableDrumSnapshot, previewMode]);

  // Load storage details on client mount
  useEffect(() => {
    setMounted(true);
    AudioEngine.disposeAll();

    // Sync language
    const savedLang = safeStorage.getItem('midi_drum_language') as Language;
    if (savedLang === 'ko' || savedLang === 'en') {
      setLang(savedLang);
    }

    // Load Preview Mode
    const savedMode = safeStorage.getItem('midi_bass_preview_mode') as CombinedPreviewMode;
    if (savedMode === 'bass-only' || savedMode === 'drum-bass') {
      setPreviewMode(savedMode);
    }

    // Load Drum snapshot
    const snapshot = loadDrumSnapshot();
    const snapLen = snapshot ? snapshot.patternLength : 16;
    if (snapshot) {
      setDrumSnapshot(snapshot);
      setPatternLength(snapshot.patternLength);
      setBpm(snapshot.bpm);
      bassSynthEngine.setBpm(snapshot.bpm);
    }

    // Load Bass draft or generate initial fallback draft
    const draft = loadBassDraft();
    if (draft) {
      setKeyVal(draft.key);
      setScale(draft.scale);
      setSoundPreset(draft.soundPreset);
      setSteps(draft.steps);
      // If pattern length changed, slice or pad steps
      if (draft.steps.length !== snapLen) {
        const padded = createEmptyBassSteps(snapLen);
        for (let i = 0; i < Math.min(draft.steps.length, snapLen); i++) {
          padded[i] = draft.steps[i];
        }
        setSteps(padded);
      }
    } else {
      // Default: auto generate from drums
      const initialSteps = generateBassline(snapshot, 'C', 'minor', 'generate-drums');
      setSteps(initialSteps);
    }

    // Initialize volume in synth
    bassSynthEngine.setVolume(0.7);
  }, []);

  // Save changes to localStorage as a draft
  useEffect(() => {
    if (!mounted) return;
    saveBassDraft({
      patternLength,
      bpm,
      key: keyVal,
      scale,
      soundPreset,
      steps
    });
  }, [keyVal, scale, soundPreset, steps, bpm, patternLength, mounted]);

  // Save previewMode to localStorage
  useEffect(() => {
    if (!mounted) return;
    safeStorage.setItem('midi_bass_preview_mode', previewMode);
  }, [previewMode, mounted]);

  // Sync BPM to synth engine
  useEffect(() => {
    bassSynthEngine.setBpm(bpm);
  }, [bpm]);

  // Sync Sound preset
  useEffect(() => {
    bassSynthEngine.setSoundPreset(soundPreset);
  }, [soundPreset]);

  // Sync Volume
  useEffect(() => {
    bassSynthEngine.setVolume(volume);
  }, [volume]);

  // Cleanup synth and preview engine on unmount
  useEffect(() => {
    return () => {
      combinedPreviewEngine.dispose();
      bassSynthEngine.dispose();
    };
  }, []);

  // Synchronized Playback Loop using CombinedPreviewEngine
  useEffect(() => {
    if (!isPlaying) {
      setCurrentStep(null);
      combinedPreviewEngine.stop('stop-trigger');
      return;
    }

    const startBar = currentBarRef.current;
    const startStep = startBar * 16;

    if (process.env.NODE_ENV === 'development') {
      console.log(`[Combined Preview Scheduler] start bpm=${bpm} mode=${previewMode} startStep=${startStep}`);
    }

    combinedPreviewEngine.start({
      mode: previewMode,
      bpm,
      patternLength,
      drumGrid: drumSnapshot?.grid as DrumGrid,
      bassSteps: steps,
      drumPreviewKit: drumSnapshot?.previewKit || 'punchy',
      bassSoundPreset: soundPreset,
      onStep: (stepIdx) => {
        setCurrentStep(stepIdx);
        // Auto-focus the bar viewport corresponding to the playhead step
        const stepBar = Math.floor(stepIdx / 16);
        if (stepBar !== currentBarRef.current) {
          setCurrentBar(stepBar);
        }
      },
      startStep
    });

    return () => {
      combinedPreviewEngine.stop('pause-or-change');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying]);

  // Dynamic parameters sync to CombinedPreviewEngine without restarting the interval
  useEffect(() => {
    if (!mounted) return;
    combinedPreviewEngine.updateParams({
      mode: previewMode,
      bpm,
      patternLength,
      drumGrid: drumSnapshot?.grid as DrumGrid,
      bassSteps: steps,
      drumPreviewKit: drumSnapshot?.previewKit || 'punchy',
      bassSoundPreset: soundPreset
    });
  }, [mounted, previewMode, bpm, patternLength, drumSnapshot, steps, soundPreset]);

  // Handle single note toggle on/off
  const handleStepToggle = (stepIdx: number, active: boolean) => {
    const updated = [...steps];
    if (active) {
      // Find root note Midi pitch for default assignment
      const notes = getMidiNotesForScale(keyVal, scale);
      const rootMidi = notes[0]?.note || 36;
      const rootName = notes[0]?.name?.replace(/\d/, '') || 'C';
      updated[stepIdx] = {
        active: true,
        midiNote: rootMidi,
        noteName: rootName,
        octave: Math.floor(rootMidi / 12) - 1,
        velocity: 95,
        lengthSteps: 1,
        offset: 0
      };
    } else {
      updated[stepIdx] = {
        ...updated[stepIdx],
        active: false
      };
    }
    setSteps(updated);
  };

  // Generate strategy
  const handleApplyStrategy = (strategy: BassStrategy) => {
    if (process.env.NODE_ENV === 'development') {
      const activeVoices = bassSynthEngine.getActiveVoicesCount();
      console.log(`[Bass Pattern Replace] from=${selectedBassStrategy} to=${strategy} isPlaying=${isPlaying} currentStep=${currentStep} activeVoices=${activeVoices} token=${playbackTokenRef.current}`);
    }

    setSelectedBassStrategy(strategy);
    const fallbackSnapshot = drumSnapshot || {
      patternLength,
      bpm,
      grid: {}
    };
    const nextSteps = generateBassline(fallbackSnapshot, keyVal, scale, strategy);
    setSteps(nextSteps);
  };

  // Handle key change and regenerate
  const handleKeyChange = (newKey: string) => {
    setKeyVal(newKey);
    const fallbackSnapshot = drumSnapshot || {
      patternLength,
      bpm,
      grid: {}
    };
    const nextSteps = generateBassline(fallbackSnapshot, newKey, scale, selectedBassStrategy);
    setSteps(nextSteps);
  };

  // Handle scale change and regenerate
  const handleScaleChange = (newScale: BassScale) => {
    setScale(newScale);
    const fallbackSnapshot = drumSnapshot || {
      patternLength,
      bpm,
      grid: {}
    };
    const nextSteps = generateBassline(fallbackSnapshot, keyVal, newScale, selectedBassStrategy);
    setSteps(nextSteps);
  };

  // Reset pattern
  const handleClearBass = () => {
    const empty = createEmptyBassSteps(patternLength);
    setSteps(empty);
  };

  // Play test note (Audition)
  const handleAudition = () => {
    const notes = getMidiNotesForScale(keyVal, scale);
    const rootMidi = notes[0]?.note || 36;
    bassSynthEngine.playBassNote(rootMidi, 100, 2, 0);
  };

  // Export MIDI
  const handleExportMidi = () => {
    exportBassToMidi({
      patternLength,
      bpm,
      key: keyVal,
      scale,
      soundPreset,
      steps
    });
  };

  const handleExportSessionMidi = () => {
    const drumGrid = drumSnapshot?.grid || {};
    exportSessionMidi({
      drumGrid: drumGrid as DrumGrid,
      bassPattern: {
        patternLength,
        bpm,
        key: keyVal,
        scale,
        soundPreset,
        steps
      },
      selectedBassStrategy,
      genrePresetId: drumSnapshot?.selectedPresetId,
      appliedTimingLabel: drumSnapshot?.appliedTimingLabel,
      previewKit: drumSnapshot?.previewKit
    });
  };

  // Render Loading Fallback for SSR hydration safety
  if (!mounted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#060912] text-[#9AA4B5]">
        <div className="flex flex-col items-center gap-2">
          <Activity className="h-6 w-6 animate-pulse text-[#E7C98A]" />
          <span className="text-xs font-semibold tracking-wider uppercase">Loading Bass Synth...</span>
        </div>
      </div>
    );
  }

  const sessionMetadata = buildSessionMetadata({
    bpm,
    patternLength,
    key: keyVal,
    scale,
    selectedBassStrategy,
    genrePresetId: drumSnapshot?.selectedPresetId,
    appliedTimingLabel: drumSnapshot?.appliedTimingLabel,
    previewKit: drumSnapshot?.previewKit,
    soundPreset,
    drumGrid: (drumSnapshot?.grid || {}) as DrumGrid,
    bassSteps: steps
  });

  return (
    <div className="min-h-screen bg-[#060912] text-[#E9EDF5] font-sans selection:bg-[#D8B56A]/[0.3] selection:text-white">
      
      {/* Background radial overlays */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[60%] rounded-full bg-[#D8B56A]/[0.02] blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[60%] rounded-full bg-[#F0A9C2]/[0.02] blur-[120px]" />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 py-8 md:py-12">
        
        {/* Navigation back and title */}
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-2">
            <Link
              href="/"
              className="flex w-fit items-center gap-1 text-xs font-bold text-[#9AA4B5] hover:text-[#E7C98A] transition-colors group"
            >
              <ArrowLeft size={14} className="transition-transform group-hover:-translate-x-0.5" />
              <span>{lang === 'ko' ? '드럼 시퀀서로 돌아가기' : 'Back to Drums'}</span>
            </Link>

            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D8B56A]/[0.08] text-[#E7C98A] border border-[#D8B56A]/[0.15]">
                <Music size={16} />
              </div>
              <div>
                <h1 className="text-xl md:text-2xl font-bold tracking-tight bg-gradient-to-r from-[#D8B56A] via-[#E7C98A] to-[#F0A9C2] bg-clip-text text-transparent">
                  {lang === 'ko' ? '베이스라인 신스 MVP' : 'Bassline Synth MVP'}
                </h1>
                <p className="text-xs text-[#9AA4B5] font-medium mt-0.5">
                  {lang === 'ko'
                    ? '드럼의 킥 비트를 기반으로 하는 1차 단음 베이스 시퀀서'
                    : 'A monophonic bass sequencer synchronized with your active drum kicks.'}
                </p>
              </div>
            </div>
          </div>

          {/* Active Drum Snapshot Info */}
          {drumSnapshot && (
            <div className="rounded-xl border border-white/[0.08] bg-[#0B1220]/[0.6] p-3 text-xs flex flex-col gap-1 sm:text-right backdrop-blur-md">
              <span className="text-[10px] text-[#9AA4B5] font-bold uppercase tracking-wider">
                {lang === 'ko' ? '연결된 드럼 스냅샷' : 'Connected Drum Snapshot'}
              </span>
              <div className="flex flex-wrap items-center gap-2 sm:justify-end text-[#E9EDF5] font-semibold">
                <span>{bpm} BPM</span>
                <span className="h-1 w-1 rounded-full bg-white/20" />
                <span>{patternLength} Steps</span>
                {drumSnapshot.selectedPresetId && (
                  <>
                    <span className="h-1 w-1 rounded-full bg-white/20" />
                    <span className="text-[#E7C98A]">{drumSnapshot.selectedPresetId.toUpperCase()}</span>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Workspace body grid layout */}
        <div className="flex flex-col gap-6">
          {/* Fallback Warning Notice */}
          {!drumSnapshot ? (
            <div className="rounded-xl border border-rose-500/[0.2] bg-rose-500/[0.05] p-3 text-xs text-rose-400 font-semibold flex items-center gap-2 animate-pulse">
              <span className="text-sm">⚠️</span>
              <span>{t('noDrumSnapshot', lang)}</span>
            </div>
          ) : !hasPlayableDrumSnapshot ? (
            <div className="rounded-xl border border-rose-500/[0.2] bg-rose-500/[0.05] p-3 text-xs text-rose-400 font-semibold flex items-center gap-2 animate-pulse">
              <span className="text-sm">⚠️</span>
              <span>{t('noPlayableDrumNotes', lang)}</span>
            </div>
          ) : null}

          {/* Controls */}
          <BassControlPanel
            keyVal={keyVal}
            onKeyChange={handleKeyChange}
            scale={scale}
            onScaleChange={handleScaleChange}
            soundPreset={soundPreset}
            onSoundPresetChange={setSoundPreset}
            onApplyStrategy={handleApplyStrategy}
            selectedStrategy={selectedBassStrategy}
            isPlaying={isPlaying}
            onPlayToggle={() => setIsPlaying(!isPlaying)}
            bpm={bpm}
            onBpmChange={setBpm}
            volume={volume}
            onVolumeChange={setVolume}
            onExportMidi={handleExportMidi}
            onExportSessionMidi={handleExportSessionMidi}
            lang={lang}
            previewMode={previewMode}
            onPreviewModeChange={setPreviewMode}
            hasDrumSnapshot={!!drumSnapshot}
            hasPlayableDrumSnapshot={hasPlayableDrumSnapshot}
            sessionMetadata={sessionMetadata}
          />

          {/* Grid View */}
          <BassGrid
            steps={steps}
            currentStep={currentStep}
            isPlaying={isPlaying}
            onStepToggle={handleStepToggle}
            onClearBass={handleClearBass}
            currentBar={currentBar}
            onBarChange={setCurrentBar}
            patternLength={patternLength}
            lang={lang}
            onAudition={handleAudition}
            keyVal={keyVal}
            scale={scale}
          />
        </div>
      </div>
    </div>
  );
}
