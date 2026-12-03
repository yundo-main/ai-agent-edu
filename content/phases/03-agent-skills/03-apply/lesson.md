> system 주입 · /code-review 실습

## 학습 목표

- **로드**와 **적용**의 차이를 설명한다.
- 스킬 본문을 **system 프롬프트로 주입**해 에이전트의 출력 형식까지 바꾼다.
- `agent` 인자로 백엔드를 교체할 수 있는 구조를 이해한다.

## 로드 ≠ 적용

02에서는 스킬을 찾아 본문을 읽어 왔습니다. 하지만 아직 메모리에 있을 뿐입니다. 읽어 온 절차를 프롬프트에 **주입**해야 비로소 에이전트의 '일하는 방식'이 바뀝니다.

## 본문이 system으로

```text
system: [스킬 절차]  1. 의도 파악  2. 보안→정확성→성능  3. [심각도] 형식 출력
user:   [대상 코드]  def calc(e): return eval(e)
---
출력:   [critical] eval 사용 — 임의 코드 실행 → ast.literal_eval
```

`build_prompt`는 **본문(L2) + 리소스(L3) → system**, **대상 → user**로 역할을 나눕니다. system은 절차 선언부이고, 작업물은 아래에 둡니다.

## 교체 가능한 백엔드

`run_with_skill`은 `agent` 인자로 백엔드를 주입받습니다. 시그니처만 같으면 `deepseek_agent` 대신 `openai_agent`, `local_agent` 무엇이든 넣을 수 있습니다. **스킬은 텍스트라 모델에 종속되지 않습니다.**

## 전체 파이프라인

```text
scan_skills       →  run_with_disclosure  →  build_prompt  →  run_with_skill
스캔·검증(01)         선택·공개(02)            주입 구성(03)      실행·구조화(03)
```

`run_apply` = 01의 발견 + 02의 공개 + 03의 주입. SVG 생성과 리뷰가 모두 같은 파이프라인을 탑니다.

## 코드 구성

| 파일 | 역할 |
|---|---|
| `apply.py` (새 층) | `build_prompt`, `run_apply`, `run_review` |
| `deepseek_agent.py` (새 부품) | OpenAI 호환 `(user, system) -> str` 백엔드 |
| `samples/` | 리뷰 대상 샘플 (의도적 결함 포함) |
| `disclosure.py`, `skill_loader.py`, `skills/` | 이전 단계 vendored |

## 실행

```bash
cd 03_apply && python3 main.py    # DEEPSEEK_API_KEY 필요 (루트 .env)
```

## 확인할 결과

### ① /code-review 결과 표

| 대상 | status | 공개토큰 | naive | 첫 줄 |
|---|---|---|---|---|
| eval_calc.py | ok | 375 | 707 | [critical] eval 사용 → ast.literal_eval |
| json_loader.py | ok | 375 | 707 | [major] bare except → except ValueError |
| api_client.py | ok | 375 | 707 | [critical] 키 하드코딩 → 환경변수 |

**절차가 출력 형식까지 결정합니다.** 모든 줄이 `[심각도] 위치 — 설명 — 수정 제안` 형식이고, 심각도는 critical / major / minor입니다.

### ② infra-check 점검 보고

L3 리소스 `infra-thresholds.md`의 임계값이 적용된 결과가 나옵니다.

### ③ 검증된 산출물 — SVG

```text
[svg] 트리거: svg-diagram (공개토큰 249)
[svg] ../logs/arch-diagram.svg 저장 (1764B) · XML 검증 ok
```

스킬 적용의 끝은 '답변'이 아니라 **'검증된 산출물'** 입니다. 키가 없으면 `status=error`로 솔직하게 실패하고, 가짜 출력은 만들지 않습니다.

## 나만의 스킬 만들기

```markdown
---
name: my-skill          # 디렉터리명과 동일
description: 언제 쓰는지 + 트리거 단어
---
# 절차 (짧게 — 상세는 리소스로)
1. ...
```

체크리스트:

- [ ] name이 디렉터리명과 같은가
- [ ] description에 트리거 단어가 있는가
- [ ] 본문은 절차만 담고 있는가
- [ ] 01_spec에서 ok로 검증되는가
- [ ] 02_disclose에서 트리거되는가 — 안 되면 **description부터** 고친다

**과제:** `skills/`에 스킬 하나를 추가하고 02에서 트리거되는지 확인해 보세요.

## 정리

- 스킬 본문은 system에, 작업물은 user에 둔다.
- 스킬도 **입력**이다. 출처를 모르는 스킬은 프롬프트 인젝션 경로가 된다.
- 백엔드는 부품이고, 절차는 텍스트다.
