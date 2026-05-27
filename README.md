# Rule-based MIDI Drum Beat Generator

AI API나 백엔드 없이, 프리셋과 결정론적 변주 규칙만으로 드럼 및 베이스라인 MIDI 패턴을 생성하고 동시 미리듣기 및 멀티트랙 세션으로 내보낼 수 있는 브라우저 전용 비트 스케치 도구입니다.

**A browser-only MIDI drum & bassline sketch tool that creates editable drum/bass patterns using presets, deterministic variation rules, and combined playback previews without any AI API or backend.**

---

## 주요 특징 (Key Features)

- **가볍고 빠름 (Ultra-lightweight & Fast)**: 무거운 백엔드 서버나 외부 통신 없이 브라우저 오프라인 환경에서 즉시 16/32/64스텝 드럼/베이스 시퀀서와 오디오 엔진이 작동합니다.
- **통합 드럼+베이스 미리듣기 (Combined Preview)**:
  - 베이스 전용 페이지(`/bass`)에서 내보내기 전 드럼 스냅샷과 베이스라인을 같은 BPM 및 스텝 타임라인 상에서 실시간 동시 재생할 수 있습니다.
  - 재생 중 노트 편집, 모드 전환(`Bass Only` ↔ `Drum + Bass`), 신스 프리셋 변경, BPM 가속/감속 중에도 오디오 클릭(팝 노이즈)이 발생하거나 플레이헤드가 리셋되지 않는 스무스 스케줄러를 제공합니다.
- **결정론적 규칙 변주 엔진 (Deterministic Variation Engine)**:
  - 수학적으로 설계된 시드(Seed) 기반 난수 발생기를 사용하여, 동일한 시드와 원본 비트가 주어지면 언제 어디서나 100% 재현 가능한 드럼 변형 패턴을 만듭니다.
- **이중화된 브라우저 저장소 (Draft & Checkpoint Storage)**:
  - 실시간 자동 저장(Draft) 및 수동 백업(Checkpoint) 스토리지 시스템을 내장하여 창을 새로고침하거나 닫아도 소중한 비트 스케치를 복원할 수 있습니다.
- **멀티트랙 세션 MIDI 내보내기 (Session MIDI Export)**:
  - 드럼과 베이스라인을 하나의 멀티트랙 MIDI 파일(Format 1)로 묶어서 다운로드할 수 있습니다.
  - Track 0(Conductor/Metadata), Track 1(Drums, Ch 10), Track 2(Bass, Ch 1) 구조를 충실히 따릅니다.
  - DAW(Ableton, Cubase, FL Studio, Logic 등) 또는 BandLab에 드래그앤드롭하여 즉시 임포트할 수 있습니다.

---

## 기본 사용 흐름 (Workflow Guide)

본 애플리케이션은 아래와 같은 비트메이킹 흐름을 권장합니다:

1. **드럼 빌딩 (Drum Page)**:
   - 장르 프리셋(Rock, Hip-hop, Trap, Funk, EDM, Ballad, Reggaeton 등)을 선택하고 적용합니다.
   - 필요시 그루브 오프셋(Pop Tight, Pop Bounce, Swing 등)을 추가하여 비트에 미세한 생동감을 줍니다.
   - 결정론적 변주(`Apply Bar Variation`, `Apply Fill`) 기능을 사용하여 마디(Bar) 간 빌드업을 연출합니다.
   - 드럼 미리듣기를 재생해 완성도를 확인한 뒤, **[Create Bassline]** 버튼을 클릭하여 베이스 페이지로 전환합니다.
2. **베이스라인 빌딩 (Bass Page)**:
   - 드럼 페이지에서 캡처된 스냅샷(BPM, 패턴 길이, 그리드 레이아웃 등)이 자동으로 로드됩니다.
   - 곡의 분위기에 맞추어 **Key (조)** 와 **Scale (음계 - Minor, Major, Minor Pentatonic, Major Pentatonic)** 을 선택합니다.
   - 9가지 베이스라인 생성 전략 중 하나를 선택해 베이스라인을 즉시 빌드합니다.
   - **미리듣기 모드(Preview Mode)**를 `드럼+베이스`로 설정하여 두 파트가 잘 어울리는지 실시간으로 모니터링합니다.
3. **세션 내보내기 (Export Options)**:
   - 최종 결과물이 만족스럽다면 단일 트랙용 `베이스 MIDI 내보내기` 또는 드럼+베이스 통합 `세션 MIDI 내보내기`를 클릭해 다운로드합니다.

---

## Export 종류 설명 (Export Options)

- **Export Drum MIDI** (드럼 페이지):
  - 드럼 전용 MIDI 파일
  - MIDI Channel 10 고정, General MIDI 표준 악기 매핑 (Kick=36, Snare=38, Closed Hat=42, Open Hat=46, Clap=39)
