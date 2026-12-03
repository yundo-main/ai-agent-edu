"""[실습 4/4] 평가 — 진입점  (이전: 03_otel/main.py · 다음: 없음 — 완성형)
역할: 진입점 — vendored 모듈(agent_harness·deepseek_agent·hitl·otel)과
     이 단계의 새 층(judge)을 묶어 실행한다
의존: judge (이 디렉터리의 새 층), otel·hitl·agent_harness·deepseek_agent
     (vendored — 01_basic·02_hitl·03_otel 사본. 모든 층을 품은 완성형)

실행:
  python3 main.py                      # 고위험 입력에서 콘솔 y/n을 직접 묻는다
  HITL_AUTO=deny    python3 main.py    # 자동 거절 (테스트용)
(DEEPSEEK_API_KEY 필요)
"""
from agent_harness import print_report
from judge import run_eval

# 03의 [입력, status, elapsed_ms, output, otel]에 +점수, +judge_ms를 더한다
REPORT_COLUMNS = ["입력", "status", "elapsed_ms", "output", "otel", "점수", "judge_ms"]

# 02·03과 같은 입력 2개를 그대로 이어받는다 — 이 단계는 여기에 채점만 더한다
DEMO_INPUTS = ["오늘 날씨 알려줘", "파일 삭제해줘"]


def main() -> None:
    """02·03과 같은 입력을 완성형 harness(승인→관측→기록)로 실행하고 judge가 채점한다.

    HITL_AUTO를 지정하지 않으면 hitl.ask_human이 콘솔에서 실제로 y/n을 묻는다
    (02_hitl/main.py와 동일한 동작). 자동 테스트하려면:
      HITL_AUTO=deny    python3 main.py   # 자동 거절
      HITL_AUTO=approve python3 main.py   # 자동 승인
    """
    rows = run_eval(DEMO_INPUTS)

    scores = [r[5] for r in rows if isinstance(r[5], int)]
    footer = "← 여기가 마지막 단계: 01~04의 층(기록·통제·관측·평가)이 전부 이 실행에 들어 있다"
    if scores:
        footer = f"평균 점수: {sum(scores)/len(scores):.1f} / 5  ({len(scores)}건, denied 제외)\n" + footer

    print_report(
        "04_eval — 최종 평가 결과 (02·03 입력 그대로 이어받음)",
        REPORT_COLUMNS,
        rows,
        footer=footer,
    )


if __name__ == "__main__":
    main()
