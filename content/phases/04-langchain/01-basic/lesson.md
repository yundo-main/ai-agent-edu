> 프롬프트 · 모델 · 파서 · LCEL

## 학습 목표

- LangChain 체인을 이루는 세 부품(**프롬프트 · 모델 · 파서**)을 구분한다.
- `|` 연산자로 부품을 잇는 **LCEL**(LangChain Expression Language) 체인을 조립한다.
- API 키 없이 **가짜 모델**(`FakeListChatModel`)로 체인 구조를 먼저 확인한다.

## 왜 가짜 모델부터?

실제 유료 LLM을 부르지 않아도 LangChain의 **구조**는 똑같습니다. 키 발급·비용·네트워크 걱정 없이 체인이 어떻게 흐르는지부터 봅니다.

## 흐름 — 다섯 단계

```text
① 사용자 질문 → ② ChatPromptTemplate → ③ FakeListChatModel → ④ StrOutputParser → ⑤ 답변 출력
```

### ① 모델 — 정해진 답을 돌려주는 Fake LLM

```python
model = FakeListChatModel(responses=["안녕하세요! … 성공했습니다!"])
```

### ② 프롬프트 템플릿 — 역할과 변수

```python
prompt = ChatPromptTemplate.from_messages([
    ("system", "당신은 … 조우입니다."),
    ("user", "{user_input}"),
])
```

`{user_input}` 자리에 실행할 때 값이 들어갑니다.

### ③ 출력 파서 — 메시지 객체를 문자열로

```python
parser = StrOutputParser()   # AIMessage → content 문자열
```

### ④ LCEL 체인 조립

```python
chain = prompt | model | parser
```

**앞 부품의 출력이 다음 부품의 입력**이 됩니다. 셸의 파이프(`|`)와 같은 감각입니다.

### ⑤ 실행

```python
response = chain.invoke({"user_input": "안녕? 너는 누구야?"})
print(response)
```

## 실행

```bash
cd 01_basic && python3 langchain_basic.py
```

키가 필요 없습니다. `langchain-core`만 설치되어 있으면 됩니다.

## 정리

| 부품 | 클래스 | 하는 일 |
|---|---|---|
| 프롬프트 | `ChatPromptTemplate` | 역할(system/user)과 변수를 가진 메시지 틀 |
| 모델 | `FakeListChatModel` → 이후 실제 모델 | 메시지를 받아 `AIMessage` 반환 |
| 파서 | `StrOutputParser` | `AIMessage`에서 문자열만 추출 |

다음 단계부터는 ③ 모델 자리에 **실제 LLM**을 끼웁니다. 프롬프트와 파서는 그대로입니다.
