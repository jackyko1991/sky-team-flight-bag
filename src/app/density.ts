/**
 * CSS pixels per inch for common iPhone/iPad models, so dice slots can be
 * drawn at real millimetres without a calibration screen. Matched on the
 * screen's CSS size (short × long side) and devicePixelRatio.
 */
interface DeviceDensity {
  name: string;
  short: number;
  long: number;
  dpr: number;
  /** CSS px per inch = physical ppi / dpr. */
  cssPpi: number;
}

const DEVICES: DeviceDensity[] = [
  { name: 'iPhone SE / 8', short: 375, long: 667, dpr: 2, cssPpi: 163 },
  { name: 'iPhone 12/13 mini', short: 360, long: 780, dpr: 3, cssPpi: 158.7 },
  { name: 'iPhone X/XS/11 Pro', short: 375, long: 812, dpr: 3, cssPpi: 152.7 },
  { name: 'iPhone XR/11', short: 414, long: 896, dpr: 2, cssPpi: 163 },
  { name: 'iPhone XS Max/11 Pro Max', short: 414, long: 896, dpr: 3, cssPpi: 152.7 },
  { name: 'iPhone 12–14', short: 390, long: 844, dpr: 3, cssPpi: 153.3 },
  { name: 'iPhone 14 Pro–16', short: 393, long: 852, dpr: 3, cssPpi: 153.3 },
  { name: 'iPhone 16 Pro / 17', short: 402, long: 874, dpr: 3, cssPpi: 153.3 },
  { name: 'iPhone 12/13 Pro Max, 14 Plus', short: 428, long: 926, dpr: 3, cssPpi: 152.7 },
  { name: 'iPhone 14 Pro Max–16 Plus', short: 430, long: 932, dpr: 3, cssPpi: 153.3 },
  { name: 'iPhone 16 Pro Max / 17 Pro Max', short: 440, long: 956, dpr: 3, cssPpi: 153.3 },
  { name: 'iPad mini (6th+)', short: 744, long: 1133, dpr: 2, cssPpi: 163 },
  { name: 'iPad (9th)', short: 810, long: 1080, dpr: 2, cssPpi: 132 },
  { name: 'iPad (10th+) / Air 11"', short: 820, long: 1180, dpr: 2, cssPpi: 132 },
  { name: 'iPad Pro 11"', short: 834, long: 1194, dpr: 2, cssPpi: 132 },
  { name: 'iPad Pro 11" (M4)', short: 834, long: 1210, dpr: 2, cssPpi: 132 },
  { name: 'iPad Pro / Air 12.9–13"', short: 1024, long: 1366, dpr: 2, cssPpi: 132 },
  { name: 'iPad Pro 13" (M4)', short: 1032, long: 1376, dpr: 2, cssPpi: 132 },
];

export interface Density {
  name: string;
  pxPerMm: number;
  exact: boolean;
}

export function detectDensity(): Density {
  const w = window.screen.width;
  const h = window.screen.height;
  const short = Math.min(w, h);
  const long = Math.max(w, h);
  const dpr = window.devicePixelRatio || 1;
  const hit = DEVICES.find((d) => d.short === short && d.long === long && Math.abs(d.dpr - dpr) < 0.01);
  if (hit) return { name: hit.name, pxPerMm: hit.cssPpi / 25.4, exact: true };
  // Generic fallback: phones ~155 css ppi, tablets ~132, desktops follow the 96 dpi CSS reference.
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const ppi = !coarse ? 96 : short < 600 ? 155 : 132;
  const name = !coarse ? 'Desktop (approx.)' : short < 600 ? 'Phone (approx.)' : 'Tablet (approx.)';
  return { name, pxPerMm: ppi / 25.4, exact: false };
}
