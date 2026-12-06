/**
 * Validates every scenario card against its schema, plus cross-checks:
 * unique ids, the file path matches the id, and every module ref names a
 * known module at a version this app has. Run with `pixi run validate`.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { Approach, Scenario, Story } from '../src/content/schema';
import { MODULES } from '../src/data/modules';

const root = join(import.meta.dirname, '..');
const dir = join(root, 'content', 'scenarios');
const errors: string[] = [];
const ids = new Set<string>();
let count = 0;

// Approach Tracks first, so cards can be checked against them.
const tracks = new Set<string>();
const adir = join(root, 'content', 'approach');
for (const box of readdirSync(adir, { withFileTypes: true }).filter((d) => d.isDirectory())) {
  for (const file of readdirSync(join(adir, box.name)).filter((f) => f.endsWith('.json'))) {
    const path = `content/approach/${box.name}/${file}`;
    let data: unknown;
    try { data = JSON.parse(readFileSync(join(root, path), 'utf8')); } catch (e) { errors.push(`${path}: invalid JSON (${(e as Error).message})`); continue; }
    const res = Approach.safeParse(data);
    if (!res.success) { for (const issue of res.error.issues) errors.push(`${path}: ${issue.path.join('.')} ${issue.message}`); continue; }
    const a = res.data;
    if (`${box.name}/${file.replace(/.json$/, '')}` !== a.id) errors.push(`${path}: id ${a.id} does not match the file path`);
    if (tracks.has(a.id)) errors.push(`${path}: duplicate id ${a.id}`);
    tracks.add(a.id);
    a.spaces.forEach((sp, i) => {
      if (sp.turn && new Set(sp.turn).size !== sp.turn.length) errors.push(`${path}: space ${i + 1} turn repeats a position`);
      if (sp.turn && i === a.spaces.length - 1) errors.push(`${path}: the Airport cannot have a Turn tab`);
    });
  }
}

// Real-event stories (content/stories/<id>.json), so cards can point at them.
// content/stories/mayday/ holds drafts for the planned Mayday homebrew: checked here, not loaded by the app.
const stories = new Set<string>();
let drafts = 0;
for (const sub of ['', 'mayday/']) {
  const stdir = join(root, 'content', 'stories', sub);
  for (const file of existsSync(stdir) ? readdirSync(stdir).filter((f) => f.endsWith('.json')) : []) {
    const path = `content/stories/${sub}${file}`;
    let data: unknown;
    try { data = JSON.parse(readFileSync(join(root, path), 'utf8')); } catch (e) { errors.push(`${path}: invalid JSON (${(e as Error).message})`); continue; }
    const res = Story.safeParse(data);
    if (!res.success) { for (const issue of res.error.issues) errors.push(`${path}: ${issue.path.join('.')} ${issue.message}`); continue; }
    if (file.replace(/\.json$/, '') !== res.data.id) errors.push(`${path}: id ${res.data.id} does not match the file name`);
    if (sub) drafts++; else stories.add(res.data.id);
  }
}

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
    // A track ref with a colour ("base/TGU-red@1") must name a track file; colourless refs are not transcribed yet.
    for (const leg of s.legs) {
      const id = leg.track?.split('@')[0];
      if (id && /-(green|yellow|red|black)$/.test(id) && !tracks.has(id)) errors.push(`${path}: track ${id} has no file in content/approach`);
    }
    if (s.story && !stories.has(s.story)) errors.push(`${path}: story ${s.story} has no file in content/stories`);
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
console.log(`Content OK: ${count} scenario cards, ${tracks.size} approach tracks, ${stories.size} stories (${drafts} Mayday drafts).`);
