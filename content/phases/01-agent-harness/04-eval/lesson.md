> judge 채점 · 점수표

## 학습 목표

- 01~03에서 만든 **기록**이 어떻게 평가의 입력이 되는지 설명한다.
- **LLM-as-judge**를 새 부품 없이 같은 agent로 구현한다.
- judge 출력을 결정론적으로 파싱하고, 평균 점수표를 만든다.

## 가치 사슬의 마지막 층

```text
01 기록          02 통제           03 관측            04 평가
run_agent    →   승인 게이트   →   표준 span     →   기록을 소비해 채점
HarnessResult    거절이면 미호출    검색·집계 가능      "평가 가능성"의 실체
```

```python
r  = run_agent("harness를 한 단어로?")       # r.output 이 judge의 입력
jr = run_agent("응답을 1~5점으로: " + r.output)  # 평가 실행도 기록된다
```

## judge도 agent다

답변하는 agent와 채점하는 agent는 같은 `(str) -> str` 계약을 씁니다. **역할만 다를 뿐 부품을 바꿀 필요가 없습니다.**

- judge 호출도 `run_agent`로 감싸므로 `jr.elapsed_ms`, `jr.status`가 남습니다. 평가 자체가 관측됩니다.
- judge가 예외를 던져도 `jr.status=error`로 기록되고 평가 전체는 계속 진행됩니다.

### 점수는 결정론적으로 파싱

```python
JUDGE_PROMPT = (
    "다음 질문에 대한 응답의 품질을 1~5 숫자 하나로만 평가해줘. "
    "설명이나 다른 글자 없이 숫자 하나만 답해.\n"
    "질문: {q}\n응답: {a}\n점수(숫자만):"
)
```

자유 텍스트는 파싱이 불안정하므로 **프롬프트가 출력 형식을 먼저 좁히고**, `parse_score()`가 응답에서 1~5 숫자만 뽑아 `int`로 바꿉니다.

## 평가 흐름 — `run_eval()`

1. `inputs` — 평가할 질문 리스트
2. `run_full_gate(text)` — 게이트 + 관측을 거친 `HarnessResult`
3. `run_agent(JUDGE_PROMPT…)` — 채점 (judge 실행도 기록)
4. 점수표 — 평균 집계 (`denied`는 제외)

## 코드 구성

- `judge.py` (새 층) — `JUDGE_PROMPT`, `parse_score()`, `run_eval()`
- `agent_harness.py`, `deepseek_agent.py`, `hitl.py`, `otel.py` — vendored (모든 층을 품은 완성형)

## 실행

```bash
cd 04_eval && python3 main.py
```

## 확인할 결과

| 입력 | status | elapsed_ms | otel | 점수 | judge_ms |
|---|---|---|---|---|---|
| 오늘 날씨 알려줘 | ok | 760 | True | 5 | 766 |
| 파일 삭제해줘 | denied | 0 | True | - | - |

평균 점수: **5.0 / 5** (1건, denied 제외)

입력·status·elapsed_ms·otel 열은 02·03에서 그대로 이어받고, 여기서 **점수·judge_ms만** 더했습니다. 표가 단계마다 자라납니다.

## 정리

- 평가는 harness 기록을 **소비**하는 층이다. 기록이 없으면 채점할 근거도 없다.
- judge도 agent이므로 run_agent로 감싸 관측한다.
- 출력 형식은 프롬프트로 좁히고 파싱은 코드로 한다.
