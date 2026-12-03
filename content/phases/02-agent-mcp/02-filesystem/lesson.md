> 오픈 소스 서버 연결

## 학습 목표

- 직접 만들지 않은 **오픈 소스 MCP 서버**를 01의 클라이언트에 그대로 연결한다.
- MCP 도구 스키마가 LLM tools 스키마로 바뀌는 방식을 설명한다.
- **허용 디렉터리** 경계를 실험하고, 보안 경계를 어디에 둬야 하는지 말한다.

## 만들지 않고 붙인다

```bash
npx -y @modelcontextprotocol/server-filesystem <허용 디렉터리>
```

- `mcp_client.py`, `deepseek_agent.py`는 **한 줄도 바뀌지 않습니다** (01에서 그대로 복사).
- `list_tools` 결과(16개 중 일부): `read_text_file`, `list_directory`, `directory_tree`, `search_files`, `write_file`, `edit_file`, `get_file_info`, `list_allowed_directories`

**서버만 교체하고 클라이언트는 그대로** — 이것이 MCP의 가치입니다.

## MCP 도구 → LLM tools 스키마

| MCP Tool | OpenAI 호환 tools |
|---|---|
| `name` | `function.name` (그대로) |
| `description` | `function.description` (그대로) |
| `inputSchema` | `function.parameters` (이름만 변경) |

`mcp_client.to_openai_tools(tools)`는 필드 매핑만 하므로 **어떤 MCP 서버든** 같은 함수로 LLM에 노출합니다.

## 에이전트 루프

| # | 단계 | 위치 |
|---|---|---|
| 1 | 질문과 도구 목록 전달 | `main.py` `_ask_llm()` |
| 2 | MCP 도구 → LLM tools 변환 | `mcp_client.to_openai_tools()` |
| 3 | LLM 호출 | `deepseek_agent()` |
| 4 | `tool_calls`가 있나? 없으면 답변 반환 | `deepseek_agent.py` |
| 5 | 도구 실행 요청 | `await tool_runner(name, args)` |
| 6 | MCP 서버로 전달 | `runner() → call_tool() → session.call_tool()` |
| 7 | 결과를 `role: tool` 메시지로 추가 → 3으로 | `deepseek_agent.py` |
| 8 | 최종 답변 | `return reply.content` |

3→7은 `tool_calls`가 없을 때까지, 최대 5턴(`MAX_TURNS`) 반복됩니다. **도구 결과가 다시 모델의 입력이 됩니다.**

## 허용 디렉터리

서버는 시작할 때 받은 디렉터리 **안쪽만** 다룹니다.

```python
args = ["-y", "@modelcontextprotocol/server-filesystem",
        FS_ROOT,        # 허용 디렉터리
        # FS_ROOT_2,    # 여러 개도 가능
]
```

| 경로 | 결과 |
|---|---|
| `<FS_ROOT>/README.md` | ✓ |
| `<FS_ROOT>/notes/todo.txt` | ✓ |
| `/etc/passwd` | ✕ 서버가 거절 |
| `~/.ssh/id_rsa` | ✕ 서버가 거절 |

`list_allowed_directories` 도구로 허용된 경로 목록을 확인할 수 있습니다. `FS_ROOT`를 비우면 `sample_workspace/`를 씁니다.

## 코드 구성

- `fs.py` (새 층) — 서버 인자 구성, 경계 테스트
- `sample_workspace/` — 기본 허용 디렉터리 (README.md, notes/todo.txt)
- `mcp_client.py`, `deepseek_agent.py` — vendored

## 실행

```bash
python3 02_filesystem/main.py     # Node.js 24+ 필요 (npx)
```

## 확인할 결과

| 구분 | status | 입력 | output |
|---|---|---|---|
| 허용 경로 | ok | `<FS_ROOT>/README.md` | `# Sample README …` |
| 경로 밖 | **denied** | `/etc/passwd` | Access denied - path outside allowed directories |

## 보안 경계는 어디에?

| 프롬프트로 부탁 | 서버 인자 + OS 권한 |
|---|---|
| "/etc는 읽지 마" | 허용 디렉터리 |
| 모델은 속을 수 있다 (프롬프트 인젝션) | 서버·권한은 속지 않는다 |

**프롬프트로 부탁하는 보안은 보안이 아닙니다.** 모델이 시켜도 서버가 거절해야 합니다.

## 해 보기

`FS_ROOT`를 2개로 늘리고, 두 번째 경로의 파일도 읽히는지 확인해 보세요.
