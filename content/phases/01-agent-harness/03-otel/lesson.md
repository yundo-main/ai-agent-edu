> span · exporter

## 학습 목표

- 문자열 `logs`만으로는 부족한 이유를 말한다.
- OpenTelemetry의 **span**, **부모·자식 span**, **attributes**, **exporter**를 설명한다.
- 게이트 뒤 실행을 span으로 관측하고, OTel이 없을 때도 harness가 동작하는지 확인한다.

## 문자열 로그의 한계

```text
실행 시작: input='안녕하세요'
agent 호출 성공
종료: status=ok
실행 시작: input='파일 삭제…'
agent 호출 실패: RuntimeError
```

- 검색은 되지만 **요청 간 연결**이 어렵다.
- 필드로 **필터·집계**하기 어렵다.
- **단계별 소요 시간**을 보기 어렵다.
- 여러 서비스를 가로질러 볼 수 없다.

해결책은 구조화된 단위(**span**)로 남기고 **trace**로 연결하는 것입니다.

## 핵심 개념

### span — 시간 축 위의 관측 단위

OpenTelemetry(OTel)는 로그·트레이스·메트릭을 다루는 관측 표준입니다. span 하나는 **이름**, **시작·종료 시각**(소요 시간 자동 계산), **attributes**(key=value)를 가집니다.

### 부모·자식 span

```text
시간 →
|──────────── harness.run (부모) ────────────|
      |──── agent.invoke (자식) ────|
```

같은 trace에 묶여 있어서 "이 요청의 **어느 구간**이 느린가"를 볼 수 있습니다.

### attributes와 예외 기록

| key | 예시 |
|---|---|
| `input_preview` | "파일 삭제해줘" |
| `status` | "ok" |
| `elapsed_ms` | 12 |

오류가 나면 `span.record_exception(e)`로 예외가 span에 남고, 어느 span에서 났는지 추적됩니다.

### exporter — span이 나가는 길

```text
코드(span 생성) → SimpleSpanProcessor → OneLineSpanExporter → 콘솔(한 줄 요약)
                                       └ (추후) OTLP → 중앙 수집 서버
```

**exporter만 바꾸면** 같은 코드로 중앙 로깅 시스템에 보낼 수 있습니다.

## logs와 span의 역할

| | harness logs | OTel span |
|---|---|---|
| 형태 | 텍스트 줄 | 이름·시각·속성 구조화 |
| 연결 | 줄 단위로 흩어짐 | trace로 요청 단위 연결 |
| 용도 | 디버깅 시 텍스트 검색 | 대시보드·지연 추적 |
| 범위 | 한 프로세스 안 | 여러 서비스를 가로지름 |

둘은 경쟁이 아니라 **쓰임이 다릅니다.**

## 코드 구성

- `otel.py` (새 층) — `_span()`, `run_with_otel()`, `run_full_gate()`(HITL 게이트 + 관측)
- `requirements-otel.txt` — OTel 의존성
- `agent_harness.py`, `deepseek_agent.py`, `hitl.py` — vendored

### OTel이 없을 때

`import opentelemetry`가 실패하면 `otel_enabled = False`로 두고 설치 힌트만 출력한 뒤 **span 없이 계속 실행**합니다. 관측 도구가 없다고 서비스가 멈추면 안 되기 때문입니다.

## 실행

```bash
cd 03_otel
pip install -r requirements-otel.txt
python3 main.py
```

span이 한 줄 요약으로 출력되고, 보고서에 `otel` 열(True/False)이 추가됩니다.

## 다음 단계와의 연결

harness가 남긴 구조화된 결과(입력·출력·지연·상태·span)가 **평가 파이프라인의 입력**이 됩니다. 기록이 구조화돼 있어야 평가를 자동화할 수 있습니다.

## 정리

- span = 이름 + 시각 + attributes, trace로 연결된다.
- 부모·자식 span으로 구간별 지연을 나눠 본다.
- exporter를 바꾸면 출력 대상이 바뀐다. 코드는 그대로다.
