'use client';

import React from 'react';
import { Play, Square, RotateCcw, Shuffle, Sparkles, HelpCircle, Save, FolderOpen, Trash2, Download, Clock, Music } from 'lucide-react';
import { PRESETS } from '@/utils/presets';
import { GroovePresetId } from '@/utils/groove';
import BeatBuilderWorkflow from './BeatBuilderWorkflow';
import { Language, t } from '@/utils/i18n';

interface ControlPanelProps {
  bpm: number;
  onBpmChange: (bpm: number) => void;
  isPlaying: boolean;
  onPlayToggle: () => void;
  onClear: () => void;
  selectedPresetId: string;
  onPresetSelect: (presetId: string) => void;
  onApplyPreset: () => void;

  // Pattern Length
  patternLength: number;
  onPatternLengthChange: (length: number) => void;

  // Manual Save/Load UX
  onSavePattern: () => void;
  onLoadPattern: () => void;
  onClearSave: () => void;
  hasSavedPattern: boolean;
  lastAutoSaveTime: string;

  // MIDI Export
  onExportMidi: () => void;

  // Bassline Bridge
  onCreateBassline: () => void;

  // Seed Control
  seed: number;
  onSeedChange: (seed: number) => void;
  onRandomizeSeed: () => void;

  // Variations Action Callbacks
  onApplyHumanize: () => void;
  onApplyFill: () => void;
  onApplyBarVariation: () => void;
  onApplySimplify: () => void;
  onApplyRandomize: () => void;

  // Swing & Density Slider States
  swingAmount: number;
  onSwingAmountChange: (swing: number) => void;
  onApplySwing: () => void;

  densityFactor: number;
  onDensityFactorChange: (density: number) => void;
  onApplyDensity: () => void;

  // New Timing Feel / Groove Handlers
  onApplyBasicSwing: (swingTicks: number) => void;
  onApplyHumanizeTiming: () => void;
  onResetTiming: () => void;
  onApplyGroovePreset: (presetId: GroovePresetId) => void;
  onApplyLaidBackGroove: () => void;
  onApplyPushGroove: () => void;

  // Quick Beat Flow States
  completedSteps: {
    preset: boolean;
    groove: boolean;
    variation: boolean;
    fill: boolean;
    export: boolean;
  };
  lastExportPassed: boolean | null;
  appliedTimingLabel: string;
  lang: Language;
}

