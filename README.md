# Rule-based MIDI Drum Beat Generator

AI API나 백엔드 없이, 프리셋과 결정론적 변주 규칙만으로 드럼 MIDI 패턴을 생성하는 브라우저 전용 비트 생성기.

**A browser-only MIDI drum beat generator that creates editable drum patterns using presets, deterministic variation rules, and seeded randomization without any AI API or backend.**

---

## 주요 특징 (Key Features)

- **가볍고 빠름 (Ultra-lightweight & Fast)**: 무거운 백엔드 서버나 외부 통신 없이 브라우저 오프라인 환경에서 즉시 16/32/64스텝 시퀀서와 오디오 엔진이 작동합니다.
- **다양한 패턴 길이 및 마디 뷰포트 분할 (Pattern Length & Bar Paging)**:
  - 16 steps (1 bar), 32 steps (2 bars), 64 steps (4 bars) 중 원하는 길이를 선택하여 유연하게 드럼 비트를 빌드할 수 있습니다.
  - 32/64 스텝과 같이 긴 패턴을 다룰 때는 한 화면에 모든 스텝을 길게 보여주는 대신, 16스텝 단위의 마디(Bar 1~4) 단위로 화면을 전환하여 편집할 수 있는 **Bar Paging / Bar View**를 탑재했습니다.
  - 모바일 등 다양한 화면 크기에서도 가로 스크롤 의존도가 낮고 직관적인 드럼 노드 편집이 가능합니다.
- **철저한 로컬 실행 & 보안 (100% Local & Secure)**: 
  - AI API(OpenAI 등)를 사용하지 않아 토큰 비용이나 개인정보 유출 걱정이 없습니다.
  - 사용자의 API 키 입력을 일절 받지 않으며 외부 연동을 배제해 보안 위협이 전무합니다.
- **결정론적 규칙 변주 엔진 (Deterministic Variation Engine)**:
  - 수학적으로 설계된 시드(Seed) 기반 난수 발생기를 사용하여, 동일한 시드와 원본 비트가 주어지면 언제 어디서나 100% 재현 가능한 드럼 변형 패턴을 만듭니다.
  - `Humanize`, `Apply Fill`, `Simplify`, `Randomize`, `Swing`, `Density`, `Apply Bar Variation` 등 스마트 변주(Smart Variations)를 제공합니다.
  - 특히 **Apply Bar Variation**은 16 steps 이외의 확장된 마디 영역에 변형을 적용하며, Bar 2에서도 최소 1개 이상의 가시적 변화가 나타나도록 보장합니다. 또한 64 steps Bar 4의 마지막 4 steps는 드럼 필 영역으로 보존(Temporal Isolation)됩니다.
- **이중화된 브라우저 저장소 (Draft & Checkpoint Storage)**:
  - **Draft (실시간 자동 저장)**: 조작 시마다 임시 보관함에 실시간 동기화되어 새로고침 시 최종 상태(설정한 패턴 길이 포함) 복원.
  - **Checkpoint (수동 영구 저장)**: 마음에 드는 그루브 완성 시 `Save Pattern`으로 원하는 시점의 상태를 안전하게 영구 저장 및 복원.
- **표준 MIDI 익스포트 (MIDI Export)**:
  - 현재 시퀀서 길이에 알맞게 General MIDI(GM) 드럼 노트 표준 규격(Kick=36, Snare=38, Hat=42/46, Clap=39, fixed Channel 10)의 `.mid` 파일로 즉시 다운로드합니다.
  - 다운로드 파일명에 마디 정보(예: `-1bar`, `-2bars`, `-4bars`)가 자동으로 표시됩니다.
  - DAW(Ableton, Cubase, FL Studio 등) 또는 Suno/Udio 등 다른 작업 도구에 바로 가져가 즉시 보조 데이터로 쓸 수 있습니다.

---

## 장르 프리셋 (Genre Presets)

본 애플리케이션은 16스텝 기준의 7가지 기본 장르 드럼 패턴을 내장하고 있으며, 사용자가 설정한 패턴 길이에 맞춰 자동으로 반복 전파(Scale-to-fit) 및 적용합니다.

