#!/usr/bin/env node
// 기존 강의 과정 폴더를 플랫폼 콘텐츠(페이즈)로 가져온다. 원본은 읽기만 한다.
// 사용법: npm run import-course -- <과정 폴더> <페이즈 id> "<페이즈 제목>" [--force-lesson]
// 예:     npm run import-course -- ../agent-harness 01-agent-harness "Harness Engineering"
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const forceLesson = args.includes("--force-lesson");
const [srcArg, phaseId, phaseTitle] = args.filter((a) => !a.startsWith("--"));
if (!srcArg || !phaseId || !phaseTitle) {
  console.error('사용법: npm run import-course -- <과정 폴더> <페이즈 id> "<제목>" [--force-lesson]');
  process.exit(1);
}
if (!/^\d{2}-[a-z0-9-]+$/.test(phaseId)) {
  console.error("페이즈 id는 'NN-영문-소문자' 형식 (예: 01-agent-harness)");
  process.exit(1);
}

const SRC = path.resolve(srcArg);
const ROOT = path.join(process.cwd(), "content");
const PHASE_DIR = path.join(ROOT, "phases", phaseId);
const STEP_RE = /^(\d{2})_([A-Za-z0-9_]+)$/;
const CODE_RE = /\.(py|txt|sql|toml|json|ya?ml|md|js|jsx|ts|tsx|css|html)$/i;
// 절대 복사하지 않는 것: API 키, 강사용, 실행 기록, 가상환경, 빌드 결과
const SKIP_DIR = new Set(["slides", "node_modules", "dist", "build", "__pycache__", ".venv", "venv", "logs", "instructor", ".git", ".vscode", ".idea"]);
const SKIP_FILE = /^(\.env.*|\.DS_Store|package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$/;
const MAX_BYTES = 100_000;

const readIf = (p) => (fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "");
const unescape = (s) =>
  s.replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

// ── 과정 메타데이터 ────────────────────────────────────────────
const indexHtml = readIf(path.join(SRC, "index.html"));
const readme = readIf(path.join(SRC, "readme.md")) || readIf(path.join(SRC, "README.md"));

/** index.html 의 <summary> → { "01": { title, subtitle } }  (과정마다 마크업이 달라 넓게 파싱) */
function indexTitles() {
  const out = {};
  for (const m of indexHtml.matchAll(/<summary>([\s\S]*?)<\/summary>/g)) {
    let inner = m[1].replace(/<button[\s\S]*?<\/button>/g, "").replace(/<span class="count"[^>]*>[\s\S]*?<\/span>/g, "");
    const sub = inner.match(/<(small|span class="hint")[^>]*>([\s\S]*?)<\/(small|span)>/);
    if (sub) inner = inner.replace(sub[0], "");
    const text = unescape(inner);
    const nn = text.match(/^(\d{2})\b/)?.[1];
    if (!nn) continue;
    const title = text.replace(/^\d{2}\s*·?\s*/, "").trim();
    out[nn] = { title, subtitle: sub ? unescape(sub[2]) : undefined };
  }
  return out;
}

/** readme 표 → { "01_basic": { what, run } }
 *  형식 A: | 1 | `01_basic/` | `main.py` | 내용 | `실행` |
 *  형식 B: | 01 | [01_basic](01_basic/) | 내용 | */
function readmeRows() {
  const out = {};
  for (const line of readme.split("\n")) {
    let m = line.match(/^\|\s*\d+\s*\|\s*`(\d{2}_[^/`]+)\/?`[^|]*\|[^|]*\|\s*([^|]+?)\s*\|\s*`([^`]+)`\s*\|/);
    if (m) { out[m[1]] = { what: m[2].trim(), run: m[3].trim() }; continue; }
    m = line.match(/^\|\s*\d+\s*\|\s*\[(\d{2}_[^\]]+)\]\([^)]*\)\s*\|\s*([^|]+?)\s*\|/);
    if (m) out[m[1]] = { what: m[2].trim() };
  }
  return out;
}

