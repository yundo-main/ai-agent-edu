> 프롬프트 · 모델 · 파서 파일 분리

## 학습 목표

- 체인의 세 부품을 **파일별 모듈**로 분리한다.
- 진입점은 import와 조립만 하도록 만든다.
- 실제 API 호출 전에 **프롬프트를 미리 보는** 디버깅 습관을 익힌다.

## 부품 모듈 — 파일마다 객체 하나

| 파일 | 내보내는 객체 | 내용 |
|---|---|---|
| `modular_prompt.py` | `simple_prompt` | "초등학생도 이해하도록 비유를 섞어 설명" + 변수 `{concept}` |
| `modular_llm.py` | `chat_model` | `.env` 로딩 → 키 읽기 → `ChatGoogleGenerativeAI("gemini-2.5-flash")` |
| `modular_parser.py` | `string_parser` | `StrOutputParser()` — AIMessage에서 content만 추출 |

```python
# modular_llm.py
load_dotenv()                                    # 상위 폴더로 .env 탐색
api_key = os.getenv("GOOGLE_API_KEY") or os.getenv("GEMINI_API_KEY")
chat_model = ChatGoogleGenerativeAI(model="gemini-2.5-flash",
                                    google_api_key=api_key, temperature=0.7)
```

## 진입점 — `modular_main.py`

```python
from modular_prompt import simple_prompt                 # ① 부품 import
from modular_llm import chat_model
from modular_parser import string_parser

modular_chain = simple_prompt | chat_model | string_parser  # ② 조립

print(simple_prompt.format(concept=concept_query))       # ③ 미리보기 (API 요청 없음)
response = modular_chain.invoke({"concept": concept_query})  # ④ 실제 API 요청
print(response)                                          # ⑤ 순수 문자열
```

키 누락 · 429 크레딧 소진 · 네트워크 오류는 `except`에서 `[오류 발생]`으로 출력합니다.

## 실행

```bash
cd 04_modular && python3 modular_main.py
```

같은 폴더의 모듈을 import하므로 **반드시 이 폴더에서** 실행합니다.

## 확인할 결과

```text
=== [메인 모듈 시작] 개념 설명 요청: '네트워크 라우터 (Router)' ===
=== [실제 전송된 프롬프트] ===
Human: 당신은 초등학생도 쉽게 이해하도록 돕는 유능한 교육용 튜터입니다. …
=== AI 설명 결과 ===
라우터는 똑똑한 '인터넷 우체국' 아저씨 또는 '길 안내 도우미'야! …
```

응답 내용은 실행할 때마다 달라질 수 있습니다.

## 왜 나누는가

- 모델을 바꾸려면 **`modular_llm.py`만**, 프롬프트 문구를 바꾸려면 **`modular_prompt.py`만** 고치면 됩니다.
- 부품을 따로 테스트하고 다른 체인에서 재사용할 수 있습니다.
- 진입점은 "무엇을 어떤 순서로 잇는가"만 보여 줍니다.
