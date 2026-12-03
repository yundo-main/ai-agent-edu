> Streamlit 챗봇 화면

## 학습 목표

- 파이썬 코드만으로 대화형 웹 GUI를 만든다 (Node.js·JavaScript 없이).
- Streamlit의 **재실행 모델**과 `session_state` · `cache_resource`의 역할을 설명한다.
- LCEL 체인을 웹 화면 입력과 연결한다.

## 먼저 — 실행 방법이 다르다

```bash
cd 05_gui
streamlit run app.py        # 워밍업: Hello World + 이름 입력
streamlit run gui_app.py    # 챗봇
```

`python gui_app.py`로 실행하면 `missing ScriptRunContext` 경고만 나오고 **웹 화면이 뜨지 않습니다.**

## 워밍업 — `app.py`

```python
st.title("Streamlit 기본 예제")
name = st.text_input("이름을 입력하세요")
if name:
    st.write(f"안녕하세요, {name}님!")
```

입력할 때마다 **스크립트 전체가 처음부터 다시 실행**되고, 화면이 새로 그려집니다.

## 챗봇 — `gui_app.py` 흐름

| # | 단계 | 코드 |
|---|---|---|
| ① | `.env` 로드 | `load_dotenv()` |
| ② | 화면 구성 | `st.set_page_config()`, `st.title()`, `st.expander()`(시스템 프롬프트 보기) |
| ③ | 체인 준비 (한 번만) | `@st.cache_resource` `get_llm_chain()` — 키가 없으면 `st.error` + `st.stop` |
| ④ | 대화 기록 다시 그리기 | `st.session_state.messages` |
| ⑤ | 사용자 입력 | `user_input := st.chat_input("메시지를 입력하세요...")` |
| ⑥ | 답변 생성 | `chain.invoke({"topic": user_input})` → 화면 표시 + 기록 |

### 체인

```python
llm = ChatGoogleGenerativeAI(model="gemini-2.5-flash", google_api_key=get_api_key(), temperature=0.7)
prompt = ChatPromptTemplate.from_messages([
    ("system", "당신은 무엇이든 상냥하게 답변해 주는 챗봇 도우미입니다."),
    ("user", "{topic}"),
])
return prompt | llm | StrOutputParser()
```

## 재실행 모델의 핵심

| 문제 | 해결 |
|---|---|
| 재실행되면 변수가 초기화된다 | 유지할 값은 `st.session_state`에 |
| 재실행마다 모델을 다시 만들면 느리다 | 무거운 객체는 `@st.cache_resource`로 한 번만 |

> 이 체인은 **이전 대화를 모델에 전달하지 않습니다.** 화면에 기록은 보이지만 모델은 매번 새 질문만 받습니다. 대화 맥락을 기억하게 하려면 기록을 프롬프트에 넣어야 합니다 (LangGraph 04 메모리에서 다룹니다).

## 사전 준비

`.env`에 `GOOGLE_API_KEY` 또는 `GEMINI_API_KEY`를 넣고, `pip install streamlit`을 설치합니다.

## 정리

- Streamlit은 이벤트마다 파일 전체를 재실행한다.
- 상태는 `session_state`, 무거운 리소스는 `cache_resource`.
- UI가 바뀌어도 LCEL 체인 코드는 그대로다.
