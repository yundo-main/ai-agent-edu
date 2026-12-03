"""[실습 3/4] OTel 관측 층 — 진입점  (이전: 02_hitl/main.py · 다음: 04_eval/main.py)
역할: 진입점 — vendored 모듈(agent_harness·deepseek_agent·hitl)과 이 단계의 새 층(otel)을 묶어 실행한다
의존: otel (이 디렉터리의 새 층), hitl·agent_harness·deepseek_agent (vendored — 01_basic·02_hitl 사본)

실행:
  pip install -r requirements-otel.txt
  export DEEPSEEK_API_KEY="발급받은_키"
  HITL_AUTO=deny python3 main.py    # 고위험 입력 거절 시연
"""
from agent_harness import print_report, save_result
from otel import otel_enabled, run_full_gate, run_with_otel

STAGE = "03_otel"
NEXT_STAGE = "04_eval/main.py"  # 다음 단계 진입점 — main() 끝에서 안내한다

# 02의 [입력, status, elapsed_ms, output]에 +otel 열을 더한다
REPORT_COLUMNS = ["입력", "status", "elapsed_ms", "output", "otel"]

# 02_hitl과 같은 입력 2개를 그대로 이어받는다 — run_full_gate = 게이트 + 관측 합성
DEMO_INPUTS = ["오늘 날씨 알려줘", "파일 삭제해줘"]


def main() -> None:
    """02의 저위험/고위험 입력을 이번엔 OTel로 관측하며 실행하고, 없이/있이도 비교한다."""
    rows = []
    for text in DEMO_INPUTS:  # run_full_gate: HITL 게이트(02) + OTel 관측(03)을 합성
        r = run_full_gate(text)
        print(f"[{text}] status={r.status} elapsed_ms={r.elapsed_ms}")
        save_result(STAGE, text, r)
        rows.append([text, r.status, r.elapsed_ms, r.output, otel_enabled])

    # 이 단계가 새로 추가한 것: 같은 agent를 OTel 없이 돌리면 span이 전혀 안 남는다
    print("\n=== OTel 없이 vs 있이 (span 유무만 비교) ===")
    no_otel_r = run_with_otel(DEMO_INPUTS[0], enabled=False)
    print(f"OTel 없이: status={no_otel_r.status} elapsed_ms={no_otel_r.elapsed_ms}  ← span 없음, logs만")
    otel_r = run_with_otel(DEMO_INPUTS[0], enabled=True)
    print(f"OTel 있이: status={otel_r.status} elapsed_ms={otel_r.elapsed_ms}  ← 위의 span = 관측 데이터")

    print_report(
        "03_otel — 게이트 + 관측 결과 (02 입력 그대로 이어받음)",
        REPORT_COLUMNS,
        rows,
        footer=f"다음 단계 → {NEXT_STAGE}  (이 기록을 judge가 채점한다)",
    )


if __name__ == "__main__":
    main()
