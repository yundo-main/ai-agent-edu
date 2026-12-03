> State · Node · Edge

## 학습 목표

- LangGraph의 세 요소 **State · Node · Edge**를 설명한다.
- 노드가 State를 **읽고 일부만 반환**하면 그 키가 갱신되는 방식을 이해한다.
- `StateGraph` 정의 → `compile()` → `invoke()`의 7단계를 직접 따라간다.

## 그래프로 생각하기

LangChain의 LCEL 체인은 **한 방향 직선**입니다. 에이전트는 분기하고, 되돌아가고, 멈췄다 재개해야 합니다. LangGraph는 이런 흐름을 **노드(할 일)** 와 **엣지(다음 갈 곳)** 로 그리고, 모든 노드가 **공유 State**를 주고받게 합니다.

```text
START → node_one (first_node) → node_two (second_node) → END
          read  input_text         read  processed_text
          write processed_text     write processed_text (덮어쓰기)
```

## 7단계 코드

```python
# ① State 정의 — 노드들이 공유하는 데이터 구조
class GraphState(TypedDict):
    input_text: str        # 최초 입력
    processed_text: str    # 노드가 가공한 결과

# ② 노드 함수 — State를 받아 바꿀 키만 dict로 반환
def first_node(state):
    return {"processed_text": state["input_text"] + " ➡️ (1차 가공 완료)"}

def second_node(state):
    return {"processed_text": state["processed_text"] + " ➡️ (최종 노드 컴파일)"}

workflow = StateGraph(GraphState)              # ③ 그래프 생성
workflow.add_node("node_one", first_node)      # ④ 노드 등록
workflow.add_node("node_two", second_node)
workflow.add_edge(START, "node_one")           # ⑤ 엣지 연결
workflow.add_edge("node_one", "node_two")
workflow.add_edge("node_two", END)
app = workflow.compile()                       # ⑥ 컴파일
result = app.invoke({"input_text": "..."})     # ⑦ 실행 → 최종 State
```

## 핵심 포인트

| 개념 | 설명 |
|---|---|
| `TypedDict` State | 그래프 전체가 공유하는 데이터. 키와 타입을 먼저 정한다 |
| 노드 반환값 | **바꿀 키만** 반환하면 해당 키가 갱신된다 (기본은 덮어쓰기) |
| `add_edge(A, B)` | "A가 끝나면 반드시 B" — 조건 없는 고정 엣지 |
| `START` / `END` | 진입점과 종료를 나타내는 특수 노드 |
| `compile()` | 이후 구조 변경 불가. `invoke` / `stream` / `ainvoke`로 호출. 나중에 `compile(checkpointer=…)`로 메모리를 붙인다 |

## 실행

```bash
python 01_basic/langgraph.py
```

LLM을 호출하지 않으므로 키가 필요 없습니다.

## 정리

- State는 공유 메모, Node는 State를 고치는 함수, Edge는 순서다.
- 노드는 State 전체가 아니라 **바뀐 부분만** 반환한다.
- 이 단순한 직선 그래프 위에 분기·루프·중단·메모리가 차례로 얹힌다.
