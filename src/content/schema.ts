import { z } from 'zod';

/** "kerosene@1": a part id with its rules version. */
export const PartRef = z.string().regex(/^[a-z0-9-]+(\/[A-Za-z0-9-]+)?@\d+(\.\d+)?$/, 'part refs look like id@version');

const Text = z.object({ en: z.string().min(1), 'zh-Hant': z.string().min(1).optional() });

export const Leg = z.object({
  phase: z.enum(['takeoff', 'cruise', 'landing']),
  track: PartRef.optional(),
  cruise: PartRef.optional(),
  flipped: z.boolean().optional(),
});

/** A card's ADDITIONAL SETUP line. Spaces count the plane's starting space as 1. */
export const SetupStep = z.discriminatedUnion('op', [
  z.object({ op: z.literal('traffic'), spaces: z.array(z.number().int().min(1)).min(1) }),
  z.object({ op: z.literal('startAltitude'), feet: z.number().int().multipleOf(1000), reroll: z.boolean() }),
  z.object({ op: z.literal('note'), text: Text }),
]);
export type SetupStep = z.infer<typeof SetupStep>;

/** One scenario card (see content/scenarios/README.md). */
export const Scenario = z.object({
  kind: z.literal('scenario'),
  id: z.string().regex(/^(base|turbulence|promo|rtp)\/[A-Z]{3,4}-(green|yellow|red|black)$/),
  version: z.number().int().min(1),
  source: z.enum(['official', 'official-promo', 'community']),
  box: z.string().min(1),
  code: z.string().regex(/^[A-Z]{3,4}$/),
  name: Text,
  difficulty: z.enum(['green', 'yellow', 'red', 'black']),
  abilities: z.number().int().min(0).max(3),
  modules: z.array(PartRef),
  legs: z.array(Leg).min(1),
  altitudeTrack: z.enum(['A', 'B', 'C', 'D']).optional(),
  /** Altitude Track side when the card names one (Ready to Play); otherwise it follows the track colour. */
  altitudeSide: z.enum(['greenYellow', 'redBlack']).optional(),
  setup: z.array(SetupStep).optional(),
  blurb: Text,
  rulesRef: z.object({ doc: z.string(), page: z.string() }),
});
export type Scenario = z.infer<typeof Scenario>;

/** Axis positions on a Turn tab, left to right: -2 … +2 (negative = toward the Pilot, left). */
const AxisPos = z.number().int().min(-2).max(2);

/** One screen of an Approach Track. */
export const ApproachSpace = z.object({
  /** Airplane tokens placed on this space at setup. */
  airplanes: z.number().int().min(1).max(4).optional(),
  /** Traffic icons: roll the Traffic die this many times at the start of a round spent here. */
  trafficIcons: z.number().int().min(1).max(4).optional(),
  /** Turn tab: the permitted Axis positions when you advance from this space. */
  turn: z.array(AxisPos).min(1).max(4).optional(),
}).strict();
export type ApproachSpace = z.infer<typeof ApproachSpace>;

/** One Approach Track tile (see content/approach/README.md). spaces[0] is the starting space, the last is the Airport. */
export const Approach = z.object({
  kind: z.literal('approach'),
  id: z.string().regex(/^(base|turbulence|promo)\/[A-Z]{3,4}-(green|yellow|red|black)$/),
  version: z.number().int().min(1),
  code: z.string().regex(/^[A-Z]{3,4}$/),
  name: Text,
  difficulty: z.enum(['green', 'yellow', 'red', 'black']),
  spaces: z.array(ApproachSpace).min(2),
});
export type Approach = z.infer<typeof Approach>;
