"""[실습 2/4] HITL 안전 게이트 — 진입점  (이전: 01_basic/main.py · 다음: 03_otel/main.py)
역할: 진입점 — vendored 모듈(agent_harness·deepseek_agent)과 이 단계의 새 층(hitl)을 묶어 실행한다
의존: hitl (이 디렉터리의 새 층), agent_harness·deepseek_agent (vendored — 01_basic 사본)

실행:
  HITL_AUTO=deny    python3 main.py
  HITL_AUTO=approve python3 main.py
  python3 main.py          # 콘솔에서 직접 y/n 입력
승인된 입력은 실제 DeepSeek API로 전달된다 (DEEPSEEK_API_KEY 필요).
"""
from agent_harness import print_report, save_result
from hitl import run_with_hitl

STAGE = "02_hitl"
NEXT_STAGE = "03_otel/main.py"  # 다음 단계 진입점 — main() 끝에서 안내한다

# 01의 [구분, status, elapsed_ms]에서 "구분"→"입력"으로, +output 열을 더한다
REPORT_COLUMNS = ["입력", "status", "elapsed_ms", "output"]

# 이 입력 2개(저위험/고위험)를 03·04도 그대로 이어받아 열만 늘려간다
DEMO_INPUTS = ["오늘 날씨 알려줘", "파일 삭제해줘"]


def main() -> None:
    """저위험/고위험 입력을 번갈아 실행해 분기 동작을 비교한다."""
    rows = []
    for text in DEMO_INPUTS:  # 저위험 → 바로 실행 / 고위험 → 승인 게이트
        r = run_with_hitl(text)
        print(f"[{text}] status={r.status}")
        for line in r.logs:
            print(f"  - {line}")
        print(f"  output: {r.output}")
        save_result(STAGE, text, r)
        rows.append([text, r.status, r.elapsed_ms, r.output])

    print_report(
        "02_hitl — 저위험/고위험 분기 결과",
        REPORT_COLUMNS,
        rows,
        footer=f"다음 단계 → {NEXT_STAGE}  (이 게이트 위에 OTel 관측을 추가한다)",
    )


if __name__ == "__main__":
    main()
