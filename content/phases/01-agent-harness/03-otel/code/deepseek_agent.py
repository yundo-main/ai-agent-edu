"""[공용] 실제 DeepSeek API를 호출하는 agent (표준 라이브러리만 사용). 모든 단계가 vendored 사본으로 가져간다.
역할: 부품 — 직접 실행 없이 import되어 쓰인다. (str) -> str 시그니처가 계약
의존: 없음 — 각 단계에 vendored되는 최하위 부품

설정은 환경변수로 참조한다. 프로젝트 루트의 .env 파일이 있으면 자동으로 읽으며,
이미 설정된 환경변수가 있으면 그 값이 우선한다. (.env는 git·배포에서 제외)

환경변수:
  DEEPSEEK_API_KEY   (필수) API 키. 코드나 저장소에 직접 적지 않는다.
  DEEPSEEK_MODEL     (선택) 기본값 deepseek-chat
  DEEPSEEK_BASE_URL  (선택) 기본값 https://api.deepseek.com

사용: agent_harness.run_agent(text, deepseek_agent)

harness 관점에서 이 함수는 "교체 가능한 부품"이다.
(str) -> str 시그니처만 맞추면 Ollama·Claude 등 다른 백엔드로 바꿔 끼울 수 있다.
"""
import json
import os
import urllib.error
import urllib.request
from pathlib import Path

DEFAULT_BASE_URL = "https://api.deepseek.com"
DEFAULT_MODEL = "deepseek-chat"
SYSTEM_PROMPT = "너는 간결하게 한국어로 답하는 어시스턴트다."
TIMEOUT_SEC = 30  # 네트워크·API 지연으로 실행이 무한 대기하지 않게 하는 상한


def load_dotenv() -> None:
    """프로젝트 루트(.env)의 KEY=VALUE를 환경변수에 채운다. 기존 환경변수는 덮어쓰지 않는다."""
    # .env 위치는 "실행 폴더"가 아니라 이 파일 기준 프로젝트 루트 —
    # 어느 디렉터리에서 실행해도 같은 .env를 읽는다
    path = Path(__file__).resolve().parent.parent / ".env"
    if not path.is_file():
        return  # 셸 환경변수만으로도 동작하므로 .env 부재는 오류가 아니다
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue  # 빈 줄·주석·KEY=VALUE 형식이 아닌 줄은 건너뛴다
        key, _, value = line.partition("=")
        # setdefault: 이미 export된 환경변수가 .env보다 우선한다 (셸이 최종 결정권)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def deepseek_agent(input_text: str) -> str:
    """input_text를 DeepSeek chat/completions에 보내고 응답 텍스트를 반환한다.

    Raises:
        RuntimeError: 키 미설정·HTTP 오류·연결 실패·응답 형식 이상.
            어떤 원인이든 RuntimeError로 통일해 호출자(harness)가 한 곳에서 잡는다.
    """
    load_dotenv()
    api_key = os.getenv("DEEPSEEK_API_KEY")
    if not api_key:
        # 네트워크 호출 전에 먼저 실패 — 가장 흔한 설정 오류를 명확한 메시지로 알린다
        raise RuntimeError("DEEPSEEK_API_KEY 환경변수가 설정되지 않았습니다")

    base_url = os.getenv("DEEPSEEK_BASE_URL", DEFAULT_BASE_URL).rstrip("/")
    payload = {
        "model": os.getenv("DEEPSEEK_MODEL", DEFAULT_MODEL),
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": input_text},
        ],
        "stream": False,  # 스트리밍은 파싱이 복잡 — 실습용으로 전체 응답을 한 번에 받는다
    }
    req = urllib.request.Request(
        f"{base_url}/chat/completions",  # OpenAI 호환 엔드포인트 형식
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT_SEC) as resp:
            body = json.load(resp)
    except urllib.error.HTTPError as e:
        # 키가 오류 메시지에 섞이지 않도록 상태 코드만 남긴다
        # from None: 예외 체인을 끊어 응답 본문(키·내부 정보 힌트 가능)이 traceback에 남지 않게 한다
        raise RuntimeError(f"DeepSeek API HTTP {e.code}: {e.reason}") from None
    except urllib.error.URLError as e:
        # DNS 실패·타임아웃·연결 거부 등 HTTP 응답조차 못 받은 네트워크 단계 오류
        raise RuntimeError(f"DeepSeek API 연결 실패: {e.reason}") from None

    try:
        return body["choices"][0]["message"]["content"].strip()
    except (KeyError, IndexError, TypeError):
        # API 스키마 변경·비정상 응답. 원본 body를 그대로 노출하지 않고 메시지만 남긴다
        raise RuntimeError("DeepSeek API 응답 형식이 예상과 다릅니다") from None
