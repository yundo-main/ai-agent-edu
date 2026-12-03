> SQL 조회와 안전 실험

## 학습 목표

- DB용 MCP 서버(Postgres MCP Pro)를 붙여 **자연어 → SQL → 답변** 흐름을 만든다.
- 스키마를 먼저 조회하게 해서 **추측 SQL**을 줄인다.
- **서버 모드**와 **DB 롤 권한** 두 겹 방어의 차이를 실험으로 확인한다.

## DB 준비 — 실습 전에 한 번만

```bash
# ① DB 기동 · 수신 확인 (LISTEN 줄이 나오면 OK)
brew services start postgresql@16
lsof -nP -iTCP:5432 -sTCP:LISTEN

# ② 샘플 데이터 — orders 5건 + 읽기 전용 롤 app_ro (슈퍼유저로 1회)
psql -d postgres -f 03_postgres/setup.sql

# ③ app_ro로 확인 — 결과 5면 준비 끝
psql "<app_ro 연결 문자열>" -c "SELECT count(*) FROM orders;"
```

`.env`의 `DATABASE_URI`를 ③의 연결 문자열과 같게 맞춥니다. `psql`을 못 찾으면 `export PATH="/opt/homebrew/opt/postgresql@16/bin:$PATH"`를 실행하세요.

## 스키마 조회도 도구다

Postgres MCP Pro(`postgres-mcp` 0.3.0)는 도구 9개를 노출합니다. 그중 핵심 4개:

| 도구 | 하는 일 |
|---|---|
| `list_schemas` | 스키마 목록 |
| `list_objects` | 테이블·뷰 목록 |
| `get_object_details` | 컬럼·제약 조건 |
| `execute_sql` | SQL 실행 — **위험 지점** |

01에서는 스키마 같은 읽기 정보를 Resource로 노출했지만 이 서버는 **전부 Tool**로 노출합니다. 현실의 서버는 기둥 분류를 자유롭게 쓰니 **`list_tools`로 확인하는 습관**이 필요합니다.

## 질문 → SQL → 답변

1. `main.py`의 `LLM_QUESTION`에 "먼저 스키마를 확인해"라는 지시가 들어 있다.
2. `db.server_params_for(mode)`로 서버를 `uvx`로 띄우고 연결한다.
3. 도구를 발견해 LLM tools 스키마로 변환한다.
4. LLM이 `list_objects` · `get_object_details`로 스키마를 조회한다.
5. 스키마를 보고 SQL을 만들어 `execute_sql`을 호출한다.
6. 결과를 LLM에 돌려주면 최종 답변이 나온다.
7. 실행된 SQL은 보고서 행에 한 줄로 기록된다.

**스키마를 먼저 읽으면 추측 SQL이 줄어듭니다.**

## 두 겹 방어

| 층 | 장치 | 성격 |
|---|---|---|
| 바깥 | 서버 `--access-mode=restricted` (SQL 검증 · 읽기 전용 트랜잭션) | 편의 기능 |
| 안쪽 | DB 롤 `app_ro` — `GRANT SELECT`만 | **진짜 안전장치** |

연결 문자열(`DATABASE_URI`)은 `.env`로만 주입하고 코드·슬라이드·로그에 노출하지 않습니다.

## 안전 실험: DROP TABLE

| 구분 | status | sql | output |
|---|---|---|---|
| SELECT (restricted) | ok | `SELECT count(*) FROM orders` | `[{'count': 5}]` |
| (a) restricted + app_ro | **denied** | `DROP TABLE orders` | Error validating query |
| (b) unrestricted + app_ro | **denied** | `DROP TABLE orders` | must be owner of table orders |

- (a) 서버 모드가 막았습니다. 그러나 restricted 모드는 **우회 사례가 보고된** 편의 기능입니다.
- (b) 서버 모드를 풀어도 **DB 롤이 막습니다.** 이것이 진짜 경계입니다.
- 서버는 실패도 정상 응답 본문(`"Error: …"`)으로 돌려주므로, 클라이언트가 본문을 보고 `denied`로 판정합니다.

## 코드 구성

- `db.py` (새 층) — `uvx` 서버 인자 구성, 모드별 SELECT/DROP 실험
- `setup.sql` — 샘플 `orders` 테이블 + 읽기 전용 롤 `app_ro`
- `overrides.txt` — 의존성 대체 (`pglast==7.22`, PyPI에 7.2.0이 없어서)
- `mcp_client.py`, `deepseek_agent.py` — vendored

## 실행

```bash
python3 03_postgres/main.py      # uv(uvx) + 로컬 Postgres 필요
```

## 정리

- 쓰기 권한이 있는 계정을 주면 인젝션·오판이 **곧바로 데이터 손실**이 된다.
- 기본값은 **읽기 전용 롤 → 서버 restricted → 위험 작업은 사람 승인**.
- 서버 설정이 아니라 **DB 권한으로 막는다.**

## 해 보기

스키마를 먼저 조회했을 때와 추측으로 SQL을 만들 때 결과를 비교해 보세요.
