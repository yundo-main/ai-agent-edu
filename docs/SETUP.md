# 개발 환경 설정

## 요약

```bash
cd "<agent-engineering 경로>/ai-agent-edu"
npm install
bash scripts/setup-dev.sh     # npm install 뒤에 매번 (컴퓨터마다)
npm run dev                   # http://localhost:3000
```

## 왜 setup-dev.sh 가 필요한가

이 프로젝트는 Google Drive 동기화 폴더 안에 있다. Google Drive 데스크톱 앱은 하위 폴더를
골라서 동기화에서 뺄 수 없어서, 그대로 `npm install` 하면 아래가 전부 Drive로 올라간다.

| 폴더 | 파일 수 | 용량 | 특징 |
|---|---|---|---|
| `node_modules/` | 약 9,200개 | 약 366MB | 설치할 때마다 바뀜 |
| `.next/` | 수백~수천 개 | 수십~수백MB | 저장할 때마다 바뀜 |

`setup-dev.sh`는 두 폴더를 Drive 밖(`~/.dev-cache/ai-agent-edu/`)에 만들고,
프로젝트 안에는 그 폴더를 가리키는 심볼릭 링크만 남긴다. Drive에는 링크(수 바이트)만 올라간다.

```
~/.dev-cache/ai-agent-edu/        # Drive 밖 (동기화 안 됨)
├── node_modules/
└── .next/

agent-engineering/ai-agent-edu/   # Drive 안 (동기화 됨)
├── node_modules -> ~/.dev-cache/ai-agent-edu/node_modules
├── .next        -> ~/.dev-cache/ai-agent-edu/.next
└── src/ content/ docs/ ...       # 소스만 동기화
```

## 주의

- **`npm install`·`npm ci` 뒤에** 실행한다. npm이 `node_modules` 링크를 지우고 Drive 안에 진짜 폴더를 새로 만들기 때문이다. 스크립트가 그 폴더를 캐시로 옮기고 다시 링크한다.
- 링크 없이 빌드하면 `.next`(캐시)에서 `react/jsx-runtime`을 못 찾는 오류가 난다. 이때도 스크립트를 다시 실행하면 된다.
- **다른 컴퓨터**에서는 Drive로 받은 링크가 깨져 있다. 그 컴퓨터에서 `setup-dev.sh`를 다시 실행한다.
- 캐시 위치를 바꾸려면: `DEV_CACHE_DIR=/원하는/경로 bash scripts/setup-dev.sh`
- 링크를 다른 곳에서 만들면 안 된다. 링크는 맥의 절대 경로를 가리키므로 반드시 그 맥에서 만든다.

## 자주 쓰는 명령

| 명령 | 설명 |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm run build` | 프로덕션 빌드 |
| `npm run typecheck` | 타입 검사 |
| `npm run check-content` | 콘텐츠 폴더·퀴즈 형식 검사 |
| `npm run import-course -- <과정 폴더> <페이즈 id> "<제목>"` | 기존 강의 과정 가져오기 ([CONTENT.md](CONTENT.md)) |
| `npm run new-lesson -- <페이즈 id> <레슨 id> "<제목>"` | 빈 레슨 만들기 |

## 로그인 (선택)

`.env.local`에 Supabase 값을 넣으면 로그인이 켜진다. 없으면 진도는 브라우저에만 저장된다. → [AUTH.md](AUTH.md)

## Git

- 원격: `https://github.com/yundo-main/ai-agent-edu.git` (현재 비어 있음, 아직 푸시하지 않음)
- `node_modules`, `.next`, `.env*`는 `.gitignore`로 제외되어 있다.
