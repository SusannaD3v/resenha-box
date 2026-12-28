import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.resolve(process.cwd(), "src", "data");
const LEVELS = new Set(["leve", "acido", "sem-filtro"]);
const CATEGORIES = new Set(["classico", "o-tema-e-voce"]);
const DIFFICULTIES = new Set(["facil", "media", "dificil"]);

const errors = [];

function readJson(file) {
  const fullPath = path.join(DATA_DIR, file);
  const raw = fs.readFileSync(fullPath, "utf8");
  return JSON.parse(raw);
}

function checkCommon(file, items, textSelector) {
  const seenIds = new Set();
  const seenTexts = new Set();

  for (const item of items) {
    if (!item.id) errors.push(`${file}: item sem id`);
    else if (seenIds.has(item.id)) errors.push(`${file}: id duplicado "${item.id}"`);
    seenIds.add(item.id);

    if (!LEVELS.has(item.level)) {
      errors.push(`${file} (${item.id}): level inválido "${item.level}"`);
    }
    if (!CATEGORIES.has(item.category)) {
      errors.push(`${file} (${item.id}): category inválida "${item.category}"`);
    }

    const txt = (textSelector(item) || "").trim().toLowerCase();
    if (!txt) {
      errors.push(`${file} (${item.id}): texto vazio`);
    } else if (seenTexts.has(txt)) {
      errors.push(`${file} (${item.id}): prompt/palavra duplicado "${txt}"`);
    }
    seenTexts.add(txt);
  }
}

// 1. Quiplash
const quiplash = readJson("quiplash.json");
checkCommon("quiplash.json", quiplash, (i) => i.prompt);
for (const item of quiplash) {
  if (item.category === "o-tema-e-voce" && !item.prompt.includes("{{jogador")) {
    errors.push(`quiplash.json (${item.id}): categoria o-tema-e-voce sem {{jogador}}`);
  }
}

// 2. Fibbage
const fibbage = readJson("fibbage.json");
checkCommon("fibbage.json", fibbage, (i) => i.prompt || i.secretQuestion);
for (const item of fibbage) {
  if (item.category === "classico") {
    if (!item.prompt?.includes("____")) {
      errors.push(`fibbage.json (${item.id}): classico sem lacuna "____"`);
    }
    if (!item.answer?.trim()) {
      errors.push(`fibbage.json (${item.id}): classico sem answer`);
    }
  } else if (item.category === "o-tema-e-voce") {
    if (!item.secretQuestion?.trim()) {
      errors.push(`fibbage.json (${item.id}): o-tema-e-voce sem secretQuestion`);
    }
    if (!item.stagePrompt?.includes("{{jogador}}")) {
      errors.push(`fibbage.json (${item.id}): o-tema-e-voce sem {{jogador}} em stagePrompt`);
    }
  }
}

// 3. Drawful
const drawful = readJson("drawful.json");
checkCommon("drawful.json", drawful, (i) => i.prompt);

// 4. Pictionary
const pictionary = readJson("pictionary.json");
checkCommon("pictionary.json", pictionary, (i) => i.word);
for (const item of pictionary) {
  if (!DIFFICULTIES.has(item.difficulty)) {
    errors.push(`pictionary.json (${item.id}): difficulty inválida "${item.difficulty}"`);
  }
}
for (const level of LEVELS) {
  for (const diff of DIFFICULTIES) {
    const count = pictionary.filter(
      (i) => i.level === level && i.difficulty === diff
    ).length;
    if (count < 1) {
      errors.push(
        `pictionary.json: falta palavra para level="${level}" e difficulty="${diff}"`
      );
    }
  }
}

if (errors.length > 0) {
  console.error("Falhas de qualidade nos decks JSON:");
  for (const err of errors) console.error(" -", err);
  process.exit(1);
}

console.log(
  `Decks JSON validados com sucesso: quiplash (${quiplash.length}), fibbage (${fibbage.length}), drawful (${drawful.length}), pictionary (${pictionary.length}).`
);
