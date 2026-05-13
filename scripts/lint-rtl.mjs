import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const PATTERNS = [
  /\bp[lr]-\d/,
  /\bm[lr]-\d/,
  /\btext-(left|right)\b/,
];

const GLOB = 'src/**/*.{ts,tsx,css}';

let files;
try {
  files = execSync(`git ls-files '${GLOB}'`, { encoding: 'utf-8' }).trim().split('\n').filter(Boolean);
} catch {
  files = [];
}

const violations = [];

for (const file of files) {
  const content = readFileSync(file, 'utf-8');
  const lines = content.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const pattern of PATTERNS) {
      if (pattern.test(line)) {
        violations.push({ file, line: i + 1, text: line.trim(), pattern: pattern.source });
      }
    }
  }
}

if (violations.length > 0) {
  console.warn(`\n⚠ lint:rtl — ${violations.length} physical-direction utility violations found (Phase 1: warning only):\n`);
  for (const v of violations) {
    console.warn(`  ${v.file}:${v.line}  ${v.text}  [${v.pattern}]`);
  }
  console.warn(`\nThese will become errors in Phase 6.\n`);
  process.exit(0);
} else {
  console.log('✓ lint:rtl — zero physical-direction utility violations.');
  process.exit(0);
}
