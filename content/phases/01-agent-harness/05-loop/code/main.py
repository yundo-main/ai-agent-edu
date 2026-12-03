"""[실습 5/5] 멀티스텝 루프 + 도구 스코핑 — 진입점  (이전: 04_eval/main.py · 다음: 없음 — 확장형)
역할: 진입점 — vendored 모듈(agent_harness·deepseek_agent·hitl·otel)과
     이 단계의 새 층(loop)을 묶어 실행한다
의존: loop (이 디렉터리의 새 층), judge·otel·hitl·agent_harness·deepseek_agent
     (vendored — 01_basic·02_hitl·03_otel·04_eval 사본. 04의 judge로 루프의
     최종 결과물을 채점해 "완성형 + 루프"가 되게 한다)

04_eval까지는 agent를 "한 번" 불러 기록·통제·관측·평가했다. 이 단계는 그 위에
반복(Plan→Act→Observe)과 도구 권한 스코핑을 얹어, 1회성 호출을 넘어서는
실무 하네스의 나머지 두 축을 보여준다. 루프의 마지막 출력은 04의 judge가
그대로 채점한다 — 평가 층이 "한 번의 호출"뿐 아니라 "루프의 결과물"에도
적용될 수 있음을 보여준다.

실행:
  HITL_AUTO=approve python3 main.py
(DEEPSEEK_API_KEY 필요 — 스텝마다 실제 API를 호출하므로 max_iterations만큼 비용 발생)
"""
from agent_harness import print_report, run_agent, save_result
from judge import JUDGE_PROMPT, parse_score
from loop import TOOL_SCOPES, ToolScopeError, call_tool, run_loop

STAGE = "05_loop"
REPORT_COLUMNS = ["스텝", "status", "elapsed_ms", "output"]

TASK = "오늘 날씨를 알려주는 기능을 어떻게 구현할지 한 줄로 요약해줘"
MAX_ITERATIONS = 3


def main() -> None:
    """목표 하나를 멀티스텝 루프로 실행하고, 도구 스코핑 거부 사례를 함께 보여준다."""
    result = run_loop(TASK, max_iterations=MAX_ITERATIONS)

    rows = []
    for i, step in enumerate(result.steps, start=1):
        rows.append([f"스텝 {i}", step.status, step.elapsed_ms, step.output])
        save_result(STAGE, f"{TASK} (스텝 {i})", step)

    print_report(
        "05_loop — 멀티스텝 실행 결과",
        REPORT_COLUMNS,
        rows,
        footer=(
            f"루프 종료: status={result.status}  총 스텝={result.step_count}  "
            f"elapsed_ms={result.elapsed_ms}  (max_iterations={MAX_ITERATIONS})"
        ),
    )

    print("\n=== 도구 스코핑 데모: 같은 도구 호출이 phase에 따라 허용/거부된다 ===")
    print(f"explore 허용 도구: {TOOL_SCOPES['explore']}")
    print("  search 호출      →", call_tool("search", TASK, phase="explore"))
    try:
        call_tool("write_file", "weather_note.txt", phase="explore")
    except ToolScopeError as e:
        print("  write_file 호출  → 거부(의도된 동작):", e)

    print(f"\nexecute 허용 도구: {TOOL_SCOPES['execute']}")
    print("  write_file 호출  →", call_tool("write_file", "weather_note.txt", phase="execute"))

    if result.status == "done":
        final_output = result.steps[-1].output
        print("\n=== 04의 judge로 루프 최종 결과 채점 ===")
        jr = run_agent(JUDGE_PROMPT.format(q=TASK, a=final_output))
        score = parse_score(jr.output) if jr.status == "ok" else None
        save_result(f"{STAGE}-judge", TASK, jr)
        print(f"최종 출력: {final_output!r}")
        print(f"judge 점수: {score} (judge_ms={jr.elapsed_ms})")
    else:
        print(f"\n루프가 {result.status}로 끝나 채점을 생략합니다.")


if __name__ == "__main__":
    main()
