> 프런트매터 · 검증 · 인벤토리

## 학습 목표

- `SKILL.md`의 구조(프런트매터 + 본문 + 번들 리소스)를 설명한다.
- `name` · `description` 규칙과 각 필드의 역할을 말한다.
- `scan_skills`로 스킬을 스캔·파싱·검증하고 인벤토리 보고서를 읽는다.

## SKILL.md의 해부

```text
skills/code-review/
├── SKILL.md
└── checklists/
    └── review-checklist.md      ← 번들 리소스 (L3)
```

```markdown
---
name: code-review
description: 코드를 보안·정확성 순으로 리뷰한다
---
# Code Review 절차
1. 코드를 읽고 의도 파악
2. 보안 → 정확성 → 성능 → 가독성
3. [심각도] 위치 — 설명 — 제안
상세: checklists/review-checklist.md
```

**디렉터리 + SKILL.md = 스킬의 최소 단위**입니다.

## 프런트매터 규칙

| 필드 | 규칙 | 역할 |
|---|---|---|
| `name` | 소문자 + 숫자 + 하이픈만, **디렉터리명과 일치** (`code-review` ✓ / `CodeReview` ✗ / `code_review` ✗) | 고유 식별자, `/명령어` 이름 |
| `description` | 최대 1024자, **'언제' 쓰는지**와 트리거 단어 포함 | **유일한 검색 인덱스** |

> 스킬이 존재해도 description에 없는 단어로는 **선택되지 않습니다.**

## 스캔 → 파싱 → 검증

```text
skills/ 디렉터리 스캔 → split_frontmatter (--- 분리 → meta + body) → spec_check → SkillResult
```

`scan_skills(root)` 한 번 호출이 세 단계를 모두 수행하고 `SkillResult` 리스트를 돌려줍니다.

| 필드 | 의미 |
|---|---|
| `status` | `ok` / `error` |
| `meta`, `body` | ok일 때 사용할 프런트매터·본문 |
| `error` | 실패 원인 (내부용) |

`spec_check`가 검사하는 것: 필수 필드, name 형식, name과 디렉터리명 일치, description 길이, 본문 존재.

## 코드 구성

- `skill_loader.py` (새 층, 이 과정의 뼈대) — 발견·파싱·검증 + 공통 보고서. 후속 단계가 그대로 복사해 씁니다.
- `skills/` — 실습용 스킬 4개: `code-review`, `infra-check`, `svg-diagram`, `bad-example`(검증 실패 예시)

## 실행

```bash
cd 01_spec && python3 main.py
```

## 확인할 결과 — 인벤토리 보고서

| skill | status | fields | bytes | ~tokens | res |
|---|---|---|---|---|---|
| bad-example | **error** | 0 | 184 | - | 0 |
| code-review | ok | 2 | 1774 | 215 | 1 |
| infra-check | ok | 2 | 572 | 54 | 1 |
| svg-diagram | ok | 2 | 672 | 61 | 1 |

- 유효 **3/4**. `bad-example`은 `필수 필드 없음: name, description`으로 걸러집니다.
- 검증은 배포 파이프라인의 **품질 게이트**입니다. 실패 원인은 내부용 `error` 필드에 남깁니다.
- `res` 열(번들 리소스 수)이 다음 단계의 **L3** 대상을 미리 알려 줍니다.

## 정리

- 프런트매터 `name` + `description` = **언제**, 본문 = **어떻게**, 리소스 = **L3**
- description은 유일한 검색 인덱스다.
- `spec_check`가 스킬의 품질 게이트다.
