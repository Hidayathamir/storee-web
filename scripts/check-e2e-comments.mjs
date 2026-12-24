// The reason this checker exists is because the ESLint config only covers src/, so e2e/live gets the same comment rule through the ESLint Linter API.
import { readFileSync } from 'node:fs';

import parser from '@typescript-eslint/parser';
import { Linter } from 'eslint';

import rule from '../eslint-local/no-bad-comments.js';

const linter = new Linter({ configType: 'eslintrc' });
linter.defineParser('@typescript-eslint/parser', parser);
linter.defineRule('no-bad-comments', rule);

const config = {
  parser: '@typescript-eslint/parser',
  parserOptions: { ecmaVersion: 2022, sourceType: 'module' },
  rules: { 'no-bad-comments': 'error' },
};

let bad = 0;
for (const file of process.argv.slice(2)) {
  const messages = linter.verify(readFileSync(file, 'utf8'), config, file);
  for (const m of messages) {
    console.error(`${file}:${m.line}:${m.column}: ${m.message}`);
    bad++;
  }
}
process.exit(bad ? 1 : 0);
