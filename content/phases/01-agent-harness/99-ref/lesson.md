> 치트시트 · 용어집 · 대체 백엔드

## 치트시트 — 명령어

| 명령 | 용도 |
|---|---|
| `cp .env.example .env` | `.env` 생성 후 키 입력 |
| `python3 01_basic/main.py` | 1단계 기본 실행 |
| `HITL_AUTO=deny python3 02_hitl/main.py` | 2단계 — 자동 거절 |
| `HITL_AUTO=approve python3 02_hitl/main.py` | 2단계 — 자동 승인 |
| `pip install -r 03_otel/requirements-otel.txt` | 3단계 OTel 의존성 설치 |
| `python3 03_otel/main.py` | 3단계 실행 |
| `python3 04_eval/main.py` | 4단계 평가 |
| `HITL_AUTO=approve python3 05_loop/main.py` | 5단계 루프 |

## 환경변수

| 이름 | 의미 | 필수 여부 |
|---|---|---|
| `DEEPSEEK_API_KEY` | DeepSeek API 키 | 필수 — `.env` 또는 export |
| `DEEPSEEK_MODEL` | 사용할 모델 | 선택 — 기본 `deepseek-chat` |
| `DEEPSEEK_BASE_URL` | API 주소 | 선택 — 기본 `https://api.deepseek.com` |
| `HITL_AUTO` | 사람 응답 대신 `approve` · `deny` | 선택 — 학습·테스트 전용 |

`.env`는 git·배포에서 제외됩니다. 셸에서 `export`한 값이 `.env`보다 우선합니다.

## 용어집

| 용어 | 뜻 |
|---|---|
| **harness** | 에이전트 실행을 감싸는 통제·관측 껍데기. 엔진이 아니라 대시보드·블랙박스 |
| **HarnessResult** | 실행 결과 dataclass — status · elapsed_ms · output · error · logs |
| **HITL** | Human-In-The-Loop. 고위험 작업 전 사람 승인을 거치는 게이트 |
| **risk_check** | 위험 키워드를 찾는 결정론적 검사. 모델이 아니라 앱 코드에 둔다 |
| **OTel span** | 시작·종료 시각과 attributes를 가진 관측 단위. trace로 연결된다 |
| **exporter** | span을 콘솔·수집 서버로 내보내는 부품 (실습: `OneLineSpanExporter`) |
| **judge** | 응답을 채점하는 agent. 같은 `(str) -> str` 계약 |
| **tool scope** | 단계별로 허용된 도구 목록. 범위 밖 호출은 실행 전에 차단 |

## 코드 맵

| 파일 | 핵심 함수 |
|---|---|
| `01_basic/agent_harness.py` | `run_agent()` — 시간·오류·로그 기록 |
| `01_basic/deepseek_agent.py` | DeepSeek API 호출 · `.env` 읽기 |
| `02_hitl/hitl.py` | `run_with_hitl()` — risk_check + 사람 승인 |
| `03_otel/otel.py` | `run_with_otel()`, `run_full_gate()` — span 관측 |
| `04_eval/judge.py` | `run_eval()` — judge 채점 · 점수표 |
| `05_loop/loop.py` | `run_loop()`, `call_tool()` — 루프 · 도구 스코핑 |

## 대체 백엔드

핵심은 **harness는 그대로, agent 함수만 교체**하는 것입니다. `(str) -> str` 시그니처만 맞추면 됩니다.

### ① Ollama (로컬 모델)

API 키와 비용 없이 로컬에서 모델을 돌립니다.

1. ollama.com에서 설치 → `ollama pull llama3.1`
2. 서버가 `:11434`에서 자동 실행되고 OpenAI 호환 `/v1`을 제공
3. 가장 간단한 방법: `DEEPSEEK_BASE_URL=http://localhost:11434/v1` + 임의 키 → `deepseek_agent`를 그대로 재사용

### ② ChatGPT (OpenAI)

DeepSeek이 OpenAI chat/completions 형식을 그대로 쓰므로 **환경변수만** 바꾸면 됩니다.

```bash
export DEEPSEEK_BASE_URL="https://api.openai.com/v1"
export DEEPSEEK_MODEL="gpt-4o-mini"
# DEEPSEEK_API_KEY 에 OpenAI 키
```

### ③ Claude (Anthropic)

형식이 달라서 `claude_agent(text) -> str` 어댑터를 따로 씁니다.

- `POST https://api.anthropic.com/v1/messages`
- 헤더: `x-api-key`, `anthropic-version: 2023-06-01`
- 본문: `model`, `max_tokens`, `system`, `messages`
- 응답: `body["content"][0]["text"]`

`run_agent(text, claude_agent)`처럼 넘기면 HITL·OTel 단계도 같은 방식으로 재사용됩니다.

## 외부 레퍼런스

- DeepSeek API 문서 — api-docs.deepseek.com
- OpenTelemetry — opentelemetry.io
- Ollama — ollama.com
- OpenAI API — platform.openai.com
- Anthropic API — docs.anthropic.com
