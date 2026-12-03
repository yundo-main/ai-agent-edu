> Pydantic 응답 계약 · 검증 · 재시도

## 학습 목표

- LLM 응답을 문자열이 아니라 **정해진 형식의 객체**로 받는다.
- Pydantic 스키마로 **응답 계약**을 코드로 정의하고, 실패 사례를 검증으로 걸러낸다.
- 횟수 제한이 있는 **재시도**, `with_structured_output`, 보안 검증, Tool 입출력 스키마를 비교한다.

## 왜 필요한가

LLM은 자연어 생성에 강하지만 애플리케이션은 **안정적인 데이터 구조**가 필요합니다. 화면은 `title` / `summary` / `risk_level`이 필요하고, 백엔드는 `risk_level`이 `low` / `medium` / `high` 중 하나라고 기대합니다. 형식이 어긋나면 화면 오류, 저장 실패, 잘못된 자동화가 생깁니다.

## 워밍업 — `structured_output.py`

```python
class ConceptCard(BaseModel):
    name: str        = Field(description="설명하는 개념의 이름")
    summary: str     = Field(description="개념을 한 문장으로 요약")
    analogy: str     = Field(description="초등학생도 이해할 수 있는 쉬운 비유")
    difficulty: int  = Field(description="1~5", ge=1, le=5)   # 범위 검사
    keywords: List[str] = Field(description="핵심 키워드 3개")

chain = prompt | llm.with_structured_output(ConceptCard)
card = chain.invoke({"concept": "네트워크 라우터 (Router)"})
card.difficulty, card.keywords, card.model_dump_json()
```

- **04단계 (문자열)** — `prompt | model | StrOutputParser()` → `"…난이도는 3점쯤이에요…"`. 값이 필요하면 코드가 문장에서 직접 찾아야 합니다.
- **06단계 (구조화)** — `prompt | llm.with_structured_output(ConceptCard)` → `ConceptCard(difficulty=2, …)`. `card.difficulty`로 바로 접근하고, 타입·범위(1~5)가 자동 검증됩니다.

## 본 실습 — `risk_summary.py`

### ① 응답 계약 정의

```python
class RiskSummary(BaseModel):
    title: str
    risk_level: Literal["low", "medium", "high"]   # 허용값 제한
    recommended_action: str
```

### ② 실패 사례 4가지 (오프라인 재현, API 키 불필요)

| 실패 사례 | 걸러내는 검증 | 결과 |
|---|---|---|
| 정상 응답 | — | 통과 |
| JSON 앞뒤에 설명문 | JSON 형식 파싱 | 거부 |
| 필수 키 누락 (`recommended_action` 없음) | required | 거부 |
| 허용값 밖 (`risk_level = critical`) | Literal | 거부 |
| 타입 오류 (`title`이 숫자 123) | str 타입 | 거부 |

**"JSON으로 답해"라는 지시만으로는** 이런 오류를 막을 수 없습니다. 검증이 없으면 그대로 통과합니다.

### ③ 파서 + 재시도 — 반드시 횟수 제한

```python
run_with_retry(llm, parser, SECURITY_NOTE, max_retries=2)
```

`llm.invoke` → `parser.parse` → 실패하면 **이전 답변 + 오류 내용**을 붙여 다시 요청합니다. 최초 1회 + 재시도 2회 = **최대 3번** 호출하고, 한도에 도달하면 멈추고 호출한 쪽이 대체 처리합니다. 무제한 재시도는 비용 폭증, 응답 지연, 장애 증폭으로 이어집니다.

### ④ with_structured_output

모델 기능으로 형식을 강제합니다. 파서와 재시도 코드가 필요 없는 간단한 방식입니다.

### ⑤ 응답 계약 출력

`RiskSummary.model_json_schema()` — 프론트엔드 · 백엔드 · LLM 체인이 함께 참고하는 JSON Schema.

### ⑥ 보안 — 모델 출력은 신뢰할 수 없는 입력

| 조작된 출력 | 검증 | 결과 |
|---|---|---|
| 위험도 자리에 명령문이 섞임 | Literal 허용값 | 거부 |
| 스키마에 없는 필드 끼어듦 (`run_command`) | `extra="forbid"` | 거부 |
| 형식은 맞지만 내용 조작 (high → low) | 형식만 검증 | **통과 (주의)** |

스키마 검증은 **형식만** 보장합니다. 값의 사실 여부는 업무 규칙(예: MFA가 꺼져 있으면 최소 medium)이나 사람 검토로 따로 확인해야 합니다.

### ⑦ Tool 입력 스키마 vs 출력 스키마

| | 스키마 | 설계 원칙 |
|---|---|---|
| 입력 `ScanRequest` | `host`: 패턴 `^[a-z0-9.-]{1,50}$` · `check`: `Literal["password_age", "mfa_status"]` | 모델이 요청할 수 있는 범위를 **좁게** (최소 권한) |
| 출력 `ScanResult` | `check`, `risk_level`, `summary` | 받는 쪽에 **필요한 필드만** (원본 로그·계정명·경로 금지) |

`check="rm -rf /"`, `host="web-01; cat /etc/passwd"` 같은 요청은 도구 함수가 실행되기 **전에** `ValidationError`로 막힙니다.

## 실행

```bash
cd 06_structured_output
python3 structured_output.py   # 워밍업: ConceptCard
python3 risk_summary.py        # 본 실습
```

`.env`에 `GOOGLE_API_KEY` 또는 `GEMINI_API_KEY`가 필요합니다. 실제 모델 호출은 ③·④에서만 일어나고, ②·⑥·⑦은 오프라인입니다.

## 확인할 결과 (발췌)

```text
[2] 실패 사례 5건 → 정상 응답만 통과, 나머지 4건 거부
[3] 파서 + 재시도 → RiskSummary (재시도 0회)  risk_level: high
[4] with_structured_output → RiskSummary / 위험도: high
[6] 보안 → 인젝션 2건 거부 · 내용 조작(high→low)은 통과
[7] Tool → 정상 요청 통과 · 허용 밖 점검 항목·명령 삽입은 ValidationError
```
