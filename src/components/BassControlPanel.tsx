import React, { useState } from 'react';
import { BassScale, BassSoundPreset } from '@/utils/bassTypes';
import { BassStrategy } from '@/utils/bassGenerator';
import { Language, t } from '@/utils/i18n';
import { Play, Square, Download, Sparkles, HelpCircle } from 'lucide-react';
import { KEYS } from '@/utils/bassTheory';
import { CombinedPreviewMode } from '@/utils/combinedPreviewEngine';
import { SessionMetadata } from '@/utils/sessionMetadata';

interface BassControlPanelProps {
  keyVal: string;
  onKeyChange: (key: string) => void;
  scale: BassScale;
  onScaleChange: (scale: BassScale) => void;
  soundPreset: BassSoundPreset;
  onSoundPresetChange: (sound: BassSoundPreset) => void;
  onApplyStrategy: (strategy: BassStrategy) => void;
  selectedStrategy: BassStrategy;
  isPlaying: boolean;
  onPlayToggle: () => void;
  bpm: number;
  onBpmChange: (bpm: number) => void;
  volume: number;
  onVolumeChange: (vol: number) => void;
  onExportMidi: () => void;
  onExportSessionMidi: () => void;
  lang: Language;
  previewMode: CombinedPreviewMode;
  onPreviewModeChange: (mode: CombinedPreviewMode) => void;
  hasDrumSnapshot: boolean;
  hasPlayableDrumSnapshot: boolean;
  sessionMetadata?: SessionMetadata;
}

function getStrategyLabel(strategy: BassStrategy, lang: Language): string {
  const labels: Record<BassStrategy, Record<Language, string>> = {
    'generate-drums': { ko: '드럼에서 생성', en: 'Generate from Drums' },
    'root-follow': { ko: '루트 폴로우', en: 'Root Follow' },
    'indie-pulse': { ko: '인디 펄스', en: 'Indie Pulse' },
    'pop-bounce': { ko: '팝 바운스 베이스', en: 'Pop Bounce Bass' },
    'edm-offbeat': { ko: 'EDM 오프비트', en: 'EDM Offbeat' },
    'trap-sub': { ko: '트랩 서브', en: 'Trap Sub' },
    'ballad-root-hold': { ko: '발라드 루트 홀드', en: 'Ballad Root Hold' },
    'funk-pocket': { ko: '펑크 포켓 베이스', en: 'Funk Pocket Bass' },
    'reggaeton-dembow': { ko: '레게톤 뎀보우 베이스', en: 'Reggaeton Dembow Bass' }
  };
  return labels[strategy]?.[lang] || strategy;
}