- **Export Bass MIDI** (베이스 페이지):
  - 베이스라인 전용 MIDI 파일
  - MIDI Channel 1 고정, 모노포닉 멜로디 트랙
- **Export Session MIDI** (베이스 페이지):
  - 드럼 및 베이스라인 통합 세션용 Format 1 Multitrack MIDI 파일
  - **Track 0**: note event가 포함되지 않는 Conductor/Metadata 트랙 (`MDBG_META_JSON:v1:` 프리픽스를 가진 JSON 메타데이터 포함)
  - **Track 1**: Drums (Channel 10)
  - **Track 2**: Bass (Channel 1)

---

## Session MIDI Metadata Schema

`Export Session MIDI`를 통해 추출된 MIDI 파일의 Track 0 텍스트 이벤트에는 다음과 같은 고부가가치 AI 추천 & 세션 요약 메타데이터(JSON 형식)가 포함됩니다. 다른 AI 작곡 도구나 Topline 생성기 등에서 파싱하여 멜로디 추천 가이드라인으로 활용할 수 있습니다.

```json
{
  "schema": "mdbg.session.v1",
  "sourceApp": "midi-drum-beat-generator",
  "bpm": 104,
  "timeSignature": "4/4",
  "patternLength": 64,
  "bars": 4,
  "key": "D#",
  "scale": "minorPentatonic",
  "genrePreset": "Indie Pop",
  "groovePreset": "Pop Bounce",
  "bassStrategy": "Indie Pulse",
  "rhythmIntensity": "medium",
  "mood": "dark",
  "density": {
    "drums": 0.225,
    "bass": 0.281
  },
  "toplineHints": {
    "recommendedRegister": "mid",
    "phraseDensity": "medium",
    "avoidTooBusyMelody": false,
    "safeScaleDegrees": [1, 2, 3, 5, 6],
    "strongBeatSteps": [1, 5, 9, 13]
  }
}
```

---

## 신규 베이스 생성 전략 (9 Bass Strategies)

현재 총 9가지의 다채로운 베이스라인 자동 생성 전략을 지원합니다.

1. **드럼에서 생성 (Generate from Drums)**: 드럼 킥의 위치와 벨로시티 다이내믹을 정밀하게 추출하여 오프셋 틱까지 동기화된 유동적인 베이스라인 빌드.
2. **루트 폴로우 (Root Follow)**: 킥 드럼 트리거 지점에 항상 안정적인 스케일 루트(Root) 노트를 배치.
3. **인디 펄스 (Indie Pulse)**: 인디 팝에 특화된 1, 7, 11, 14 엇박 중심의 8비트 루트/5도 펄스 베이스라인.
4. **팝 바운스 베이스 (Pop Bounce Bass)**: 1, 5, 9, 11, 14 스텝 중심으로 통통 튀며 짧게 끊어치는 팝 전용 베이스.
5. **EDM 오프비트 (EDM Offbeat)**: 정박 킥(4-on-the-floor) 사이의 엇박 스텝(3, 7, 11, 15)에만 배치되는 플럭 신스 최적화 베이스.
6. **트랩 서브 (Trap Sub)**: 드문드문 연주되는 킥 드럼 위치에 매칭되어 길게 웅웅거리는 무거운 서브 베이스.
7. **발라드 루트 홀드 (Ballad Root Hold)** [NEW]: 느린 템포에 맞춰 마디 시작점과 중간점에 루트음 위주로 길게 지속되는 절제된 베이스.
8. **펑크 포켓 베이스 (Funk Pocket Bass)** [NEW]: 16분음표 단위 엇박과 옥타브/3도/5도 도약을 사용해 펑키한 그루브 공간을 만드는 베이스.
9. **레게톤 뎀보우 베이스 (Reggaeton Dembow Bass)** [NEW]: 라틴 음악 특유의 3-3-2 싱코페이션 리듬과 정밀하게 밀착되는 탄력 있는 라틴 베이스.

---

## 개발자 가이드 (Development Guide)

### 실행 및 빌드 명령
```bash
# 개발 서버 시작
npm run dev

# ESLint 검사 실행
npm run lint

# Next.js 프로덕션 최적화 빌드
npm run build

# Git 파일 포맷 및 공백 검증
git diff --check
```

### 디버그 및 검증 리포트
- `Export Session MIDI` 또는 개별 MIDI Export 실행 시 브라우저 콘솔(`F12` -> `Console`)에 원본 시퀀서 정보와 파일 바이너리의 tick 단위 데이터 정밀 검증표인 **=== MIDI VALIDATION REPORT ===** 가 자동 출력되어 실시간 회귀 테스트가 가능합니다.

---

## License

This project is licensed under the MIT License. See the [LICENSE](./LICENSE) file for details.
