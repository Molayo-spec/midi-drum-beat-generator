export interface BassPreset {
  id: string;
  name: string;
  description: string;
  recommendedScale: string;
}

export const BASS_PRESETS: BassPreset[] = [
  {
    id: 'indie-rock-bass',
    name: 'Indie Band Bass',
    description: '인디 밴드 스타일의 8비트 루트 펄스 베이스라인',
    recommendedScale: 'minor'
  },
  {
    id: 'dance-pop-bass',
    name: 'Dance Pop Bounce',
    description: '통통 튀는 댄스 팝 옥타브 점프 베이스라인',
    recommendedScale: 'minorPentatonic'
  }
];
