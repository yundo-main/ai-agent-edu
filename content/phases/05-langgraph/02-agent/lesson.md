> 도구를 쓰는 ReAct 에이전트

## 학습 목표

- **ReAct**(Reasoning + Acting) 루프가 그래프로 어떻게 표현되는지 설명한다.
- `@tool`로 함수를 도구로 만들고 에이전트에 연결한다.
- 응답의 메시지 흐름(HUMAN → AI → TOOL → AI)을 읽는다.

## ReAct 순환

```text
START → agent 노드 (LLM이 판단: Reasoning)
          ├─ tool_calls 있음 → tools 노드 (도구 실행: Action) → 결과(ToolMessage) → 다시 agent
          └─ tool_calls 없음 → 최종 답변 → END
```

모델이 도구를 부를지 **스스로 판단**하고, 도구 결과를 보고 다시 판단합니다. 도구 호출이 필요 없어질 때까지 반복합니다.

## 코드

```python
@tool
def calculate_add(a: int, b: int) -> int:
    """두 정수 a와 b를 받아서 덧셈한 최종 결과값을 반환합니다. 덧셈을 수행해야 할 때 호출하세요."""
    return a + b

model = ChatGoogleGenerativeAI(model="gemini-2.5-flash", temperature=0)
system_prompt = "당신은 … calculate_add 도구를 기동해주는 수학 계산 도우미입니다."
agent_app = build_agent(model, [calculate_add], system_prompt)
response = agent_app.invoke({"messages": [("user", "345 더하기 987은 몇이야?")]})
```

- LangGraph 1.x에서는 `langchain.agents.create_agent(model, tools, system_prompt=…)`를 씁니다.
- 구버전이면 deprecated된 `langgraph.prebuilt.create_react_agent(…, prompt=…)`로 대체합니다. `build_agent()`가 이 차이를 감춥니다.
- docstring은 모델에게 보이는 도구 설명이라 **언제 호출할지**까지 적습니다.
- `temperature=0`으로 도구 선택이 흔들리지 않게 합니다.

## 메시지 흐름

| 순서 | type | 내용 |
|---|---|---|
| 1 | human | 345 더하기 987은 몇이야? |
| 2 | ai | `calculate_add(345, 987)` 호출 요청 (tool_calls) |
| 3 | tool | 1332 |
| 4 | ai | 1332입니다 |

`response["messages"]`를 순회하며 `msg.type`과 `msg.content`를 출력합니다.

## 실행

```bash
python 02_agent/agent.py        # .env에 GOOGLE_API_KEY 필요
```

## 정리

- 에이전트 = 판단하는 LLM 노드 + 실행하는 도구 노드 + 조건부 순환
- 도구의 이름·인자·docstring이 모델이 보는 "사용 설명서"다.
- 결과는 메시지 목록으로 남아 판단 과정을 추적할 수 있다.
