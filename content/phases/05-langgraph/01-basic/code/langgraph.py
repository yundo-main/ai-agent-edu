# 01_basic.py
# =============================================================================
# 01 단계: LangGraph 상태전이(State Transition) 기본 구조 실습
# =============================================================================
#
# [목표]
#   LangGraph의 뼈대가 되는 세 가지 핵심 요소를 결합하여
#   "입력 → 노드1 → 노드2 → 종료" 형태의 가장 단순한 선형 파이프라인을 만든다.
#
# [핵심 개념]
#   1. State(상태) : 그래프 전체가 공유하는 메모리 객체 (TypedDict / Pydantic 등).
#                    각 노드는 이 State를 읽고, 변경할 부분만 반환한다.
#   2. Nodes(노드) : 실제 작업을 수행하는 파이썬 함수. (state) -> 부분 업데이트 dict
#   3. Edges(엣지) : 노드 사이의 실행 순서(흐름)를 정의하는 연결선.
#                    START(진입점)와 END(종료점)는 LangGraph가 제공하는 특수 노드이다.
#
# [실행 흐름도]   (구조도: basic.svg 참고)
#
#   START ─▶ node_one ─▶ node_two ─▶ END
#              │            │
#              └─ processed_text 갱신 (덮어쓰기) ─┘
#
# [State 변화 추적]
#   시작   : {input_text: "로컬 그래프 실습", processed_text: (없음)}
#   node_one 후: processed_text = "로컬 그래프 실습 ➡️ (1차 가공 완료)"
#   node_two 후: processed_text = "... ➡️ (1차 가공 완료) ➡️ (최종 노드 컴파일)"
#
# [실행 방법]
#   pip install langgraph
#   python basic.py

from typing import TypedDict  # State 스키마를 "키: 타입" 형태로 선언하기 위한 표준 도구
from langgraph.graph import StateGraph, START, END  # 그래프 빌더 + 특수 노드(시작/종료)
import sys

# -----------------------------------------------------------------------------
# [환경 설정] 콘솔 인코딩 보정
# -----------------------------------------------------------------------------
# Windows 터미널은 기본 인코딩이 cp949 등인 경우가 많아 한글/이모지(➡️) 출력 시
# UnicodeEncodeError가 발생할 수 있다. stdout을 UTF-8로 재설정하여 이를 방지한다.
# - reconfigure()는 Python 3.7+ 의 텍스트 스트림에만 존재하므로,
#   리다이렉션 등으로 지원되지 않는 경우(AttributeError)는 조용히 무시한다.
if sys.stdout.encoding != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except AttributeError:
        pass


# =============================================================================
# [1단계] 공유 상태(State) 스키마 정의
# =============================================================================
# - 그래프의 모든 노드가 읽고 쓰는 "공용 데이터 구조"의 설계도이다.
# - TypedDict는 런타임에는 일반 dict처럼 동작하고, 타입 힌트로 키 구조만 명시한다.
# - 리듀서(reducer)를 따로 지정하지 않은 키는 "마지막에 반환된 값으로 덮어쓰기"된다.
#   (리스트 누적 등이 필요하면 Annotated[list, operator.add] 형태를 사용 → 이후 단계)
class GraphState(TypedDict):
    input_text: str       # 외부에서 입력되는 최초 문자열 (이 예제에서는 읽기 전용으로만 사용)
    processed_text: str   # 각 노드를 거치며 변형·가공되는 결과 문자열


# =============================================================================
# [2단계] 노드(Node) 함수 정의
# =============================================================================
# 노드 작성 규칙:
#   (a) 입력  : 현재 State 전체를 인자(state)로 받는다.
#   (b) 출력  : "변경할 키만" 담은 dict를 반환한다. (전체 State를 반환할 필요 없음)
#   (c) 병합  : 반환된 dict는 LangGraph가 기존 State에 자동 병합(Merge)한다.
#               반환하지 않은 키(예: input_text)는 그대로 유지된다.
#   (d) 부작용: 노드 내부에서 state를 직접 수정(mutate)하지 말고 항상 새 값을 반환할 것.
#
# 참고: 반환 타입을 GraphState로 적었지만 실제로는 부분 dict를 반환한다.
#       (엄밀히는 dict 또는 Partial 타입이 더 정확하나, 학습용으로 단순화함)
def first_node(state: GraphState) -> GraphState:
    print("\n--- [Node 1] 가동 시작 ---")
    # State에서 최초 입력값을 읽는다. (START → node_one 시점에는 input_text만 존재)
    current_input = state["input_text"]
    print(f"입력값 접수: '{current_input}'")
    # processed_text 키를 새로 채워 반환 → State에 병합되어 node_two로 전달된다.
    return {"processed_text": current_input + " ➡️ (1차 가공 완료)"}


