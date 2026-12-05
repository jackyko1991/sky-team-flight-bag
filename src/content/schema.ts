import { z } from 'zod';

/** Every user-facing string in content files carries both languages. */
export const LocalText = z.object({
  en: z.string().min(1),
  'zh-Hant': z.string().min(1),
});
export type LocalText = z.infer<typeof LocalText>;

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'ids are kebab-case');
const credit = {
  author: z.string().min(1),
  /** SPDX id. Community content defaults to CC-BY-SA-4.0. */
  license: z.string().min(1),
};

export const AirportSpace = z.object({
  /** Planes (traffic) on this space at the start of the game. */
  traffic: z.number().int().min(0).max(6),
});

export const Airport = z
  .object({
    id,
    /** Fictional 4-letter code shown in the flight-mode bar. */
    code: z.string().regex(/^[A-Z0-9]{3,4}$/),
    name: LocalText,
    source: z.enum(['original', 'community', 'manual']),
    ...credit,
    /** Altitude (ft) shown in each round; the last entry is the landing round. */
    altitudes: z.array(z.number().int().min(0)).min(2),
    /** Approach spaces from the start position (index 0) to the airport (last index).
     *  Omitted for source "manual": players keep using the physical approach track. */
    spaces: z.array(AirportSpace).min(2).max(20).optional(),
    /** Fixed runway bearing 0–15 (0 = north); omitted = drawn from the seed. */
    runwayHeading: z.number().int().min(0).max(15).optional(),
    notes: LocalText.optional(),
  })
  .refine((a) => a.altitudes[a.altitudes.length - 1] === 0, { message: 'last altitude must be 0' })
  .refine((a) => a.source === 'manual' || (a.spaces?.length ?? 0) >= 2, {
    message: 'digital airports need at least 2 approach spaces (manual = physical track)',
  });
export type Airport = z.infer<typeof Airport>;

export const Preset = z.object({
  /** Short-code preset number: never reuse or renumber, old codes depend on it. */
  num: z.number().int().min(0).max(31),
  id,
  name: LocalText,
  airportId: id,
  modules: z.array(id),
});
export const PresetList = z.array(Preset);
export type Preset = z.infer<typeof Preset>;

export const GuideStep = z.object({
  title: LocalText,
  body: LocalText,
  /** Where to look in the rulebook (section name, not copied text). */
  ref: LocalText.optional(),
  /** Which role does this step. */
  who: z.enum(['both', 'pilot', 'copilot', 'app']).optional(),
});

export const GuideLink = z.object({
  label: LocalText,
  url: z.string().url(),
  note: LocalText.optional(),
});

export const GuideSection = z.object({
  title: LocalText,
  intro: LocalText.optional(),
  steps: z.array(GuideStep).default([]),
  links: z.array(GuideLink).default([]),
});

export const Guide = z.object({
  id,
  title: LocalText,
  summary: LocalText,
  /** Render steps as tickable checklist items. */
  checklist: z.boolean().default(false),
  sections: z.array(GuideSection).min(1),
});
export type Guide = z.infer<typeof Guide>;
export type GuideSection = z.infer<typeof GuideSection>;
