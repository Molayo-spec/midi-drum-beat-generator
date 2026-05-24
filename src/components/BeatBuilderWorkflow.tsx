import React from 'react';
import { CheckCircle2, Circle, Lock, Sparkles } from 'lucide-react';
import { Language, t } from '@/utils/i18n';

export interface BeatBuilderWorkflowProps {
  selectedPresetId: string;
  selectedPresetName?: string;
  patternLength: number;
  appliedTimingLabel: string;
  completedSteps: {
    preset: boolean;
    groove: boolean;
    variation: boolean;
    fill: boolean;
    export: boolean;
  };
  lastExportPassed: boolean | null;
  lang: Language;
}

export default function BeatBuilderWorkflow({
  selectedPresetId,
  selectedPresetName,
  patternLength,
  appliedTimingLabel,
  completedSteps,
  lastExportPassed,
  lang
}: BeatBuilderWorkflowProps) {
  const isVariationDisabled = patternLength === 16;

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#0B1220] p-5 backdrop-blur-xl md:p-6 shadow-lg shadow-black/[0.1]">
      
      {/* Title */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D8B56A]/[0.1] text-[#E7C98A] border border-[#D8B56A]/[0.2]">
            <Sparkles size={14} className="animate-pulse" />
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#E7C98A]">
              {lang === 'ko' ? '비트 메이킹 단계별 흐름' : 'Quick Beat Flow'}
            </h3>
            <p className="text-[10px] md:text-xs text-[#9AA4B5] font-medium">
              {lang === 'ko' ? '아래 각 항목의 컨트롤을 이용해 비트를 순서대로 빌드업하세요.' : 'Build a full MIDI drum loop in order. Use the detailed controls below each step.'}
            </p>
          </div>
        </div>
      </div>

      <hr className="border-white/[0.08]" />

      {/* Steps List */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
        
        {/* Step 1: Preset */}
        <div className={`flex flex-col justify-between rounded-xl border p-4 transition-all duration-300 ${
          completedSteps.preset 
            ? 'border-emerald-500/[0.3] bg-emerald-950/[0.05]'
            : 'border-white/[0.08] bg-[#101726]/[0.3]'
        }`}>
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-[#9AA4B5] uppercase tracking-wide">Step 1</span>
              {completedSteps.preset ? (
                <CheckCircle2 size={14} className="text-emerald-400" />
              ) : (
                <Circle size={14} className="text-slate-600" />
              )}
            </div>
            <h4 className="mt-1.5 text-xs font-bold text-[#E9EDF5]">{t('workflowStepTitle1', lang)}</h4>
            <p className="mt-1 text-[11px] leading-relaxed text-[#9AA4B5]">
              {t('workflowStepDesc1', lang)}
            </p>
          </div>

          <div className="mt-4 rounded-lg bg-[#0B1220]/[0.5] px-2.5 py-1.5 border border-white/[0.06]">
            <span className="block text-[9px] text-[#9AA4B5] font-semibold uppercase tracking-wider">{t('currentPreset', lang)}</span>
            <span className="text-xs font-bold text-[#E7C98A] truncate block">
              {selectedPresetId ? selectedPresetName : t('noneSelected', lang)}
            </span>
          </div>
        </div>

        {/* Step 2: Groove */}
        <div className={`flex flex-col justify-between rounded-xl border p-4 transition-all duration-300 ${
          completedSteps.groove 
            ? 'border-emerald-500/[0.3] bg-emerald-950/[0.05]'
            : 'border-white/[0.08] bg-[#101726]/[0.3]'
        }`}>
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-[#9AA4B5] uppercase tracking-wide">Step 2</span>
              {completedSteps.groove ? (
                <CheckCircle2 size={14} className="text-emerald-400" />
              ) : (
                <Circle size={14} className="text-slate-600" />
              )}
            </div>
            <h4 className="mt-1.5 text-xs font-bold text-[#E9EDF5]">{t('workflowStepTitle2', lang)}</h4>
            <p className="mt-1 text-[11px] leading-relaxed text-[#9AA4B5]">
              {t('workflowStepDesc2', lang)}
            </p>
          </div>

          <div className="mt-4 rounded-lg bg-[#0B1220]/[0.5] px-2.5 py-1.5 border border-white/[0.06]">
            <span className="block text-[9px] text-[#9AA4B5] font-semibold uppercase tracking-wider">{t('currentTiming', lang)}</span>
            <span className="text-xs font-bold text-[#E7C98A] truncate block">
              {appliedTimingLabel || 'Standard (Clean)'}
            </span>
          </div>
        </div>

        {/* Step 3: Variation */}
        <div className={`flex flex-col justify-between rounded-xl border p-4 transition-all duration-300 ${
          completedSteps.variation 
            ? 'border-emerald-500/[0.3] bg-emerald-950/[0.05]'
            : isVariationDisabled
              ? 'border-white/[0.04] bg-[#101726]/[0.1] opacity-55'
              : 'border-white/[0.08] bg-[#101726]/[0.3]'
        }`}>
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-[#9AA4B5] uppercase tracking-wide">Step 3</span>
              {completedSteps.variation ? (
                <CheckCircle2 size={14} className="text-emerald-400" />
              ) : isVariationDisabled ? (
                <Lock size={12} className="text-[#9AA4B5]" />
              ) : (
                <Circle size={14} className="text-slate-600" />
              )}
            </div>
            <h4 className="mt-1.5 text-xs font-bold text-[#E9EDF5]">{t('workflowStepTitle3', lang)}</h4>
            <p className="mt-1 text-[11px] leading-relaxed text-[#9AA4B5]">
              {t('workflowStepDesc3', lang)}
            </p>
          </div>

          <div className="mt-4 rounded-lg bg-[#0B1220]/[0.5] px-2.5 py-1.5 border border-white/[0.06]">
            <span className="block text-[9px] text-[#9AA4B5] font-semibold uppercase tracking-wider">{t('variationStatus', lang)}</span>
            <span className={`text-xs font-bold ${isVariationDisabled ? 'text-[#E57C90]' : 'text-emerald-400'}`}>
              {isVariationDisabled ? t('requires32_64', lang) : t('variationAvailable', lang)}
            </span>
          </div>
        </div>

        {/* Step 4: Fill */}
        <div className={`flex flex-col justify-between rounded-xl border p-4 transition-all duration-300 ${
          completedSteps.fill 
            ? 'border-emerald-500/[0.3] bg-emerald-950/[0.05]'
            : 'border-white/[0.08] bg-[#101726]/[0.3]'
        }`}>
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-[#9AA4B5] uppercase tracking-wide">Step 4</span>
              {completedSteps.fill ? (
                <CheckCircle2 size={14} className="text-emerald-400" />
              ) : (
                <Circle size={14} className="text-slate-600" />
              )}
            </div>
            <h4 className="mt-1.5 text-xs font-bold text-[#E9EDF5]">{t('workflowStepTitle4', lang)}</h4>
            <p className="mt-1 text-[11px] leading-relaxed text-[#9AA4B5]">
              {t('workflowStepDesc4', lang)}
            </p>
          </div>

          <div className="mt-4 rounded-lg bg-[#0B1220]/[0.5] px-2.5 py-1.5 border border-white/[0.06]">
            <span className="block text-[9px] text-[#9AA4B5] font-semibold uppercase tracking-wider">{t('fillTarget', lang)}</span>
            <span className="text-xs font-bold text-[#E7C98A] block">
              {t('fillTargetDesc', lang)}
            </span>
          </div>
        </div>

        {/* Step 5: Export */}
        <div className={`flex flex-col justify-between rounded-xl border p-4 transition-all duration-300 ${
          completedSteps.export 
            ? 'border-emerald-500/[0.3] bg-emerald-950/[0.05]'
            : 'border-white/[0.08] bg-[#101726]/[0.3]'
        }`}>
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-[#9AA4B5] uppercase tracking-wide">Step 5</span>
              {completedSteps.export ? (
                <CheckCircle2 size={14} className="text-emerald-400" />
              ) : (
                <Circle size={14} className="text-slate-600" />
              )}
            </div>
            <h4 className="mt-1.5 text-xs font-bold text-[#E9EDF5]">{t('workflowStepTitle5', lang)}</h4>
            <p className="mt-1 text-[11px] leading-relaxed text-[#9AA4B5]">
              {t('workflowStepDesc5', lang)}
            </p>
          </div>

          <div className="mt-4 rounded-lg bg-[#0B1220]/[0.5] px-2.5 py-1.5 border border-white/[0.06]">
            <span className="block text-[9px] text-[#9AA4B5] font-semibold uppercase tracking-wider">{t('lastValidation', lang)}</span>
            <span className={`text-xs font-bold ${
              lastExportPassed === true
                ? 'text-emerald-400'
                : lastExportPassed === false
                  ? 'text-[#E57C90]'
                  : 'text-slate-500'
            }`}>
              {lastExportPassed === true
                ? t('validationPassed', lang)
                : lastExportPassed === false
                  ? t('validationFailed', lang)
                  : t('notExportedYet', lang)}
            </span>
          </div>
        </div>

      </div>
    </div>
  );
}