def second_node(state: GraphState) -> GraphState:
    print("\n--- [Node 2] 가동 시작 ---")
    # node_one이 남긴 processed_text를 State에서 꺼내 읽는다.
    # → 노드끼리 직접 인자를 주고받지 않고, State를 매개로 데이터가 전달됨을 확인하는 지점.
    current_processed = state["processed_text"]
    print(f"가공 데이터 수거: '{current_processed}'")
    # 기존 값 뒤에 문구를 덧붙여 반환 → 리듀서가 없으므로 기존 값을 "덮어쓴다".
    return {"processed_text": current_processed + " ➡️ (최종 노드 컴파일)"}


def run_basic_graph():
    # =========================================================================
    # [3단계] StateGraph 인스턴스 생성
    # =========================================================================
    # - State 스키마(GraphState)를 전달하여 빈 워크플로우(그래프 빌더)를 초기화한다.
    # - 이 시점에는 노드/엣지가 하나도 없는 "설계 중" 상태이며, 실행은 불가능하다.
    workflow = StateGraph(GraphState)

    # =========================================================================
    # [4단계] 노드 등록
    # =========================================================================
    # - add_node(노드 이름, 실행 함수)
    # - 노드 이름은 그래프 내에서 유일해야 하며, 엣지 연결 시 이 이름으로 참조한다.
    #   (이름을 생략하면 함수 이름이 자동 사용된다)
    workflow.add_node("node_one", first_node)
    workflow.add_node("node_two", second_node)

    # =========================================================================
    # [5단계] 엣지(Edge) 연결 — 실행 순서 정의
    # =========================================================================
    # - START : 그래프 호출 시 가장 먼저 진입할 노드를 가리키는 특수 시작점
    # - END   : 이 지점에 도달하면 그래프 실행을 종료하는 특수 종료점
    # - add_edge(A, B) : "A 실행이 끝나면 반드시 B를 실행"하는 고정(무조건) 엣지.
    #   (조건에 따라 분기하려면 add_conditional_edges를 사용 → 이후 단계)
    workflow.add_edge(START, "node_one")       # 시작 → node_one 진입
    workflow.add_edge("node_one", "node_two")  # node_one 완료 후 갱신된 State를 node_two로 전달
    workflow.add_edge("node_two", END)         # node_two 완료 후 종료

    # =========================================================================
    # [6단계] 그래프 컴파일 (Compile)
    # =========================================================================
    # - 노드/엣지 정의를 검증(고립 노드, 누락된 진입점 등)하고
    #   실행 가능한 객체(Runnable)로 변환한다.
    # - 컴파일 이후에는 구조를 바꿀 수 없으며, invoke / stream / ainvoke 등으로 호출한다.
    # - 이후 단계에서 compile(checkpointer=...) 로 상태 저장(메모리) 기능을 붙일 수 있다.
    app = workflow.compile()

    # =========================================================================
    # [7단계] 그래프 실행 및 결과 검증
    # =========================================================================
    # - 초기 State 값을 dict로 전달한다. 스키마에 있는 키 중 일부만 줘도 된다.
    #   (processed_text는 아직 없으므로 node_one이 처음으로 채운다)
    initial_inputs = {"input_text": "로컬 그래프 실습"}
    print(f"=== [메인 그래프 실행 시작] 초기 값: {initial_inputs['input_text']} ===")

    # - invoke(): 그래프를 START부터 END까지 동기 실행하고 "최종 State"를 반환한다.
    #   (중간 과정을 단계별로 보고 싶다면 app.stream(initial_inputs)를 사용)
    result = app.invoke(initial_inputs)

    # result는 최종 State(dict)이므로 input_text, processed_text 두 키를 모두 가진다.
    print("\n=== [최종 실행 결과] ===")
    print(result["processed_text"])


# 이 파일을 직접 실행했을 때만 동작 (다른 모듈에서 import 시에는 실행되지 않음)
if __name__ == "__main__":
    run_basic_graph()
