> 체크포인터 · thread_id · add_messages

## 학습 목표

- **Reducer** `add_messages`로 메시지를 덮어쓰지 않고 **누적**한다.
- 체크포인터로 대화 이력을 저장하고, `thread_id`로 사용자별 대화를 **격리**한다.

## Reducer — 덮어쓰기가 아니라 누적

01에서는 노드가 반환한 값이 State를 **덮어썼습니다.** 대화는 이전 메시지가 남아야 하므로 Reducer를 붙입니다.

```python
class MessageState(TypedDict):
    messages: Annotated[list, add_messages]   # 새 메시지를 리스트에 이어 붙인다

def call_model(state):
    response = chain.invoke({"messages": state["messages"]})
    return {"messages": [response]}            # add_messages가 기존 이력 뒤에 추가
```

## 체크포인터와 스레드 격리

```python
memory = MemorySaver()
app = workflow.compile(checkpointer=memory)    # START → chatbot → END

config_user_a = {"configurable": {"thread_id": "user_a_session"}}
config_user_b = {"configurable": {"thread_id": "user_b_session"}}
```

| # | 스레드 | 질문 | 답 (예시) |
|---|---|---|---|
| ① | user_a_session | 내 이름은 홍길동이야 | 홍길동님, 반갑습니다 |
| ② | user_b_session | 방금 이름 말한 사람은? | 알 수 없음 — **격리됨** |
| ③ | user_a_session | 내 이름이 뭐야? | 홍길동 — **기억함** |

- 같은 `thread_id` → 저장된 이력이 `add_messages`로 이어져 맥락을 기억합니다.
- `thread_id`가 다르면 상태가 **섞이지 않습니다.**

AI 답변은 예시이며 실제 응답은 실행마다 달라질 수 있습니다.

## 실행

```bash
python 04_memory/memory.py      # .env에 GOOGLE_API_KEY 필요
```

## LangChain 05 GUI와 비교

LangChain 05의 Streamlit 챗봇은 화면에 기록만 보여 주고 모델에는 이전 대화를 넘기지 않았습니다. 여기서는 State의 `messages` 전체가 매번 모델에 들어가므로 **모델이 실제로 맥락을 압니다.**

## 정리

- `Annotated[list, add_messages]` = 누적되는 State 키
- 체크포인터 = 실행 사이에 State를 보관
- `thread_id` = 사용자·세션별 격리 단위
