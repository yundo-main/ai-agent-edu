"""[실습 5/5] 멀티스텝 실행 루프 + 도구 스코핑 — 새 층 모듈 (진입점은 main.py)
역할: 부품 — 이 단계가 새로 추가하는 층. 실행은 main.py에서 한다
의존: agent_harness·deepseek_agent·hitl·otel (vendored — 01~03에서 복사해 온 사본)
추가: ToolScopeError, TOOL_SCOPES, call_tool, LoopResult, run_loop

01~04는 agent를 "한 번" 호출한 결과를 기록·통제·관측·평가했다. 실무 에이전트는
한 번에 끝내지 못하고 계획(Plan) → 실행(Act) → 관찰(Observe) → 수정(Reflect)을
반복한다. 이 층은 그 반복을 최소 형태로 보여준다:

  - max_iterations로 무한 반복(=토큰·비용 폭주)을 막는다.
  - 매 스텝은 run_full_gate(02 통제 + 03 관측)를 그대로 통과한다 — 다음 층이
    이전 층을 재구현하지 않는다는 이 프로젝트의 원칙을 루프에도 유지한다.
  - "도구"는 이름 있는 함수이고, 단계(phase)별 허용 목록(scope) 밖의 호출은
    앱 코드가 거부한다 — risk_check와 같은 원칙(모델이 아니라 결정론적 코드가 통제).

실행: HITL_AUTO=approve python3 main.py
"""
import time
from dataclasses import dataclass, field

from agent_harness import HarnessResult
from otel import run_full_gate

# ========== 추가: 도구 스코핑 (최소 권한 원칙) ==========


def _tool_search(args: str) -> str:
    """읽기 전용 가짜 도구 — 실제 검색 대신 고정 응답을 반환한다."""
    return f"[검색 결과 가짜] {args!r}에 대한 참고 자료 3건을 찾았습니다."


def _tool_write_file(args: str) -> str:
    """쓰기 가짜 도구 — 실제로 파일을 건드리지 않고 메시지만 반환한다."""
    return f"[파일 쓰기 가짜] {args!r} 저장 완료."


TOOLS = {"search": _tool_search, "write_file": _tool_write_file}

# 탐색(explore) 단계는 읽기 전용 도구만, 실행(execute) 단계는 쓰기 도구까지 허용한다.
# 02_hitl의 RISK_KEYWORDS와 같은 자리에 있는 정책 테이블 — 코드를 보면 권한 범위가
# 바로 드러나야 한다(숨은 설정 파일·암묵적 권한 금지).
TOOL_SCOPES: dict[str, list[str]] = {
    "explore": ["search"],
    "execute": ["search", "write_file"],
}


class ToolScopeError(PermissionError):
    """현재 phase에서 허용되지 않은 도구를 호출하려 할 때 발생한다."""


def call_tool(name: str, args: str, phase: str) -> str:
    """phase에 허용된 도구만 실행한다. 범위 밖이면 호출 자체를 막는다(ToolScopeError).

    실무에서 "쓰기 에이전트에게는 읽기 권한만 필요한 탐색 단계에서도 전체 권한을
    준다"는 실수를 방지하는 자리다. 모델이 write_file을 호출하자고 결정해도,
    phase가 explore면 하네스가 실행 전에 차단한다.
    """
    allowed = TOOL_SCOPES.get(phase, [])
    if name not in allowed:
        raise ToolScopeError(f"phase={phase!r}에서 도구 {name!r}는 허용되지 않음 (허용: {allowed})")
    return TOOLS[name](args)


# ========== 추가: 멀티스텝 실행 루프 ==========

DONE_MARKER = "FINAL:"  # agent 응답이 이 접두사로 시작하면 "목표 달성"으로 간주해 종료한다


@dataclass
class LoopResult:
    """run_loop 전체 실행의 결과. 매 스텝의 HarnessResult를 그대로 보관한다.

    HarnessResult(01_basic)는 "단일 호출" 전용 구조라 건드리지 않는다. 대신
    judge.py가 run_eval에서 했듯, 이 층은 HarnessResult를 소비·누적하는
    자기 전용 구조(LoopResult)를 새로 둔다.
    """
    status: str                      # "done" | "max_iterations" | "denied" | "error"
    steps: list[HarnessResult] = field(default_factory=list)
    elapsed_ms: int = 0

    @property
    def step_count(self) -> int:
        return len(self.steps)


def run_loop(task: str, max_iterations: int = 4) -> LoopResult:
    """목표(task)를 향해 최대 max_iterations번 agent를 호출한다.

    매 스텝:
      1. 지금까지의 진행 상황을 프롬프트에 누적해 "다음 할 일"을 agent에게 묻는다.
      2. run_full_gate(02 통제 + 03 관측)를 그대로 통과시킨다 — 루프 중간의
         어떤 스텝도 승인 게이트를 우회하지 않는다.
      3. 응답이 DONE_MARKER로 시작하면 종료, 아니면 관찰 결과를 다음 입력에 반영한다.

    max_iterations는 호출부가 반드시 지정해야 하는 안전장치다 — agent가
    "끝났다"고 말하지 않으면 영원히 반복 호출(=비용 폭주)하게 되는 것을 막는
    유일한 상한선이다. 01_basic의 TIMEOUT_SEC(1회 호출의 시간 상한)과 같은
    자리에 있는, "루프 1회 실행의 횟수 상한"이라고 보면 된다.
    """
    start = time.perf_counter()
    steps: list[HarnessResult] = []
    history = f"목표: {task}\n"

    for i in range(max_iterations):
        prompt = (
            history
            + f"\n(스텝 {i + 1}/{max_iterations}) 다음 할 일을 한 줄로 답하라. "
            f"목표를 완전히 달성했다면 '{DONE_MARKER}'로 시작해 최종 답을 말하라."
        )
        result = run_full_gate(prompt)
        steps.append(result)

        if result.status in ("denied", "error"):
            # 거절·오류는 루프의 최종 방어선 — 다음 스텝으로 넘어가지 않고 즉시 중단한다
            return LoopResult(status=result.status, steps=steps, elapsed_ms=_elapsed_ms(start))

        history += f"\n스텝 {i + 1} 결과: {result.output}"
        if result.output.strip().startswith(DONE_MARKER):
            return LoopResult(status="done", steps=steps, elapsed_ms=_elapsed_ms(start))

    # max_iterations를 다 써도 DONE_MARKER가 없으면 "미완료"로 끝낸다(무한 반복 대신)
    return LoopResult(status="max_iterations", steps=steps, elapsed_ms=_elapsed_ms(start))


def _elapsed_ms(start: float) -> int:
    return int((time.perf_counter() - start) * 1000)
