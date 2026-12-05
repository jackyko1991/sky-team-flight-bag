import { Airport, Guide, PresetList, type Preset } from './schema';

// Content is validated in CI (scripts/validate-content.ts) and parsed again here so defaults apply.
const airportFiles = import.meta.glob('/content/airports/*.json', { eager: true, import: 'default' });
const guideFiles = import.meta.glob('/content/guides/*.json', { eager: true, import: 'default' });
import presetsJson from '../../content/presets/presets.json';

export const AIRPORTS: Airport[] = Object.values(airportFiles).map((d) => Airport.parse(d));
export const GUIDES: Guide[] = Object.values(guideFiles).map((d) => Guide.parse(d));
export const PRESETS: Preset[] = PresetList.parse(presetsJson);

export function getAirport(id: string): Airport | undefined {
  return AIRPORTS.find((a) => a.id === id);
}

export function getGuide(id: string): Guide | undefined {
  return GUIDES.find((g) => g.id === id);
}

export function getPreset(num: number): Preset | undefined {
  return PRESETS.find((p) => p.num === num);
}
