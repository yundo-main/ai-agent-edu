#!/usr/bin/env node
// curriculum.json 과 content/phases 폴더가 서로 맞는지, quiz.json 형식이 맞는지 검사
import fs from "node:fs";
import path from "node:path";

const root = path.join(process.cwd(), "content");
const c = JSON.parse(fs.readFileSync(path.join(root, "curriculum.json"), "utf8"));
const errors = [];
let live = 0;

for (const p of c.phases) {
  for (const l of p.lessons) {
    const dir = path.join(root, "phases", p.id, l.id);
    if (!fs.existsSync(path.join(dir, "lesson.md"))) continue;
    live++;
    const qf = path.join(dir, "quiz.json");
    if (!fs.existsSync(qf)) continue;
    let q;
    try { q = JSON.parse(fs.readFileSync(qf, "utf8")); } catch (e) { errors.push(`${p.id}/${l.id}/quiz.json: JSON 오류`); continue; }
    (q.questions ?? []).forEach((x, i) => {
      const at = `${p.id}/${l.id} 문항 ${i + 1}`;
      if (x.type === "reflect") {
        if (!x.question) errors.push(`${at}: question 필요`);
        if (!Array.isArray(x.answer)) errors.push(`${at}: answer는 배열`);
        return;
      }
      if (!["pre", "check", "post"].includes(x.stage)) errors.push(`${at}: stage는 pre|check|post`);
      if (!Array.isArray(x.options) || x.options.length < 2) errors.push(`${at}: 보기가 2개 이상 필요`);
      if (!(x.answer >= 0 && x.answer < (x.options?.length ?? 0))) errors.push(`${at}: answer 범위 오류`);
    });
  }
}

// 커리큘럼에 없는 폴더
const phasesDir = path.join(root, "phases");
if (fs.existsSync(phasesDir)) {
  for (const pd of fs.readdirSync(phasesDir)) {
    const p = c.phases.find((x) => x.id === pd);
    if (!p) { errors.push(`curriculum.json에 없는 페이즈 폴더: ${pd}`); continue; }
    for (const ld of fs.readdirSync(path.join(phasesDir, pd))) {
      if (!p.lessons.some((l) => l.id === ld)) errors.push(`curriculum.json에 없는 레슨 폴더: ${pd}/${ld}`);
    }
  }
}

// 비밀 파일이 콘텐츠에 섞이지 않았는지 (API 키 유출 방지)
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
for (const f of walk(root)) {
  if (/(^|\/)\.env(\.|$)|\/instructor\//.test(f)) errors.push(`포함되면 안 되는 파일: ${path.relative(root, f)}`);
  // 코드에 하드코딩된 키 (값은 출력하지 않는다). 플레이스홀더 YOUR_… 와 빈 값은 허용
  if (/\.(py|js|ts|mjs|json|md|txt|toml|ya?ml)$/.test(f)) {
    // 교육용 가짜 값(demo · fake · not-a-real · example)은 검사에서 뺀다
    const text = fs.readFileSync(f, "utf8").replace(/["'][^"'\n]*(demo|fake|not-a-real|example)[^"'\n]*["']/gi, '""');
    const hit =
      /\b(sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,})/.test(text) ||
      /^[^#\n]*[A-Z_]*(API_KEY|SECRET|TOKEN)\s*=\s*["'](?!YOUR_|<|\.\.\.)[^"'\s]{16,}["']/m.test(text);
    if (hit) errors.push(`하드코딩된 키로 보이는 값: ${path.relative(root, f)}`);
  }
}

console.log(`페이즈 ${c.phases.length}개 · 공개 레슨 ${live}개`);
if (errors.length) {
  errors.forEach((e) => console.error("✗ " + e));
  process.exit(1);
}
console.log("✓ 콘텐츠 검사 통과");
