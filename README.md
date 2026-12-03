# ai-agent-edu

직접 만들면서 배우는 학습 플랫폼입니다.

## 실행

```bash
npm install
bash scripts/setup-dev.sh   # 설치할 때마다 그 뒤에: node_modules·.next를 Drive 밖으로 (docs/SETUP.md)
npm run dev                 # http://localhost:3000
```

## 문서

- [docs/SETUP.md](docs/SETUP.md) — 개발 환경 (Google Drive 안에서 개발하기)
- [docs/CONTENT.md](docs/CONTENT.md) — 콘텐츠 구조, 기존 강의 과정 가져오기
- [docs/AUTH.md](docs/AUTH.md) — 로그인(GitHub·이메일)과 진도 저장, Supabase 설정

## 콘텐츠 작성

```
content/
├── curriculum.json                  # 페이즈·레슨 목록과 순서
└── phases/<NN-phase>/<NN-lesson>/
    ├── lesson.md                    # 있으면 공개, 없으면 준비중
    ├── meta.json                    # 선택: 출처·실행 명령·코드 역할
    ├── slides/*.svg                 # 선택
    ├── quiz.json                    # 선택
    └── code/*.py                    # 선택
```

```bash
npm run import-course -- ../agent-harness 01-agent-harness "Harness Engineering"
npm run new-lesson -- 01-agent-harness 06-my-lesson "새 레슨" 30
npm run check-content
```

## 진행 단계

- [x] 1단계: 뼈대, 디자인 토큰, 홈, 레슨 뷰어, 퀴즈
- [x] 1.5단계: 기존 과정 가져오기 (agent-harness), 슬라이드 뷰어, 생각해보기
- [x] 2단계: 나머지 과정 가져오기 (agent-mcp, agent-skills, langchain, langgraph) — 5개 과정 · 29개 레슨
- [x] 3단계: 로그인(GitHub·이메일 매직링크), 진도 저장(브라우저 + Supabase), 대시보드
- [x] 4단계: 콘텐츠 채우기 — 29개 레슨 본문(학습 목표·개념·코드 흐름·실행·결과), 전 레슨 객관식 퀴즈, 과정 소개·예상 시간
- [ ] 5단계: AI 튜터

배포: Vercel — `docs/DEPLOY.md` · DB 구조: `docs/DB.md`
