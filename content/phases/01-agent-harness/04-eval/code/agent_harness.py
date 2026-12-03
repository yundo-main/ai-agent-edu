"""[실습 1/4] 기본 harness (실행 기록기) — 이후 단계가 vendored 사본으로 가져간다
역할: 부품 — HarnessResult + run_agent를 제공하는 기반 모듈 (진입점은 main.py)
의존: deepseek_agent (기본 agent로 주입) — 같은 디렉터리의 부품만 import

DeepSeek API 호출 전후의 상태·로그·실행 시간을 HarnessResult로 구조화한다.

핵심 아이디어: agent를 직접 호출하면 "성공/실패"만 남지만,
harness로 감싸면 "언제·얼마나·어떤 상태로 끝났는지"가 항상 기록된다.

실행:
  export DEEPSEEK_API_KEY="발급받은_키"
  python3 main.py
"""
import json
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Callable

from deepseek_agent import deepseek_agent

# 프로젝트 루트의 logs/ — 어느 단계(01~04)에서 실행하든 한 곳에 쌓인다.
LOGS_DIR = Path(__file__).resolve().parent.parent / "logs"


@dataclass
class HarnessResult:
    """agent 한 번 실행의 결과를 담는 구조체.

    dataclass 규칙상 기본값 없는 필드(status, elapsed_ms)가 먼저 온다.
    """
    status: str                     # "ok" | "error" | (HITL 단계에서) "denied"
    elapsed_ms: int
    output: str = ""                # 사용자에게 보여줄 응답 (오류 시에도 안전한 문구)
    error: str = ""                 # 내부용 오류 상세 (사용자에게 그대로 노출 금지)
    logs: list[str] = field(default_factory=list)  # 인스턴스마다 새 리스트 생성
    # 주의: logs = [] 처럼 기본값에 리스트를 직접 쓰면 모든 인스턴스가
    # 같은 리스트 객체를 공유해 로그가 섞인다. default_factory는 생성할 때마다
    # 새 리스트를 만들어 주는 호출 가능 객체를 받는다.


def run_agent(input_text: str, agent: Callable[[str], str] = deepseek_agent) -> HarnessResult:
    """agent를 감싸 실행하고 결과를 HarnessResult로 반환한다.

    agent를 인자로 받는 이유(의존성 주입): (str) -> str 시그니처만 맞추면
    다른 백엔드나 테스트용 가짜 agent로 교체해도 harness 코드는 그대로다.
    """
    start = time.perf_counter()  # time.time()이 아닌 단조 시계 — 경과 시간 측정 전용
    logs = [f"실행 시작: input={input_text!r}"]
    output, error, status = "", "", "ok"

    try:
        output = agent(input_text)
        logs.append("agent 호출 성공")
    except Exception as e:
        # 어떤 예외든 여기서 흡수: harness의 임무는 "실행이 끝난 상태"를 기록하는 것
        status = "error"
        error = f"{type(e).__name__}: {e}"
        output = "일시적인 오류가 발생했습니다."  # 사용자용 메시지
        logs.append(f"agent 호출 실패: {error}")  # 내부 로그

    elapsed_ms = int((time.perf_counter() - start) * 1000)
    logs.append(f"종료: status={status}, elapsed_ms={elapsed_ms}")
    return HarnessResult(status=status, elapsed_ms=elapsed_ms, output=output, error=error, logs=logs)


def print_report(title: str, columns: list[str], rows: list[list[str]], footer: str = "") -> None:
    """실행 로그와 분리된 요약 보고서를 같은 틀로 출력한다.

    모든 단계(main.py)가 이 함수 하나를 그대로 vendoring해서 쓴다 — 01의 [입력, status]
    2열에서 시작해, 02는 +output, 03은 +elapsed_ms, 04는 +점수·judge_ms로 열만 늘려간다.
    형식(구분선·정렬)은 그대로 두고 표의 내용만 단계마다 커지는 것이 이 함수의 목적이다.
    """
    widths = [max(len(str(c)), *(len(str(r[i])) for r in rows)) + 2 for i, c in enumerate(columns)]
    line = "=" * (sum(widths) + 2)

    print("\n" + line)
    print(f"[보고서] {title}")
    print(line)
    print("".join(f"{c:<{w}}" for c, w in zip(columns, widths)))
    print("-" * (sum(widths) + 2))
    for row in rows:
        print("".join(f"{str(v):<{w}}" for v, w in zip(row, widths)))
    print(line)
    if footer:
        print(footer)


def save_result(stage: str, input_text: str, result: HarnessResult) -> Path:
    """실행 결과를 logs/<stage>-<epoch_ms>.json으로 영속화하고 저장 경로를 반환한다.

    harness 결과는 프로세스가 끝나면 메모리에서 사라진다. 콘솔 출력만으로는
    나중에 "그때 그 입력이 왜 denied였는지" 되짚기 어렵다. 파일로 남기면
    04_eval 같은 다음 단계가 과거 실행을 다시 읽어 재분석할 수 있다.

    stage: 호출한 단계 이름(예: "01_basic") — 파일명에 남겨 출처를 구분한다.
    실패해도(logs/ 쓰기 권한 없음 등) 예외를 올리지 않는다 — 기록 실패가
    본 실행 결과를 덮어써서는 안 된다는 원칙(01_basic의 try/except와 같은 태도).
    """
    LOGS_DIR.mkdir(parents=True, exist_ok=True)
    path = LOGS_DIR / f"{stage}-{int(time.time() * 1000)}.json"
    record = {"stage": stage, "input": input_text, **asdict(result)}
    try:
        path.write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")
    except OSError as e:
        print(f"[hint] 결과 저장 실패(무시하고 계속): {e}")
    return path


