> risk_check · 사람 승인

## 학습 목표

- 비가역적인 작업 앞에 **사람 승인 게이트(HITL)** 가 필요한 이유를 설명한다.
- `risk_check`를 모델이 아니라 **앱 코드**에 두는 이유를 말한다.
- 승인·거절 두 경로를 실행해 `ok` / `denied` 상태 전이를 확인한다.

## 왜 게이트가 필요한가

"파일 삭제해줘" 같은 요청을 게이트 없이 에이전트에 넘기면 곧바로 실행됩니다.

- **삭제** — 되돌릴 수 없다
- **송금·결제** — 취소가 어렵다
- **외부 공유·내보내기** — 유출되면 회수할 수 없다

그래서 고위험 입력은 **사람의 최종 승인**이 있어야만 실행합니다.

## 동작 흐름

```text
입력 → risk_check ─ 저위험 ─────────────────→ agent 실행 → ok / error
                  └ 고위험 → needs_approval → 승인 → approved → agent 실행
                                            └ 거절 → denied (agent 호출 안 함)
```

최종 `status`는 `ok` · `denied` · `error` 중 하나이고, 거친 상태는 `HarnessResult.logs`에 순서대로 남습니다.

## risk_check를 앱에 두는 이유

| 모델에게 판단을 맡기면 | 앱 코드의 결정론적 규칙 |
|---|---|
| 환각으로 위험을 놓칠 수 있다 | 같은 입력 → 항상 같은 판정 |
| 프롬프트 인젝션에 속을 수 있다 | 단위 테스트로 검증할 수 있다 |
| 같은 입력도 결과가 달라질 수 있다 | 모델이 속아도 한 겹 더 막는다 |

```python
RISK_KEYWORDS = ["삭제", "송금", "내보내기", "export", "delete"]

def risk_check(input_text: str) -> list[str]:
    return [k for k in RISK_KEYWORDS if k in input_text.lower()]
```

## 거절하면 agent를 호출하지 않는다

거절 경로에서는 agent 함수가 **아예 불리지 않습니다.** 호출 자체가 부작용이라면 "실행하지 않음"만이 안전한 결과이기 때문입니다.

```python
HarnessResult(
    status="denied",
    output="요청하신 작업은 승인되지 않아 실행하지 않았습니다.",
    logs=["status=denied: 사람이 거절, agent 호출 안 함"],
)
```

## 코드 구성

- `hitl.py` (새 층) — `RISK_KEYWORDS`, `risk_check()`, `run_with_hitl()`
- `agent_harness.py`, `deepseek_agent.py` — 01_basic에서 복사해 온 사본(vendored)
- `main.py` — 저위험·고위험 입력을 차례로 실행하고 보고서를 출력

## 실행

`HITL_AUTO` 환경변수로 사람의 응답을 대신 넣을 수 있습니다. 없으면 콘솔에서 `y/n`을 직접 입력합니다.

```bash
cd 02_hitl
HITL_AUTO=deny    python3 main.py   # 거절 경로
HITL_AUTO=approve python3 main.py   # 승인 경로
```

| 경로 | 결과 | logs |
|---|---|---|
| 거절 | `status=denied` | needs_approval → denied: 거절, agent 호출 안 함 |
| 승인 | `status=ok` | needs_approval → approved: 승인 → agent 호출 성공 |

> ⚠ `HITL_AUTO`는 학습·테스트용입니다. 운영 환경에서 자동 승인하면 게이트가 의미 없어집니다.

## 정리

- 고위험 작업은 **실행 전에** 사람이 한 번 더 확인한다.
- 위험 판정은 모델이 아니라 **결정론적 앱 코드**가 한다.
- 거절은 agent를 호출하지 않는 **마지막 방어선**이다.
