> 3대 기둥과 최소 서버

## 학습 목표

- MCP 서버가 노출하는 **Resources · Tools · Prompts**를 구분한다.
- 분류 기준이 "데이터 종류"가 아니라 **누가 사용 시점을 결정하느냐**임을 설명한다.
- `initialize → */list → */call` 흐름을 서버·클라이언트 코드로 따라간다.

## MCP 서버의 3대 기둥

| 기둥 | 무엇 | 제어 주체 | 사용 시점 | 예 |
|---|---|---|---|---|
| **Resources** | 읽을거리 (문서·파일·스키마) | 애플리케이션 | 앱이 컨텍스트로 미리 첨부 | `demo://about`, `greeting://{name}` |
| **Tools** | 실행 도구 (함수) | 모델 | 모델이 필요할 때 인자를 정해 호출 | `add(a, b)`, `write_file` |
| **Prompts** | 재사용 지시문 템플릿 | 사용자 | 사용자가 골라서 실행 (`/명령`) | `summarize(text)` |

같은 "파일 읽기"라도 **앱이 미리 붙이면 Resource**, **모델이 골라 호출하면 Tool**이 됩니다.

## 연결부터 호출까지

1. **연결** — 클라이언트가 서버를 서브프로세스로 띄운다 (stdio)
2. **핸드셰이크** — `initialize`로 프로토콜 버전·capabilities 교환
3. **발견** — `tools/list` · `resources/list` · `prompts/list`
4. **사용** — `tools/call` · `resources/read` · `prompts/get`

먼저 **발견(list)** 하고, 그다음 **사용(call·read·get)** 합니다.

## 서버 코드 — `server.py`

```python
from mcp.server.mcpserver import MCPServer
mcp = MCPServer("demo")

@mcp.tool()
def add(a: int, b: int) -> int:
    """두 수를 더한다"""
    return a + b

@mcp.resource("greeting://{name}")
def greeting(name: str) -> str:
    return f"안녕하세요, {name}님"

@mcp.prompt()
def summarize(text: str) -> str:
    return f"다음 글을 3줄로 요약하라:\n{text}"

mcp.run(transport="stdio")
```

- 함수 시그니처와 docstring이 곧 **입력 스키마와 설명**이 됩니다.
- `{name}` 같은 템플릿 주소는 `list_resource_templates`에 나옵니다.
- **함수 하나 + 데코레이터 하나 = 기둥 하나.**

## 클라이언트 코드 — `mcp_client.py`

```python
params = StdioServerParameters(command="python3", args=["server.py"])
async with stdio_client(params) as (read, write):
    async with ClientSession(read, write) as session:
        await session.initialize()                          # 핸드셰이크
        tools = await session.list_tools()                  # 발견
        result = await session.call_tool("add", {"a": 2, "b": 3})  # 사용 → "5"
```

**서버가 무엇이든 이 클라이언트 코드는 그대로입니다.** 02·03 단계에서 그대로 복사(vendored)해 씁니다.

## 파일 네 개의 관계

| 파일 | 역할 |
|---|---|
| `main.py` | 진입점 — `run_demo`, `_ask_llm` |
| `server.py` | 이 단계 전용 데모 서버 (서브프로세스) |
| `mcp_client.py` | 연결·발견·호출·보고서, `to_openai_tools` |
| `deepseek_agent.py` | LLM tool-calling 루프 (최대 5턴), 도구 실행은 `tool_runner` 콜백에 위임 |

## 실행

```bash
python3 01_basic/main.py
```

## 확인할 결과

```text
[1] initialize 완료 — 서버와 연결됨
[2] 발견  tools: ['add']  resources: ['demo://about']
          templates: ['greeting://{name}']  prompts: ['summarize']
[3] 호출  tools/call add(2, 3) -> 5
          resources/read greeting://MCP -> 안녕하세요, MCP님
[4] LLM이 도구를 고른다  tools/call add({'a': 17, 'b': 25}) -> 42
```

로그(중간 과정)와 보고서(결과 표)는 분리되어 있습니다. 결과는 마지막 **[보고서]** 표에서 확인하세요.

## 정리

- 서버는 Resources · Tools · Prompts **세 종류만** 내놓는다.
- 분류 기준은 **결정 주체**(앱 · 모델 · 사용자)다.
- 클라이언트는 발견 → 사용 순서로 움직이고, 서버가 바뀌어도 그대로다.
