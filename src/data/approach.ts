import { Approach } from '../content/schema';

const files = import.meta.glob('/content/approach/*/*.json', { eager: true, import: 'default' });

/** Approach Tracks by id ("base/TGU-red"). */
export const APPROACHES: Map<string, Approach> = new Map(
  Object.values(files).map((d) => Approach.parse(d)).map((a) => [a.id, a]),
);

/** Resolve a card's track ref ("base/TGU-red@1"); undefined if that track isn't in the app yet. */
export const approachByRef = (ref: string | undefined): Approach | undefined => (ref ? APPROACHES.get(ref.split('@')[0] as string) : undefined);
