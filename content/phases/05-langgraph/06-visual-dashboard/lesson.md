> React + FastAPI 멀티 에이전트

## 학습 목표

- 화면에서 노드·엣지를 그려 **동적으로 LangGraph를 조립**하고 실행한다.
- 노드 결과를 **WebSocket**으로 실시간 스트리밍하는 구조를 이해한다.
- 루프 상한, 호출 횟수 제한, 사람 승인(HITL)을 대시보드에서 확인한다.

## 구조

| 위치 | 파일 | 역할 |
|---|---|---|
| 프론트 (React · `localhost:5173`) | `FlowEditor.jsx` | 노드·엣지를 그려 그래프 구성 (ReactFlow) |
| | `App.jsx` | 모드 · API 키 입력 → 서버에 전송 |
| | `MeetingChat.jsx` | WebSocket 수신 → 대화로 표시 |
| | `utils/localFlowRunner.js` | 백엔드 없이 브라우저가 직접 LLM 호출 (로컬 모드) |
| 백엔드 (FastAPI · `127.0.0.1:8000`) | `dashboard_main.py` | REST · WebSocket · 동적 그래프 실행 |

## 실행 흐름

1. 프론트에서 그래프를 그리고 `POST /api/flow/execute`로 전송
2. `run_flow`가 모드에 따라 분기
3. `build_dynamic_graph`가 `StateGraph`를 조립하고 `astream`으로 실행
4. 노드마다 `execute_agent`가 LLM(Gemini · DeepSeek · OpenAI) 호출
5. `broadcast_json` → WebSocket `/ws/chat`으로 노드 결과를 실시간 전송
6. 채팅 화면에 표시

## 학습 단계 (왼쪽 패널)

| Step | 내용 |
|---|---|
| 0 | Prompt → Model → Parser (LCEL 복습) |
| 1 | 에이전트 1개 |
| 2 | PM → 개발자 (고정 순서) |
| 4 | PM ↔ 개발자 핑퐁 (최대 6회, `[승인]`이면 종료) |
| 5 | 평가-개선 루프 |
| 6 | 분기 + 루프 결합 |
| 7 | **사람 승인(HITL)** — `👤 사람 승인` 노드에서 멈추고 승인 · 수정 요청 · 중단 중 선택 |
| free | 편집기에서 그린 그래프 그대로 실행 |

- 판정 노드의 단어(`통과` / `재작성` 등)가 연결선 이름과 맞으면 그 선으로 갑니다.
- Step 4~6의 `[승인]` / `통과`는 **AI의 판정**이고, 사람의 결정은 Step 7에서만 일어납니다. Step 7은 LangGraph `interrupt()` + 체크포인터로 구현되어 있습니다(승인 대기 10분). 실제 발송·결제는 하지 않는 모의 승인입니다.

## 비용과 안전장치

- **최대 호출 횟수**: 왼쪽 패널 입력칸 (기본 10, 1~50). 에이전트 노드 실행 1회를 1로 세고, 넘으면 호출하지 않고 안전 종료합니다. 백엔드도 `max_calls`를 1~50으로 검증합니다.
- **루프 상한**: 끝나지 않는 루프는 백엔드 20단계, 로컬 10번에서 안내와 함께 멈춥니다.
- 서버는 `127.0.0.1`에만 열리고 CORS는 `localhost:5173`만 허용합니다. `/api/server/stop`에는 인증이 없으니 **외부에 공개하지 마세요.**
- 모의 응답은 없습니다. 키가 없으면 "API 키가 없습니다" 오류가 나옵니다. 백엔드는 `.env`를, 로컬 모드는 화면의 키 입력란을 씁니다.

## 실행

```bash
# 백엔드 — 루트 .env에 GOOGLE_API_KEY / DEEPSEEK_API_KEY / OPENAI_API_KEY 중 사용할 키
pip install fastapi "uvicorn[standard]" langchain-openai
cd 06_visual_dashboard/backend && python dashboard_main.py
```

```bash
# 프론트 — 다른 터미널
cd 06_visual_dashboard/frontend && npm install && npm run dev    # http://localhost:5173
```

## 정리

- 그래프는 코드에 고정할 필요가 없다. 화면에서 그린 구조로 실행 시점에 조립할 수 있다.
- 실시간 UI는 노드 단위 스트리밍(`astream`) + WebSocket으로 만든다.
- 멀티 에이전트일수록 **호출 상한·루프 상한·사람 승인**이 더 중요해진다.
