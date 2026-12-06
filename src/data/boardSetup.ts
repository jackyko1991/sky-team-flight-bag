import { altitudeSide, REROLL_ALTS } from '../engine/flight';
import type { Card } from './scenarios';
import type { SetupStep } from '../content/schema';

type Line = [en: string, zh: string];

const COLOUR_ZH: Record<string, string> = { green: '綠', yellow: '黃', red: '紅', black: '黑' };
const and = (xs: number[], word: string): string => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} ${word} ${xs.at(-1)}` : `${xs[0]}`);

/** One ADDITIONAL SETUP step in our own words, [English, 繁中]. */
export function setupText(step: SetupStep): Line {
  switch (step.op) {
    case 'traffic': {
      const s = step.spaces;
      return [`Add an Airplane token on space${s.length > 1 ? 's' : ''} ${and(s, 'and')}`, `在第 ${s.join('、')} 格加一個飛機標記`];
    }
    case 'startAltitude':
      return step.reroll ? [`Start at ${step.feet} ft`, `從 ${step.feet} 呎開始`] : [`Start at ${step.feet} ft: no Reroll token`, `從 ${step.feet} 呎開始：沒有重擲標記`];
    case 'windHeadOn':
      return ['Head-on wind: put the Wind Ring on upside down (−3 at the top)', '逆風：設置時把風環倒過來放（頂端是 −3）'];
    case 'noEngines':
      return ['No engines: cover both Engine spaces with Intern tokens', '沒有引擎：用實習生標記蓋住兩個引擎格'];
    case 'note':
      return [step.text.en, step.text['zh-Hant'] ?? step.text.en];
  }
}

/**
 * How to set up the physical board for a card, in our own words: Approach Track tile and side,
 * Altitude Track side, then the card's ADDITIONAL SETUP. The app applies the same choices to its state.
 */
export function boardSetup(card: Card): Line[] {
  const lines: Line[] = [];
  const m = card.track?.match(/\/([A-Z]+)-(green|yellow|red|black)(@|$)/);
  if (m) {
    const [, code, colour] = m as unknown as [string, string, string];
    lines.push([`Approach Track: ${code}, ${colour} side`, `進場軌：${code}，${COLOUR_ZH[colour]}色面`]);
  }
  if (card.track) {
    const side = altitudeSide(card.track, card.altitudeSide);
    const alts = REROLL_ALTS[side];
    lines.push(side === 'redBlack'
      ? [`Altitude Track: red/black side (Reroll token at ${alts.join(' and ')})`, `高度軌：紅黑面（重擲標記在 ${alts.join('、')}）`]
      : [`Altitude Track: green/yellow side (Reroll tokens at ${alts.join(' and ')})`, `高度軌：綠黃面（重擲標記在 ${alts.join('、')}）`]);
  }
  for (const step of card.setup ?? []) lines.push(setupText(step));
  return lines;
}
