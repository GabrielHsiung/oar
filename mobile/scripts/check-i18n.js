#!/usr/bin/env node
/**
 * i18n 檢查：掃 mobile/app 與 mobile/src 裡「寫死在程式裡的中日韓文字」。
 *
 * 用 TypeScript AST 找字串字面值、樣板字串、JSX 文字（註解不算），
 * 排除語言檔（src/i18n/locales/**）。真的需要中文字面值的地方（例如比對伺服器回傳的中文錯誤訊息），
 * 在同一行或上一行寫 `i18n-exempt: 原因`。
 *
 *   node scripts/check-i18n.js          # 有殘留就列出並 exit 1
 *   node scripts/check-i18n.js --list   # 也列出所有豁免
 */
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const ROOT = path.resolve(__dirname, "..");
const DIRS = ["app", "src"];
const SKIP = [path.join("src", "i18n", "locales") + path.sep];
const CJK = /[぀-ヿ㐀-䶿一-鿿豈-﫿　-〿！-｠]/;
const listExempt = process.argv.includes("--list");

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(tsx?|jsx?)$/.test(e.name)) out.push(p);
  }
  return out;
}

const files = DIRS.flatMap((d) => walk(path.join(ROOT, d), []));
const hits = [];
const exempt = [];

for (const file of files) {
  const rel = path.relative(ROOT, file);
  if (SKIP.some((s) => rel.startsWith(s))) continue;
  const text = fs.readFileSync(file, "utf8");
  if (!CJK.test(text)) continue;
  const lines = text.split("\n");
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const visit = (node) => {
    let raw = null;
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      node.kind === ts.SyntaxKind.TemplateHead ||
      node.kind === ts.SyntaxKind.TemplateMiddle ||
      node.kind === ts.SyntaxKind.TemplateTail ||
      ts.isJsxText(node) ||
      ts.isRegularExpressionLiteral(node)
    ) {
      raw = node.text ?? node.getText(sf);
    }
    if (raw && CJK.test(raw)) {
      const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line;
      const near = (lines[line] ?? "") + "\n" + (lines[line - 1] ?? "");
      const entry = `${rel}:${line + 1}  ${JSON.stringify(raw.trim().slice(0, 80))}`;
      if (/i18n-exempt/.test(near)) exempt.push(entry);
      else hits.push(entry);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

/* ───────── 語言檔：每個 key 的 {參數} 要和原文（zh-Hant）一樣 ───────── */

function loadLocale(lang) {
  const Module = require("module");
  const cache = new Map();
  const load = (file) => {
    if (cache.has(file)) return cache.get(file).exports;
    const src = fs.readFileSync(file, "utf8");
    const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
    const m = new Module(file);
    cache.set(file, m);
    m.require = (req) => {
      if (req === "..") return {};
      const base = path.resolve(path.dirname(file), req);
      for (const cand of [base + ".ts", path.join(base, "index.ts")]) if (fs.existsSync(cand)) return load(cand);
      return require(req);
    };
    new Function("exports", "require", "module", js)(m.exports, m.require, m);
    return m.exports;
  };
  const mod = load(path.join(ROOT, "src/i18n/locales", lang, "index.ts"));
  return mod.zhHant ?? mod.en ?? Object.values(mod)[0];
}

const params = (s) => [...new Set((s.match(/\{(\w+)\}/g) || []))].sort().join(",");
const problems = [];
const langs = fs.readdirSync(path.join(ROOT, "src/i18n/locales"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const source = loadLocale("zh-Hant");
for (const lang of langs.filter((l) => l !== "zh-Hant")) {
  const target = loadLocale(lang);
  const walk2 = (a, b, pre) => {
    for (const k of Object.keys(a)) {
      const key = pre + k;
      const x = a[k];
      const y = b?.[k];
      if (y === undefined) problems.push(`${lang}: missing ${key}`);
      else if (typeof x === "string") {
        if (typeof y !== "string") problems.push(`${lang}: ${key} should be a string`);
        else if (!key.startsWith("meta.") && params(x) !== params(y)) problems.push(`${lang}: ${key} params {${params(x)}} ≠ {${params(y)}}`);
      } else if (x && typeof x === "object" && "other" in x) {
        for (const form of Object.keys(y || {})) if (params(x.other) !== params(y[form])) problems.push(`${lang}: ${key}.${form} params {${params(x.other)}} ≠ {${params(y[form])}}`);
      } else walk2(x, y, key + ".");
    }
  };
  walk2(source, target, "");
}

if (problems.length) {
  for (const pr of problems) console.log(pr);
  console.log(`\n${problems.length} locale problem(s).`);
  process.exitCode = 1;
}

if (listExempt && exempt.length) {
  console.log(`exempt (${exempt.length}):`);
  for (const e of exempt) console.log("  " + e);
}
if (hits.length) {
  for (const h of hits) console.log(h);
  console.log(`\n${hits.length} hard-coded CJK string(s) outside src/i18n/locales (${exempt.length} exempt).`);
  process.exit(1);
}
console.log(`i18n check: 0 hard-coded CJK strings in app/ and src/ (${exempt.length} exempt); locale files: ${problems.length} problem(s) across ${langs.length} languages.`);
