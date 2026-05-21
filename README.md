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
  - `Humanize`, `Add Fills`, `Simplify`, `Randomize`, `Swing`, `Density` 총 6가지 스마트 변주(Smart Variations) 제공하며, 확장된 패턴 길이(32/64 steps)에 맞춰 자동으로 비례 대응합니다. (특히 Fills는 항상 전체 마디 끝자락에 정확히 위치하게 됨)
- **이중화된 브라우저 저장소 (Draft & Checkpoint Storage)**:
  - **Draft (실시간 자동 저장)**: 조작 시마다 임시 보관함에 실시간 동기화되어 새로고침 시 최종 상태(설정한 패턴 길이 포함) 복원.
  - **Checkpoint (수동 영구 저장)**: 마음에 드는 그루브 완성 시 `Save Pattern`으로 원하는 시점의 상태를 안전하게 영구 저장 및 복원.
- **표준 MIDI 익스포트 (MIDI Export)**:
  - 현재 시퀀서 길이에 알맞게 General MIDI(GM) 드럼 노트 표준 규격(Kick=36, Snare=38, Hat=42/46, Clap=39, fixed Channel 10)의 `.mid` 파일로 즉시 다운로드합니다.
  - 다운로드 파일명에 마디 정보(예: `-1bar`, `-2bars`, `-4bars`)가 자동으로 표시됩니다.
  - DAW(Ableton, Cubase, FL Studio 등) 또는 Suno/Udio 등 다른 작업 도구에 바로 가져가 즉시 보조 데이터로 쓸 수 있습니다.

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
