#!/usr/bin/env node
import fs from 'fs';
import path from 'path';

const root = process.cwd();
const resultsPath = path.join(root, 'test-results', 'visual-results.json');
const outPath = path.join(root, 'openclaw-test-runs', `visual-summary-${Date.now()}.md`);

function walkSpecs(suite, parents = [], out = []) {
  const title = suite.title ? [...parents, suite.title] : parents;
  for (const s of suite.suites || []) walkSpecs(s, title, out);
  for (const spec of suite.specs || []) out.push({ path: title, spec });
  return out;
}

function firstLine(s = '') {
  return String(s).split('\n').map((x) => x.trim()).find(Boolean) || '';
}

if (!fs.existsSync(resultsPath)) {
  console.error(`No results file: ${resultsPath}`);
  process.exit(1);
}

const json = JSON.parse(fs.readFileSync(resultsPath, 'utf8'));
const specs = walkSpecs(json.suites?.[0] || { suites: json.suites || [] });

let total = 0;
let failed = 0;
const rows = [];

for (const entry of specs) {
  const fullTitle = [...entry.path, entry.spec.title].filter(Boolean).join(' > ');
  for (const t of entry.spec.tests || []) {
    total += 1;
    const project = t.projectName || 'unknown';
    const status = t.status || 'unknown';
    if (status !== 'passed') {
      failed += 1;
      const msg = firstLine(t.results?.find((r) => r.error)?.error?.message || t.results?.[0]?.error?.message || 'failed');
      rows.push({ project, title: fullTitle, msg });
    }
  }
}

let md = '';
md += `# Visual regression summary\n\n`;
md += `- Total: **${total}**\n`;
md += `- Failed: **${failed}**\n`;
md += `- Passed: **${Math.max(total - failed, 0)}**\n\n`;

if (rows.length) {
  md += `## Failed checks\n\n`;
  for (const r of rows) {
    md += `- [${r.project}] ${r.title}\n`;
    md += `  - ${r.msg}\n`;
  }
} else {
  md += `✅ No visual diffs.\n`;
}

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, md);
console.log(outPath);