### 프리셋 적용 정책 (Scale-to-fit Propagation)
* **16 steps (1 Bar)**: 16스텝 기준 장르 패턴을 그대로 1회 적용.
* **32 steps (2 Bars)**: 16스텝 기준 장르 패턴을 Bar 1~2에 2회 반복 적용.
* **64 steps (4 Bars)**: 16스텝 기준 장르 패턴을 Bar 1~4에 4회 반복 적용.

### 장르별 스펙 및 악기 매핑 정보

각 장르 프리셋은 단순히 재생 여부(On/Off)뿐 아니라, 드럼 비트의 역동성을 극대화하기 위해 강한 악센트(Accent, `110~125`), 일반 타격음(Normal, `85~105`), 그리고 매우 약하게 터치하는 고스트 노트(Ghost Note, `35~45`) 등의 다이내믹 정보를 포함하고 있습니다.

1. **Rock** (BPM 120)
   * Kick: 1 (Velocity 120), 7 (Velocity 100), 11 (Velocity 112)
   * Snare: 5 (Velocity 120), 13 (Velocity 120)
   * Closed Hat (강약 대비 그루브): 1 (90), 3 (80), 5 (90), 7 (80), 9 (90), 11 (80), 13 (90), 15 (80)
   * Open Hat: 16 (Velocity 100)
2. **Hip-hop** (BPM 92)
   * Kick: 1 (Velocity 120), 4 (Velocity 95), 9 (Velocity 115), 11 (Velocity 100)
   * Snare: 5 (Velocity 120), 13 (Velocity 118), 15 (Velocity 40 - 고스트 스네어)
   * Closed Hat: 1 (90), 3 (65), 5 (85), 7 (65), 9 (90), 11 (65), 13 (85), 15 (70)
   * Open Hat: 12 (Velocity 95)
3. **Trap** (BPM 140)
   * Kick: 1 (Velocity 118), 7 (Velocity 110), 10 (Velocity 95), 12 (Velocity 100), 15 (Velocity 115)
   * Snare: 9 (Velocity 120)
   * Closed Hat (하이햇 롤 강약 다이내믹스): 1 (95), 2 (50), 3 (80), 5 (95), 6 (55), 7 (80), 9 (95), 10 (50), 11 (85), 13 (95), 14 (60), 15 (80)
   * Open Hat: 16 (Velocity 95)
   * Clap: 9 (Velocity 118)
4. **Funk** (BPM 105)
   * Kick: 1 (Velocity 120), 4 (Velocity 95), 7 (Velocity 115), 11 (Velocity 100), 14 (Velocity 90)
   * Snare: 5 (Velocity 120), 13 (Velocity 115), 7 (Velocity 40 - 고스트), 12 (Velocity 35 - 고스트), 14 (Velocity 40 - 고스트)
   * Closed Hat: 1 (95), 3 (70), 5 (90), 7 (75), 9 (95), 11 (70), 13 (90), 15 (75)
   * Open Hat: 8 (Velocity 90), 16 (Velocity 95)
   * Clap (Rim/Perc): 4 (Velocity 65), 12 (Velocity 55)
5. **EDM** (BPM 128)
   * Kick (강력한 4-on-the-floor): 1 (125), 5 (122), 9 (125), 13 (122)
   * Snare: 5 (Velocity 118), 13 (Velocity 115)
   * Open Hat (오프비트 & Crash): 1 (115), 3 (110), 7 (105), 11 (110), 15 (105)
   * Clap: 5 (Velocity 115), 13 (Velocity 118)
6. **Ballad** (BPM 72)
   * Kick: 1 (Velocity 95), 9 (Velocity 80)
   * Snare: 5 (Velocity 85), 13 (Velocity 80), 7 (Velocity 35 - 고스트), 15 (Velocity 35 - 고스트)
   * Closed Hat: 1 (60), 5 (45), 9 (60), 13 (50)
   * Open Hat: 16 (Velocity 65)
