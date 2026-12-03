> 라우팅 · 문서 판정 · 재검색 · fallback

## 학습 목표

- 질문 유형에 따라 경로를 나누는 **라우터**를 구조화 출력으로 만든다.
- 검색 결과를 **문서별로 판정**하고, 관련 문서가 없으면 질문을 바꿔 **재검색**한다.
- 재시도 **상한**과 **fallback**으로 무한 루프와 지어낸 답을 막는다.

## 흐름

```text
START → router (질문 유형 분류, 구조화 출력)
          ├ chat → general_chat (검색 없이 답변) → END
          └ rag  → rewrite_query → retrieve (top-3 + 거리 점수) → grade_documents (문서별 관련성)
                       ↑                                              ├ 있음 → generate (근거 문서만 + 출처) → END
                       └──── 없음 + 재시도 여유 ──────────────────────┤
                                                                      └ 없음 + 한도 초과 → fallback ("정보 없음", 매장 문의 유도) → END
```

경로 기준은 "질문 주제"가 아니라 **"검색된 문서에 답이 있는가"** 입니다.

## 핵심 구성

| 요소 | 구현 |
|---|---|
| 벡터 DB | `FAISS.from_texts` 인메모리 (metadata에 출처 저장) |
| 임베딩 | `GoogleGenerativeAIEmbeddings("models/gemini-embedding-001")` |
| LLM | `gemini-2.5-flash` (타임아웃·재시도 설정) |
| 라우터 | Pydantic `Route` 구조화 출력 → `rag` / `chat` |
| 문서 판정 | Pydantic `Grade` 구조화 출력 → 문서마다 관련/무관 |
| 검색 | `similarity_search_with_score(query, k=TOP_K)` |
| 분기 | `add_conditional_edges` 2곳 (router 뒤, grade 뒤) |
| 재시도 상한 | `MAX_RETRIES = 2` — 첫 검색 포함 **최대 3번** 검색 |

## 재검색 루프와 상한

```python
# grade_documents 이후
if 관련 문서 있음:            → "generate"
elif state["attempts"] <= MAX_RETRIES: → "rewrite"   # 질문을 바꿔 다시 검색
else:                         → "fallback"
```

상한이 없으면 문서에 없는 질문에서 **영원히 재검색**합니다. Harness 과정의 `max_iterations`와 같은 안전장치입니다.

## 실행

```bash
pip install faiss-cpu langchain-community langchain-google-genai
python 05_agentic_rag/agentic_rag.py      # .env에 GOOGLE_API_KEY 필요
```

## 확인할 결과 — 질문셋 평가

질문 6개 × 기대 경로(`rag` / `chat` / `fallback`)로 측정했을 때 **6/6 일치**했습니다. 질문 수가 적으므로 정확도를 보장하는 수치는 아닙니다.

## 알아 둘 점

- router와 grade도 **LLM의 판단**이라 결과가 100% 확정적이지는 않습니다.
- **비용**: 문서를 못 찾는 질문은 재검색 때문에 호출이 크게 늘어납니다. 예를 들어 "배달도 되나요?"는 재작성 3회 + 판정 9회가 들어갑니다.
- 이 구조는 데모 규모(문서 4건)에 비해 큽니다. 실무로 확장할 때의 방향을 보여 주는 구성입니다.

## 확장 과제

체크포인터 메모리 · 영속 벡터 DB · 트레이싱·모니터링 · 답변 근거성 검증 · router·grade용 경량 모델 분리
