"""[실습 3/4] OTel 관측 층 — 새 층 모듈 (진입점은 main.py)
역할: 부품 — 이 단계가 새로 추가하는 층. 실행은 main.py에서 한다
의존: agent_harness·deepseek_agent·hitl (vendored — 01_basic·02_hitl에서 복사해 온 사본)
추가: OTel span 관측 (harness.run ⊃ agent.invoke), run_with_otel, run_full_gate
     (run_full_gate는 hitl.run_with_hitl을 그대로 호출한다 — risk_check·ask_human을
     직접 가져다 쓰지 않고, 02_hitl이 만든 함수를 runner만 바꿔 재사용한다)

부모 span `harness.run` 안에 자식 span `agent.invoke`를 둔다.
OTel이 설치되지 않았으면 otel_enabled=False로 우회 실행하고 설치 힌트를 출력한다.

실행: pip install -r requirements-otel.txt && python3 main.py
"""
import os
import time
from contextlib import nullcontext

from agent_harness import HarnessResult
from deepseek_agent import deepseek_agent
from hitl import run_with_hitl

try:
    # OTel은 선택 의존성: 없으면 관측 없이 동작, 있으면 span을 남긴다
    from opentelemetry import trace
    from opentelemetry.sdk.trace import TracerProvider
    from opentelemetry.sdk.trace.export import SimpleSpanProcessor, SpanExporter, SpanExportResult

    class OneLineSpanExporter(SpanExporter):
        """ConsoleSpanExporter 대신 쓰는 한 줄 요약 exporter.

        기본 ConsoleSpanExporter는 span마다 전체 JSON을 찍어 화면을 뒤덮는다.
        실습 중엔 "span이 어떤 속성을 담는지"만 보이면 충분하므로 한 줄로 줄인다.
        운영에서는 둘 다 쓰지 않고 OTLP exporter로 수집 서버에 보낸다.
        """

        def export(self, spans) -> SpanExportResult:
            for span in spans:
                attrs = dict(span.attributes or {})
                print(f"  [span] {span.name}  {attrs}")
            return SpanExportResult.SUCCESS

        def shutdown(self) -> None:
            pass

    provider = TracerProvider()
    provider.add_span_processor(SimpleSpanProcessor(OneLineSpanExporter()))
    trace.set_tracer_provider(provider)
    tracer = trace.get_tracer("harness")
    otel_enabled = True
except ImportError:
    tracer = None
    otel_enabled = False
    print("[hint] OTel 미설치: pip install -r 03_otel/requirements-otel.txt")


def _span(name: str, use_otel: bool):
    """use_otel이면 진짜 span, 아니면 아무 일도 안 하는 context(nullcontext)를 반환."""
    return tracer.start_as_current_span(name) if use_otel else nullcontext()


def run_with_otel(input_text: str, enabled: bool | None = None) -> HarnessResult:
    """run_agent와 같은 흐름이지만, 실행 구간을 OTel span으로도 남긴다."""
    use_otel = otel_enabled if enabled is None else (enabled and otel_enabled)
    start = time.perf_counter()
    logs = [f"otel_enabled={use_otel}"]
    status, output, error = "ok", "", ""

    with _span("harness.run", use_otel) as run_span:  # 부모 span
        if use_otel:
            run_span.set_attribute("input_preview", input_text[:50])
        try:
            with _span("agent.invoke", use_otel):  # 자식 span
                output = deepseek_agent(input_text)
        except Exception as e:
            status = "error"
            error = f"{type(e).__name__}: {e}"
            output = "일시적인 오류가 발생했습니다."
            if use_otel:
                run_span.record_exception(e)
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        if use_otel:
            run_span.set_attribute("status", status)
            run_span.set_attribute("elapsed_ms", elapsed_ms)

    logs.append(f"status={status}, elapsed_ms={elapsed_ms}")
    return HarnessResult(status=status, elapsed_ms=elapsed_ms, output=output, error=error, logs=logs)


def run_full_gate(input_text: str) -> HarnessResult:
    """HITL 게이트 뒤에서 OTel로 관측된 실행 — 통제 층 위에 관측 층이 얹힌다.

    02_hitl의 run_with_hitl을 다시 구현하지 않고 그대로 호출한다 —
    runner만 run_agent(기본값) 대신 run_with_otel로 바꿔 합성한다.
    risk_check·ask_human은 run_with_hitl 내부에서 그대로 쓰인다(죽은 코드 없음).
    """
    return run_with_hitl(input_text, runner=run_with_otel)