export default function BassControlPanel({
  keyVal,
  onKeyChange,
  scale,
  onScaleChange,
  soundPreset,
  onSoundPresetChange,
  onApplyStrategy,
  selectedStrategy,
  isPlaying,
  onPlayToggle,
  bpm,
  onBpmChange,
  volume,
  onVolumeChange,
  onExportMidi,
  onExportSessionMidi,
  lang,
  previewMode,
  onPreviewModeChange,
  hasDrumSnapshot,
  hasPlayableDrumSnapshot,
  sessionMetadata
}: BassControlPanelProps) {

  const [showMetadataPreview, setShowMetadataPreview] = useState(false);

  const getBtnClass = (strategyId: BassStrategy) => {
    const isActive = selectedStrategy === strategyId;
    return `rounded-lg py-2.5 text-center transition-all text-xs font-semibold border ${
      isActive
        ? 'bg-[#D8B56A]/[0.12] hover:bg-[#D8B56A]/[0.2] border-[#D8B56A]/[0.4] text-[#E7C98A] font-bold shadow-[#D8B56A]/[0.05]'
        : 'bg-white/[0.02] hover:bg-white/[0.06] border-white/[0.08] text-[#E9EDF5]'
    }`;
  };

  return (
    <div className="flex flex-col gap-6 rounded-2xl border border-white/[0.08] bg-[#0B1220] p-5 backdrop-blur-xl md:p-6 shadow-lg shadow-black/[0.1]">
      
      {/* Play/Stop & Export Main Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.06] pb-4">
        
        {/* Play Control */}
        <div className="flex flex-wrap items-center gap-4">
          <button
            onClick={onPlayToggle}
            className={`flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs md:text-sm font-semibold tracking-wide transition-all duration-300 shadow-md ${
              isPlaying
                ? 'bg-rose-500 hover:bg-rose-600 shadow-md shadow-rose-500/[0.2] text-white'
                : 'bg-[#D8B56A]/[0.1] hover:bg-[#D8B56A]/[0.2] text-[#E7C98A] border border-[#D8B56A]/[0.3]'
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

          {/* BPM Slider */}
          <div className="flex flex-col gap-0.5 min-w-[100px]">
            <span className="text-[10px] text-[#9AA4B5] font-bold uppercase tracking-wider">{t('tempoBpm', lang)}</span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-[#E7C98A]">{bpm}</span>
              <input
                type="range"
                min="60"
                max="200"
                value={bpm}
                onChange={(e) => onBpmChange(parseInt(e.target.value))}
                className="h-1 w-20 cursor-pointer appearance-none rounded-lg bg-[#101726] accent-[#D8B56A]"
              />
            </div>
          </div>

          {/* Preview Mode Selector */}
          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] text-[#9AA4B5] font-bold uppercase tracking-wider">{t('previewMode', lang)}</span>
            <div className="flex bg-[#101726]/[0.5] rounded-xl p-0.5 border border-white/[0.06]">
              <button
                type="button"
                onClick={() => onPreviewModeChange('bass-only')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  previewMode === 'bass-only'
                    ? 'bg-[#D8B56A]/[0.12] text-[#E7C98A] font-bold border border-[#D8B56A]/[0.3]'
                    : 'text-[#9AA4B5] hover:text-[#E9EDF5] border border-transparent'
                }`}
              >
                {t('bassOnly', lang)}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!hasPlayableDrumSnapshot) {
                    if (!hasDrumSnapshot) {
                      alert(t('noDrumSnapshot', lang));
                    } else {
                      alert(t('noPlayableDrumNotes', lang));
                    }
                    return;
                  }
                  onPreviewModeChange('drum-bass');
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all relative ${
                  !hasPlayableDrumSnapshot
                    ? 'opacity-40 cursor-not-allowed text-[#9AA4B5]'
                    : previewMode === 'drum-bass'
                      ? 'bg-[#D8B56A]/[0.12] text-[#E7C98A] font-bold border border-[#D8B56A]/[0.3]'
                      : 'text-[#9AA4B5] hover:text-[#E9EDF5] border border-transparent'
                }`}
              >
                <span>{t('drumAndBass', lang)}</span>
                {!hasPlayableDrumSnapshot && (
                  <span className="absolute top-0.5 right-0.5 flex h-1.5 w-1.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-rose-500"></span>
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Export Actions */}
        <div className="flex flex-col gap-1.5 items-end">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onExportMidi}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-[#E9EDF5] border border-white/[0.08] px-4 py-3 text-xs font-bold transition-all"
              title={lang === 'ko' ? '채널 1 베이스라인 MIDI 파일을 내보냅니다' : 'Export Channel 1 Bassline MIDI File'}
            >
              <Download size={13} />
              <span>{lang === 'ko' ? '베이스 MIDI 내보내기' : 'Export Bass MIDI'}</span>
            </button>

            <button
              onClick={onExportSessionMidi}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#D8B56A] hover:bg-[#E7C98A] text-slate-950 px-4 py-3 text-xs font-bold transition-all shadow-md shadow-[#D8B56A]/[0.15]"
              title={t('sessionMidiExportDescription', lang)}
            >
              <Download size={13} className="text-slate-950" />
              <span>{t('sessionMidiExport', lang)}</span>
            </button>
          </div>
          <span className="text-[10px] text-[#9AA4B5] font-medium text-right max-w-[280px]">
            {t('sessionMidiExportDescription', lang)}
          </span>
        </div>
      </div>

      {/* Session Metadata Preview */}
      {sessionMetadata && (
        <div className="w-full border border-white/[0.06] bg-[#101726]/[0.3] rounded-xl overflow-hidden text-xs">
          <button
            type="button"
            onClick={() => setShowMetadataPreview(!showMetadataPreview)}
            className="w-full flex items-center justify-between px-3 py-2.5 bg-white/[0.02] hover:bg-white/[0.04] text-[#9AA4B5] font-semibold transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <Sparkles size={12} className="text-[#E7C98A]" />
              <span>{t('sessionMetadataPreview', lang)}</span>
            </span>
            <span className="text-[10px] text-[#E7C98A] font-bold">
              {showMetadataPreview
                ? (lang === 'ko' ? '[ 접기 ]' : '[ Hide ]')
                : (lang === 'ko' ? '[ 펼치기 ]' : '[ Show ]')
              }
            </span>
          </button>
          {showMetadataPreview && (
            <div className="p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4 border-t border-white/[0.04] text-[#E9EDF5] bg-black/[0.1] animate-fadeIn animate-duration-200">
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] text-[#9AA4B5] font-bold uppercase tracking-wider">BPM</span>
                <span className="font-mono text-sm font-bold text-[#E7C98A]">{sessionMetadata.bpm}</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] text-[#9AA4B5] font-bold uppercase tracking-wider">{lang === 'ko' ? '조 / 음계' : 'Key / Scale'}</span>
                <span className="font-semibold text-[#E7C98A]">
                  {sessionMetadata.key} {sessionMetadata.scale === 'minor' ? 'Minor' : sessionMetadata.scale === 'major' ? 'Major' : sessionMetadata.scale}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] text-[#9AA4B5] font-bold uppercase tracking-wider">{lang === 'ko' ? '드럼 장르' : 'Genre'}</span>
                <span className="font-semibold">{sessionMetadata.genrePreset}</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] text-[#9AA4B5] font-bold uppercase tracking-wider">{lang === 'ko' ? '그루브' : 'Groove'}</span>
                <span className="font-semibold">{sessionMetadata.groovePreset}</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] text-[#9AA4B5] font-bold uppercase tracking-wider">{lang === 'ko' ? '베이스 전략' : 'Bass Strategy'}</span>
                <span className="font-semibold text-[#E7C98A]">{sessionMetadata.bassStrategy}</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] text-[#9AA4B5] font-bold uppercase tracking-wider">{lang === 'ko' ? '마디 수' : 'Bars'}</span>
                <span className="font-semibold">{sessionMetadata.bars} {lang === 'ko' ? '마디' : 'Bars'} ({sessionMetadata.patternLength} steps)</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] text-[#9AA4B5] font-bold uppercase tracking-wider">{t('drumEvents', lang)}</span>
                <span className="font-mono text-sm font-bold text-emerald-400">
                  {Math.round(sessionMetadata.density.drums * sessionMetadata.patternLength * 5)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] text-[#9AA4B5] font-bold uppercase tracking-wider">{t('bassNotes', lang)}</span>
                <span className="font-mono text-sm font-bold text-[#E7C98A]">
                  {Math.round(sessionMetadata.density.bass * sessionMetadata.patternLength)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] text-[#9AA4B5] font-bold uppercase tracking-wider">{t('rhythmIntensity', lang)}</span>
                <span className="font-semibold uppercase tracking-wide text-rose-400">
                  {sessionMetadata.rhythmIntensity}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Selectors Group: Key, Scale, Synth Preset */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        {/* Key Selector */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-[#9AA4B5]">{lang === 'ko' ? '조 (Key)' : 'Key'}</label>
          <select
            value={keyVal}
            onChange={(e) => onKeyChange(e.target.value)}
            className="rounded-xl border border-white/[0.08] bg-[#101726] py-2.5 px-3 text-sm font-semibold text-[#E9EDF5] outline-none transition-colors hover:border-white/[0.15] focus:border-[#D8B56A]"
          >
            {KEYS.map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>
        </div>

        {/* Scale Selector */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-[#9AA4B5]">{lang === 'ko' ? '음계 (Scale)' : 'Scale'}</label>
          <select
            value={scale}
            onChange={(e) => onScaleChange(e.target.value as BassScale)}
            className="rounded-xl border border-white/[0.08] bg-[#101726] py-2.5 px-3 text-sm font-semibold text-[#E9EDF5] outline-none transition-colors hover:border-white/[0.15] focus:border-[#D8B56A]"
          >
            <option value="minor">{lang === 'ko' ? '단음계 (Minor)' : 'Minor'}</option>
            <option value="major">{lang === 'ko' ? '장음계 (Major)' : 'Major'}</option>
            <option value="minorPentatonic">{lang === 'ko' ? '마이너 펜타토닉' : 'Minor Pentatonic'}</option>
            <option value="majorPentatonic">{lang === 'ko' ? '메이저 펜타토닉' : 'Major Pentatonic'}</option>
          </select>
        </div>

        {/* Synth Sound Preset Selector */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-[#9AA4B5]">{lang === 'ko' ? '신스 사운드' : 'Synth Sound'}</label>
          <select
            value={soundPreset}
            onChange={(e) => onSoundPresetChange(e.target.value as BassSoundPreset)}
            className="rounded-xl border border-white/[0.08] bg-[#101726] py-2.5 px-3 text-sm font-semibold text-[#E9EDF5] outline-none transition-colors hover:border-white/[0.15] focus:border-[#D8B56A]"
          >
            <option value="sub">{lang === 'ko' ? '서브 베이스 (Sub Bass)' : 'Sub Bass'}</option>
            <option value="pluck">{lang === 'ko' ? '플럭 베이스 (Pluck Bass)' : 'Pluck Bass'}</option>
          </select>
        </div>
      </div>

      {/* Helper text for Key/Scale */}
      <div className="text-[11px] text-[#9AA4B5] leading-relaxed bg-[#101726]/[0.15] border border-white/[0.04] rounded-xl p-3 flex items-start gap-2">
        <span className="text-[#E7C98A] font-bold">💡</span>
        <span>{t('bassScaleHelperText', lang)}</span>
      </div>

      {/* Generator Section */}
      <div className="rounded-xl border border-white/[0.08] bg-[#101726]/[0.3] p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-white/[0.04] pb-2 flex-wrap gap-2">
          <div className="flex items-center gap-1.5">
            <Sparkles size={14} className="text-[#E7C98A]" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#E7C98A]">{lang === 'ko' ? '베이스라인 생성기' : 'Bassline Generator'}</h4>
          </div>
          <div className="text-[11px] font-semibold text-[#9AA4B5]">
            {lang === 'ko' ? '현재 생성 방식: ' : 'Current Strategy: '}
            <span className="text-[#E7C98A]">{getStrategyLabel(selectedStrategy, lang)}</span>
          </div>
        </div>
        
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          
          <button
            onClick={() => onApplyStrategy('generate-drums')}
            className={getBtnClass('generate-drums')}
            title={lang === 'ko' ? '드럼 킥의 위치와 벨로시티를 분석하여 다이내믹한 펄스 생성' : 'Generate dynamic bass matching kick positions and velocity.'}
          >
            {lang === 'ko' ? '드럼에서 생성' : 'Generate from Drums'}
          </button>

          <button
            onClick={() => onApplyStrategy('root-follow')}
            className={getBtnClass('root-follow')}
            title={lang === 'ko' ? '킥이 치는 자리에 항상 안정적인 루트 음을 배치' : 'Aligns root notes strictly to kick trigger steps.'}
          >
            {lang === 'ko' ? '루트 폴로우' : 'Root Follow'}
          </button>

          <button
            onClick={() => onApplyStrategy('indie-pulse')}
            className={getBtnClass('indie-pulse')}
            title={lang === 'ko' ? '1, 7, 11, 14 엇박 중심의 루트/5도 인디 팝 그루브 구성' : 'Indie band pulse syncopated groove.'}
          >
            {lang === 'ko' ? '인디 펄스' : 'Indie Pulse'}
          </button>

          <button
            onClick={() => onApplyStrategy('pop-bounce')}
            className={getBtnClass('pop-bounce')}
            title={lang === 'ko' ? '1, 5, 9, 11, 14 스텝 중심의 탄력 있고 짧은 팝 바운스 배치' : 'Short bouncy pop bassline.'}
          >
            {lang === 'ko' ? '팝 바운스 베이스' : 'Pop Bounce Bass'}
          </button>

          <button
            onClick={() => onApplyStrategy('edm-offbeat')}
            className={getBtnClass('edm-offbeat')}
            title={lang === 'ko' ? '정박 킥 사이사이에 들어가는 엇박 EDM 플럭 베이스' : 'EDM pluck offbeat (active on steps 3, 7, 11, 15).'}
          >
            {lang === 'ko' ? 'EDM 오프비트' : 'EDM Offbeat'}
          </button>

          <button
            onClick={() => onApplyStrategy('trap-sub')}
            className={getBtnClass('trap-sub')}
            title={lang === 'ko' ? '드문드문 배치된 킥에 맞춰 서스테인이 긴 무거운 서브 베이스 배치' : 'Long sustain sub notes for trap kicks.'}
          >
            {lang === 'ko' ? '트랩 서브' : 'Trap Sub'}
          </button>

          <button
            onClick={() => onApplyStrategy('ballad-root-hold')}
            className={getBtnClass('ballad-root-hold')}
            title={t('balladRootHoldDesc', lang)}
          >
            {t('balladRootHold', lang)}
          </button>

          <button
            onClick={() => onApplyStrategy('funk-pocket')}
            className={getBtnClass('funk-pocket')}
            title={t('funkPocketBassDesc', lang)}
          >
            {t('funkPocketBass', lang)}
          </button>

          <button
            onClick={() => onApplyStrategy('reggaeton-dembow')}
            className={getBtnClass('reggaeton-dembow')}
            title={t('reggaetonDembowDesc', lang)}
          >
            {t('reggaetonDembow', lang)}
          </button>
        </div>
      </div>

      {/* Monitor Settings (Volume slider) */}
      <div className="flex items-center justify-between border-t border-white/[0.06] pt-4 flex-wrap gap-4">
        
        {/* Preview Volume Control */}
        <div className="flex items-center gap-2 text-xs font-semibold text-[#9AA4B5]">
          <span>{lang === 'ko' ? '볼륨' : 'Volume'}</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={volume}
            onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
            className="h-1 w-24 cursor-pointer appearance-none rounded-lg bg-[#101726] accent-[#D8B56A]"
          />
          <span className="font-mono text-[10px] text-[#E7C98A]">{Math.round(volume * 100)}%</span>
        </div>

        {/* Note info tag */}
        <div className="flex items-center gap-1.5 text-[11px] text-[#9AA4B5]">
          <HelpCircle size={12} className="text-[#E7C98A]" />
          <span>{lang === 'ko' ? '생성된 베이스 음은 옥타브 2~3 범위에 고정됩니다.' : 'Notes are locked to octave 2-3 for safety.'}</span>
        </div>
      </div>
    </div>
  );
}
