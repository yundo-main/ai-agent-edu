"""[실습 2/4] HITL 안전 게이트 — 새 층 모듈 (진입점은 main.py)
역할: 부품 — 이 단계가 새로 추가하는 층. 실행은 main.py에서 한다
의존: agent_harness (vendored — 01_basic에서 그대로 복사해 온 사본)
추가: RISK_KEYWORDS, risk_check, ask_human, run_with_hitl

risk_check(앱 코드, 결정론적) -> needs_approval -> 사람 승인 -> approved/denied -> agent 실행.
거절되면 agent를 호출하지 않는다.

실행: HITL_AUTO=deny python3 main.py
"""
import os
import time
from typing import Callable

from agent_harness import HarnessResult, run_agent

# 고위험 키워드 정책은 모델이 아니라 이런 "결정론적 앱 코드"에 둔다.
RISK_KEYWORDS = ["삭제", "송금", "내보내기", "export", "delete"]


def risk_check(input_text: str) -> list[str]:
    """입력에서 발견된 고위험 키워드 목록. 비어 있으면 저위험."""
    lowered = input_text.lower()  # 대소문자 무시 — Export 같은 우회도 잡는다
    return [k for k in RISK_KEYWORDS if k in lowered]


def ask_human(input_text: str, hits: list[str]) -> bool:
    """사람의 승인 여부를 묻는다. True=승인(실행), False=거절(중단)."""
    auto = os.getenv("HITL_AUTO")
    if auto:
        # 학습·자동화 우회: 사람 입력 없이 승인/거절을 결정한다
        return auto.lower() in ("y", "yes", "approve")
    answer = input(f"고위험 키워드 {hits} 감지: {input_text!r} 실행할까요? (y/n): ")
    return answer.strip().lower() in ("y", "yes", "approve")


def run_with_hitl(
    input_text: str,
    runner: Callable[[str], HarnessResult] = run_agent,
) -> HarnessResult:
    """고위험 입력은 사람 승인 후에만 실행한다.

    runner: 승인된 입력을 실제로 실행할 함수 — 기본은 run_agent(01 기록 층)이지만,
    다음 단계(03_otel)는 run_with_otel을 넘겨 "통제 게이트 + 관측"을 합성한다.
    harness의 agent 인자와 같은 패턴: 교체 가능한 실행부를 인자로 받는다.

    상태 전이:
        저위험 ───────────────────────────→ runner 실행
        고위험 → needs_approval ─┬─ 거절 → denied (종료, runner 미호출)
                               └─ 승인 → approved → runner 실행
    """
    start = time.perf_counter()
    logs = []

    hits = risk_check(input_text)
    if hits:
        logs.append(f"status=needs_approval (키워드: {hits})")
        if not ask_human(input_text, hits):
            # 거절이면 여기서 끝: runner는 절대 호출되지 않는다 — 안전 장치의 최종 방어선
            logs.append("status=denied: 사람이 거절, agent 호출 안 함")
            elapsed_ms = int((time.perf_counter() - start) * 1000)
            return HarnessResult(
                status="denied",
                elapsed_ms=elapsed_ms,
                output="요청하신 작업은 승인되지 않아 실행하지 않았습니다.",
                logs=logs,
            )
        logs.append("status=approved: 사람이 승인")

    result = runner(input_text)  # 저위험이거나 승인된 입력만 여기 도달
    result.logs = logs + result.logs  # 승인 기록을 앞에 붙임
    return result
