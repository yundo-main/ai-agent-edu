> 실행 기록기

## 학습 목표

- harness가 에이전트를 "감싼다"는 말이 코드에서 무엇을 뜻하는지 설명한다.
- `HarnessResult`의 다섯 필드와 각각의 대상(사용자용·내부용)을 구분한다.
- 같은 에이전트를 harness **없이 / 있이** 호출했을 때의 차이를 직접 확인한다.

## 핵심 개념

### harness = 실행을 감싸는 껍데기

harness는 에이전트가 아닙니다. 에이전트의 실행 **전후**에서 시작을 기록하고, 오류와 시간을 재고, 결과를 구조화하는 안전 장치입니다.

| 계기판 | harness에서 | 필드 |
|---|---|---|
| 속도계 | 실행 시간 | `elapsed_ms` |
| 경고등 | 오류·예외 | `status = error` |
| 블랙박스 | 주행 기록 | `logs` |

### 실행 흐름 6단계

1. 입력 수신 → 2. 시작 기록(시각·상태) → 3. agent 호출 → 4. 성공/오류 캡처 → 5. 시간 측정 → 6. `HarnessResult` 반환

성공하면 `status=ok`, 예외가 나면 `status=error`입니다.

### HarnessResult

| 필드 | 타입 | 의미 | 대상 |
|---|---|---|---|
| `status` | str | `ok` · `error` (HITL에서 `denied` 추가) | 공통 |
| `elapsed_ms` | int | 실행에 걸린 시간(ms) | 공통 |
| `output` | str | 사용자에게 보이는 응답 | **사용자용** |
| `error` | str | 오류 상세(원인·스택) | **내부용** |
| `logs` | list[str] | 단계별 실행 기록 | **내부용** |

사용자에게는 `output`만, 개발자에게는 `error`·`logs`를 보여 줍니다.

> **`field(default_factory=list)`** — `logs: list[str] = []`처럼 쓰면 모든 인스턴스가 리스트 하나를 공유합니다. dataclass는 이를 `ValueError`로 막기 때문에, 인스턴스마다 새 리스트를 만드는 `default_factory`를 씁니다.

## 코드 따라가기 — `run_agent()`의 다섯 통제 지점

```python
start = time.perf_counter()                 # C1 시간 측정
logs = [f"실행 시작: input=…"]
try:
    output = agent(input_text)              # C2 실제 agent 실행
except Exception as e:                      #    예외 흡수
    output = "일시적인 오류가 발생했습니다."   # C3 사용자용 문구 정제
    error = f"{type(e).__name__}: {e}"      #    원문은 내부용으로만
    logs.append("agent 호출 실패: …")        # C4 로그 기록
return HarnessResult(status, elapsed_ms, output, error, logs)  # C5 결과 구조화
```

**agent 코드는 한 줄도 고치지 않습니다.** 통제는 전부 바깥 껍데기에 있습니다.

- `deepseek_agent.py` — `(str) -> str` 계약을 지키는 기본 agent. 키·모델은 환경변수에서 읽습니다.
- `agent_harness.py` — `run_agent()`와 `HarnessResult`, 보고서 출력 함수.
- `main.py` — 같은 agent를 직접 호출 / `run_agent`로 호출해 비교합니다.

## 실행

```bash
cd 01_basic && python3 main.py
```

키 없이도 실행해 보세요. 오류 경로를 확인할 수 있습니다.

```bash
env -u DEEPSEEK_API_KEY python3 main.py
```

## 확인할 결과

| 구분 | status | elapsed_ms | output |
|---|---|---|---|
| 직접 호출 | — | — | 문자열만 반환 (시간·로그 없음) |
| run_agent | ok | 892 | '하네스' |
| run_agent (키 없음) | error | 0 | '일시적인 오류가 발생했습니다.' |

키가 없을 때 사용자에게는 정제된 문구만 보이고, 원인(`DEEPSEEK_API_KEY 환경변수가 설정되지 않았습니다`)은 **내부 로그에만** 남습니다.

## 정리

- harness는 agent를 고치지 않고 **감싸서** 시간·예외·로그·결과 구조를 더한다.
- `output`(사용자용)과 `error`·`logs`(내부용)의 경계를 지킨다.
- 이 구조화된 결과가 이후 통제·관측·평가의 재료가 된다.