/** 과정 README 의 "### 01. 제목" 절 → { "01": { title, body } } */
function readmeSections() {
  const out = {};
  const parts = readme.split(/^###\s+/m).slice(1);
  for (const p of parts) {
    const m = p.match(/^(\d{2})\.\s*(.+)\n([\s\S]*)$/);
    if (!m) continue;
    const body = m[3].split(/^##\s/m)[0] // 다음 상위 절에서 끊기
      .split("\n").filter((l) => !/^!\[[^\]]*\]\([^)]*\)\s*$/.test(l.trim())).join("\n").trim(); // 이미지 줄은 슬라이드 탭이 대신
    out[m[1]] = { title: m[2].trim(), body };
  }
  return out;
}

/** 파일 맨 위 # 주석 블록: "# 01단계: 제목" 형식이면 { title, body } */
function headerComment(file) {
  const lines = [];
  for (const l of readIf(file).split("\n")) { if (!l.startsWith("#")) break; lines.push(l.replace(/^#\s?/, "")); }
  const i = lines.findIndex((l) => /^\d{2}\s*단계\s*:/.test(l));
  if (i < 0) return {};
  const body = lines.slice(i + 1).join("\n").replace(/^[-=\s]+$/gm, "").trim();
  return { title: lines[i].replace(/^\d{2}\s*단계\s*:\s*/, "").trim(), body };
}

/** 슬라이드 SVG 안의 "$ 명령" 줄 (예: $ streamlit run gui_app.py) */
function svgCommand(paths) {
  for (const f of paths) {
    const cmd = svgTexts(f).find((t) => t.startsWith("$ "));
    if (cmd) return cmd.slice(2).trim();
  }
  return undefined;
}

// README가 "python 02_agent/agent.py" 처럼 과정 루트에서 실행하는 방식이면 그 형식을 따른다
const ROOT_STYLE = /python3?\s+\d{2}_\w+\/\w+\.py/.test(readme);

function docstring(file) {
  const m = readIf(file).match(/^\s*(?:"""|''')([\s\S]*?)(?:"""|''')/);
  return m ? m[1].trim() : "";
}

// ── review 슬라이드 → 생각해보기 ────────────────────────────────
function svgTexts(file) {
  return [...readIf(file).matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((m) => unescape(m[1])).filter(Boolean);
}

function splitByLabel(tokens, labelRe) {
  const groups = [];
  let cur = null;
  for (const t of tokens) {
    if (labelRe.test(t)) { cur = { label: t, lines: [] }; groups.push(cur); }
    else if (cur) cur.lines.push(t);
  }
  const last = groups.at(-1); // 꼬리의 바닥글(“과정 · NN · 제목”)과 쪽 번호 제거
  if (last) last.lines = last.lines.filter((l) => !/^\d{1,2}$/.test(l) && !/\s·\s.*\s·\s/.test(l));
  return groups;
}

function reflectQuiz(slidePaths) {
  const qf = slidePaths.find((f) => /review-questions/.test(f));
  const af = slidePaths.find((f) => /review-answers/.test(f));
  if (!qf) return [];
  const qt = svgTexts(qf);
  const at = af ? svgTexts(af) : [];
  // 라벨 형식: Q1/A1/도전 (harness·skills) 또는 1/2 (mcp)
  const numeric = !qt.some((t) => /^Q\d+$/.test(t));
  const qs = splitByLabel(qt, numeric ? /^(\d|도전)$/ : /^(Q\d+|도전)$/);
  const as = splitByLabel(at, numeric ? /^(\d|도전)$/ : /^(A\d+|도전)$/);
  return qs.map((q) => {
    const a = as.find((x) => x.label === (numeric ? q.label : q.label.replace(/^Q/, "A")));
    const body = q.lines.filter((l) => !l.startsWith("힌트"));
    const end = body.slice(0, 4).findIndex((l) => /\?$/.test(l)); // 여러 줄 질문은 '?'까지 잇는다
    const question = (end >= 0 ? body.slice(0, end + 1) : body.slice(0, 1)).join(" ");
    const hint = q.lines.find((l) => l.startsWith("힌트"));
    let answer = a ? a.lines : [];
    answer = answer.filter((l) => l !== question && !(question.startsWith(l) && l.length > 8)); // 정답 슬라이드가 질문을 반복하는 경우
    return { type: "reflect", label: numeric && /^\d$/.test(q.label) ? `Q${q.label}` : q.label, question, hint: hint ? hint.replace(/^힌트\s*:\s*/, "") : undefined, answer };
  }).filter((q) => q.question);
}

// ── 파일 수집 ──────────────────────────────────────────────────
function walk(dir, rel = "") {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) { if (!SKIP_DIR.has(e.name) && !e.name.startsWith(".")) out.push(...walk(path.join(dir, e.name), r)); }
    else if (e.isFile() && !SKIP_FILE.test(e.name) && CODE_RE.test(e.name) && fs.statSync(path.join(dir, e.name)).size <= MAX_BYTES) out.push(r);
  }
  return out;
}

const depth = (f) => f.split("/").length;

/** 삭제가 막힌 환경에서도 멈추지 않도록: 지우지 못하면 경고만 남긴다 */
function tryRm(p) {
  try { fs.rmSync(p, { recursive: true, force: true }); return true; }
  catch (e) { console.warn(`  ! 지우지 못함 (직접 정리 필요): ${path.relative(process.cwd(), p)} — ${e.code}`); return false; }
}

/** dest 폴더를 keep 목록(상대 경로)만 남기도록 정리. 덮어쓰기는 호출하는 쪽에서 */
function prune(dest, keep) {
  if (!fs.existsSync(dest)) return;
  const want = new Set(keep);
  const walkAll = (d, rel = "") => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const r = rel ? `${rel}/${e.name}` : e.name;
    return e.isDirectory() ? walkAll(path.join(d, e.name), r) : [r];
  });
  for (const f of walkAll(dest)) if (!want.has(f)) tryRm(path.join(dest, f));
}

// ── 단계별 변환 ────────────────────────────────────────────────
const titles = indexTitles();
const rows = readmeRows();
const sections = readmeSections();
const steps = fs.readdirSync(SRC).filter((d) => STEP_RE.test(d) && fs.statSync(path.join(SRC, d)).isDirectory()).sort();
if (steps.length === 0) {
  console.error(`단계 폴더(NN_이름)를 찾지 못했어요: ${SRC}`);
  process.exit(1);
}

const seen = {}; // 상대 경로 → [{ step, content }]  (vendored 판별용)
const lessons = [];
fs.mkdirSync(PHASE_DIR, { recursive: true });

for (const step of steps) {
  const stepDir = path.join(SRC, step);
  const nn = step.slice(0, 2);
  const lessonId = step.replace(/_/g, "-").toLowerCase();
  const out = path.join(PHASE_DIR, lessonId);

  // 슬라이드: slides/*.svg, 없으면 단계 폴더 바로 아래 *.svg
  const slideDir = fs.existsSync(path.join(stepDir, "slides")) ? path.join(stepDir, "slides") : stepDir;
  const slides = fs.readdirSync(slideDir).filter((f) => /\.svg$/i.test(f) && fs.statSync(path.join(slideDir, f)).isFile()).sort();

  // 단계 readme (있으면 본문으로)
  const stepReadmeName = fs.readdirSync(stepDir).find((f) => /^readme\.md$/i.test(f));
  const stepReadme = stepReadmeName ? readIf(path.join(stepDir, stepReadmeName)) : "";

  // 코드: 단계 폴더 아래 전체 (readme 제외)
  const codeFiles = walk(stepDir).filter((f) => f !== stepReadmeName).sort((a, b) => depth(a) - depth(b) || a.localeCompare(b));

  if (!slides.length && !codeFiles.length && !stepReadme) {
    console.log(`  ${step} → (비어 있음, 건너뜀)`);
    continue;
  }
  fs.mkdirSync(out, { recursive: true });

  prune(path.join(out, "slides"), slides);
  if (slides.length) {
    fs.mkdirSync(path.join(out, "slides"), { recursive: true });
    for (const f of slides) fs.writeFileSync(path.join(out, "slides", f), fs.readFileSync(path.join(slideDir, f)));
  }

  prune(path.join(out, "code"), codeFiles);
  const topPy = codeFiles.filter((f) => depth(f) === 1 && f.endsWith(".py"));
  const mainName = codeFiles.includes("main.py") ? "main.py"
    : topPy.find((f) => /(^|_)main\.py$/.test(f)) ?? (topPy.length === 1 ? topPy[0] : undefined);
  const files = [];
  for (const f of codeFiles) {
    // 원본 코드에 하드코딩된 키는 플레이스홀더로 바꿔 복사한다 (교육용 가짜 값은 그대로)
    const content = fs.readFileSync(path.join(stepDir, f), "utf8").replace(
      /^([^#\n]*\b([A-Z_]*(?:API_KEY|SECRET|TOKEN))\s*=\s*)(["'])(?!YOUR_)([^"'\s]{16,})\3/gm,
      (m, pre, name, q, val) => (/demo|fake|not-a-real|example/i.test(val) ? m : `${pre}${q}YOUR_${name}${q}`),
    );
    fs.mkdirSync(path.dirname(path.join(out, "code", f)), { recursive: true });
    fs.writeFileSync(path.join(out, "code", f), content);
    const prev = (seen[f] ?? []).find((x) => x.content === content); // 처음 등장한 단계 = 원본
    const role = f === mainName ? "main" : prev ? "vendored" : "new";
    files.push(role === "vendored" ? { name: f, role, from: prev.step } : { name: f, role });
    (seen[f] ??= []).push({ step, content });
  }
  const order = { main: 0, new: 1, vendored: 2 };
  files.sort((a, b) => order[a.role] - order[b.role] || depth(a.name) - depth(b.name) || a.name.localeCompare(b.name));

  // 제목·부제
  const doc = mainName ? docstring(path.join(stepDir, mainName)) : "";
  const fromDoc = doc.split("\n")[0].match(/\]\s*(.+?)\s+—/)?.[1];
  const fromStepReadme = stepReadme.match(/^#\s+(?:\d{2}_\w+\s*—\s*)?(.+)$/m)?.[1];
  const t = titles[nn] ?? {};
  const sec = sections[nn];
  const header = [mainName, ...topPy].filter(Boolean).map((f) => headerComment(path.join(stepDir, f))).find((h) => h.title) ?? {};
  const title = t.title || sec?.title || fromDoc || fromStepReadme || header.title || step.replace(/^\d{2}_/, "").replace(/_/g, " ");
  const row = rows[step];
  const cmd = svgCommand(slides.map((f) => path.join(slideDir, f)));
  const run = row?.run
    || (cmd ? `cd ${step} && ${cmd}` : undefined)
    || (mainName ? (ROOT_STYLE ? `python ${step}/${mainName}` : `cd ${step} && python3 ${mainName}`) : undefined);
  // 직접 고친 부제·실행 명령·진입점 지정은 보호한다 (--force-lesson이면 원본 기준으로 다시 만든다)
  const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };
  const prevMeta = forceLesson ? null : readJson(path.join(out, "meta.json"));
  const prevMain = prevMeta?.files?.find((f) => f.role === "main")?.name;
  if (prevMain && files.some((f) => f.name === prevMain)) {
    for (const f of files) {
      if (f.name === prevMain) { f.role = "main"; delete f.from; }
      else if (f.role === "main") f.role = "new";
    }
    files.sort((a, b) => order[a.role] - order[b.role] || depth(a.name) - depth(b.name) || a.name.localeCompare(b.name));
  }
  const meta = { source: `${path.basename(SRC)}/${step}`, subtitle: prevMeta?.subtitle || t.subtitle || undefined, run: prevMeta?.run || run, files };
  fs.writeFileSync(path.join(out, "meta.json"), JSON.stringify(meta, null, 2) + "\n");

  // 생각해보기는 원본 슬라이드 기준으로 다시 만들고, 직접 쓴 객관식(choice)은 그대로 둔다
  const quiz = reflectQuiz(slides.map((f) => path.join(slideDir, f)));
  const kept = (readJson(path.join(out, "quiz.json"))?.questions ?? []).filter((q) => q.type !== "reflect");
  const questions = [...kept, ...quiz];
  if (questions.length) fs.writeFileSync(path.join(out, "quiz.json"), JSON.stringify({ questions }, null, 2) + "\n");
  else if (fs.existsSync(path.join(out, "quiz.json"))) tryRm(path.join(out, "quiz.json"));

  // 본문: 단계 readme > 과정 README 절 > 자동 생성. 이미 있으면 보호
  const lessonMd = path.join(out, "lesson.md");
  if (!fs.existsSync(lessonMd) || forceLesson) {
    const md = [];
    if (t.subtitle) md.push(`> ${t.subtitle}`, "");
    if (stepReadme) {
      md.push(stepReadme.replace(/^#\s+.*\n/, "").trim(), ""); // 첫 제목줄은 레슨 제목이 대신
    } else {
      if (sec?.body) md.push(sec.body, "");
      else if (row?.what) md.push("## 이 단계에서 하는 일", "", row.what, "");
      else if (header.body) md.push(header.body, "");
      if (files.length) {
        md.push("## 코드 구성", "");
        const label = { main: "진입점", new: "새 층", vendored: "vendored" };
        for (const f of files.filter((x) => depth(x.name) === 1)) md.push(`- \`${f.name}\` — ${label[f.role]}${f.from ? ` (← ${f.from})` : ""}`);
        const nested = [...new Set(files.filter((x) => depth(x.name) > 1).map((x) => x.name.split("/")[0]))];
        for (const d of nested) md.push(`- \`${d}/\` — 하위 폴더 (${files.filter((x) => x.name.startsWith(d + "/")).length}개 파일)`);
        md.push("");
      }
      if (doc) {
        const body = doc.split("\n").slice(1).join("\n").replace(/^\s*실행:[\s\S]*$/m, "").trim();
        if (body) md.push(`## ${mainName} 설명`, "", "```text", body, "```", "");
      }
      if (run) md.push("## 실행", "", "```bash", run, "```", "");
      if (!files.length && slides.length) md.push("슬라이드 탭에서 내용을 확인하세요.", "");
    }
    fs.writeFileSync(lessonMd, md.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n");
  }

  lessons.push({ id: lessonId, title });
  console.log(`  ${step} → ${lessonId}  슬라이드 ${slides.length} · 코드 ${files.length} · 생각해보기 ${quiz.length}${stepReadme ? " · readme 본문" : sec ? " · README 절" : ""}`);
}

// ── curriculum.json 갱신 ──────────────────────────────────────
const cfile = path.join(ROOT, "curriculum.json");
const c = JSON.parse(fs.readFileSync(cfile, "utf8"));
const old = c.phases.find((p) => p.id === phaseId);
const phase = { id: phaseId, title: phaseTitle, desc: old?.desc ?? "", source: path.basename(SRC), lessons };
if (old) c.phases[c.phases.indexOf(old)] = phase;
else c.phases.push(phase);
c.phases.sort((a, b) => a.id.localeCompare(b.id));
fs.writeFileSync(cfile, JSON.stringify(c, null, 2) + "\n");

console.log(`✓ ${path.basename(SRC)} → content/phases/${phaseId} (레슨 ${lessons.length}개)`);
