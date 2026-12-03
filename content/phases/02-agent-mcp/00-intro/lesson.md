> 에이전트에 손과 발 달아주기

## 이 과정에서 배우는 것

LLM은 텍스트만 다루는 *머리*입니다. 파일·DB·API를 다루려면 *손과 발*이 필요합니다. **MCP(Model Context Protocol)** 는 AI 앱이 외부 시스템에 **표준 방식**으로 연결되게 해 주는 프로토콜입니다. 이 과정에서는 MCP 서버를 직접 **만들어 보고, 붙여 보고, 막아 봅니다.**

## N×M 통합 문제

앱마다 함수 호출 포맷이 다르면 통합이 **곱셈**으로 늘어납니다.

| | MCP 없이 | MCP로 |
|---|---|---|
| AI 앱 5개 × 시스템 4개 | 커스텀 통합 **5 × 4 = 20개** | 클라이언트 5 + 서버 4 = **9개** |
| 시스템이 하나 늘면 | 앱 수만큼 추가 | 서버 1개만 추가 |

> **비유 — USB-C 포트.** 예전에는 기기마다 단자가 달라 케이블이 기기 × 충전기만큼 필요했습니다. 단자를 하나로 맞추면 어떤 조합이든 꽂힙니다. 앱은 MCP 클라이언트를 한 번, 시스템은 MCP 서버를 한 번만 만들면 됩니다.

## Host · Client · Server

```text
Host (AI 앱: Claude Desktop · IDE)
 ├─ MCP Client A ──stdio──────────→ filesystem 서버 → 로컬 파일
 └─ MCP Client B ──Streamable HTTP→ 원격 API 서버  → 외부 서비스
```

- **Host** — 사용자가 쓰는 AI 앱
- **Client** — Host 안에서 서버마다 **1:1**로 연결되는 연결자
- **Server** — 파일·DB·API를 MCP 형식으로 노출하는 프로그램
- 메시지는 **JSON-RPC 2.0** 기반이고, 전송 방식(stdio / Streamable HTTP)은 서버마다 다를 수 있습니다.

## 과정 흐름

| 단계 | 하는 일 | 안전 실험 |
|---|---|---|
| 01 기본 | 직접 만든 서버로 3대 기둥 익히기 | — |
| 02 파일시스템 | 오픈 소스 서버 붙이기 | 경계 밖 접근 → denied |
| 03 Postgres | DB 서버 붙이기 · 자연어 → SQL | DROP TABLE → denied |
| 99 참고 | 신뢰 경계 · 인젝션 · HITL | — |

핵심 메시지: **서버는 바뀌어도 클라이언트 코드는 그대로입니다.**

## 실습 준비

```bash
cp .env.example .env      # DEEPSEEK_API_KEY, DATABASE_URI 등 입력
pip install "mcp[cli]" openai     # mcp 2.x 기준 (MCPServer)
```

- Python 3.10+. 02 단계는 **Node.js 24+**(`npx`), 03 단계는 **uv**(`uvx`)와 로컬 PostgreSQL 14+가 필요합니다. Docker는 필요 없습니다.
- 키·연결 문자열은 `.env`에만 둡니다.
