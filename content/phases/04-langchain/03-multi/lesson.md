> 제공자 스위처 · 폴백

## 학습 목표

- 제공자 이름 하나로 모델을 고르는 `get_chat_model()` **팩토리**를 만든다.
- 실행 인자 > `.env` > 기본값 순서의 **설정 우선순위**를 설명한다.
- `with_fallbacks`로 실패 시 다른 모델로 **자동 재시도**한다.

## 02와 무엇이 다른가

02단계는 모델마다 함수를 따로 만들었습니다. 여기서는 **제공자 이름(`"google"` 등) 하나**만 바꿔 같은 체인 코드(`prompt | model | parser`)에 서로 다른 LLM을 끼웁니다. 소스 코드를 고치지 않고 **실행할 때** 제공자를 고릅니다.

## 흐름

```text
① 제공자 결정 → ② get_chat_model() → (③ 폴백 결합) → ④ ChatPromptTemplate → ⑤ LCEL 체인 → ⑥ invoke/출력
```

### ① 제공자 결정 — 우선순위

```python
selected_provider = (
    args.provider                  # 1) 실행 인자 --provider
    or os.getenv("LLM_PROVIDER")   # 2) .env
    or DEFAULT_PROVIDER            # 3) 기본값 "google"
)
```

`--provider`, `--fallback`은 `choices=["google", "openai", "deepseek"]`로 허용값을 제한합니다.

### ② get_chat_model(provider)

| provider | 반환 | 키 |
|---|---|---|
| `google` | `ChatGoogleGenerativeAI("gemini-2.5-flash")` | `GOOGLE_API_KEY` 또는 `GEMINI_API_KEY` |
| `openai` | `ChatOpenAI("gpt-4o-mini")` | `OPENAI_API_KEY` |
| `deepseek` | `ChatOpenAI("deepseek-chat", base_url=…)` | `DEEPSEEK_API_KEY` |
| 그 외 | `ValueError` | — |

키는 `get_api_key(*env_names)`가 `.env`에서 이름 순서대로 찾고, 모두 없으면 `ValueError`를 던집니다. `main()`이 이 오류를 받아 메시지만 출력하고 종료합니다.

### ③ 폴백

```python
model = model.with_fallbacks([get_chat_model(args.fallback)])
```

기본 모델이 호출 중 실패하면(429 크레딧 소진, 인증 오류 등) 폴백 모델로 자동 재시도합니다. 폴백 키가 없거나 기본과 같은 제공자면 경고만 내고 폴백 없이 진행합니다.

> 출력 제목에는 `GOOGLE (실패 시 DEEPSEEK 폴백)`처럼 표시되지만, **실제로 폴백이 답했는지는 알 수 없습니다.** 운영에서는 로그·관측으로 확인해야 합니다.

## 사전 준비 — .env

```bash
GOOGLE_API_KEY=...      # provider="google" (GEMINI_API_KEY 이름도 인식)
OPENAI_API_KEY=...      # provider="openai"
DEEPSEEK_API_KEY=...    # provider="deepseek"
LLM_PROVIDER=google     # 선택: 기본 제공자
```

## 실행

```bash
cd 03_multi
python3 model_switcher.py --provider google
python3 model_switcher.py --provider deepseek
python3 model_switcher.py --provider google --fallback deepseek
```

## 정리

- 프롬프트 ④와 체인 ⑤ 코드는 그대로이고, ② 모델만 교체된다.
- 설정은 **실행 인자 > 환경변수 > 기본값** 순으로 덮어쓴다.
- 폴백은 가용성을 높이지만, 어느 모델이 답했는지는 따로 기록해야 한다.
