import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const HEX_RE = /#[0-9a-fA-F]{3,8}\b/;

const EXCLUDE_RE = /(?:src\/styles\/tokens\.css|tailwind\.config\.|\.test\.|public\/)/;

const GLOB = 'src/**/*.{ts,tsx,css}';

let files;
try {
  files = execSync(`git ls-files '${GLOB}'`, { encoding: 'utf-8' }).trim().split('\n').filter(Boolean);
} catch {
  files = [];
}

const violations = [];

for (const file of files) {
  if (EXCLUDE_RE.test(file)) continue;
  const content = readFileSync(file, 'utf-8');
  const lines = content.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (HEX_RE.test(line)) {
      violations.push({ file, line: i + 1, text: line.trim() });
    }
  }
}

if (violations.length > 0) {
  console.warn(`\n⚠ lint:hex — ${violations.length} raw hex literal violations found (Phase 1: warning only):\n`);
  for (const v of violations) {
    console.warn(`  ${v.file}:${v.line}  ${v.text}`);
  }
  console.warn(`\nThese will become errors in Phase 6.\n`);
  process.exit(0);
} else {
  console.log('✓ lint:hex — zero raw hex literal violations.');
  process.exit(0);
}
