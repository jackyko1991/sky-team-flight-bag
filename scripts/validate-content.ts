/**
 * Validates every scenario card against its schema, plus cross-checks:
 * unique ids, the file path matches the id, and every module ref names a
 * known module at a version this app has. Run with `pixi run validate`.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Scenario } from '../src/content/schema';
import { MODULES } from '../src/data/modules';

const root = join(import.meta.dirname, '..');
const dir = join(root, 'content', 'scenarios');
const errors: string[] = [];
const ids = new Set<string>();
let count = 0;

for (const box of readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory())) {
  for (const file of readdirSync(join(dir, box.name)).filter((f) => f.endsWith('.json'))) {
    const path = `content/scenarios/${box.name}/${file}`;
    let data: unknown;
    try {
      data = JSON.parse(readFileSync(join(root, path), 'utf8'));
    } catch (e) {
      errors.push(`${path}: invalid JSON (${(e as Error).message})`);
      continue;
    }
    const res = Scenario.safeParse(data);
    if (!res.success) {
      for (const issue of res.error.issues) errors.push(`${path}: ${issue.path.join('.')} ${issue.message}`);
      continue;
    }
    const s = res.data;
    count++;
    if (ids.has(s.id)) errors.push(`${path}: duplicate id ${s.id}`);
    ids.add(s.id);
    if (`${box.name}/${file.replace(/\.json$/, '')}`.toLowerCase() !== s.id.toLowerCase()) errors.push(`${path}: id ${s.id} does not match the file path`);
    for (const ref of s.modules) {
      const [id, ver] = ref.split('@');
      const m = MODULES.find((x) => x.id === id);
      if (!m) errors.push(`${path}: unknown module ${id}`);
      else if (Number(ver) > m.version) errors.push(`${path}: module ${id}@${ver} is newer than the app's v${m.version}`);
    }
  }
}

if (errors.length) {
  console.error(errors.join('\n'));
  console.error(`\n${errors.length} problem(s) in content.`);
  process.exit(1);
}
console.log(`Content OK: ${count} scenario cards.`);
