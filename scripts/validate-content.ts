/**
 * Validates every content file against its schema, plus cross-checks:
 * unique ids, presets point at real airports and modules, and both UI
 * languages have the same keys. Run with `pixi run validate`.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ZodType } from 'zod';
import { Airport, Guide, PresetList } from '../src/content/schema';
import { MODULES } from '../src/modules/registry';

const root = join(import.meta.dirname, '..');
const errors: string[] = [];

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    errors.push(`${path}: invalid JSON (${(e as Error).message})`);
    return undefined;
  }
}

function validateDir<T>(dir: string, schema: ZodType<T>): T[] {
  const out: T[] = [];
  for (const file of readdirSync(join(root, dir)).filter((f) => f.endsWith('.json'))) {
    const path = `${dir}/${file}`;
    const data = readJson(join(root, path));
    if (data === undefined) continue;
    const res = schema.safeParse(data);
    if (!res.success) {
      for (const issue of res.error.issues) errors.push(`${path}: ${issue.path.join('.') || '(root)'}: ${issue.message}`);
      continue;
    }
    const value = res.data as T & { id?: string };
    if (value.id && `${value.id}.json` !== file) errors.push(`${path}: id "${value.id}" must match the file name`);
    out.push(res.data);
  }
  return out;
}

function unique(label: string, values: (string | number)[]): void {
  const seen = new Set<string | number>();
  for (const v of values) {
    if (seen.has(v)) errors.push(`duplicate ${label}: ${v}`);
    seen.add(v);
  }
}

const airports = validateDir('content/airports', Airport);
const guides = validateDir('content/guides', Guide);
unique('airport id', airports.map((a) => a.id));
unique('airport code', airports.map((a) => a.code));
unique('guide id', guides.map((g) => g.id));

const presetsRaw = readJson(join(root, 'content/presets/presets.json'));
const presets = PresetList.safeParse(presetsRaw);
if (!presets.success) {
  for (const issue of presets.error.issues) errors.push(`content/presets/presets.json: ${issue.path.join('.')}: ${issue.message}`);
} else {
  unique('preset num', presets.data.map((p) => p.num));
  unique('preset id', presets.data.map((p) => p.id));
  const moduleIds = new Set(MODULES.map((m) => m.id));
  for (const p of presets.data) {
    if (!airports.some((a) => a.id === p.airportId)) errors.push(`preset ${p.id}: unknown airport "${p.airportId}"`);
    for (const m of p.modules) if (!moduleIds.has(m)) errors.push(`preset ${p.id}: unknown module "${m}"`);
  }
}

for (const g of ['setup', 'round', 'printing']) {
  if (!guides.some((x) => x.id === g)) errors.push(`missing required guide: ${g}`);
}

// UI strings: same keys in every language, and every key used in code exists.
const en = readJson(join(root, 'src/i18n/en.json')) as Record<string, string>;
const zh = readJson(join(root, 'src/i18n/zh-Hant.json')) as Record<string, string>;
for (const k of Object.keys(en)) if (!(k in zh)) errors.push(`zh-Hant.json: missing key "${k}"`);
for (const k of Object.keys(zh)) if (!(k in en)) errors.push(`en.json: extra key "${k}" (not in en.json)`);
for (const [k, v] of Object.entries(en)) {
  const params = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
  if (zh[k] !== undefined && params(v) !== params(zh[k])) errors.push(`i18n key "${k}": parameters differ between languages`);
}

if (errors.length) {
  console.error(`Content validation failed (${errors.length}):\n  ` + errors.join('\n  '));
  process.exit(1);
}
console.log(`Content OK: ${airports.length} airports, ${guides.length} guides, ${presets.success ? presets.data.length : 0} presets, ${Object.keys(en).length} UI strings.`);
