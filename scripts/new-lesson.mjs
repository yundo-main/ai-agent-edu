#!/usr/bin/env node
// 사용법: npm run new-lesson -- <phase-id> <lesson-id> "<레슨 제목>" [분]
// 예:     npm run new-lesson -- 01-getting-started 02-adding-tools "도구 붙이기" 40
import fs from "node:fs";
import path from "node:path";

const [phaseId, lessonId, title, minutes = "30"] = process.argv.slice(2);
if (!phaseId || !lessonId || !title) {
  console.error('사용법: npm run new-lesson -- <phase-id> <lesson-id> "<제목>" [분]');
  process.exit(1);
}
const idRe = /^\d{2}-[a-z0-9-]+$/;
if (!idRe.test(phaseId) || !idRe.test(lessonId)) {
  console.error("id는 'NN-영문-소문자' 형식이어야 해요 (예: 01-getting-started)");
  process.exit(1);
}

const root = path.join(process.cwd(), "content");
const dir = path.join(root, "phases", phaseId, lessonId);
if (fs.existsSync(dir)) {
  console.error(`이미 있어요: ${dir}`);
  process.exit(1);
}

// 1) 폴더와 파일 (lesson.md는 만들지 않음: 내용을 쓰면 그때 공개)
fs.mkdirSync(path.join(dir, "code"), { recursive: true });
fs.writeFileSync(path.join(dir, "lesson.draft.md"), `> [핵심 한 줄]\n\n## 학습 목표\n\n- \n\n## 본문\n\n`);
fs.writeFileSync(path.join(dir, "quiz.json"), JSON.stringify({ questions: [] }, null, 2) + "\n");
fs.writeFileSync(path.join(dir, "code", "main.py"), `"""${title}"""\n\n\nif __name__ == "__main__":\n    pass\n`);
fs.writeFileSync(path.join(dir, "code", "test_main.py"), `import unittest\n\n\nclass TestMain(unittest.TestCase):\n    pass\n\n\nif __name__ == "__main__":\n    unittest.main()\n`);

// 2) curriculum.json에 등록
const cfile = path.join(root, "curriculum.json");
const c = JSON.parse(fs.readFileSync(cfile, "utf8"));
let phase = c.phases.find((p) => p.id === phaseId);
if (!phase) {
  phase = { id: phaseId, title: "[페이즈 제목]", desc: "", lessons: [] };
  c.phases.push(phase);
  c.phases.sort((a, b) => a.id.localeCompare(b.id));
}
phase.lessons.push({ id: lessonId, title, minutes: Number(minutes) });
phase.lessons.sort((a, b) => a.id.localeCompare(b.id));
fs.writeFileSync(cfile, JSON.stringify(c, null, 2) + "\n");

console.log(`생성: ${path.relative(process.cwd(), dir)}`);
console.log("내용을 다 쓰면 lesson.draft.md → lesson.md 로 이름을 바꾸세요. 그때 공개돼요.");
