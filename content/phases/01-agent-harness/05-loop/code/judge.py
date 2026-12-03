"""[실습 4/4] 평가 층 — 새 층 모듈 (진입점은 main.py)
역할: 부품 — 이 단계가 새로 추가하는 층. 실행은 main.py에서 한다
의존: agent_harness·deepseek_agent·hitl·otel (vendored — 01~03에서 복사해 온 사본)
추가: JUDGE_PROMPT, parse_score, run_eval

이 디렉터리가 곧 "완성형": 뼈대·통제·관측 사본 위에 평가 층이 얹힌다.
run_eval은 게이트(run_full_gate)를 통과한 실행만 채점한다.
"""
import re

from agent_harness import run_agent, save_result
from otel import otel_enabled, run_full_gate

STAGE = "04_eval"

# ========== 추가: 04_eval 평가 층 ==========

JUDGE_PROMPT = (
    "다음 질문에 대한 응답의 품질을 1~5 숫자 하나로만 평가해줘. "
    "설명이나 다른 글자 없이 숫자 하나만 답해.\n"
    "질문: {q}\n응답: {a}\n점수(숫자만):"
)

# "점수: 4", "4점", 맨 끝 숫자 등 judge가 설명을 덧붙여도 실제 평점만 골라내기 위한 패턴들.
# 앞에서부터 순서대로 시도하고, 전부 실패하면 맨 마지막 1~5 숫자를 쓴다 —
# judge 응답 앞부분에 섞인 숫자(예: 질문 번호)를 점수로 오인하는 사고를 줄인다.
_SCORE_PATTERNS = [
    re.compile(r"점수\D{0,10}([1-5])"),
    re.compile(r"([1-5])\s*점"),
]


def parse_score(text: str) -> int | None:
    """judge 응답에서 1~5 점수를 뽑는다. 못 찾으면 None.

    단순히 "첫 숫자"를 집으면 judge가 "1개의 오류가 있지만 4점" 같은 설명을
    붙일 때 엉뚱한 숫자를 점수로 오인할 수 있다. "점수: N" / "N점" 패턴을
    먼저 찾고, 그래도 없으면 본문에 등장한 마지막 1~5 숫자를 쓴다.
    """
    for pattern in _SCORE_PATTERNS:
        m = pattern.search(text)
        if m:
            return int(m.group(1))

    digits = [ch for ch in text if ch in "12345"]
    return int(digits[-1]) if digits else None


def run_eval(inputs: list[str]) -> list[list]:
    """각 입력을 완성형 harness(run_full_gate)로 실행하고, 그 기록(output)을 judge가 채점한다.

    반환 행은 03의 열(입력·status·elapsed_ms·output·otel)에 점수·judge_ms를 더한 형태 —
    main.py가 03_otel의 REPORT_COLUMNS를 그대로 이어받아 두 열만 추가해 출력한다.
    여기서는 실행 로그만 중간중간 출력하고, 표는 main.py의 print_report가 담당한다.
    """
    rows = []
    for text in inputs:
        print(f"\n--- 실행: {text!r} ---")
        r = run_full_gate(text)                   # 완성형: 승인→관측→기록
        save_result(STAGE, text, r)
        if r.status == "denied":                  # 거절된 입력은 채점하지 않는다
            print("status=denied — 채점 생략")
            rows.append([text, "denied", r.elapsed_ms, r.output, otel_enabled, "-", "-"])
            continue
        jr = run_agent(JUDGE_PROMPT.format(q=text, a=r.output))
        save_result(f"{STAGE}-judge", text, jr)   # judge 호출 자체도 하나의 실행 — 따로 기록
        score = parse_score(jr.output) if jr.status == "ok" else None
        print(f"status={r.status} elapsed_ms={r.elapsed_ms} score={score}")
        rows.append([text, r.status, r.elapsed_ms, r.output, otel_enabled, score, jr.elapsed_ms])
    return rows
