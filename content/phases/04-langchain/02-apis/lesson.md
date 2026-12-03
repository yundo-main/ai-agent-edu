> Gemini · GPT · DeepSeek 비교

## 학습 목표

- 같은 프롬프트를 **세 클라우드 LLM**(Gemini, GPT, DeepSeek)에 연결해 답변을 비교한다.
- 모델 부품만 바꾸고 프롬프트·파서는 그대로 쓰는 LCEL의 장점을 확인한다.
- API 키를 **코드에 하드코딩하면 안 되는 이유**를 이해한다.

## 구조 — 같은 프롬프트, 세 모델

```text
                    ┌→ ChatGoogleGenerativeAI (gemini-2.5-flash) → StrOutputParser → 출력
공통 질문 → 프롬프트 ├→ ChatOpenAI (gpt-4o-mini)                  → StrOutputParser → 출력
                    └→ ChatOpenAI (deepseek-chat, base_url)       → StrOutputParser → 출력
```

| 함수 | 모델 클래스 | 모델 | 키 |
|---|---|---|---|
| `test_google_gemini` | `ChatGoogleGenerativeAI` | gemini-2.5-flash | `GOOGLE_API_KEY` |
| `test_openai_gpt` | `ChatOpenAI` | gpt-4o-mini | `OPENAI_API_KEY` |
| `test_deepseek` | `ChatOpenAI` + `base_url="https://api.deepseek.com/v1"` | deepseek-chat | `DEEPSEEK_API_KEY` |

> DeepSeek은 OpenAI 호환 API이므로 **`ChatOpenAI`에 `base_url`만 바꿔** 그대로 씁니다.

각 함수는 같은 패턴입니다.

```python
chain = prompt_chain | llm | StrOutputParser()
response = chain.invoke({"question": query})
```

## 실행

```bash
cd 02_apis && python3 langchain_apis.py
```

## 확인할 결과

- 키를 넣은 모델은 답변이 출력됩니다 (✓ 성공).
- 키가 플레이스홀더(`YOUR_…_API_KEY`)인 모델은 **401 오류**로 `[오류 발생]`이 출력됩니다.
- 세 모델의 답변 길이·말투·정확도를 비교해 보세요.

## ⚠ 키 하드코딩에 대해

이 실습 파일은 비교를 단순하게 보여 주려고 키 변수를 코드 상단에 둡니다. **실운영에서는 절대 이렇게 하지 않습니다.**

- 코드가 git에 올라가면 키가 그대로 유출됩니다.
- 실습할 때도 실제 키를 넣었다면 **커밋·공유 전에 반드시 지우세요.**
- 다음 단계(03)부터는 `.env` + `os.getenv()`로 키를 읽는 올바른 방식으로 바꿉니다.

## 정리

- LCEL 체인에서 **모델 자리만 교체**하면 다른 LLM을 쓸 수 있다.
- OpenAI 호환 API는 `ChatOpenAI(base_url=…)`로 연결한다.
- 키는 코드가 아니라 환경변수로 관리한다.
