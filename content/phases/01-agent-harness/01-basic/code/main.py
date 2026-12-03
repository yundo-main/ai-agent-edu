"""[실습 1/4] 비교 데모 — 진입점  (이전: 없음 · 다음: 02_hitl/main.py)
역할: 진입점 — 같은 agent를 harness 없이 / 있이 호출해 차이를 확인한다
의존: agent_harness (run_agent), deepseek_agent (기본 agent) — 둘 다 이 디렉터리의 뼈대 모듈

실행: cd 01_basic && python3 main.py
"""
from agent_harness import print_report, run_agent, save_result
from deepseek_agent import deepseek_agent

STAGE = "01_basic"

NEXT_STAGE = "02_hitl/main.py"  # 다음 단계 진입점 — main() 끝에서 안내한다

# 보고서 열(columns): [구분, status, elapsed_ms] — 02부터 열이 늘어나는 기준점
REPORT_COLUMNS = ["구분", "status", "elapsed_ms"]


def main() -> None:
    """같은 agent를 두 방식으로 호출해 결과를 나란히 출력한다."""
    text = "harness를 한 단어로?"

    # 1) harness 없이: agent를 직접 호출하면 "결과 문자열"만 손에 남는다
    print("=== 1) harness 없이: agent 직접 호출 ===")
    out = deepseek_agent(text)
    print(f"반환: {out!r}  ← 문자열만 옴. 시간·로그 없음")

    # 2) harness로: 같은 agent를 run_agent로 감싸면 상태·시간·로그가 함께 남는다
    print("\n=== 2) harness로: run_agent 호출 ===")
    r = run_agent(text, deepseek_agent)
    print(f"status={r.status}  elapsed_ms={r.elapsed_ms}")
    print(f"output: {r.output!r}")
    for line in r.logs:
        print(f"  log: {line}")

    saved_path = save_result(STAGE, text, r)
    print(f"  → 결과 저장: {saved_path}")

    rows = [
        ["직접 호출", "-", "-"],
        ["run_agent", r.status, r.elapsed_ms],
    ]
    print_report(
        "01_basic — harness 없이 / 있이 비교",
        REPORT_COLUMNS,
        rows,
        footer=f"다음 단계 → {NEXT_STAGE}  (이 harness 위에 승인 게이트를 추가한다)",
    )


if __name__ == "__main__":
    main()