export default function ControlPanel({
  bpm,
  onBpmChange,
  isPlaying,
  onPlayToggle,
  onClear,
  selectedPresetId,
  onPresetSelect,
  onApplyPreset,
  patternLength,
  onPatternLengthChange,
  onSavePattern,
  onLoadPattern,
  onClearSave,
  hasSavedPattern,
  lastAutoSaveTime,
  onExportMidi,
  onCreateBassline,
  seed,
  onSeedChange,
  onRandomizeSeed,
  onApplyHumanize,
  onApplyFill,
  onApplyBarVariation,
  onApplySimplify,
  onApplyRandomize,
  swingAmount,
  onSwingAmountChange,
  onApplySwing,
  densityFactor,
  onDensityFactorChange,
  onApplyDensity,
  onApplyBasicSwing,
  onApplyHumanizeTiming,
  onResetTiming,
  onApplyGroovePreset,
  onApplyLaidBackGroove,
  onApplyPushGroove,
  completedSteps,
  lastExportPassed,
  appliedTimingLabel,
  lang
}: ControlPanelProps) {
  const selectedPreset = PRESETS.find((p) => p.id === selectedPresetId);
  const selectedPresetName = selectedPreset ? selectedPreset.name : undefined;

  return (
    <div className="flex flex-col gap-6 rounded-2xl border border-white/[0.08] bg-[#0B1220] p-5 backdrop-blur-xl md:p-6">

      {/* Top Section: Action Buttons, Save Status, BPM, Presets */}
      <div className="flex flex-col gap-4">

        {/* Buttons & Status Row */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-4">

            {/* Button Group */}
            <div className="flex flex-wrap items-center gap-2 md:gap-3">
              <button
                onClick={onPlayToggle}
                className={`flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs md:text-sm font-semibold tracking-wide transition-all duration-300 shadow-md ${
                  isPlaying
                    ? 'bg-rose-500 hover:bg-rose-600 shadow-md shadow-rose-500/[0.2] text-white'
                    : 'bg-[#D8B56A]/[0.1] hover:bg-[#D8B56A]/[0.2] text-[#E7C98A] border border-[#D8B56A]/[0.3] shadow-[#D8B56A]/[0.05]'
                }`}
              >
                {isPlaying ? (
                  <>
                    <Square size={14} fill="currentColor" />
                    <span>{t('stop', lang)}</span>
                  </>
                ) : (
                  <>
                    <Play size={14} fill="currentColor" />
                    <span>{t('play', lang)}</span>
                  </>
                )}
              </button>

              <button
                onClick={onClear}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-3 text-xs font-semibold text-[#9AA4B5] transition-all hover:bg-rose-500/[0.1] hover:border-rose-500/[0.3] hover:text-rose-400"
                title={lang === 'ko' ? '시퀀서 그리드의 모든 노트를 초기화합니다' : 'Clear all steps in the grid'}
              >
                <RotateCcw size={13} />
                <span>{t('resetGrid', lang)}</span>
              </button>

              <button
                onClick={onSavePattern}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/[0.2] bg-emerald-500/[0.1] px-3.5 py-3 text-xs font-semibold text-emerald-400 transition-all hover:bg-emerald-500/[0.2] hover:border-emerald-500/[0.3]"
                title={t('localSaveNote', lang)}
              >
                <Save size={13} />
                <span>{t('savePattern', lang)}</span>
              </button>

              <button
                onClick={onLoadPattern}
                disabled={!hasSavedPattern}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-3 text-xs font-semibold transition-all ${
                  hasSavedPattern
                    ? 'border-sky-500/[0.2] bg-sky-500/[0.1] text-sky-400 hover:bg-sky-500/[0.2] hover:border-sky-500/[0.3]'
                    : 'border-white/[0.08] bg-white/[0.01] text-slate-650 cursor-not-allowed'
                }`}
                title={hasSavedPattern ? t('loadSaveNote', lang) : t('noCheckpoint', lang)}
              >
                <FolderOpen size={13} />
                <span>{t('loadPattern', lang)}</span>
              </button>

              <button
                onClick={onClearSave}
                disabled={!hasSavedPattern}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-3 text-xs font-semibold transition-all ${
                  hasSavedPattern
                    ? 'border-rose-500/[0.2] bg-rose-500/[0.1] text-rose-400 hover:bg-rose-500/[0.2] hover:border-rose-500/[0.3]'
                    : 'border-white/[0.08] bg-white/[0.01] text-slate-650 cursor-not-allowed'
                }`}
                title={hasSavedPattern ? (lang === 'ko' ? '브라우저에 임시 저장된 패턴 데이터를 영구 삭제합니다' : 'Delete checkpoint and reset to default') : t('noCheckpoint', lang)}
              >
                <Trash2 size={13} />
                <span>{t('clearSave', lang)}</span>
              </button>

              <button
                onClick={onCreateBassline}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#D8B56A]/[0.3] bg-[#D8B56A]/[0.08] hover:bg-[#D8B56A]/[0.15] text-[#E7C98A] px-3.5 py-3 text-xs font-semibold transition-all"
                title={t('createBasslineDesc', lang)}
              >
                <Music size={13} />
                <span>{t('createBassline', lang)}</span>
              </button>

              <button
                onClick={onExportMidi}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-[#D8B56A] hover:bg-[#E7C98A] text-slate-950 px-4 py-3 text-xs font-bold transition-all shadow-md shadow-[#D8B56A]/[0.15]"
                title={t('midiExportNote', lang)}
              >
                <Download size={13} className="text-slate-950" />
                <span>{t('exportMidi', lang)}</span>
              </button>
            </div>

            {/* Auto-saved timestamp next to controls */}
            {lastAutoSaveTime && (
              <div className="flex items-center gap-1.5 text-[11px] md:text-xs font-medium text-[#9AA4B5] bg-[#101726]/[0.4] border border-white/[0.08] px-3 py-2 rounded-xl backdrop-blur-md">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>{lang === 'ko' ? '자동 저장' : 'Auto-saved'} {lastAutoSaveTime}</span>
              </div>
            )}

          </div>

          {/* Clarification Row for Local Checkpoint vs MIDI Export */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[10px] text-[#9AA4B5] bg-[#101726]/[0.2] p-2.5 rounded-xl border border-white/[0.06]">
            <div className="flex flex-col gap-0.5">
              <span className="font-bold text-[#E9EDF5]">💾 {lang === 'ko' ? '로컬 저장/불러오기 (Checkpoint)' : 'Local Checkpoint Save/Load'}</span>
              <span>{lang === 'ko' ? '완성 전 임시 백업용이며, 브라우저 로컬 스토리지에 데이터를 저장합니다.' : 'For backup inside the browser storage. Restores pattern after page refresh.'}</span>
            </div>
            <div className="flex flex-col gap-0.5 border-t border-white/[0.06] md:border-t-0 md:border-l md:pl-3 pt-1.5 md:pt-0">
              <span className="font-bold text-[#E9EDF5]">🎹 {lang === 'ko' ? 'MIDI 파일 내보내기 (Export MIDI)' : 'Export MIDI'}</span>
              <span>{t('midiExportNote', lang)}</span>
            </div>
          </div>
        </div>

        {/* BPM & Selector Controls Row */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-t border-white/[0.08] pt-4">

          {/* BPM Slider */}
          <div className="flex flex-1 flex-col gap-1.5 sm:max-w-xs">
            <div className="flex items-center justify-between text-xs font-medium text-[#9AA4B5]">
              <span>{t('tempoBpm', lang)}</span>
              <span className="font-mono text-sm font-semibold text-[#E7C98A]">{bpm}</span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="60"
                max="200"
                value={bpm}
                onChange={(e) => onBpmChange(parseInt(e.target.value))}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[#101726] accent-[#D8B56A] border border-white/[0.04]"
              />
            </div>
          </div>

          {/* Selector Dropdowns Group */}
          <div className="flex flex-wrap items-center gap-4 sm:flex-nowrap w-full sm:w-auto">
            {/* Pattern Length Selector */}
            <div className="flex flex-col gap-1.5 min-w-[150px] w-full sm:w-auto">
              <label className="text-xs font-medium text-[#9AA4B5]">{t('patternLength', lang)}</label>
              <select
                value={patternLength}
                onChange={(e) => onPatternLengthChange(parseInt(e.target.value))}
                className="rounded-xl border border-white/[0.08] bg-[#101726] py-2.5 px-3 text-sm font-medium text-[#E9EDF5] outline-none transition-colors hover:border-white/[0.15] focus:border-[#D8B56A] w-full"
              >
                <option value={16}>{lang === 'ko' ? '16 스텝 / 1 마디' : '16 steps / 1 bar'}</option>
                <option value={32}>{lang === 'ko' ? '32 스텝 / 2 마디' : '32 steps / 2 bars'}</option>
                <option value={64}>{lang === 'ko' ? '64 스텝 / 4 마디' : '64 steps / 4 bars'}</option>
              </select>
            </div>

            {/* Preset Selector */}
            <div className="flex flex-col gap-1.5 min-w-[180px] w-full sm:w-auto">
              <label className="text-xs font-medium text-[#9AA4B5]">{lang === 'ko' ? '장르 프리셋' : 'GENRE PRESET'}</label>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <select
                  value={selectedPresetId}
                  onChange={(e) => onPresetSelect(e.target.value)}
                  className="rounded-xl border border-white/[0.08] bg-[#101726] py-2.5 px-3 text-sm font-medium text-[#E9EDF5] outline-none transition-colors hover:border-white/[0.15] focus:border-[#D8B56A] flex-1 sm:min-w-[160px]"
                >
                  <option value="">{t('choosePreset', lang)}</option>
                  {PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.name} ({preset.bpm} BPM)
                    </option>
                  ))}
                </select>
                <button
                  onClick={onApplyPreset}
                  disabled={!selectedPresetId}
                  className={`rounded-xl px-4 py-2.5 text-sm font-bold transition-all duration-200 shrink-0 ${
                    selectedPresetId
                      ? 'bg-[#D8B56A] hover:bg-[#E7C98A] text-slate-950 shadow-md shadow-[#D8B56A]/[0.15]'
                      : 'border border-white/[0.08] bg-white/[0.01] text-slate-650 cursor-not-allowed'
                  }`}
                >
                  {t('applyPreset', lang)}
                </button>
              </div>
            </div>
          </div>

        </div>

      </div>

      <hr className="border-white/[0.08]" />

      {/* Beat Builder Workflow Wizard */}
      <BeatBuilderWorkflow
        selectedPresetId={selectedPresetId}
        selectedPresetName={selectedPresetName}
        patternLength={patternLength}
        appliedTimingLabel={appliedTimingLabel}
        completedSteps={completedSteps}
        lastExportPassed={lastExportPassed}
        lang={lang}
      />

      <hr className="border-white/[0.08]" />

      {/* Seed Controller Section */}
      <div className="flex flex-col gap-3 rounded-xl bg-[#101726]/[0.3] p-4 border border-white/[0.08]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-[#E9EDF5] uppercase tracking-wide">{t('seedControlTitle', lang)}</span>
            <div className="group relative">
              <HelpCircle size={13} className="text-[#9AA4B5] cursor-help" />
              <div className="absolute bottom-full left-1/2 z-20 mb-2 w-64 -translate-x-1/2 rounded bg-[#0B1220] p-2 text-[10px] text-[#9AA4B5] shadow-xl opacity-0 transition-opacity duration-200 group-hover:opacity-100 pointer-events-none border border-white/[0.08]">
                {t('seedControlDesc', lang)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onRandomizeSeed}
              className="flex items-center justify-center gap-1 rounded-lg bg-[#D8B56A]/[0.1] border border-[#D8B56A]/[0.2] px-2.5 py-1 text-[11px] font-medium text-[#E7C98A] hover:bg-[#D8B56A]/[0.2] transition-all"
            >
              <Shuffle size={11} />
              <span>{t('rollSeed', lang)}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="number"
            value={seed}
            onChange={(e) => onSeedChange(Math.max(1, parseInt(e.target.value) || 1))}
            className="w-full rounded-lg border border-white/[0.08] bg-[#101726] py-2 px-3 text-sm font-semibold font-mono text-[#E7C98A] outline-none focus:border-[#D8B56A]/[0.5]"
            min="1"
          />
        </div>
      </div>

      {/* Variations Section */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#9AA4B5] uppercase tracking-wider">
          <Sparkles size={14} className="text-[#E7C98A]" />
          <span>{t('deterministicVariations', lang)}</span>
        </div>

        {/* 2x2 or Responsive Grid for variations */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">

          {/* Box 1: Humanize */}
          <div className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#101726]/[0.3] p-4 transition-all hover:border-white/[0.15]">
            <div>
              <h4 className="text-xs font-bold text-[#E9EDF5]">{t('humanizeTitle', lang)}</h4>
              <p className="mt-1 text-[11px] leading-relaxed text-[#9AA4B5]">
                {t('humanizeDesc', lang)}
              </p>
            </div>
            <button
              onClick={onApplyHumanize}
              className="mt-3 w-full rounded-lg bg-white/[0.02] py-2 text-xs font-semibold text-[#E7C98A] border border-white/[0.08] hover:bg-[#D8B56A]/[0.1] hover:border-[#D8B56A]/[0.3] transition-all"
            >
              {t('applyHumanize', lang)}
            </button>
          </div>

          {/* Box 2: Apply Fill */}
          <div className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#101726]/[0.3] p-4 transition-all hover:border-white/[0.15]">
            <div>
              <h4 className="text-xs font-bold text-[#E9EDF5]">{t('fillTitle', lang)}</h4>
              <p className="mt-1 text-[11px] leading-relaxed text-[#9AA4B5]">
                {t('fillDesc', lang)}
              </p>
            </div>
            <button
              onClick={onApplyFill}
              className="mt-3 w-full rounded-lg bg-white/[0.02] py-2 text-xs font-semibold text-[#E7C98A] border border-white/[0.08] hover:bg-[#D8B56A]/[0.1] hover:border-[#D8B56A]/[0.3] transition-all"
            >
              {t('applyFill', lang)}
            </button>
          </div>

          {/* Box 3: Simplify */}
          <div className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#101726]/[0.3] p-4 transition-all hover:border-white/[0.15]">
            <div>
              <h4 className="text-xs font-bold text-[#E9EDF5]">{t('simplifyTitle', lang)}</h4>
              <p className="mt-1 text-[11px] leading-relaxed text-[#9AA4B5]">
                {t('simplifyDesc', lang)}
              </p>
            </div>
            <button
              onClick={onApplySimplify}
              className="mt-3 w-full rounded-lg bg-white/[0.02] py-2 text-xs font-semibold text-[#E7C98A] border border-white/[0.08] hover:bg-[#D8B56A]/[0.1] hover:border-[#D8B56A]/[0.3] transition-all"
            >
              {t('applySimplify', lang)}
            </button>
          </div>

          {/* Box 4: Randomize */}
          <div className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#101726]/[0.3] p-4 transition-all hover:border-white/[0.15]">
            <div>
              <h4 className="text-xs font-bold text-[#E9EDF5]">{t('randomizeTitle', lang)}</h4>
              <p className="mt-1 text-[11px] leading-relaxed text-[#9AA4B5]">
                {t('randomizeDesc', lang)}
              </p>
            </div>
            <button
              onClick={onApplyRandomize}
              className="mt-3 w-full rounded-lg bg-white/[0.02] py-2 text-xs font-semibold text-[#E7C98A] border border-white/[0.08] hover:bg-[#D8B56A]/[0.1] hover:border-[#D8B56A]/[0.3] transition-all"
            >
              {t('applyRandomize', lang)}
            </button>
          </div>

          {/* Box 5: Swing (Slider + Apply) */}
          <div className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#101726]/[0.3] p-4 transition-all hover:border-white/[0.15]">
            <div>
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-[#E9EDF5]">{t('swingTitle', lang)}</h4>
                <span className="font-mono text-[11px] font-semibold text-[#E7C98A]">{swingAmount}%</span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[#9AA4B5]">
                {t('swingDesc', lang)}
              </p>
              <div className="mt-2.5">
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={swingAmount}
                  onChange={(e) => onSwingAmountChange(parseInt(e.target.value))}
                  className="h-1 w-full cursor-pointer appearance-none rounded-lg bg-white/[0.04] accent-[#D8B56A]"
                />
              </div>
            </div>
            <button
              onClick={onApplySwing}
              className="mt-3 w-full rounded-lg bg-[#D8B56A]/[0.2] hover:bg-[#D8B56A]/[0.3] border border-[#D8B56A]/[0.3] py-2 text-xs font-bold text-[#E7C98A] transition-all shadow-md shadow-[#D8B56A]/[0.05]"
            >
              {t('applySwing', lang)}
            </button>
          </div>

          {/* Box 6: Density (Slider + Apply) */}
          <div className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#101726]/[0.3] p-4 transition-all hover:border-white/[0.15]">
            <div>
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-[#E9EDF5]">{t('densityTitle', lang)}</h4>
                <span className={`font-mono text-[11px] font-semibold ${
                  densityFactor > 0 ? 'text-emerald-400' : densityFactor < 0 ? 'text-[#E57C90]' : 'text-slate-400'
                }`}>
                  {densityFactor > 0 ? `+${densityFactor}` : densityFactor}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[#9AA4B5]">
                {t('densityDesc', lang)}
              </p>
              <div className="mt-2.5">
                <input
                  type="range"
                  min="-5"
                  max="5"
                  step="1"
                  value={densityFactor}
                  onChange={(e) => onDensityFactorChange(parseInt(e.target.value))}
                  className="h-1 w-full cursor-pointer appearance-none rounded-lg bg-white/[0.04] accent-[#D8B56A]"
                />
              </div>
            </div>
            <button
              onClick={onApplyDensity}
              className="mt-3 w-full rounded-lg bg-[#D8B56A]/[0.2] hover:bg-[#D8B56A]/[0.3] border border-[#D8B56A]/[0.3] py-2 text-xs font-bold text-[#E7C98A] transition-all shadow-md shadow-[#D8B56A]/[0.05]"
            >
              {t('applyDensity', lang)}
            </button>
          </div>

          {/* Box 7: Bar Variation */}
          <div className={`flex flex-col justify-between rounded-xl border p-4 transition-all ${
            patternLength === 16
              ? 'border-white/[0.04] bg-white/[0.01] opacity-55'
              : 'border-white/[0.08] bg-[#101726]/[0.3] hover:border-white/[0.15]'
          }`}>
            <div>
              <h4 className="text-xs font-bold text-[#E9EDF5]">{t('barVarTitle', lang)}</h4>
              <p className="mt-1 text-[11px] leading-relaxed text-[#9AA4B5]">
                {t('barVarDesc', lang)}
              </p>
            </div>
            {patternLength === 16 ? (
              <div className="mt-3 text-center py-2 text-xs font-semibold text-slate-500 bg-[#101726] rounded-lg border border-white/[0.08]">
                {t('requires32_64', lang)}
              </div>
            ) : (
              <button
                onClick={onApplyBarVariation}
                className="mt-3 w-full rounded-lg bg-white/[0.02] py-2 text-xs font-semibold text-[#E7C98A] border border-white/[0.08] hover:bg-[#D8B56A]/[0.1] hover:border-[#D8B56A]/[0.3] transition-all"
              >
                {t('applyBarVar', lang)}
              </button>
            )}
          </div>

        </div>
      </div>

      <hr className="border-white/[0.08]" />

      {/* Timing Feel & Groove Section */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#9AA4B5] uppercase tracking-wider">
          <Clock size={14} className="text-[#E7C98A]" />
          <span>{lang === 'ko' ? '타이밍 느낌 / 그루브' : 'Timing Feel / Groove'}</span>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Group A: Basic Timing */}
          <div className="rounded-xl border border-white/[0.08] bg-[#101726]/[0.3] p-5 space-y-4">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#E7C98A]">{t('basicTimingTitle', lang)}</h4>
              <p className="mt-1 text-[11px] leading-relaxed text-[#9AA4B5] font-medium">
                {t('basicTimingDesc', lang)}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => onApplyBasicSwing(4)}
                  className="rounded-lg bg-white/[0.03] hover:bg-[#D8B56A]/[0.1] border border-white/[0.08] hover:border-[#D8B56A]/[0.3] py-2.5 text-center transition-all"
                  title="Subtle 16th swing"
                >
                  <span className="block text-xs font-semibold text-[#E9EDF5]">{t('lightSwing', lang)}</span>
                  <span className="text-[9px] text-[#9AA4B5] block mt-0.5 font-mono">{t('lightSwingDesc', lang)}</span>
                </button>
                <button
                  onClick={() => onApplyBasicSwing(7)}
                  className="rounded-lg bg-white/[0.03] hover:bg-[#D8B56A]/[0.1] border border-white/[0.08] hover:border-[#D8B56A]/[0.3] py-2.5 text-center transition-all"
                  title="Clear off-beat delay"
                >
                  <span className="block text-xs font-semibold text-[#E9EDF5]">{t('mediumSwing', lang)}</span>
                  <span className="text-[9px] text-[#9AA4B5] block mt-0.5 font-mono">{t('mediumSwingDesc', lang)}</span>
                </button>
                <button
                  onClick={() => onApplyBasicSwing(10)}
                  className="rounded-lg bg-white/[0.03] hover:bg-[#D8B56A]/[0.1] border border-white/[0.08] hover:border-[#D8B56A]/[0.3] py-2.5 text-center transition-all"
                  title="Strong bounce feel"
                >
                  <span className="block text-xs font-semibold text-[#E9EDF5]">{t('heavySwing', lang)}</span>
                  <span className="text-[9px] text-[#9AA4B5] block mt-0.5 font-mono">{t('heavySwingDesc', lang)}</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 mt-1">
                <button
                  onClick={onApplyHumanizeTiming}
                  className="rounded-lg bg-white/[0.03] hover:bg-[#D8B56A]/[0.1] border border-white/[0.08] hover:border-[#D8B56A]/[0.3] py-2.5 text-center transition-all"
                  title="Small deterministic timing drift"
                >
                  <span className="block text-xs font-semibold text-[#E9EDF5]">{t('humanizeTiming', lang)}</span>
                  <span className="text-[9px] text-[#9AA4B5] block mt-0.5 font-mono">{t('humanizeTimingDesc', lang)}</span>
                </button>
                <button
                  onClick={onApplyLaidBackGroove}
                  className="rounded-lg bg-white/[0.03] hover:bg-[#D8B56A]/[0.1] border border-white/[0.08] hover:border-[#D8B56A]/[0.3] py-2.5 text-center transition-all"
                  title="snare/clap/hats delayed, kick on grid"
                >
                  <span className="block text-xs font-semibold text-[#E9EDF5]">{t('laidBack', lang)}</span>
                  <span className="text-[9px] text-[#9AA4B5] block mt-0.5 font-mono">{t('laidBackDesc', lang)}</span>
                </button>
                <button
                  onClick={onApplyPushGroove}
                  className="rounded-lg bg-white/[0.03] hover:bg-[#D8B56A]/[0.1] border border-white/[0.08] hover:border-[#D8B56A]/[0.3] py-2.5 text-center transition-all"
                  title="kick and hats pushed ahead"
                >
                  <span className="block text-xs font-semibold text-[#E9EDF5]">{t('pushGroove', lang)}</span>
                  <span className="text-[9px] text-[#9AA4B5] block mt-0.5 font-mono">{t('pushGrooveDesc', lang)}</span>
                </button>
              </div>

              <div className="mt-2">
                <button
                  onClick={onResetTiming}
                  className="w-full rounded-lg bg-white/[0.03] hover:bg-rose-500/[0.1] border border-white/[0.08] hover:border-rose-500/[0.2] py-2.5 text-center transition-all group"
                  title="Reset all offsets to zero"
                >
                  <span className="block text-xs font-semibold text-slate-300 group-hover:text-rose-400 transition-colors">{t('resetTimingBtn', lang)}</span>
                  <span className="text-[9px] text-[#9AA4B5] group-hover:text-rose-400/80 block mt-0.5 font-medium transition-colors">{t('resetTimingDesc', lang)}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Group B: Genre Groove */}
          <div className="rounded-xl border border-white/[0.08] bg-[#101726]/[0.3] p-5 space-y-4">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#E7C98A]">{t('genreGrooveTitle', lang)}</h4>
              <p className="mt-1 text-[11px] leading-relaxed text-[#9AA4B5] font-medium">
                {t('genreGrooveDesc', lang)}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button
                onClick={() => onApplyGroovePreset('kpop-tight')}
                className="rounded-lg bg-white/[0.03] hover:bg-[#D8B56A]/[0.1] border border-white/[0.08] hover:border-[#D8B56A]/[0.3] py-2 text-center transition-all"
                title="Clean modern K-pop timing"
              >
                <span className="block text-xs font-semibold text-[#E9EDF5]">{t('kpopTight', lang)}</span>
                <span className="text-[9px] text-[#9AA4B5] block mt-0.5 font-medium">{t('kpopTightDesc', lang)}</span>
              </button>
              <button
                onClick={() => onApplyGroovePreset('kpop-bounce')}
                className="rounded-lg bg-white/[0.03] hover:bg-[#D8B56A]/[0.1] border border-white/[0.08] hover:border-[#D8B56A]/[0.3] py-2 text-center transition-all"
                title="Polished dance-pop bounce"
              >
                <span className="block text-xs font-semibold text-[#E9EDF5]">{t('kpopBounce', lang)}</span>
                <span className="text-[9px] text-[#9AA4B5] block mt-0.5 font-medium">{t('kpopBounceDesc', lang)}</span>
              </button>
              <button
                onClick={() => onApplyGroovePreset('pop-tight')}
                className="rounded-lg bg-white/[0.03] hover:bg-[#D8B56A]/[0.1] border border-white/[0.08] hover:border-[#D8B56A]/[0.3] py-2 text-center transition-all"
                title={t('popTightDetail', lang)}
              >
                <span className="block text-xs font-semibold text-[#E9EDF5]">{t('popTight', lang)}</span>
                <span className="text-[9px] text-[#9AA4B5] block mt-0.5 font-medium">{t('popTightDesc', lang)}</span>
              </button>
              <button
                onClick={() => onApplyGroovePreset('pop-bounce')}
                className="rounded-lg bg-white/[0.03] hover:bg-[#D8B56A]/[0.1] border border-white/[0.08] hover:border-[#D8B56A]/[0.3] py-2 text-center transition-all"
                title={t('popBounceDetail', lang)}
              >
                <span className="block text-xs font-semibold text-[#E9EDF5]">{t('popBounce', lang)}</span>
                <span className="text-[9px] text-[#9AA4B5] block mt-0.5 font-medium">{t('popBounceDesc', lang)}</span>
              </button>
              <button
                onClick={() => onApplyGroovePreset('jersey-bounce')}
                className="rounded-lg bg-white/[0.03] hover:bg-[#D8B56A]/[0.1] border border-white/[0.08] hover:border-[#D8B56A]/[0.3] py-2 text-center transition-all"
                title="Stronger club bounce"
              >
                <span className="block text-xs font-semibold text-[#E9EDF5]">{t('jerseyBounce', lang)}</span>
                <span className="text-[9px] text-[#9AA4B5] block mt-0.5 font-medium">{t('jerseyBounceDesc', lang)}</span>
              </button>
              <button
                onClick={() => onApplyGroovePreset('trap-loose')}
                className="rounded-lg bg-white/[0.03] hover:bg-[#D8B56A]/[0.1] border border-white/[0.08] hover:border-[#D8B56A]/[0.3] py-2 text-center transition-all"
                title="Loose hat timing"
              >
                <span className="block text-xs font-semibold text-[#E9EDF5]">{t('trapLoose', lang)}</span>
                <span className="text-[9px] text-[#9AA4B5] block mt-0.5 font-medium">{t('trapLooseDesc', lang)}</span>
              </button>
              <button
                onClick={() => onApplyGroovePreset('funk-pocket')}
                className="rounded-lg bg-white/[0.03] hover:bg-[#D8B56A]/[0.1] border border-white/[0.08] hover:border-[#D8B56A]/[0.3] py-2 text-center transition-all"
                title="Laid-back pocket"
              >
                <span className="block text-xs font-semibold text-[#E9EDF5]">{t('funkPocket', lang)}</span>
                <span className="text-[9px] text-[#9AA4B5] block mt-0.5 font-medium">{t('funkPocketDesc', lang)}</span>
              </button>
              <button
                onClick={() => onApplyGroovePreset('reggaeton-push')}
                className="rounded-lg bg-white/[0.03] hover:bg-[#D8B56A]/[0.1] border border-white/[0.08] hover:border-[#D8B56A]/[0.3] py-2 text-center transition-all"
                title="Forward dembow feel"
              >
                <span className="block text-xs font-semibold text-[#E9EDF5]">{t('reggaetonPush', lang)}</span>
                <span className="text-[9px] text-[#9AA4B5] block mt-0.5 font-medium">{t('reggaetonPushDesc', lang)}</span>
              </button>
              <button
                onClick={() => onApplyGroovePreset('ballad-human')}
                className="rounded-lg bg-white/[0.03] hover:bg-[#D8B56A]/[0.1] border border-white/[0.08] hover:border-[#D8B56A]/[0.3] py-2 text-center transition-all"
                title="Soft human timing"
              >
                <span className="block text-xs font-semibold text-[#E9EDF5]">{t('balladHuman', lang)}</span>
                <span className="text-[9px] text-[#9AA4B5] block mt-0.5 font-medium">{t('balladHumanDesc', lang)}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
