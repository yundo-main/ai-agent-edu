> 중단 · 승인 · 재개

## 학습 목표

- 위험한 노드 **직전에 그래프를 멈추는** 방법(`interrupt_before`)을 익힌다.
- **체크포인터**(`MemorySaver`)와 `thread_id`로 멈춘 상태를 저장·복원한다.
- 승인하면 같은 지점부터 **재개**하고, 거절하면 작업을 파기한다.

## 흐름

```text
START → prepare_email (발송 준비) → ⏸ [send_email 직전 멈춤 · 상태 저장] → 사람 승인?
                                                                ├ yes → invoke(None, config) → send_email → END
                                                                └ no  → 재개하지 않음 → send_email 미실행
```

## 코드

```python
memory = MemorySaver()                                  # 상태 저장소
workflow = StateGraph(AgentState)
workflow.add_node("prepare_email", prepare_email_node)
workflow.add_node("send_email", send_email_node)
workflow.add_edge(START, "prepare_email")
workflow.add_edge("prepare_email", "send_email")
workflow.add_edge("send_email", END)

app = workflow.compile(checkpointer=memory, interrupt_before=["send_email"])

config = {"configurable": {"thread_id": "session_1"}}
app.invoke({"action_type": "none", "user_approved": False}, config)  # send_email 직전에 멈춤

if input("메일을 정말 발송할까요? (yes / no): ").strip().lower() == "yes":
    app.invoke(None, config)    # None + 같은 thread_id → 멈춘 지점부터 재개
```

## 핵심 포인트

| 요소 | 역할 |
|---|---|
| `interrupt_before=["send_email"]` | 해당 노드 실행 **직전에** 상태를 저장하고 멈춘다 |
| `MemorySaver` | 멈춘 시점의 State를 보관하는 체크포인터 (메모리 기반) |
| `thread_id` | 어느 실행을 이어 갈지 가리키는 세션 키 |
| `invoke(None, config)` | 새 입력 없이, 저장된 상태에서 이어서 실행 |

거절하면 재개 호출 자체를 하지 않으므로 **메일 발송 노드는 실행되지 않습니다.** Harness 과정의 HITL처럼, 되돌릴 수 없는 작업 앞에 사람을 두는 구조입니다.

## 실행

```bash
python 03_human/human.py
```

콘솔에서 `yes` / `no`를 입력해 두 경로를 모두 확인해 보세요.

## 정리

- 멈춤은 그래프 컴파일 옵션으로, 저장은 체크포인터로, 재개는 같은 `thread_id`로 한다.
- 승인 전에는 비가역 노드가 실행되지 않는다.
- `MemorySaver`는 프로세스가 끝나면 사라진다. 운영에서는 영속 체크포인터(DB)를 쓴다.
