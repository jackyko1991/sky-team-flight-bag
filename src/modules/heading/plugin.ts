import type { ModulePlugin, Reminder } from '../../engine/types';
import { randInt } from '../../engine/rng';
import {
  crosswindDrift,
  isAligned,
  norm16,
  runwayNumber,
  signedDiff,
  speedModifier,
  turn,
  windKind,
  COMPASS_POINTS,
  type HeadingState,
} from './rules';

const SRC = 'heading';

export const headingPlugin: ModulePlugin<HeadingState> = {
  id: 'heading',
  source: 'homebrew',
  name: { en: 'Heading & Wind', 'zh-Hant': '航向與風向' },
  summary: {
    en: 'The tilt turns the plane through 16 bearings. Tailwind speeds you up, headwind slows you down, strong crosswind pushes the Axis. Land lined up with the runway.',
    'zh-Hant': '傾斜會讓飛機在 16 個方位間轉向。順風加速、逆風減速，強側風會推動傾斜軸。降落時機頭必須對準跑道。',
  },

  // Draw order is part of the sync contract: runway, wind direction, wind strength, start offset.
  setup(rng, { airport }) {
    const drawnRunway = randInt(rng, 0, 15);
    const runway = airport.runwayHeading ?? drawnRunway;
    const windFrom = randInt(rng, 0, 15);
    const windStrength = (randInt(rng, 1, 2) as 1 | 2);
    const magnitude = randInt(rng, 2, 4);
    const sign = rng() < 0.5 ? -1 : 1;
    return { runway, windFrom, windStrength, heading: norm16(runway + sign * magnitude) };
  },

  onRoundStart(game, s) {
    const out: Reminder[] = [];
    const kind = windKind(s.heading, s.windFrom);
    const mod = speedModifier(kind);
    if (mod !== 0) {
      out.push({ key: kind === 'tail' ? 'heading.tailwind' : 'heading.headwind', params: { n: Math.abs(mod) }, severity: 'caution', source: SRC });
    }
    const drift = crosswindDrift(s, game.axis);
    if (drift.drift !== 0) {
      const dir = drift.drift < 0 ? 'left' : 'right';
      if (drift.blocked) {
        out.push({ key: 'heading.driftBlocked', params: { dir }, severity: 'warning', source: SRC });
      } else {
        game.axis = drift.axis;
        out.push({ key: 'heading.drift', params: { dir, axis: drift.axis }, severity: 'caution', source: SRC });
      }
    } else if (kind === 'cross') {
      out.push({ key: 'heading.crossBreeze', severity: 'info', source: SRC });
    }
    const off = signedDiff(s.heading, s.runway);
    if (Math.abs(off) > 1) {
      out.push({ key: off > 0 ? 'heading.turnLeft' : 'heading.turnRight', params: { n: Math.abs(off), rwy: runwayNumber(s.runway) }, severity: 'info', source: SRC });
    }
    return out;
  },

  onRoundEnd(game, s) {
    const before = s.heading;
    s.heading = turn(s.heading, game.axis);
    if (s.heading === before) return [];
    return [{ key: 'heading.turned', params: { from: COMPASS_POINTS[before] ?? '', to: COMPASS_POINTS[s.heading] ?? '' }, severity: 'info', source: SRC }];
  },

  landingChecks(_game, s) {
    return [{ key: 'heading.landingAligned', params: { rwy: runwayNumber(s.runway) }, ok: isAligned(s.heading, s.runway) }];
  },
};
