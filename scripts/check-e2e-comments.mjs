// The reason this checker exists is because the ESLint config only covers src/, so e2e/live gets the same comment rule through the TypeScript parser.
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const ALLOW = [
  /^\s*The reason\b.*\bis because\b/,
  /^\s*eslint-(disable|enable)(- |\s|$)/,
  /^\s*@ts-(ignore|expect-error|nocheck)\b/,
  /^\s*prettier-ignore\b/,
  /^\s*istanbul\b/,
  /^\s*c8\b/,
  /^\s*\/?\s*<reference\b/,
];
const file = process.argv[2];
const text = readFileSync(file, 'utf8');
const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
const seen = new Set();
let bad = 0;
const visit = (node) => {
  for (const r of [
    ...ts.getLeadingCommentRanges(sf.text, node.getFullStart()) ?? [],
    ...ts.getTrailingCommentRanges(sf.text, node.getEnd()) ?? [],
  ]) {
    if (seen.has(r.pos)) continue;
    seen.add(r.pos);
    const raw = text.slice(r.pos, r.end);
    const body = raw.split('\n').map((l) => l.replace(/^\s*\/\/+\s?/, '').replace(/^\s*\/\*+\s?/, '').replace(/\*+\s*$/, '').replace(/^\s*\*\s?/, '')).join(' ').trim();
    if (!ALLOW.some((re) => re.test(body))) {
      const line = text.slice(0, r.pos).split('\n').length;
      console.error(`${file}:${line}: banned comment: ${raw.split('\n')[0]}`);
      bad++;
    }
  }
  ts.forEachChild(node, visit);
};
visit(sf);
process.exit(bad ? 1 : 0);