7. **Reggaeton** (BPM 96)
   * Kick: 1 (Velocity 120), 4 (Velocity 100), 7 (Velocity 105), 11 (Velocity 115), 14 (Velocity 100)
   * Snare: 5 (Velocity 118), 9 (Velocity 112), 13 (Velocity 115)
   * Closed Hat: 1 (85), 3 (70), 5 (80), 7 (75), 9 (85), 11 (70), 13 (80), 15 (75)
   * Clap (Dembow 및 Rim/Perc 복합 레이어): 4 (65), 5 (105), 9 (100), 12 (60), 13 (105), 16 (70)


---

## 기술 스택 (Technology Stack)

- **Framework**: Next.js (App Router, Client-side heavy)
- **Language**: TypeScript
- **Styling**: Vanilla CSS (Tailwind CSS)
- **Audio Engine**: Web Audio API (합성 기반 킥, 스네어, 클랩, 하이햇 엔진 탑재)
- **MIDI Compiler**: `midi-writer-js` (순수 브라우저 컴파일 방식)

---

## 시작하기 (Getting Started)

프로젝트를 로컬 환경에서 실행하는 방법입니다.

```bash
# 의존성 패키지 설치
npm install

# 개발 서버 시작
npm run dev
```

브라우저에서 `http://localhost:3000`으로 접속하여 드럼 비트 머신을 실행합니다.

---

## 빌드 및 검증 (Build & Validation)

TypeScript 컴파일 검사 및 번들링 최적화 빌드가 잘 동작하는지 확인합니다.

```bash
npm run build
```

---

## BandLab MIDI Import 및 디버그 검증 기준 (BandLab Validation Guide)

드럼 시퀀서에서 편집 후 내보낸 MIDI 파일을 BandLab 등 외부 DAW에서 불러와 검증할 때 아래 기준을 참고하십시오.

### 1. 세로 축 (드럼 악기 맵) 표시 차이
* 외부 DAW의 드럼 맵(Drum Map) 구성이나 옥타브 표기법(C3 vs C4 기준 등)에 따라 세로 피아노 롤에서의 악기 행 명칭이나 높낮이가 다르게 보일 수 있습니다. (예: General MIDI 표준 36번 킥 드럼이 특정 DAW에서는 C1 혹은 C2로 다르게 매핑 및 명명될 수 있음)
* 따라서 피치 이름보다는 General MIDI 표준 채널 10번 및 표준 음색 번호(Kick=36, Snare=38, Closed Hat=42, Open Hat=46, Clap=39)가 올바르게 내보내졌는지를 기준으로 확인하십시오.

### 2. 가로 축 (시간 위치 / 마디) 검증 기준
* 가장 중요하게 확인해야 할 사항은 **노트의 정확한 가로 시간 위치(Time Position)**입니다.
* 본 시퀀서의 **1 스텝은 16분음표(16th note)**를 의미합니다.
* **마디별 정확한 시작 위치**:
  * **Bar 1 Step 1** (Global Index `0`): 1번째 마디 첫 위치 (`1.1.000` / `0` tick)
  * **Bar 2 Step 1** (Global Index `16`): 2번째 마디 첫 위치 (`2.1.000` / `512` ticks, PPQ=128 기준)
  * **Bar 3 Step 1** (Global Index `32`): 3번째 마디 첫 위치 (`3.1.000` / `1024` ticks)
  * **Bar 4 Step 1** (Global Index `48`): 4번째 마디 첫 위치 (`4.1.000` / `1536` ticks)
* 만약 앱에서 Bar 1과 Bar 2에 나누어 배치한 노트가 BandLab 상에서 1마디 내부로 겹치거나 한곳으로 뭉쳐 보인다면, 이는 Export 시 델타타임/대기시간 누적 식에 버그가 발생한 것입니다.

### 3. 실시간 디버그 검증 보고서 (Dev-only Console Report)
* `Export MIDI` 버튼을 누르면 다운로드 개시와 동시에 브라우저 개발자 도구 콘솔(`F12` -> `Console` 탭)에 **MIDI EXPORT DEBUG & VALIDATION REPORT**가 출력됩니다.
* 이 리포트는 내보낸 MIDI 바이너리 데이터를 즉시 역파싱하여, 사용자가 시퀀서에 입력한 노드의 Expected Absolute Ticks와 실제 파일에 쓰여진 Actual Ticks를 1대1 대조하여 `PASS` / `FAIL` 여부를 표로 시각화해 줍니다.

