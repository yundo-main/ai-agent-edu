# 콘텐츠 구조와 강의 자료 가져오기

## 1. 기존 강의 자료 → 플랫폼 매핑

`agent-engineering/` 아래 과정 폴더를 그대로 플랫폼 콘텐츠로 옮긴다. **원본 폴더는 수정하지 않고 복사만 한다.**

| 원본 (과정 폴더) | 플랫폼 | 비고 |
|---|---|---|
| 과정 폴더 (`agent-harness/`) | 페이즈 (`01-agent-harness`) | |
| 단계 폴더 (`01_basic/`) | 레슨 (`01-basic`) | `_` → `-`, 빈 폴더는 건너뜀 |
| `slides/*.svg`, 없으면 단계 폴더 바로 아래 `*.svg` | `slides/` (슬라이드 탭) | 파일 이름 순서 |
| 단계 폴더 아래 코드·문서 (하위 폴더 포함) | `code/` (실습 탭) | 역할: 진입점 · 새 층 · vendored |
| `*-review-questions.svg` + `*-review-answers.svg` | `quiz.json` (생각해보기) | `Q1/A1` 또는 `1/2` 라벨 모두 인식 |

### 레슨 제목 (먼저 찾은 것)

1. 과정 `index.html`의 단계 제목 (`<summary>`)
2. 과정 README의 `### 01. 제목` 절 (langgraph)
3. `main.py` docstring 첫 줄 `[실습 n/m] 제목 — 진입점`
4. 단계 `readme.md`의 `# 제목` (agent-skills)
5. 코드 맨 위 주석 `# 01단계: 제목` (langchain)
6. 폴더 이름

### 레슨 본문 (먼저 찾은 것)

1. 단계 `readme.md` (그대로 사용)
2. 과정 README의 `### 01.` 절 내용 (이미지 줄 제외)
3. 과정 readme 실습 표의 "내용" 칸
4. 코드 맨 위 주석 블록
+ 단계 readme가 없으면 "코드 구성", "main.py 설명", "실행" 절을 자동으로 붙인다.

### 실행 명령 (먼저 찾은 것)

1. 과정 readme 실습 표의 "실행" 칸
2. 슬라이드 안의 `$ 명령` 줄 (예: `$ streamlit run gui_app.py`)
3. 진입점 기준 기본값 — README가 `python 02_agent/agent.py` 형식이면 루트 기준, 아니면 `cd 단계 && python3 main.py`

### 현재 가져온 과정

| 페이즈 | 원본 | 레슨 | 슬라이드 | 객관식 | 생각해보기 |
|---|---|---|---|---|---|
| `01-agent-harness` | agent-harness | 7 | 42 | 25 | 12 |
| `02-agent-mcp` | agent-mcp | 5 | 32 | 18 | 4 |
| `03-agent-skills` | agent-skills | 5 | 36 | 17 | 9 |
| `04-langchain` | langchain-1.1 | 6 | 7 | 23 | 0 |
| `05-langgraph` | langgraph-1.1 | 6 | 6 | 23 | 0 |

### 제외하는 것 (절대 가져오지 않음)

- `.env`, `.env.*` (API 키) — `.env.example`도 가져오지 않음
- `instructor/` (강사용, 배포 제외)
- `logs/`, `.venv/`, `__pycache__/`, `.git/`, `.vscode/`, `node_modules/`

## 2. 가져오기 명령

```bash
npm run import-course -- ../agent-harness  01-agent-harness "Harness Engineering"
npm run import-course -- ../agent-mcp      02-agent-mcp     "MCP"
npm run import-course -- ../agent-skills   03-agent-skills  "Agent Skills"
npm run import-course -- ../langchain-1.1  04-langchain     "LangChain 1.1"
npm run import-course -- ../langgraph-1.1  05-langgraph     "LangGraph 1.1"
npm run check-content
```

- 같은 명령을 다시 실행하면 슬라이드·코드·생각해보기(reflect)는 원본 기준으로 **다시 덮어쓴다.** 직접 쓴 객관식(choice), meta.json의 부제·실행 명령·진입점 지정은 그대로 둔다 (`--force-lesson`이면 meta.json도 원본 기준).
- 원본 코드에 하드코딩된 키(`…API_KEY = "…"`)는 복사할 때 `YOUR_…` 플레이스홀더로 바꾼다. `check-content`도 키처럼 보이는 값을 찾으면 실패한다.
- `lesson.md`는 **이미 있으면 건드리지 않는다** (직접 고친 내용 보호). 다시 만들려면 `--force-lesson`.
- 페이즈 순서는 페이즈 id 앞 번호 순이다. 바꾸려면 다른 번호로 다시 가져온다.
- 지울 권한이 없는 환경에서는 원본에서 사라진 파일을 지우지 못하고 경고만 남긴다.

## 3. 레슨 폴더 형식

```
content/phases/<NN-phase>/<NN-lesson>/
├── lesson.md      # 있으면 공개, 없으면 준비중
├── meta.json      # 선택: 출처, 실행 명령, 코드 파일 역할
├── slides/*.svg   # 선택: 슬라이드 탭
├── code/*.py      # 선택: 실습 탭
└── quiz.json      # 선택: 퀴즈·생각해보기 탭
```

### meta.json

```json
{
  "source": "agent-harness/01_basic",
  "subtitle": "실행 기록기",
  "run": "cd 01_basic && python3 main.py",
  "files": [
    { "name": "main.py", "role": "main" },
    { "name": "agent_harness.py", "role": "new" },
    { "name": "hitl.py", "role": "vendored", "from": "02_hitl" }
  ]
}
```

`role`: `main` 진입점 · `new` 이 단계에서 새로 추가된 층 · `vendored` 이전 단계에서 복사해 온 모듈

### quiz.json — 두 가지 문항

```json
{
  "questions": [
    { "type": "choice", "stage": "check", "question": "…", "options": ["…", "…"], "answer": 0, "explain": "…" },
    { "type": "reflect", "label": "Q1", "question": "…", "hint": "…", "answer": ["…", "…"] }
  ]
}
```

- `choice`: 객관식 (채점)
- `reflect`: 생각해보기 (힌트 보기 → 정답 펼치기, 채점 없음). 원본 review 슬라이드에서 자동 생성된다.
- `type`이 없으면 `choice`로 본다.

## 4. 브라우저 실행에 대해

원본 실습 코드는 DeepSeek API, OTel, MCP 서버, Postgres 등 외부 연결이 필요해서 브라우저(Pyodide)에서 그대로 돌릴 수 없다.
그래서 실습 탭은 **코드 보기 + 로컬 실행 명령**을 보여 준다. 오프라인으로 도는 레슨만 이후 단계에서 브라우저 실행을 붙인다.
