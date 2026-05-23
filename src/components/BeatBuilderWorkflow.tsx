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
    <div className="flex flex-col gap-4 rounded-2xl border border-indigo-500/20 bg-slate-900/40 p-5 backdrop-blur-xl md:p-6 shadow-lg shadow-indigo-950/10">
      
      {/* Title */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            <Sparkles size={14} className="animate-pulse" />
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-400">
              {lang === 'ko' ? '비트 메이킹 단계별 흐름' : 'Quick Beat Flow'}
            </h3>
            <p className="text-[10px] md:text-xs text-slate-400 font-medium">
              {lang === 'ko' ? '아래 각 항목의 컨트롤을 이용해 비트를 순서대로 빌드업하세요.' : 'Build a full MIDI drum loop in order. Use the detailed controls below each step.'}
            </p>
          </div>
        </div>
      </div>

      <hr className="border-slate-800/60" />

      {/* Steps List */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
        
        {/* Step 1: Preset */}
        <div className={`flex flex-col justify-between rounded-xl border p-4 transition-all duration-300 ${
          completedSteps.preset 
            ? 'border-emerald-500/30 bg-emerald-950/5' 
            : 'border-slate-800 bg-slate-950/20'
        }`}>
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Step 1</span>
              {completedSteps.preset ? (
                <CheckCircle2 size={14} className="text-emerald-400" />
              ) : (
                <Circle size={14} className="text-slate-600" />
              )}
            </div>
            <h4 className="mt-1.5 text-xs font-bold text-slate-200">{t('workflowStepTitle1', lang)}</h4>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              {t('workflowStepDesc1', lang)}
            </p>
          </div>

          <div className="mt-4 rounded-lg bg-slate-950/50 px-2.5 py-1.5 border border-slate-850/60">
            <span className="block text-[9px] text-slate-500 font-semibold uppercase tracking-wider">{t('currentPreset', lang)}</span>
            <span className="text-xs font-bold text-indigo-300 truncate block">
              {selectedPresetId ? selectedPresetName : t('noneSelected', lang)}
            </span>
          </div>
        </div>

        {/* Step 2: Groove */}
        <div className={`flex flex-col justify-between rounded-xl border p-4 transition-all duration-300 ${
          completedSteps.groove 
            ? 'border-emerald-500/30 bg-emerald-950/5' 
            : 'border-slate-800 bg-slate-950/20'
        }`}>
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Step 2</span>
              {completedSteps.groove ? (
                <CheckCircle2 size={14} className="text-emerald-400" />
              ) : (
                <Circle size={14} className="text-slate-600" />
              )}
            </div>
            <h4 className="mt-1.5 text-xs font-bold text-slate-200">{t('workflowStepTitle2', lang)}</h4>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              {t('workflowStepDesc2', lang)}
            </p>
          </div>

          <div className="mt-4 rounded-lg bg-slate-950/50 px-2.5 py-1.5 border border-slate-850/60">
            <span className="block text-[9px] text-slate-500 font-semibold uppercase tracking-wider">{t('currentTiming', lang)}</span>
            <span className="text-xs font-bold text-indigo-300 truncate block">
              {appliedTimingLabel || 'Standard (Clean)'}
            </span>
          </div>
        </div>

        {/* Step 3: Variation */}
        <div className={`flex flex-col justify-between rounded-xl border p-4 transition-all duration-300 ${
          completedSteps.variation 
            ? 'border-emerald-500/30 bg-emerald-950/5' 
            : isVariationDisabled
              ? 'border-slate-900 bg-slate-950/5 opacity-55'
              : 'border-slate-800 bg-slate-950/20'
        }`}>
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Step 3</span>
              {completedSteps.variation ? (
                <CheckCircle2 size={14} className="text-emerald-400" />
              ) : isVariationDisabled ? (
                <Lock size={12} className="text-slate-600" />
              ) : (
                <Circle size={14} className="text-slate-600" />
              )}
            </div>
            <h4 className="mt-1.5 text-xs font-bold text-slate-200">{t('workflowStepTitle3', lang)}</h4>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              {t('workflowStepDesc3', lang)}
            </p>
          </div>

          <div className="mt-4 rounded-lg bg-slate-950/50 px-2.5 py-1.5 border border-slate-850/60">
            <span className="block text-[9px] text-slate-500 font-semibold uppercase tracking-wider">{t('variationStatus', lang)}</span>
            <span className={`text-xs font-bold ${isVariationDisabled ? 'text-rose-400/80' : 'text-emerald-400'}`}>
              {isVariationDisabled ? t('requires32_64', lang) : t('variationAvailable', lang)}
            </span>
          </div>
        </div>

        {/* Step 4: Fill */}
        <div className={`flex flex-col justify-between rounded-xl border p-4 transition-all duration-300 ${
          completedSteps.fill 
            ? 'border-emerald-500/30 bg-emerald-950/5' 
            : 'border-slate-800 bg-slate-950/20'
        }`}>
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Step 4</span>
              {completedSteps.fill ? (
                <CheckCircle2 size={14} className="text-emerald-400" />
              ) : (
                <Circle size={14} className="text-slate-600" />
              )}
            </div>
            <h4 className="mt-1.5 text-xs font-bold text-slate-200">{t('workflowStepTitle4', lang)}</h4>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              {t('workflowStepDesc4', lang)}
            </p>
          </div>

          <div className="mt-4 rounded-lg bg-slate-950/50 px-2.5 py-1.5 border border-slate-850/60">
            <span className="block text-[9px] text-slate-500 font-semibold uppercase tracking-wider">{t('fillTarget', lang)}</span>
            <span className="text-xs font-bold text-indigo-300 block">
              {t('fillTargetDesc', lang)}
            </span>
          </div>
        </div>

        {/* Step 5: Export */}
        <div className={`flex flex-col justify-between rounded-xl border p-4 transition-all duration-300 ${
          completedSteps.export 
            ? 'border-emerald-500/30 bg-emerald-950/5' 
            : 'border-slate-800 bg-slate-950/20'
        }`}>
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Step 5</span>
              {completedSteps.export ? (
                <CheckCircle2 size={14} className="text-emerald-400" />
              ) : (
                <Circle size={14} className="text-slate-600" />
              )}
            </div>
            <h4 className="mt-1.5 text-xs font-bold text-slate-200">{t('workflowStepTitle5', lang)}</h4>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              {t('workflowStepDesc5', lang)}
            </p>
          </div>

          <div className="mt-4 rounded-lg bg-slate-950/50 px-2.5 py-1.5 border border-slate-850/60">
            <span className="block text-[9px] text-slate-500 font-semibold uppercase tracking-wider">{t('lastValidation', lang)}</span>
            <span className={`text-xs font-bold ${
              lastExportPassed === true
                ? 'text-emerald-400'
                : lastExportPassed === false
                  ? 'text-rose-400'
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
