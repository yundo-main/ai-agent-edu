> Plan → Act → Observe · 최소 권한

## 학습 목표

- 1회 호출을 넘어선 **멀티스텝 루프**의 구조와 종료 조건을 설명한다.
- `max_iterations`가 왜 **필수 안전장치**인지 말한다.
- **도구 스코핑**(최소 권한 원칙)을 앱 코드로 집행한다.

## 1회 호출에서 루프로

01~04는 agent를 **한 번** 불러 기록·통제·관측·평가했습니다. 실무 에이전트는 한 번에 끝내지 못하고 **계획(Plan) → 실행(Act) → 관찰(Observe) → 수정(Reflect)** 을 반복합니다. 이 단계는 그 반복을 최소 형태로 보여 줍니다.

## run_loop — 멀티스텝 실행

```python
for i in range(max_iterations):
    prompt = history + f"(스텝 {i+1}/{max_iterations}) 다음 할 일을 한 줄로 답하라. ..."
    result = run_full_gate(prompt)        # 02 통제 + 03 관측을 그대로 통과
    steps.append(result)
    if result.status in ("denied", "error"):
        return LoopResult(status=result.status, ...)   # 즉시 중단
    history += f"\n스텝 {i+1} 결과: {result.output}"
    if result.output.strip().startswith("FINAL:"):
        return LoopResult(status="done", ...)
return LoopResult(status="max_iterations", ...)       # 상한 도달 → 미완료
```

| 종료 상태 | 의미 |
|---|---|
| `done` | 응답이 `FINAL:`로 시작 — 목표 달성 |
| `max_iterations` | 상한까지 돌았지만 완료 신호 없음 |
| `denied` / `error` | 어느 스텝에서든 거절·오류 → 즉시 중단 |

### 원칙

- **루프 중간의 어떤 스텝도 승인 게이트를 우회하지 않는다.** 매 스텝이 `run_full_gate`를 통과합니다.
- 다음 층은 이전 층을 **재구현하지 않는다.** `HarnessResult`는 그대로 두고, 이를 누적하는 `LoopResult`를 새로 둡니다.
- `max_iterations`는 agent가 "끝났다"고 말하지 않을 때 **무한 반복(=토큰·비용 폭주)** 을 막는 유일한 상한선입니다. 01의 `TIMEOUT_SEC`(1회 호출의 시간 상한)과 짝을 이룹니다.

## 도구 스코핑 — 최소 권한

```python
TOOL_SCOPES = {
    "explore": ["search"],                 # 탐색: 읽기 전용
    "execute": ["search", "write_file"],   # 실행: 쓰기까지
}

def call_tool(name, args, phase):
    if name not in TOOL_SCOPES.get(phase, []):
        raise ToolScopeError(...)          # 실행 전에 차단
    return TOOLS[name](args)
```

모델이 `write_file`을 부르자고 결정해도 phase가 `explore`면 **하네스가 실행 전에 막습니다.** 02의 `RISK_KEYWORDS`와 같은 원칙입니다. 모델이 아니라 결정론적 코드가 통제하고, 권한 범위는 코드에서 바로 보여야 합니다.

## 코드 구성

- `loop.py` (새 층) — `TOOLS`, `TOOL_SCOPES`, `call_tool()`, `LoopResult`, `run_loop()`
- `judge.py` 등 — vendored. 루프의 **최종 출력**을 04의 judge가 그대로 채점합니다.

## 실행

```bash
cd 05_loop && HITL_AUTO=approve python3 main.py
```

> 스텝마다 실제 API를 호출하므로 `max_iterations`만큼 비용이 듭니다.

## 확인할 결과

1. 스텝별 status · elapsed_ms · output 표와 `루프 종료: status=… 총 스텝=…`
2. 도구 스코핑 데모 — `explore`에서 `write_file` 호출은 **거부**, `execute`에서는 허용
3. `done`으로 끝나면 judge 점수 출력, 아니면 채점 생략

## 정리

- 루프 = 게이트를 매번 통과하는 반복 + 명시적 상한
- 권한은 단계별 허용 목록으로 좁히고, 앱 코드가 집행한다
- 평가 층은 한 번의 호출뿐 아니라 **루프의 결과물**에도 적용된다
