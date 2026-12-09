<script lang="ts">
  import { activeModules, apply, flight, flightTitle, hasModule, roomData, setView, undo } from '../app/flight.svelte';
  import { formatRoom, matchCode } from '../engine/room';
  import { timer as rtTimer } from '../app/timer.svelte';
  import { href, ui } from '../app/router.svelte';
  import { buzz, settings } from '../app/settings.svelte';
  import { keepScreenOn } from '../app/wakeLock.svelte';
  import { radioCleared, alarm, click } from '../app/sound';
  import {
    advanceBreach, altitude, annunciate, clearTraffic, endRound, fly, idealAltitude, moves, rollTraffic, rounds,
    RANGES, setAxis, setSpace, setTrackLength, speed, toGo, trafficToRoll, turnAt, windNow, lastRound, spendReroll, addReroll, firstPlayer, setCoffee, COFFEE_MAX,
    setSwitches, turnBreach, landingChecks, profile, brakeValue, stops, BRAKE_NAMES, ICE_BRAKE_VALUES, leakLoss,
  } from '../engine/flight';
  import { iconOf, moduleById } from '../data/modules';
  import { progress } from '../app/progress.svelte';
  import Sheet from '../components/Sheet.svelte';
  import EngineIcon from '../components/EngineIcon.svelte';
  import { SOLO_DICE, soloPlace, soloStep } from '../engine/solo';
  import { SOLO } from '../data/links';

  /** The cockpit is English only, like real avionics: the 中文 strings stay for a later choice but are not shown. */
  const tx = (en: string, _zh?: string): string => en;

  $effect(() => keepScreenOn());
  // The installed app paints its status and navigation bars from theme-color (cream elsewhere): match the cockpit while it is open.
  $effect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const root = document.documentElement;
    const was = meta?.content, bg = root.style.background;
    if (meta) meta.content = '#2a323b';
    root.style.background = '#2a323b';
    return () => { if (meta && was) meta.content = was; root.style.background = bg; };
  });

  // ---------- stage scaling: the panel is drawn at 844×390 and scaled to the screen
  const W = 844, H = 390;
  let vw = $state(window.innerWidth), vh = $state(window.innerHeight);
  const portrait = $derived(vh > vw * 1.1);
  /** Turned to portrait, the panel's right edge sits on the phone's bottom: keep it clear of the home gesture bar. */
  const HOME_GAP = 36;
  const scale = $derived(portrait ? Math.min((vh - HOME_GAP) / W, vw / H) : Math.min(vw / W, vh / H));

  const s = $derived(flight.s);
  const windOn = $derived(hasModule('wind'));
  const fuelOn = $derived(hasModule('kerosene') || hasModule('leak'));
  const beltOn = $derived(hasModule('seatbelt'));
  /** Glide (no engines, TER): engines greyed out, the plane moves 1 space at END RND. */
  const glide = $derived(!!s.glide);
  const headingOn = $derived(hasModule('heading'));
  const title = $derived(flightTitle());

  // ---------- PFD
  const spd = $derived(speed(s, windOn));
  const mv = $derived(moves(s, windOn));
  const alt = $derived(altitude(s));
  const ideal = $derived(idealAltitude(s));
  const prof = $derived(profile(s));
  const PROF: Record<string, [string, string]> = {
    on: ['ON PROFILE', '#49d17d'], behind: ['BEHIND PROFILE', '#f6c343'], unreachable: ['CANNOT REACH', '#ff5a4f'],
    holding: ['HOLDING', '#f6c343'], final: ['FINAL', '#49d17d'],
  };
  const final = $derived(lastRound(s));
  const ice = $derived(hasModule('ice'));
  const brk = $derived(brakeValue(s, { ice }));
  const stopOk = $derived(stops(s, windOn, { ice }));
  const ICE_NAMES = ['START', '2', '3', '4', '5'];
  const brkName = $derived(ice ? (ICE_NAMES[s.brakes ?? 0] ?? 'START') : (BRAKE_NAMES[s.brakes ?? 0] as string));
  /** Systems sheet (Landing Gear, Flaps, Brakes) and the landing check. */
  let sysOpen = $state(false);
  /** Fuel sheet: set the gauge from the panel, like the Systems switches (the Kerosene page stays for a second device). */
  let fuelOpen = $state(false);
  /** Where Kerosene is played, from the Pre-flight device plan: 'DEV n' (its own screen), 'BOARD' (printed) or '' (this panel). */
  const fuelWhere = $derived.by(() => {
    const set = flight.setup;
    if (!set || !fuelOn) return '';
    const k = hasModule('leak') ? 'leak' : 'kerosene';
    if (set.printed.includes(k)) return 'BOARD';
    const digital = activeModules(set).filter((m) => moduleById(m)?.panel && !set.printed.includes(m));
    const i = digital.indexOf(k);
    return i >= 0 && i < set.devices - 1 ? `DEV ${i + 2}` : '';
  });
  const burn = (n: number): void => act({ fuel: Math.max(0, Math.min(20, s.fuel - n)), msg: null }, click);
  let landOpen = $state(false);
  const checks = $derived(landingChecks(s, windOn, { ice }));
  const CHECK_TXT: Record<string, [string, string]> = {
    A: ['No Airplane tokens on the Approach Track', '航道上沒有飛機標記'],
    B: ['All Landing Gear and Flaps switches green', '起落架與襟翼開關全部亮綠燈'],
    C: ['Axis completely horizontal', 'Axis 完全水平'],
    D: ['Speed lower than the Brakes', '速度低於煞車'],
    ICE: ['Ice Brakes: Brake marker past the 5', '冰面煞車：煞車標記越過 5'],
  };
  function land(ok: boolean): void {
    act({ outcome: ok ? 'landed' : 'crashed', msg: ok ? 'LANDED' : 'FLIGHT LOST' }, ok ? click : alarm);
    const id = flight.setup?.card;
    if (ok && id && !progress.done.includes(id)) progress.done = [...progress.done, id];
    landOpen = false;
  }
  const FLAP_NAMES = ['0', '1', '2', '3', 'FULL'];
  const nRounds = $derived(rounds(s));
  const SPX = 15;
  const sY = (v: number): number => cy - (v - spd) * SPX;
  const APX = 0.045;
  const aY = (ft: number): number => cy - (ft - alt) * APX;
  /** Tapes run down into the bottom strip unless the Heading tape needs it. */
  const tapeH = $derived(headingOn ? 190 : 214);
  const tapeLbl = $derived(headingOn ? 262 : 285);
  /** The attitude display's bottom edge lines up with the tape bottoms. */
  const adiB = $derived(56 + tapeH);
  /** Middle row: horizon, aircraft symbol, speed pointer and altitude box all sit halfway down the tapes. */
  const cy = $derived(56 + tapeH / 2);
  const bank = $derived(s.axis * 15);
  const crash = $derived(Math.abs(s.axis) >= 3);
  const ladder = $derived([-30, -25, -20, -15, -10, -5, 5, 10, 15, 20, 25, 30].map((p) => ({ y: cy - p * 2.2, x1: 191 - (p % 10 ? 12 : 26), x2: 191 + (p % 10 ? 12 : 26), t: p % 10 ? '' : String(Math.abs(p)) })));
  /** Turn tab on the Current Position screen: permitted Axis positions, or null. */
  const turn = $derived(turnAt(s, s.pos));
  const TURN_OK = '#49d17d', TURN_NO = '#ff5a4f';
  /** Bank scale: plain ticks, except where the current space's Turn tab puts its marks (Axis −2 … +2). */
  const bankTicks = $derived([-45, -30, -15, 15, 30, 45].filter((a) => !(turn && Math.abs(a) <= 30)).map((a) => {
    const r0 = 82, r1 = Math.abs(a) === 45 ? 94 : 90, rad = (a * Math.PI) / 180;
    const c = Math.abs(a) === 45 ? '#ff5a4f' : Math.abs(a) === 30 ? '#f6c343' : '#fff';
    return { x1: 191 + r0 * Math.sin(rad), y1: 142 - r0 * Math.cos(rad), x2: 191 + r1 * Math.sin(rad), y2: 142 - r1 * Math.cos(rad), c, w: 2 };
  }));
  /** The Turn tab of the space you are leaving, on the bank scale: ▽ allowed, ✕ not (same marks as the radar). */
  const pfdMarks = $derived(turn ? [-2, -1, 0, 1, 2].map((p) => {
    const rad = (p * 15 * Math.PI) / 180;
    return { p, x: 191 + 87 * Math.sin(rad), y: 142 - 87 * Math.cos(rad), rot: p * 15, ok: turn.includes(p), here: p === s.axis };
  }) : []);
  /** The bank pointer turns red when the Axis sits under a ✕. */
  const turnBad = $derived(!!turn && !turn.includes(s.axis));
  /** Turn marks ahead sit TAB_OFF px outside their ring (clear of the Airplane diamonds on it), TAB_SP px apart along it. */
  const TIGHT = (): boolean => RING < 24;
  const tabOff = (): number => Math.min(12, RING * 0.5), TAB_SP = 11;
  const DEG = 180 / Math.PI;
  /** Degrees between two turn marks on ring k. */
  const tabStep = (k: number): number => (TAB_SP / (k * RING + tabOff())) * DEG;
  /** Angle (deg) where ring k's turn band ends, either side of the track line. */
  const tabEnd = (k: number): number => 2.5 * tabStep(k);
  /** Radar Turn tabs (k = spaces ahead, 0 = Current Position): marks −2 … +2 left to right. */
  const turnTabs = $derived.by(() => {
    const out: { k: number; band: string | null; x0: number; y: number; marks: { key: number; x: number; y: number; rot: number; ok: boolean; mid: boolean }[] }[] = [];
    for (let k = 0; k <= Math.min(s.range, togo); k++) {
      const t = turnAt(s, s.pos + k);
      // Close rings (range 6 and 8): turn marks for the next two spaces only, so they never sit on the next ring's diamonds.
      if (!t || k === 0 || (TIGHT() && k > 2)) continue;
      if (k === 0) {
        out.push({ k, band: null, x0: -68, y: 0, marks: [-2, -1, 0, 1, 2].map((p, i) => ({ key: p, x: -62 + i * 9, y: 0, rot: 0, ok: t.includes(p), mid: p === 0 })) });
      } else {
        const r = k * RING + tabOff(), st = tabStep(k);
        out.push({ k, band: arc(r, -tabEnd(k), tabEnd(k)), x0: 0, y: -k * RING, marks: [-2, -1, 0, 1, 2].map((p) => {
          const [x, y] = pol(r, p * st);
          return { key: p, x, y, rot: p * st, ok: t.includes(p), mid: p === 0 };
        }) });
      }
    }
    return out;
  });
  /** Airplane diamonds on ring k: count of them spread evenly along the arc, centred on the track line. */
  /** Names show when rings are wide apart; then diamonds are spaced so the names under them fit. */
  const NAMED = (): boolean => RING >= 26;
  const gap = (): number => (NAMED() ? 38 : 20);
  const planeAt = (k: number, i: number, count: number): { x: number; y: number } => {
    const r = k * RING, step = (gap() / r) * DEG;
    const a = Math.max(-(HALF - 4), Math.min(HALF - 4, (i - (count - 1) / 2) * step));
    const [x, y] = pol(r, a);
    return { x, y };
  };
  /** Traffic icons on ring k: at the left end of the ring, just outside the arc, clear of its planes and their names. */
  const iconAt = (k: number, m: number): { x: number; y: number } => {
    const r = k * RING + 10;
    const [x, y] = pol(r, -(HALF - 5) + m * (13 / r) * DEG);
    return { x, y };
  };
  /** Diamonds drawn on ring k, counting the TFC preview when it joins that row. */
  const rowCount = (k: number): number => (s.traffic[s.pos + k] ?? 0) + (k === ghostK ? 1 : 0);
  const axisTxt = $derived((s.axis > 0 ? 'R' : s.axis < 0 ? 'L' : '') + Math.abs(s.axis));
  const fma = $derived([
    glide
      ? { x: 48, l1: 'GLIDE', c1: '#9aa6b2', l2: final ? 'BRK ' + brkName : 'END +1', c2: '#39c8f0' }
      : final
      ? { x: 48, l1: 'SPD ' + spd, c1: '#49d17d', l2: 'BRK ' + brkName, c2: stopOk ? '#39c8f0' : '#ff5a4f' }
      : { x: 48, l1: 'SPD ' + spd, c1: '#49d17d', l2: ['HOLD', '+1', '+2'][mv] as string, c2: '#39c8f0' },
    { x: 143, l1: lastRound(s) ? 'FINAL' : 'APPR', c1: '#49d17d', l2: `RND ${s.round}/${nRounds}`, c2: '#fff' },
    { x: 238, l1: windOn ? 'WIND' : 'AXIS', c1: '#49d17d', l2: windOn ? (windNow(s) > 0 ? '+' : '') + windNow(s) : axisTxt, c2: '#39c8f0' },
    { x: 334, l1: fuelOn ? 'FUEL' : 'TO GO', c1: '#fff', l2: fuelOn ? String(s.fuel) : String(toGo(s)), c2: fuelOn && s.fuel <= 6 ? '#ff5a4f' : '#fff' },
  ]);

  // ---------- ND (forward arc)
  const rad = (d: number): number => ((d - 90) * Math.PI) / 180;
  const pol = (r: number, deg: number): [number, number] => [r * Math.cos(rad(deg)), r * Math.sin(rad(deg))];
  const arc = (r: number, a0: number, a1: number): string => {
    const [x0, y0] = pol(r, a0), [x1, y1] = pol(r, a1);
    return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  };
  const HALF = 55, ROSE = 186;
  /** Outer range ring stays inside the compass labels (r ≈ 157–171) so the runway never sits on them. */
  const RMAX = 138;
  const RING = $derived(RMAX / s.range);
  const rings = $derived(Array.from({ length: s.range }, (_, i) => i + 1).map((k) => {
    const [lx, ly] = pol(k * RING, -HALF);
    const hit = turnTabs.some((t) => t.marks.some((m) => Math.hypot(m.x - lx, m.y - ly) < 14));
    return { d: arc(k * RING, -HALF, HALF), dash: k === s.range ? '' : '4 4', lx: lx - 2, ly: ly + 4, label: hit || (s.range > 4 && k % 2) ? '' : String(k) };
  }));
  const rose = (() => {
    const out: { x1: number; y1: number; x2: number; y2: number; tx: number; ty: number; w: number; t: string; fs: number }[] = [];
    for (let d = 0; d < 360; d += 5) {
      const a = ((d - 90 + 540) % 360) - 180;
      if (Math.abs(a) > HALF) continue;
      const major = d % 10 === 0, lab = d % 30 === 0;
      const [x1, y1] = pol(ROSE, a), [x2, y2] = pol(ROSE - (lab ? 12 : major ? 8 : 5), a), [tx, ty] = pol(ROSE - 22, a);
      out.push({ x1, y1, x2, y2, tx, ty, w: major ? 1.6 : 1, t: major ? String(d / 10) : '', fs: lab ? 14 : 10 });
    }
    return out;
  })();
  const togo = $derived(toGo(s));
  const CALLS = ['SKY', 'TMA', 'ORC', 'BLU'];
  const tgts = $derived.by(() => {
    const out: { key: string; x: number; y: number; c: string; lx: number; ly: number; call: string; sub: string; index: number }[] = [];
    // k = 0: Airplane tokens on the Current Position screen (a collision if you advance).
    for (let k = 0; k <= Math.min(s.range, togo); k++) {
      const n = s.traffic[s.pos + k] ?? 0;
      const count = rowCount(k);
      for (let m = 0; m < n; m++) {
        // Every Airplane token is its own diamond; one label per space, right of the row (the TFC preview takes the last slot).
        const p = k === 0 ? { x: 24 + m * 22, y: 0 } : planeAt(k, m, count), near = k <= 1, last = m === n - 1;
        const lp = k === 0 ? { x: 24 + (count - 1) * 22, y: 0 } : planeAt(k, count - 1, count);
        const { x, y } = p;
        out.push({ key: `${k}-${m}`, x, y, c: near ? '#ff5a4f' : '#f6c343', lx: lp.x + 10, ly: lp.y, call: NAMED() && k > 0 ? (CALLS[(k + m) % 4] as string) + (10 + k * 7 + m * 3) : '', sub: '', index: s.pos + k });
      }
    }
    return out;
  });
  /** Traffic die icons ahead on the track (and on the current space). */
  const dice = $derived.by(() => {
    const out: { key: string; x: number; y: number }[] = [];
    for (let k = 0; k <= Math.min(s.range, togo); k++) {
      // On the current space, icons already rolled with ADD this round are spent: show only those left.
      const n = k === 0 ? trafficToRoll(s) : (s.trafficDice[s.pos + k] ?? 0);
      const x0 = -24;
      for (let m = 0; m < n; m++) out.push({ key: `${k}-${m}`, ...(k === 0 ? { x: x0 - m * 13, y: 0 } : iconAt(k, m)) });
    }
    return out;
  });
  const rwyIn = $derived(togo <= s.range);
  const rwy = $derived(pol(Math.min(togo, s.range) * RING, 0));
  const ann = $derived(annunciate(s, windOn, { ice }));
  const annC = $derived(ann.level === 'warning' ? '#ff5a4f' : ann.level === 'caution' ? '#f6c343' : '#49d17d');

  // ---------- actions
  let die = $state(1);
  const toRoll = $derived(trafficToRoll(s));
  /** Preview where the Traffic die would add a plane: while a roll is due, or for a few seconds after changing the die. */
  let dieTouched = $state(false);
  let touchTimer: ReturnType<typeof setTimeout> | undefined;
  function setDie(v: number): void {
    die = v;
    dieTouched = true;
    clearTimeout(touchTimer);
    touchTimer = setTimeout(() => (dieTouched = false), 6000);
  }
  /** Spaces ahead of the Current Position (0 = on it) where the plane would go; past the end it goes on the Airport. */
  /** Row of the preview (spaces ahead, 0 = Current Position), or -1 when hidden. */
  const ghostK = $derived(toRoll > 0 || dieTouched ? Math.min(toGo(s), die - 1) : -1);
  const ghost = $derived.by(() => {
    if (ghostK < 0) return null;
    const k = ghostK, n = s.traffic[s.pos + k] ?? 0;
    if (k > s.range) return { out: true, k, x: 0, y: -s.range * RING - 10 };
    // The next diamond in that space's row; the row's label moves past it.
    return { out: false, k, ...(k === 0 ? { x: 24 + n * 22, y: 0 } : planeAt(k, n, n + 1)) };
  });

  function act(patch: Parameters<typeof apply>[0], sound?: () => void): void {
    apply(patch);
    buzz();
    sound?.();
  }
  const doFly = (): void => {
    const p = fly(s, windOn);
    act(p, p.msg ? alarm : click);
  };
  const addTraffic = (): void => { act(rollTraffic(s, [die]), click); dieTouched = false; };
  const clear = (i: number): void => act(clearTraffic(s, i), radioCleared);
  const belt = (): void => { if (beltOn) act({ belt: !s.belt, msg: s.belt ? null : 'SEATBELT SIGN ON' }); };
  const range = (d: number): void => setView({ range: RANGES[Math.max(0, Math.min(RANGES.length - 1, RANGES.indexOf(s.range) + d))] as number });

  // END RND: ask first when the setting is on (the final round opens the landing check instead)
  let endAsk = $state(false);
  function endClick(): void {
    if (settings.confirmEnd && !final && !s.outcome) { endAsk = true; click(); return; }
    endRnd();
  }
  function endRnd(): void {
    if (final && !s.outcome) { landOpen = true; click(); return; }
    const p = endRound(s);
    act(p, p.outcome ? alarm : undefined);
  }

  let trackOpen = $state(false);
  /** Engine dice picker: which die (or both, from the speed tape). */
  let diePick = $state<null | 'engB' | 'engO' | 'both' | 'tfc'>(null);
  function pickDie(k: 'engB' | 'engO', v: number): void {
    act({ [k]: v, msg: null }, click);
    if (diePick !== 'both') diePick = null;
  }
  /** Closed polygon with each corner rounded by r (SVG path). */
  function roundPoly(pts: [number, number][], r: number): string {
    const n = pts.length, out: string[] = [];
    for (let i = 0; i < n; i++) {
      const [px, py] = pts[(i + n - 1) % n]!, [cx, cy] = pts[i]!, [nx, ny] = pts[(i + 1) % n]!;
      const a = Math.hypot(px - cx, py - cy), b = Math.hypot(nx - cx, ny - cy), k = Math.min(r, a / 2, b / 2);
      const p1 = [cx + ((px - cx) / a) * k, cy + ((py - cy) / a) * k], p2 = [cx + ((nx - cx) / b) * k, cy + ((ny - cy) / b) * k];
      out.push(`${i ? 'L' : 'M'}${p1[0]!.toFixed(2)} ${p1[1]!.toFixed(2)} Q${cx} ${cy} ${p2[0]!.toFixed(2)} ${p2[1]!.toFixed(2)}`);
    }
    return out.join(' ') + ' Z';
  }
  /** Speed-tape marker: rectangle + triangle tip pointing left at y, small rounded corners. */
  const markerPath = (y: number): string => roundPoly([[61, y], [67, y - 6.5], [80, y - 6.5], [80, y + 6.5], [67, y + 6.5]], 1.5);
  /** Aerodynamics markers: − / + on each engine gauge. Blue never passes orange. */
  function nudgeMarker(k: 'blue' | 'orange', d: number): void {
    const v = Math.max(2, Math.min(18, s[k] + d));
    if (k === 'blue' ? v > s.orange : v < s.blue) return;
    act({ [k]: v, msg: null }, click);
  }
  /** Pips for a die face on a 3×3 grid (index 0 … 8). */
  /** Reroll icon (24×24): two curved arrows around a die. */
  /** Systems sheet icons (our own drawings), in their marker colours. */
  const ICON_GEAR = 'M12 2v6 M9 8h6 M12 8v2';
  const ICON_FLAP = 'M2 11 Q9 7 17 9.5 L17 12 Q9 12.5 2 11 Z M18.5 11 L22 15';
  const ICON_SNOW = 'M12 3v10 M7.7 5.5l8.6 5 M16.3 5.5l-8.6 5 M10.5 3.8L12 5l1.5-1.2 M10.5 12.2L12 11l1.5 1.2';
  /** Reroll arrows split in two: the top one blue (Pilot), the bottom one orange (Co-pilot). */
  const RR_TOP = 'M4.2 10.5A8 8 0 0 1 17.6 5.4 M20 3.5v3.6h-3.6';
  const RR_BOT = 'M19.8 13.5A8 8 0 0 1 6.4 18.6 M4 20.5v-3.6h3.6';
  const first = $derived(firstPlayer(s));
  // Solo variant (S. Couture): the bezel pill tracks the 8 dice of the round; one tap per die placed.
  const solo = $derived(s.soloPlaced !== undefined);
  const st = $derived(soloStep(s));
  let soloOpen = $state(false);
  const soloTap = (): void => { if (st.action !== 'done') act(soloPlace(s), click); };
  const COL = { blue: ['blue', '藍'], orange: ['orange', '橘'] } as const;
  const colName = (c: 'blue' | 'orange'): string => tx(COL[c][0], COL[c][1]);
  /** Colour of the i-th die placed this round: lead, other, lead, other … */
  const dotCol = (i: number): 'blue' | 'orange' => (i % 2 === 0 ? st.lead : st.other);
  /** Traffic icon glyph (centred, about 10 px): a small airplane on a dark tile. */
  const TFC_PLANE = 'M0 -3.6 L0.7 -1 L3.6 0.6 L3.6 1.5 L0.7 0.8 L0.5 2.6 L1.6 3.4 L-1.6 3.4 L-0.5 2.6 L-0.7 0.8 L-3.6 1.5 L-3.6 0.6 L-0.7 -1 Z';
  const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
</script>

<svelte:window bind:innerWidth={vw} bind:innerHeight={vh} />

<div class="screen">
  <div class="stage" style="width: {W}px; height: {H}px; top: {portrait ? `calc(50% - ${HOME_GAP / 2}px)` : '50%'}; transform: translate(-50%, -50%) {portrait ? 'rotate(90deg)' : ''} scale({scale})">
    <!-- bezel -->
    <div class="bezel">
      <button class="bz" aria-label={tx('Open menu', '開啟選單')} onclick={() => (ui.menu = true)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#cfd8e0" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
      </button>
      <span class="ttl">{title.code} · {title.name.toUpperCase()} · RND {s.round}/{nRounds}</span>
      {#if solo}
        <button class="solo" class:done={st.action === 'done'} onclick={soloTap} aria-label={st.action === 'placeLead' ? tx(`Solo: place a ${colName(st.lead)} die, then tap`, `單人：放一顆${colName(st.lead)}骰後點一下`) : st.action === 'rollOther' ? tx(`Solo: roll 1 ${colName(st.other)} die, place it, then tap`, `單人：擲 1 顆${colName(st.other)}骰並放置後點一下`) : tx('Solo: all 8 dice placed', '單人：8 顆骰都已放置')}>
          <span class="dots">{#each Array.from({ length: SOLO_DICE }, (_, i) => i) as i (i)}<i class={dotCol(i)} class:on={i < st.placed} class:next={i === st.placed}></i>{/each}</span>
        </button>
        <button class="bz sinfo" onclick={() => { soloOpen = true; click(); }} aria-label={tx('Solo step and Reroll help', '單人步驟與重擲說明')}>i</button>
      {:else}
      <span class="first {first}" aria-label={first === 'pilot' ? tx('Pilot plays first this round', '本回合機長先行') : tx('Co-Pilot plays first this round', '本回合副機長先行')}>
        {#if first === 'pilot'}◀ {tx('PILOT FIRST', '機長先')}{:else}{tx('CO-PILOT FIRST', '副機長先')} ▶{/if}
      </span>
      {/if}
      {#if !flight.setup}<a class="nofl" href={href('new')}>{tx('NO FLIGHT · START ONE', '尚無航班 · 開始')}</a>{/if}
      <span class="grow"></span>
      {#if hasModule('realtime')}
        <a class="bz tmr" class:hot={rtTimer.state === 'running' && rtTimer.left <= 10_000} class:dead={rtTimer.state === 'expired'} href={href('realtime')} aria-label={tx('Real-time timer', '即時計時器')}>
          ⏱ {rtTimer.state === 'expired' ? tx('TIME UP', '時間到') : rtTimer.state === 'idle' ? '60″' : `${Math.ceil(rtTimer.left / 1000)}″`}
        </a>
      {/if}
      {#if flight.code}
        <button class="bz room" onclick={() => (ui.room = true)} aria-label={tx(`Room ${formatRoom(flight.code)}`, `房間 ${formatRoom(flight.code)}`)}>
          <span class="rdot" aria-hidden="true"></span><b>{formatRoom(flight.code)}</b><i>{matchCode(flight.code, roomData)}</i>
        </button>
      {/if}
      <div class="bz cof rr" role="group" aria-label={tx(`Reroll tokens: ${s.rerolls ?? 0}`, `重擲標記：${s.rerolls ?? 0}`)}>
        <button disabled={!s.rerolls} onclick={() => act(spendReroll(s), click)} aria-label={tx('Spend a Reroll token', '使用重擲標記')}>−</button>
        <span><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d={RR_TOP} fill="none" stroke="#4f86f7" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /><path d={RR_BOT} fill="none" stroke="#f08a24" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /><rect x="8.4" y="8.4" width="7.2" height="7.2" rx="1.5" fill="#e8eef4" /><circle cx="12" cy="12" r="1.25" fill="#1d232a" /></svg><b>{s.rerolls ?? 0}</b></span>
        <button onclick={() => act(addReroll(s), click)} aria-label={tx('Add a Reroll token', '加一個重擲標記')}>+</button>
      </div>
      <div class="bz cof" role="group" aria-label={tx(`Coffee tokens: ${s.coffee ?? 0} of ${COFFEE_MAX}`, `咖啡標記：${s.coffee ?? 0} / ${COFFEE_MAX}`)}>
        <button disabled={!(s.coffee ?? 0)} onclick={() => act(setCoffee(s, -1), click)} aria-label={tx('Spend a Coffee token', '使用咖啡標記')}>−</button>
        <span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9z" /><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16" /><path d="M8 3c0 1.5 1.5 1.5 1.5 3M12 3c0 1.5 1.5 1.5 1.5 3" /></svg><b>{s.coffee ?? 0}</b></span>
        <button disabled={(s.coffee ?? 0) >= COFFEE_MAX} onclick={() => act(setCoffee(s, 1), click)} aria-label={tx('Add a Coffee token (Concentration)', '加一個咖啡標記（專注）')}>+</button>
      </div>
      <button class="bz undo" onclick={() => { if (undo()) click(); }} aria-label={tx('Undo last action', '復原')}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></svg>UNDO
      </button>
    </div>

    <div class="mid">
      <!-- PFD -->
      <div class="glass pfd">
        <svg width="382" height="290" viewBox="0 0 382 290" role="img" aria-label="Primary flight display: speed {spd}, altitude {alt}, axis {axisTxt}">
          <defs>
            <clipPath id="adiclip"><path d="M118 70 Q191 40 264 70 V{adiB - 15} Q191 {adiB + 15} 118 {adiB - 15} Z" /></clipPath>
            <clipPath id="spdclip"><rect x="14" y="56" width="70" height={tapeH} /></clipPath>
            <clipPath id="altclip"><rect x="300" y="56" width="62" height={tapeH} /></clipPath>
          </defs>
          {#each fma as f (f.x)}
            <text x={f.x} y="18" fill={f.c1} font-family="B612" font-weight="700" font-size="13" text-anchor="middle">{f.l1}</text>
            <text x={f.x} y="34" fill={f.c2} font-family="B612" font-weight="700" font-size="12" text-anchor="middle">{f.l2}</text>
          {/each}
          {#each [96, 191, 286] as x (x)}<line x1={x} y1="4" x2={x} y2="40" stroke="#9aa6b2" stroke-width="1.4" />{/each}

          <g clip-path="url(#adiclip)">
            <g class="adi" style="transform: rotate({bank}deg); transform-origin: 191px {cy}px">
              <rect x="-100" y={cy - 342} width="582" height="342" fill="#2f8fe0" />
              <rect x="-100" y={cy} width="582" height="342" fill="#7a4a2a" />
              <line x1="-100" y1={cy} x2="482" y2={cy} stroke="#fff" stroke-width="2" />
              {#each ladder as l (l.y)}
                <line x1={l.x1} y1={l.y} x2={l.x2} y2={l.y} stroke="#fff" stroke-width="1.6" />
                <text x="151" y={l.y} fill="#fff" font-family="B612" font-size="10" dominant-baseline="central" text-anchor="middle">{l.t}</text>
              {/each}
            </g>
          </g>
          {#each bankTicks as b (b.x1)}<line x1={b.x1} y1={b.y1} x2={b.x2} y2={b.y2} stroke={b.c} stroke-width={b.w} />{/each}
          {#if turn}
            {#each pfdMarks as m (m.p)}
              <g transform="translate({m.x} {m.y}) rotate({m.rot}) scale(1.35)" aria-hidden="true">
                {#if m.ok}<path d="M-3.4 -3 h6.8 l-3.4 6 z" fill={m.here ? TURN_OK : '#000'} stroke={TURN_OK} stroke-width="1.5" stroke-linejoin="round" />
                {:else}<path d="M-2.6 -2.6 l5.2 5.2 M2.6 -2.6 l-5.2 5.2" stroke={TURN_NO} stroke-width="1.9" stroke-linecap="round" />{/if}
              </g>
            {/each}
          {:else}
            <path d="M185 52 L197 52 L191 62 Z" fill="#f6c343" />
          {/if}
          <g class="adi" style="transform: rotate({bank}deg); transform-origin: 191px 142px"><path d="M184 74 L198 74 L191 64 Z" fill={turnBad ? TURN_NO : 'none'} stroke={turnBad ? TURN_NO : '#f6c343'} stroke-width="2" /></g>
          <g transform="translate(0 {cy - 142})"><path d="M140 140 H172 V152 H166 V146 H140 Z M242 140 H210 V152 H216 V146 H242 Z" fill="#000" stroke="#f6c343" stroke-width="2.2" />
          <rect x="187" y="138" width="8" height="8" fill="#000" stroke="#f6c343" stroke-width="2" /></g>
          <text x="191" y={adiB - (turn ? 22 : 10)} fill={crash ? '#ff5a4f' : Math.abs(s.axis) === 2 ? '#f6c343' : '#fff'} font-family="B612 Mono" font-weight="700" font-size="11" text-anchor="middle">AXIS {axisTxt}</text>
          {#if turn}<text x="191" y={adiB - 9} fill={turnBad ? TURN_NO : TURN_OK} font-family="B612 Mono" font-weight="700" font-size="10" text-anchor="middle">TURN {turnBad ? '✕' : 'OK'}</text>{/if}

          <!-- speed tape (tap to enter the engine dice) -->
          <g class:glide role="button" tabindex={glide ? -1 : 0} aria-disabled={glide} aria-label={glide ? tx('No engines: gliding', '沒有引擎：滑翔中') : tx('Enter engine dice', '輸入引擎骰')} onclick={() => { if (!glide) diePick = 'both'; }} onkeydown={(e) => e.key === 'Enter' && !glide && (diePick = 'both')} style="cursor: {glide ? 'default' : 'pointer'}">
            <rect x="14" y="56" width="62" height={tapeH} fill="#4b5560" />
            <g clip-path="url(#spdclip)">
              <rect x="68" y="56" width="8" height={tapeH} fill="#9aa6b2" />
              {#each Array.from({ length: 25 }, (_, v) => v) as v (v)}
                <line x1="58" y1={sY(v)} x2="68" y2={sY(v)} stroke="#fff" stroke-width="1.6" />
                {#if v % 2 === 0}<text x="52" y={sY(v)} fill="#fff" font-family="B612 Mono" font-size="13" text-anchor="end" dominant-baseline="central">{v}</text>{/if}
              {/each}
              <!-- Aerodynamics markers: rectangle + triangle tip pointing at the boundary between numbers -->
              {#each glide ? [] : final ? [[brk + 0.5, '#e5383b']] : [[s.blue - 0.5, '#2e5bd8'], [s.orange + 0.5, '#f08a24']] as [v, c] (c)}
                <path d={markerPath(sY(v as number))} fill={c as string} stroke="#fff" stroke-width="1.3" stroke-linejoin="round" />
              {/each}
            </g>
          </g>
          {#if !glide}
            <line x1="8" y1={cy} x2="82" y2={cy} stroke="#f6c343" stroke-width="2.4" />
            <path d="M82 {cy} l8 -6 v12 z" fill="#f6c343" />
            <text x="45" y="52" fill="#49d17d" font-family="B612 Mono" font-weight="700" font-size="12" text-anchor="middle">{spd}</text>
          {:else}
            <text x="45" y="52" fill="#9aa6b2" font-family="B612 Mono" font-weight="700" font-size="12" text-anchor="middle">—</text>
          {/if}
          {#if glide}<text x="45" y={tapeLbl} fill="#9aa6b2" font-family="B612" font-weight="700" font-size="10" text-anchor="middle">GLIDE</text>{:else}<text x="45" y={tapeLbl} fill={final ? (stopOk ? '#49d17d' : '#ff5a4f') : ['#cfd8e0', '#39c8f0', '#f6c343'][mv]} font-family="B612" font-weight="700" font-size="10" text-anchor="middle">{final ? (stopOk ? 'STOP OK' : 'OVERRUN') : ['HOLD', '1 SPACE', '2 SPACES'][mv]}</text>{/if}

          <!-- altitude tape -->
          <rect x="300" y="56" width="62" height={tapeH} fill="#4b5560" />
          <g clip-path="url(#altclip)">
            {#each Array.from({ length: 15 }, (_, i) => i * 500) as ft (ft)}
              <line x1="300" y1={aY(ft)} x2={ft % 1000 ? 305 : 310} y2={aY(ft)} stroke="#fff" stroke-width="1.6" />
              {#if ft % 1000 === 0}<text x="313" y={aY(ft)} fill="#fff" font-family="B612 Mono" font-size="11" dominant-baseline="central">{ft}</text>{/if}
            {/each}
            {#each s.rerollAt ?? [] as ft (ft)}
              <!-- Reroll token still on the board, right of its number -->
              <g transform="translate(345 {aY(ft) - 8}) scale(0.67)" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#1d232a" /><path d={RR_TOP} fill="none" stroke="#4f86f7" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /><path d={RR_BOT} fill="none" stroke="#f08a24" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /><rect x="8.6" y="8.6" width="6.8" height="6.8" rx="1.4" fill="#fff" /><circle cx="12" cy="12" r="1.25" fill="#1d232a" /></g>
            {/each}
            <rect x="300" y={aY(0)} width="62" height="300" fill="#e5383b" opacity=".55" />
            <path d="M300 {aY(ideal) - 7} l9 7 l-9 7" fill="none" stroke="#ff4fd8" stroke-width="2.4" />
          </g>
          <path d="M296 {cy - 12} H366 V{cy + 12} H296 L290 {cy} Z" fill="#000" stroke="#f6c343" stroke-width="2" />
          <text x="330" y={cy + 1} fill="#49d17d" font-family="B612 Mono" font-weight="700" font-size="15" text-anchor="middle" dominant-baseline="central">{alt}</text>
          <text x="331" y="52" fill="#ff4fd8" font-family="B612 Mono" font-size="11" text-anchor="middle">{ideal}</text>
          <text x="331" y={tapeLbl} fill={PROF[prof]?.[1]} font-family="B612" font-weight="700" font-size="10" text-anchor="middle">{PROF[prof]?.[0]}</text>

          {#if headingOn}
            <rect x="126" y="254" width="130" height="30" fill="#4b5560" />
            {#each [60, 90, 120] as d (d)}
              <line x1={191 + (d - 90) * 1.3} y1="254" x2={191 + (d - 90) * 1.3} y2="264" stroke="#fff" stroke-width="1.5" />
              <text x={191 + (d - 90) * 1.3} y="276" fill="#fff" font-family="B612 Mono" font-size="11" text-anchor="middle">{String(d / 10).padStart(2, '0')}</text>
            {/each}
            <line x1="191" y1="248" x2="191" y2="266" stroke="#f6c343" stroke-width="2.6" />
          {/if}
        </svg>
      </div>

      <!-- ND -->
      <div class="glass nd">
        <svg viewBox="-160 -206 320 244" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Navigation display: {togo} spaces to the airport">
          {#each rings as r (r.d)}
            <path d={r.d} fill="none" stroke="#fff" stroke-width="1.4" stroke-dasharray={r.dash} />
            <text x={r.lx} y={r.ly} fill="#39c8f0" font-family="B612 Mono" font-size="9" text-anchor="end">{r.label}</text>
          {/each}
          <path d={arc(ROSE, -HALF, HALF)} fill="none" stroke="#fff" stroke-width="1.6" />
          {#each rose as c (c.x1)}
            <line x1={c.x1} y1={c.y1} x2={c.x2} y2={c.y2} stroke="#fff" stroke-width={c.w} />
            <text x={c.tx} y={c.ty} fill="#fff" font-family="B612" font-size={c.fs} text-anchor="middle" dominant-baseline="central">{c.t}</text>
          {/each}
          <path d="M0 -180 l-4 -8 h8 z" fill="#f6c343" />
          <line x1="0" y1="-150" x2="0" y2="-12" stroke="#f6c343" stroke-width="1" opacity=".5" />
          {#if rwyIn}
            <g transform="translate({rwy[0]} {rwy[1]})">
              <rect x="-4" y="-16" width="8" height="32" fill="none" stroke="#fff" stroke-width="2" />
              <line x1="0" y1="16" x2="0" y2="40" stroke="#ff4fd8" stroke-width="1.5" stroke-dasharray="4 4" />
            </g>
          {/if}
          {#each turnTabs as t (t.k)}
            <g aria-hidden="true">
              {#each t.marks as m (m.key)}
                <g transform="translate({m.x} {m.y}) rotate({m.rot}) scale({TIGHT() ? 0.8 : 1})">
                  {#if m.ok}<path d="M-3.4 -3 h6.8 l-3.4 6 z" fill={m.mid ? TURN_OK : 'none'} stroke={TURN_OK} stroke-width="1.5" stroke-linejoin="round" />
                  {:else}<path d="M-2.6 -2.6 l5.2 5.2 M2.6 -2.6 l-5.2 5.2" stroke={TURN_NO} stroke-width="1.8" stroke-linecap="round" />{/if}
                </g>
              {/each}
            </g>
          {/each}
          {#each dice as d (d.key)}
            <g transform="translate({d.x} {d.y})" aria-hidden="true">
              <rect x="-5.5" y="-5.5" width="11" height="11" rx="2" fill="#11161c" stroke="#9aa6b2" stroke-width="1" />
              <path d={TFC_PLANE} fill="#fff" />
            </g>
          {/each}
          {#each tgts as t (t.key)}
            <g role="button" tabindex="0" aria-label="Clear traffic {t.call}" onclick={() => clear(t.index)} onkeydown={(e) => e.key === 'Enter' && clear(t.index)} style="cursor: pointer">
              <circle cx={t.x} cy={t.y} r="18" fill="transparent" />
              <path d="M{t.x} {t.y - 6.5} L{t.x + 6.5} {t.y} L{t.x} {t.y + 6.5} L{t.x - 6.5} {t.y} Z" fill={t.c} />
              {#if t.call}<text x={t.x} y={t.y + 17} fill="#ff4fd8" stroke="#000" stroke-width="3" paint-order="stroke" font-family="B612 Mono" font-size="9" text-anchor="middle">{t.call}</text>{/if}
              {#if t.sub}<text x={t.lx} y={t.ly + 3} fill={t.c} font-family="B612 Mono" font-size="9">{t.sub}</text>{/if}
            </g>
          {/each}
          {#if ghost}
            <g class="ghost" aria-hidden="true">
              {#if ghost.out}
                <text x="0" y={ghost.y} fill="#39c8f0" font-family="B612 Mono" font-weight="700" font-size="10" text-anchor="middle">▲ TFC +{ghost.k}</text>
              {:else}
                <path d="M{ghost.x} {ghost.y - 8} L{ghost.x + 8} {ghost.y} L{ghost.x} {ghost.y + 8} L{ghost.x - 8} {ghost.y} Z" fill="#39c8f033" stroke="#39c8f0" stroke-width="1.6" stroke-dasharray="3 2" />
                {#if !(s.traffic[s.pos + ghost.k] ?? 0)}<text x={ghost.x + 11} y={ghost.y + 3} fill="#39c8f0" font-family="B612 Mono" font-weight="700" font-size="9">TFC {die}</text>{/if}
              {/if}
            </g>
          {/if}
          <path d="M0 -12 V12 M-12 -2 H12 M-5 9 H5" stroke="#f6c343" stroke-width="3" stroke-linecap="round" />
          <text x="-150" y="-192" fill="#fff" font-family="B612 Mono" font-size="10">SPD <tspan fill="#49d17d">{spd}</tspan> ALT <tspan fill="#49d17d">{alt}</tspan></text>
          {#if windOn}<text x="-150" y="-179" fill="#39c8f0" font-family="B612 Mono" font-size="10">WIND {windNow(s) > 0 ? '+' : ''}{windNow(s)}</text>{/if}
          <text x="150" y="-192" fill="#fff" font-family="B612 Mono" font-size="10" text-anchor="end">{title.code}</text>
          <text x="150" y="-179" fill="#ff4fd8" font-family="B612 Mono" font-size="10" text-anchor="end">{togo} TO GO</text>
          <text x="-103" y="0" fill="#fff" font-family="B612 Mono" font-size="9" text-anchor="middle">RNG · SPACES</text>
          <g role="button" tabindex="0" aria-label={tx('Zoom in', '放大')} onclick={() => range(-1)} onkeydown={(e) => e.key === 'Enter' && range(-1)} style="cursor: pointer">
            <rect x="-152" y="8" width="32" height="24" rx="4" fill="#1d232a" stroke="#56626e" />
            <text x="-136" y="21" fill="#fff" font-family="B612 Mono" font-weight="700" font-size="14" text-anchor="middle" dominant-baseline="central">−</text>
          </g>
          <text x="-103" y="21" fill="#39c8f0" font-family="B612 Mono" font-weight="700" font-size="14" text-anchor="middle" dominant-baseline="central">{s.range}</text>
          <g role="button" tabindex="0" aria-label={tx('Zoom out', '縮小')} onclick={() => range(1)} onkeydown={(e) => e.key === 'Enter' && range(1)} style="cursor: pointer">
            <rect x="-86" y="8" width="32" height="24" rx="4" fill="#1d232a" stroke="#56626e" />
            <text x="-70" y="21" fill="#fff" font-family="B612 Mono" font-weight="700" font-size="14" text-anchor="middle" dominant-baseline="central">+</text>
          </g>
          <g role="button" tabindex="0" aria-label={tx('Edit approach track', '編輯進場航道')} onclick={() => (trackOpen = true)} onkeydown={(e) => e.key === 'Enter' && (trackOpen = true)} style="cursor: pointer">
            <rect x="-46" y="8" width="34" height="24" rx="4" fill="#1d232a" stroke="#56626e" />
            <text x="-29" y="21" fill="#fff" font-family="B612 Mono" font-weight="700" font-size="10" text-anchor="middle" dominant-baseline="central">TRK</text>
          </g>
          <g font-family="B612" font-size="8.5" fill="#cfd8e0">
            <path d="M76 -18 l4 -4 l4 4 l-4 4 z" fill="#f6c343" /><text x="88" y="-15">AIRPLANE</text>
            <path d="M76 -6 l4 -4 l4 4 l-4 4 z" fill="#ff5a4f" /><text x="88" y="-3">NEXT SPACE</text>
            <rect x="78" y="3" width="4" height="9" fill="none" stroke="#fff" stroke-width="1.3" /><text x="88" y="10">AIRPORT</text>
            <g transform="translate(80 20)"><rect x="-5" y="-5" width="10" height="10" rx="1.5" fill="#11161c" stroke="#9aa6b2" /><path d={TFC_PLANE} fill="#fff" transform="scale(0.9)" /></g><text x="88" y="23">TRAFFIC ICON</text>
          </g>
        </svg>
      </div>

      <div class="col">
      <!-- Systems: what the board's switches show, for the Aerodynamics markers and the landing check. -->
      <button class="glass sys" onclick={() => (sysOpen = true)} aria-label={tx(`Landing Gear ${s.gear ?? 0} of 3, Flaps ${s.flaps ?? 0} of 4, Brakes ${brkName}. Tap to change`, `起落架 ${s.gear ?? 0}/3，襟翼 ${s.flaps ?? 0}/4，煞車 ${brkName}。點一下更改`)}>
        <span class="sl" style="color: #5b8cff">LDG GEAR</span>
        <svg width="48" height="13" viewBox="0 0 48 13" aria-hidden="true">
          {#each [0, 1, 2] as i (i)}{@const on = i < (s.gear ?? 0)}<path d="M{2 + i * 16} 1.5 h12 l-6 10 z" fill={on ? '#49d17d' : 'none'} stroke={on ? '#49d17d' : final ? '#ff5a4f' : '#56626e'} stroke-width="1.5" stroke-linejoin="round" />{/each}
        </svg>
        <span class="sl" style="color: #f08a24">FLAPS</span>
        <svg width="48" height="16" viewBox="0 0 48 16" aria-hidden="true">
          <path d="M3 4 Q14 1 22 3.5 L22 6 Q12 6 3 4 Z" fill="#cfd8e0" />
          {#each [0, 1, 2, 3] as i (i)}{@const on = i < (s.flaps ?? 0)}<circle cx={27 + i * 5.4} cy={5 + i * 2.6} r="2.1" fill={on ? '#49d17d' : 'none'} stroke={on ? '#49d17d' : final ? '#ff5a4f' : '#56626e'} stroke-width="1.2" />{/each}
        </svg>
        <span class="sv" style="color: {(s.flaps ?? 0) === 4 ? '#49d17d' : '#fff'}">{FLAP_NAMES[s.flaps ?? 0]}</span>
        <span class="sl" style="color: {ice ? '#8fd9f2' : '#5b8cff'}">{ice ? 'ICE BRK' : 'BRK'}</span>
        <span class="sv" style="color: {(s.brakes ?? 0) ? '#49d17d' : '#9aa6b2'}">{brkName}</span>
      </button>
      <!-- Every cockpit has the fuel gauge; it is greyed out when the scenario has no Kerosene. -->
      <svelte:element this={fuelOn ? 'button' : 'div'} class="glass fuel" class:off={!fuelOn} onclick={fuelOn ? () => (fuelOpen = true) : undefined} role={fuelOn ? undefined : 'img'}
        aria-label={fuelOn ? tx(`Kerosene ${s.fuel} of 20${hasModule('leak') ? ', leaking' : ''}. Tap to change`, `燃油 ${s.fuel}/20${hasModule('leak') ? '，洩漏中' : ''}。點一下更改`) : tx('Fuel: not used in this scenario', '燃油：此情境不使用')}>
          <span class="fl">FUEL{#if hasModule('leak')}<em class="lk">LEAK</em>{/if}</span>
          <svg width="30" height="96" viewBox="0 0 30 206" preserveAspectRatio="none" aria-hidden="true">
            <defs><linearGradient id="fuelg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4fa83a" /><stop offset=".35" stop-color="#e8d33a" /><stop offset=".7" stop-color="#ee6a2a" /><stop offset="1" stop-color="#d8262c" /></linearGradient></defs>
            <rect x="7" y="2" width="16" height="202" rx="4" fill="url(#fuelg)" />
            <rect x="7" y="2" width="16" height={202 * (1 - s.fuel / 20)} rx="4" fill="#000" opacity=".85" />
            {#each [0, 5, 10, 15, 20] as v (v)}<line x1="3" x2="7" y1={2 + 202 * (1 - v / 20)} y2={2 + 202 * (1 - v / 20)} stroke="#fff" stroke-width="1.4" />{/each}
            <path d="M2 {2 + 202 * (1 - s.fuel / 20)} l6 -5 v10 z M28 {2 + 202 * (1 - s.fuel / 20)} l-6 -5 v10 z" fill="#fff" />
          </svg>
          <span class="mono fv" style="color: {fuelOn && s.fuel <= 6 ? '#ff5a4f' : '#fff'}">{fuelOn ? s.fuel : 'OFF'}</span>
          {#if fuelWhere}<span class="dv">{fuelWhere}</span>{/if}
      </svelte:element>
      </div>
    </div>

    <!-- control strip -->
    <div class="strip">
      <button class="key" onclick={() => act(setAxis(s, -1), click)} aria-label={tx('Axis left', 'Axis 向左')}>◀ AXIS</button>
      <button class="key" onclick={() => act(setAxis(s, 1), click)} aria-label={tx('Axis right', 'Axis 向右')}>AXIS ▶</button>
      <div class="stepper b" class:glide inert={glide} role="group" aria-label={tx('Pilot Engine die (blue) and blue Aerodynamics marker', '機長引擎骰（藍）與藍色空氣動力標記')}>
        <button class="key k mk-btn" onclick={() => nudgeMarker('blue', -1)} aria-label={tx('Blue Aerodynamics marker down', '藍色空氣動力標記減')}>−</button>
        <button class="die-btn" onclick={() => (diePick = 'engB')} aria-label={tx(`Blue engine die ${s.engB}. Tap to change`, `藍色引擎骰 ${s.engB}。點一下更改`)}>
          <b>ENG</b>{#if glide}<EngineIcon side="blue" size={20} crossed />{:else}<svg viewBox="0 0 30 30" width="20" height="20" aria-hidden="true"><rect x="1" y="1" width="28" height="28" rx="6" fill="#2e5bd8" stroke="#ffffff55" stroke-width="1.2" />{#each PIPS[s.engB] as p (p)}<circle cx={7 + (p % 3) * 8} cy={7 + Math.floor(p / 3) * 8} r="2.6" fill="#fff" />{/each}</svg>{/if}
        </button>
        <button class="key k mk-btn" onclick={() => nudgeMarker('blue', 1)} aria-label={tx('Blue Aerodynamics marker up', '藍色空氣動力標記加')}>+</button>
      </div>
      <div class="stepper o" class:glide inert={glide} role="group" aria-label={tx('Co-Pilot Engine die (orange) and orange Aerodynamics marker', '副機長引擎骰（橙）與橙色空氣動力標記')}>
        <button class="key k mk-btn" onclick={() => nudgeMarker('orange', -1)} aria-label={tx('Orange Aerodynamics marker down', '橙色空氣動力標記減')}>−</button>
        <button class="die-btn" onclick={() => (diePick = 'engO')} aria-label={tx(`Orange engine die ${s.engO}. Tap to change`, `橙色引擎骰 ${s.engO}。點一下更改`)}>
          <b>ENG</b>{#if glide}<EngineIcon side="orange" size={20} crossed />{:else}<svg viewBox="0 0 30 30" width="20" height="20" aria-hidden="true"><rect x="1" y="1" width="28" height="28" rx="6" fill="#f08a24" stroke="#ffffff55" stroke-width="1.2" />{#each PIPS[s.engO] as p (p)}<circle cx={7 + (p % 3) * 8} cy={7 + Math.floor(p / 3) * 8} r="2.6" fill="#fff" />{/each}</svg>{/if}
        </button>
        <button class="key k mk-btn" onclick={() => nudgeMarker('orange', 1)} aria-label={tx('Orange Aerodynamics marker up', '橙色空氣動力標記加')}>+</button>
      </div>
      <button class="key belt" class:lit={beltOn && s.belt} class:off={!beltOn} onclick={belt} aria-pressed={beltOn && s.belt} aria-disabled={!beltOn}
        aria-label={!beltOn ? tx('Seatbelt sign: module not in this flight', '安全帶燈號：本航班沒有此模組') : s.belt ? tx('Seatbelt sign on', '安全帶燈號開') : tx('Seatbelt sign off', '安全帶燈號關')}>
        <svg width="26" height="18" viewBox="0 0 26 18" aria-hidden="true"><rect x="1" y="3" width="8.5" height="12" rx="2" fill="currentColor" /><rect x="3.6" y="7" width="3.3" height="4" rx="0.6" fill="var(--bgk)" /><path d="M15 9h-4.2M12.8 6.6 10.4 9l2.4 2.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" /><rect x="15.6" y="7.2" width="3.2" height="3.6" rx="0.5" fill="currentColor" /><rect x="18.4" y="5.5" width="6" height="7" rx="1.6" fill="currentColor" /></svg>
      </button>
      <div class="stepper t" class:due={toRoll > 0} role="group" aria-label={tx('Traffic die', '交通骰')}>
        <button class="key k" onclick={() => setDie(die <= 1 ? 6 : die - 1)} aria-label={tx('Traffic die down', '交通骰減')}>−</button>
        <button class="die-btn tfc" onclick={() => (diePick = 'tfc')} aria-label={tx(`Traffic die ${die}. Tap to change`, `交通骰 ${die}。點一下更改`)}>
          <b>TFC</b>
          <svg viewBox="0 0 30 30" width="20" height="20" aria-hidden="true"><rect x="1" y="1" width="28" height="28" rx="6" fill="#11161c" stroke="#9aa6b2" stroke-width="1.5" />{#each PIPS[die] as p (p)}<circle cx={7 + (p % 3) * 8} cy={7 + Math.floor(p / 3) * 8} r="2.6" fill="#fff" />{/each}</svg>
        </button>
        <button class="key k" onclick={() => setDie(die >= 6 ? 1 : die + 1)} aria-label={tx('Traffic die up', '交通骰加')}>+</button>
        <button class="key add" onclick={addTraffic} aria-label={tx(`Add a plane ${die} spaces ahead`, `在前方第 ${die} 格加飛機`)}>ADD ✈{#if toRoll > 0}<em>×{toRoll}</em>{/if}</button>
      </div>
      <div class="ann" style="--c: {annC}" role="status">{ann.text}</div>
      <button class="key appr" onclick={doFly} disabled={final || !!s.outcome || glide}>{final ? 'FINAL' : glide ? 'GLIDE' : mv ? 'APPR +' + mv : 'HOLD'}</button>
      <button class="key end" onclick={endClick}
        aria-label={final ? tx('Landing check', '降落檢查') : tx('End round', '結束回合')}>{final && !s.outcome ? 'LANDING' : 'END RND'}</button>
    </div>
  </div>
</div>

<!-- Sheets live in a layer turned with the stage, so in portrait they rise from the panel's bottom (screen left). -->
<div class="sheets" class:rot={portrait} style={portrait ? `width: ${vh}px; height: ${vw}px` : ''}>
<Sheet open={trackOpen} onclose={() => (trackOpen = false)} label={tx('Approach track', '進場航道')}>
  <div class="sh-head">
    <h2 class="title">{tx('APPROACH TRACK', '進場航道')}</h2>
    <span class="small muted sp-lbl">{tx('Spaces', '格數')}</span>
    <div class="seg stepper2" role="group" aria-label={tx('Spaces to go', '剩餘格數')}>
      <button onclick={() => apply(setTrackLength(s, togo - 1))} aria-label={tx('Fewer spaces', '減少格數')}>−</button>
      <span class="mono">{togo}</span>
      <button onclick={() => apply(setTrackLength(s, togo + 1))} aria-label={tx('More spaces', '增加格數')}>+</button>
    </div>
  </div>
  <p class="small muted">{tx('Match your physical approach track: planes on each space and the traffic die icons printed on it.', '對照實體進場航道：每格的飛機數和印著的交通骰圖示。')}</p>
  <div class="track list">
    {#each Array.from({ length: s.traffic.length - s.pos }, (_, k) => s.traffic.length - 1 - k) as i (i)}
      <div class="sp" class:cur={i === s.pos}>
        <span class="mono idx">{i === s.traffic.length - 1 ? tx('AIRPORT', '機場') : i === s.pos ? tx('NOW', '目前') : `+${i - s.pos}`}</span>
        <span class="lab">✈ {tx('Planes', '飛機')}</span>
        <div class="seg mini"><button onclick={() => apply(setSpace(s, i, 'traffic', -1))} aria-label="−">−</button><span class="mono">{s.traffic[i]}</span><button onclick={() => apply(setSpace(s, i, 'traffic', 1))} aria-label="+">+</button></div>
        <span class="lab">▣ {tx('Dice', '骰')}</span>
        <div class="seg mini"><button onclick={() => apply(setSpace(s, i, 'trafficDice', -1))} aria-label="−">−</button><span class="mono">{s.trafficDice[i]}</span><button onclick={() => apply(setSpace(s, i, 'trafficDice', 1))} aria-label="+">+</button></div>
      </div>
    {/each}
  </div>
</Sheet>

<Sheet dark open={sysOpen} onclose={() => (sysOpen = false)} label={tx('Systems', '系統')}>
  <h2 class="title">{tx('SYSTEMS', '系統')}</h2>
  <p class="small muted">{tx('Match the switches on your board. Gear and Flaps also move the Aerodynamics markers.', '跟棋盤上的開關一致。起落架與襟翼會同時移動氣動力標記。')}</p>
  <span class="syslbl c-blue">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5b8cff" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d={ICON_GEAR} /><circle cx="12" cy="16" r="5.5" /><circle cx="12" cy="16" r="1.8" fill="#5b8cff" /></svg>
    {tx('LANDING GEAR', '起落架')}
  </span>
  <div class="sysrow c-blue" role="group" aria-label={tx('Landing Gear', '起落架')}>
    {#each [0, 1, 2, 3] as n (n)}<button aria-pressed={(s.gear ?? 0) === n} onclick={() => act(setSwitches(s, 'gear', n), click)}>{n === 0 ? 'UP' : n}<small>{n === 3 ? tx('down', '放下') : `${n}/3`}</small></button>{/each}
  </div>
  <span class="syslbl c-orange">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f08a24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={ICON_FLAP} /></svg>
    {tx('FLAPS', '襟翼')}
  </span>
  <div class="sysrow c-orange" role="group" aria-label={tx('Flaps', '襟翼')}>
    {#each [0, 1, 2, 3, 4] as n (n)}<button aria-pressed={(s.flaps ?? 0) === n} onclick={() => act(setSwitches(s, 'flaps', n), click)}>{FLAP_NAMES[n]}<small>{n}/4</small></button>{/each}
  </div>
  <span class="syslbl c-blue">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5b8cff" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="2.2" /><path d="M17.5 5.5 a8.5 8.5 0 0 1 0 13" stroke-width="3.4" /></svg>
    {tx('BRAKES', '煞車')}
  </span>
  <div class="sysrow c-blue" role="group" aria-label={tx('Brakes', '煞車')}>
    {#each [0, 1, 2, 3] as n (n)}<button class:off={ice} aria-disabled={ice} aria-pressed={!ice && (s.brakes ?? 0) === n} onclick={() => { if (!ice) act({ brakes: n, msg: null }, click); }}>{BRAKE_NAMES[n]}<small>{n === 0 ? tx('none', '未放') : `≤ ${[0, 2, 4, 6][n]}`}</small></button>{/each}
    <button class="icekey" class:off={!ice} class:lit={ice} aria-disabled={!ice} aria-pressed={ice}
      aria-label={ice ? tx('Ice Brakes in play: set them below', '冰面煞車使用中：在下方設定') : tx('Ice Brakes: module not in this flight', '冰面煞車：本航班沒有此模組')}>
      <svg width="26" height="22" viewBox="0 0 24 22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={ICON_SNOW} /><path d="M4 17.5q2.5-2 5 0t5 0 M10 20.5q2.5-2 5 0t5 0" /></svg>
      <small>ICE</small>
    </button>
  </div>
  {#if ice}
    <span class="syslbl c-ice">{tx('ICE BRAKES · a pair of equal dice per space, left to right', '冰面煞車 · 每格需兩顆同點數骰，由左至右')}</span>
    <div class="sysrow c-ice" role="group" aria-label={tx('Ice Brakes', '冰面煞車')}>
      {#each ICE_BRAKE_VALUES as v, n (n)}<button aria-pressed={(s.brakes ?? 0) === n} onclick={() => act({ brakes: n, msg: null }, click)}>{ICE_NAMES[n]}<small>{n === 0 ? tx('no pairs', '未放') : `≤ ${v}`}</small></button>{/each}
    </div>
    <p class="small muted">{tx('To win, all four pairs must be placed (the marker goes past the 5), and your Speed must be 5 or less.', '要贏，四組骰子都要放上（標記越過 5），且速度不超過 5。')}</p>
  {/if}
</Sheet>

<Sheet dark open={fuelOpen} onclose={() => (fuelOpen = false)} label={tx('Kerosene', '燃油')}>
  <h2 class="title">{hasModule('leak') ? tx('KEROSENE · LEAK', '燃油 · 洩漏') : tx('KEROSENE', '燃油')} <span class="mono fuelnow" style="color: {s.fuel <= 6 ? '#ff5a4f' : '#49d17d'}">{s.fuel}/20</span></h2>
  <p class="small muted">{hasModule('leak') ? tx('Lose the die you place on Kerosene; with no die there, lose the engine gap + 1.', '扣掉放在燃油上的骰值；沒放骰時扣引擎差 + 1。') : tx('Lose the value of the die you place on Kerosene.', '扣掉放在燃油上的骰值。')}</p>
  <span class="syslbl">{tx('DIE ON KEROSENE', '燃油上的骰子')}</span>
  <div class="sysrow" role="group" aria-label={tx('Die on Kerosene', '燃油上的骰子')}>
    {#each [1, 2, 3, 4, 5, 6] as n (n)}<button onclick={() => burn(n)}>{n}<small>−{n}</small></button>{/each}
    {#if hasModule('leak')}<button onclick={() => burn(leakLoss(s))}>{tx('NO DIE', '無骰')}<small>−{leakLoss(s)}</small></button>{/if}
  </div>
  <span class="syslbl">{tx('ADJUST', '調整')}</span>
  <div class="sysrow" role="group" aria-label={tx('Adjust fuel', '調整燃油')}>
    <button onclick={() => burn(1)}>−1<small>{tx('fix', '修正')}</small></button>
    <button onclick={() => burn(-1)}>+1<small>{tx('fix', '修正')}</small></button>
    <button onclick={() => burn(s.fuel - 20)}>20<small>{tx('refuel', '加滿')}</small></button>
  </div>
</Sheet>

<Sheet dark open={soloOpen} onclose={() => (soloOpen = false)} label={tx('Solo', '單人')}>
  <h2 class="title">{tx('SOLO', '單人')} · {st.placed}/{SOLO_DICE}</h2>
  <p class="askend">{#if st.action === 'placeLead'}{tx(`Place 1 of your rolled ${colName(st.lead)} dice (${st.leadLeft} left).`, `放一顆已擲的${colName(st.lead)}骰（剩 ${st.leadLeft} 顆）。`)}{:else if st.action === 'rollOther'}{tx(`Roll 1 ${colName(st.other)} die and place it (${st.otherLeft} still to roll).`, `擲 1 顆${colName(st.other)}骰並放置（尚有 ${st.otherLeft} 顆要擲）。`)}{:else}{tx('All 8 dice are placed: end the round.', '8 顆骰都已放置：結束回合。')}{/if}</p>
  {#if st.action !== 'done'}<p class="askend">{tx('A Reroll may affect', '重擲可影響')}: <b>{st.reroll.lead}</b> {colName(st.lead)}{#if st.reroll.other}{' '}+ <b>1</b> {colName(st.other)}{/if}</p>{/if}
  <ul class="srules">
    <li>{tx(`This round ${colName(st.lead)} leads: roll all 4 ${colName(st.lead)} dice at the start.`, `本回合${colName(st.lead)}先：回合開始時擲 4 顆${colName(st.lead)}骰。`)}</li>
    <li>{tx('Then repeat: place 1 of those dice, roll 1 die of the other colour and place it.', '然後重複：放一顆，再擲一顆另一色骰並放置。')}</li>
    <li>{tx('Placement follows the normal colour and value rules. A Reroll only affects dice already rolled and not yet placed.', '放置照常遵守顏色與數值規則。重擲只影響已擲出但未放置的骰子。')}</li>
    <li>{tx('Tap the solo bar each time a die is placed. Undo fixes a wrong tap.', '每放好一顆骰點一下單人列。點錯可用 UNDO。')}</li>
  </ul>
  <p class="small muted scred">{tx('Solo variant v1.0 by Sylvain Couture (Nov 2023), a fan variant, not official rules.', 'Sylvain Couture 單人變體 v1.0（2023 年 11 月），粉絲規則，非官方。')} <a href={SOLO} target="_blank" rel="noopener">{tx('Variant on BGG ↗', 'BGG 上的變體 ↗')}</a></p>
  <div class="landacts">
    <button class="go" onclick={() => (soloOpen = false)}>{tx('OK', '好')}</button>
  </div>
</Sheet>

<Sheet dark open={endAsk} onclose={() => (endAsk = false)} label={tx('End round?', '結束回合？')}>
  <h2 class="title">{tx('END ROUND?', '結束回合？')}</h2>
  <p class="askend">{tx('Round', '回合')} <b>{s.round}</b> → <b>{s.round + 1}</b> · {tx('Altitude', '高度')} <b>{alt}</b> → <b>{altitude({ ...s, round: s.round + 1 })}</b></p>
  {#if glide}
    <p class="askend">{tx('Gliding: the plane advances 1 space', '滑翔：飛機前進 1 格')} · <b>{toGo(s)}</b> → <b>{Math.max(0, toGo(s) - 1)}</b> {tx('to go', '格剩餘')}</p>
    {#if advanceBreach(s, false) === 'collision'}<p class="askend warn">{tx('An Airplane is still on your position: ending the round is a collision.', '目前位置仍有飛機：結束回合會相撞。')}</p>
    {:else if turnBreach(s, false) >= 0}<p class="askend warn">{tx('The Axis is not on a permitted Turn position: ending the round loses the flight.', 'Axis 不在允許的轉彎位置：結束回合會失敗。')}</p>{/if}
  {/if}
  {#if solo && st.action !== 'done'}<p class="askend warn">{tx(`Solo: only ${st.placed} of ${SOLO_DICE} dice placed.`, `單人：只放了 ${st.placed} / ${SOLO_DICE} 顆骰。`)}</p>{/if}
  <div class="landacts">
    <button class="cancel" onclick={() => (endAsk = false)}>{tx('CANCEL', '取消')}</button>
    <button class="go" onclick={() => { endAsk = false; endRnd(); }}>{tx('END ROUND', '結束回合')}</button>
  </div>
</Sheet>

<Sheet dark open={landOpen} onclose={() => (landOpen = false)} label={tx('Landing check', '降落檢查')}>
  <h2 class="title">{tx('LANDING CHECK', '降落檢查')}</h2>
  <ul class="checks">
    {#each checks as c (c.id)}
      <li><b>{c.id}</b><span>{tx(...(CHECK_TXT[c.id] as [string, string]))}{#if c.id === 'D'}<span class="mono muted"> · {spd} ≤ {brk}</span>{/if}</span><span class="r" style="color: {c.ok ? '#49d17d' : '#ff5a4f'}">{c.ok ? '✓' : '✕'}</span></li>
    {/each}
  </ul>
  <p class="small muted">{tx('Also check any extra condition printed on your scenario card or module.', '也要檢查情境卡或模組上的額外條件。')}</p>
  <div class="landacts">
    <button class="ok" onclick={() => land(true)}>{tx('LANDED', '成功降落')}</button>
    <button class="no" onclick={() => land(false)}>{tx('CRASHED', '墜毀')}</button>
  </div>
</Sheet>

<Sheet dark open={diePick !== null} onclose={() => (diePick = null)} label={tx('Engine dice', '引擎骰')}>
  <h2 class="title">{diePick === 'tfc' ? tx('TRAFFIC DIE', '交通骰') : tx('ENGINE DICE', '引擎骰')}</h2>
  {#if diePick === 'tfc'}
    <div class="dp">
      <div class="faces" role="group" aria-label={tx('Traffic die', '交通骰')}>
        {#each [1, 2, 3, 4, 5, 6] as v (v)}
          <span class="fc"><button class="face k" aria-pressed={die === v} aria-label={String(v)} onclick={() => { setDie(v); click(); diePick = null; }}>
            <svg viewBox="0 0 30 30" width="34" height="34" aria-hidden="true">{#each PIPS[v] as p (p)}<circle cx={7 + (p % 3) * 8} cy={7 + Math.floor(p / 3) * 8} r="2.6" fill="currentColor" />{/each}</svg>
          </button><span class="fv mono" aria-hidden="true">{v}</span></span>
        {/each}
      </div>
    </div>
    <p class="small muted">{tx('Adds an Airplane token on the space the die shows, counting the Current Position as 1. Past the end of the track it goes on the Airport.', '在骰子點數所指的格放一個飛機標記，目前位置算第 1 格；超過航道末端就放在機場。')}</p>
  {/if}
  {#each [['engB', 'b', tx('Pilot · blue Engine die', '機長 · 藍色引擎骰')], ['engO', 'o', tx('Co-Pilot · orange Engine die', '副機長 · 橙色引擎骰')]] as [k, c, name] (k)}
    {#if diePick === 'both' || diePick === k}
      <div class="dp">
        <span class="small muted">{name}</span>
        <div class="faces" role="group" aria-label={name}>
          {#each [1, 2, 3, 4, 5, 6] as v (v)}
            <span class="fc"><button class="face {c}" aria-pressed={s[k as 'engB' | 'engO'] === v} aria-label={String(v)} onclick={() => pickDie(k as 'engB' | 'engO', v)}>
              <svg viewBox="0 0 30 30" width="34" height="34" aria-hidden="true">{#each PIPS[v] as p (p)}<circle cx={7 + (p % 3) * 8} cy={7 + Math.floor(p / 3) * 8} r="2.6" fill="currentColor" />{/each}</svg>
            </button><span class="fv mono" aria-hidden="true">{v}</span></span>
          {/each}
        </div>
      </div>
    {/if}
  {/each}
  {#if diePick !== 'tfc'}<p class="small muted">{tx('Speed = blue + orange', '速度 = 藍 + 橙')}{windOn ? tx(' + wind', ' + 風') : ''} = <b>{spd}</b> · {tx('Aerodynamics markers', '空氣動力標記')} {s.blue}–{s.orange}: {[tx('no move', '不前進'), tx('1 space', '1 格'), tx('2 spaces', '2 格')][mv]}</p>{/if}
  {#if diePick === 'both'}<button class="btn btn-primary" onclick={() => (diePick = null)}>{tx('Done', '完成')}</button>{/if}
</Sheet>
</div>

<style>
  .sheets { position: fixed; inset: 0; z-index: 40; pointer-events: none; }
  .sheets.rot { inset: auto; left: 50%; top: 50%; transform: translate(-50%, -50%) rotate(90deg); }
  .screen { position: fixed; inset: 0; background: #2a323b; overflow: hidden; }
  .stage {
    position: absolute; left: 50%; top: 50%; transform-origin: center;
    background: linear-gradient(180deg, #4a5560, #3a4450); color: #fff; font-family: var(--cockpit);
    display: flex; flex-direction: column; gap: 6px; padding: 6px 8px 8px;
  }
  .bezel { display: flex; align-items: center; gap: 6px; height: 26px; }
  /* Only the flight title gives way when the bezel is full (it ends in …); counters and buttons keep their size. */
  .bezel > * { flex: none; }
  .bezel > .ttl { flex: 0 1 auto; min-width: 0; }
  .bezel > .grow { flex: 1 1 0; }
  .bz { height: 26px; min-width: 34px; display: flex; align-items: center; justify-content: center; gap: 5px; padding: 0 9px; border: 0; border-radius: 6px; background: #2b333c; color: #cfd8e0; font: 700 11px var(--cockpit); letter-spacing: 0.08em; cursor: pointer; }
  .ttl { font: 700 11px var(--cockpit); color: #cfd8e0; letter-spacing: 0.12em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 330px; }
  .tmr { text-decoration: none; font: 700 12px var(--mono); color: #f6a623; min-width: 58px; }
  .tmr.hot { color: #ff5a4f; }
  .tmr.dead { background: #d8262c; color: #fff; }
  .room { text-decoration: none; font-size: 10px; gap: 6px; white-space: nowrap; flex: none; }
  .room b { font: 700 11px var(--mono); color: #fff; letter-spacing: 0.04em; white-space: nowrap; }
  .room i { font: 700 10px var(--mono); font-style: normal; padding: 1px 4px; border-radius: 4px; background: #2e5bd8; color: #fff; }
  .rdot { width: 7px; height: 7px; border-radius: 4px; background: #49d17d; }
  .first { font: 700 10px var(--cockpit); letter-spacing: 0.08em; padding: 3px 8px; border-radius: 5px; white-space: nowrap; color: #fff; }
  .first.pilot { background: #2e5bd8; }
  .first.copilot { background: #f08a24; color: #1a1206; }
  .solo { display: flex; align-items: center; gap: 6px; height: 26px; padding: 0 8px; border: 1px solid #3a4652; border-radius: 6px; background: #1d252e; cursor: pointer; }
  .solo .dots { display: flex; gap: 4px; }
  .solo .dots i { width: 9px; height: 9px; border-radius: 50%; border: 1.5px solid #5d6b78; box-sizing: border-box; }
  /* The next die to place: ringed in its colour. */
  .solo .dots i.next.blue { border: 2.5px solid #4d7cf0; }
  .solo .dots i.next.orange { border: 2.5px solid #f08a24; }
  .solo.done { border-color: #2f7d4f; background: #173726; }
  .solo .dots i.on.blue { background: #4d7cf0; border-color: #4d7cf0; }
  .solo .dots i.on.orange { background: #f08a24; border-color: #f08a24; }
  .bz.sinfo { font: 700 11px var(--cockpit); width: 24px; min-width: 24px; padding: 0; justify-content: center; }
  .srules { margin: 0 0 8px; padding-left: 18px; color: #cfd8e0; font-size: 0.86rem; display: flex; flex-direction: column; gap: 4px; }
  .scred { text-align: center; color: #9fb0c0; }
  .scred a { color: inherit; }
  .rr b { color: #f6c343; font-size: 13px; }
  .rr:disabled { opacity: 0.4; cursor: default; }
  .cof { padding: 0 2px; gap: 0; cursor: default; }
  .cof span { padding: 0 2px; white-space: nowrap; display: flex; align-items: center; gap: 5px; }
  .cof b { color: #f6c343; font-size: 13px; }
  .cof button { width: 20px; height: 26px; border-radius: 5px; border: 0; background: none; color: #cfd8e0; font: 700 15px var(--cockpit); cursor: pointer; }
  .cof button:disabled { opacity: 0.35; cursor: default; }
  .bz svg { flex: none; }
  .nofl { font: 700 10px var(--cockpit); color: #f6c343; text-decoration: none; padding: 3px 8px; border: 1px solid #f6c343; border-radius: 5px; }
  .grow { flex: 1; }
  .mid { flex: 1; display: flex; gap: 8px; min-height: 0; }
  .glass { border-radius: 8px; background: #000; box-shadow: 0 0 0 4px #1d232a, inset 0 0 0 1px #333; }
  .pfd { width: 382px; flex: none; }
  .nd { flex: 1; display: flex; align-items: center; justify-content: center; min-width: 0; }
  .nd svg { width: 100%; height: 100%; }
  .ghost { animation: ghost 1s ease-in-out infinite alternate; }
  @keyframes ghost { from { opacity: 1; } to { opacity: 0.6; } }
  @media (prefers-reduced-motion: reduce) { .ghost { animation: none; } }
  .adi { transition: transform .5s cubic-bezier(.3,1.3,.5,1); }
  .fuel.off { filter: grayscale(1); opacity: 0.35; }
  .col { width: 60px; flex: none; display: flex; flex-direction: column; gap: 8px; }
  .fuel { flex: 1; min-height: 0; text-decoration: none; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; padding: 6px 0; }
  .sys { border: 0; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 7px 0 6px; color: #fff; }
  .sl { font: 700 8.5px var(--cockpit); color: #cfd8e0; letter-spacing: 0.06em; margin-top: 2px; }
  .sv { font: 700 11px var(--mono); line-height: 1; }
  .fuelnow { margin-left: 8px; font-size: 0.9em; }
  button.fuel { border: 0; font: inherit; color: inherit; cursor: pointer; }
  .sysrow { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 6px; }
  .sysrow button { min-height: 44px; border-radius: 9px; border: 1.5px solid #56626e; background: #11161c; color: #e8eef3; font: 700 13px var(--mono); cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; }
  .sysrow button small { font: 600 10px var(--font); color: #9fb0c0; }
  .sysrow button[aria-pressed='true'] { border-color: #49d17d; color: #49d17d; box-shadow: 0 0 10px #49d17d44; }
  .syslbl { display: flex; align-items: center; gap: 7px; font: 700 11px var(--cockpit); color: #cfd8e0; letter-spacing: 0.08em; margin-top: 6px; }
  .syslbl[class*='c-'] { font-size: 15px; gap: 9px; margin-top: 10px; }
  .syslbl[class*='c-'] svg { width: 24px; height: 24px; }
  .c-blue { --rc: #5b8cff; }
  .c-orange { --rc: #f08a24; }
  .c-ice { --rc: #8fd9f2; }
  .syslbl[class*='c-'] { color: var(--rc); }
  .sysrow button.off { opacity: 0.35; cursor: not-allowed; }
  .icekey { color: #8fd9f2; }
  .icekey.lit { border-color: #8fd9f2 !important; box-shadow: 0 0 10px #8fd9f244 !important; color: #8fd9f2 !important; background: #0e2a38 !important; }
  .icekey small { color: inherit !important; font-family: var(--cockpit) !important; letter-spacing: 0.08em; }
  .checks { list-style: none; padding: 0; margin: 4px 0 0; display: flex; flex-direction: column; gap: 6px; }
  .checks li { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 9px; background: #11161c; font-size: 0.92rem; }
  .checks b { width: 24px; height: 24px; border-radius: 6px; display: grid; place-items: center; background: #2b333c; font: 700 12px var(--mono); flex: none; }
  .checks .r { margin-left: auto; font: 700 14px var(--mono); }
  .landacts { display: flex; gap: 8px; justify-content: center; margin-top: 6px; }
  .landacts button { min-height: 44px; padding: 0 18px; border-radius: 10px; border: 0; font: 700 13px var(--cockpit); cursor: pointer; }
  .landacts .ok { background: #49d17d; color: #062010; }
  .landacts .no { background: #e5383b; color: #fff; }
  .fl { display: flex; flex-direction: column; align-items: center; gap: 2px; font: 700 9.5px var(--cockpit); color: #cfd8e0; }
  .fv { font: 700 15px var(--mono); }
  .dv { font: 800 9px var(--cockpit); color: #39c8f0; letter-spacing: 0.06em; }
  .lk { font: 800 8px var(--cockpit); font-style: normal; color: #1a1206; background: #f6c343; border-radius: 3px; padding: 1px 4px; letter-spacing: 0.06em; }

  .strip { display: flex; gap: 5px; align-items: stretch; height: 40px; }
  .key { min-height: 38px; border-radius: 8px; border: 0; background: var(--key); color: #fff; font: 700 11.5px var(--cockpit); cursor: pointer; padding: 0 9px; box-shadow: inset 0 -2px 0 #222a33; white-space: nowrap; }
  .key:active { transform: translateY(1px); }
  .stepper.glide { opacity: 0.4; filter: grayscale(0.6); }
  .glide { opacity: 0.45; }
  .stepper { display: flex; align-items: center; gap: 2px; padding: 0 3px; border-radius: 8px; }
  .stepper .k { min-height: 32px; padding: 0 7px; background: #1d232a; }
  .stepper b { font: 700 8px var(--cockpit); letter-spacing: 0.06em; }
  .stepper.b { background: #16213f; box-shadow: inset 0 0 0 1.5px #5b8cff; }
  .stepper.b b { color: #5b8cff; }
  .stepper.o { background: #3a2412; box-shadow: inset 0 0 0 1.5px #f08a24; }
  .stepper.o b { color: #f08a24; }
  .die-btn { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 34px; min-width: 44px; padding: 0 4px; border: 0; border-radius: 6px; background: #0006; color: #fff; cursor: pointer; line-height: 1; gap: 1px; overflow: hidden; }
  .die-btn b { font: 700 7px var(--cockpit); letter-spacing: 0.06em; }
  .stepper .mk-btn, .stepper.t .k { background: transparent; box-shadow: none; }
  .stepper.b .mk-btn { color: #cfdcff; }
  .stepper.o .mk-btn { color: #ffe0c2; }
  .dp { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
  .faces { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; width: 100%; max-width: 360px; margin: 0 auto; }
  .fc { display: flex; flex-direction: column; align-items: center; gap: 3px; }
  .fc .face { width: 100%; }
  .fv { font: 700 0.75rem var(--mono); color: #9fb0c0; }
  .dp > .small { text-align: center; }
  .face { display: grid; place-items: center; aspect-ratio: 1; border: 2px solid transparent; border-radius: 10px; cursor: pointer; color: #fff; }
  .face.b { background: #2e5bd8; }
  .face.o { background: #f08a24; }
  .face.k { background: #11161c; }
  .die-btn { gap: 2px; }
  .die-btn.tfc b { color: #cfd8e0; }
  .face[aria-pressed='true'] { border-color: #f6c343; box-shadow: 0 0 0 2px #1d232a inset, 0 0 10px #f6c34366; }
  .face.k { border-color: #56626e; }
  .stepper.t { background: #1a1f25; box-shadow: inset 0 0 0 1.5px #9aa6b2; }
  .stepper.t b { color: #cfd8e0; }
  .stepper.t.due { box-shadow: inset 0 0 0 1.5px #f6c343, 0 0 8px #f6c34366; }
  .add { min-height: 32px; padding: 0 7px; background: #56626e; }
  .add em { font-style: normal; color: #f6c343; margin-left: 3px; }
  .belt { --bgk: var(--key); display: flex; align-items: center; justify-content: center; padding: 0 10px; }
  .belt.lit { --bgk: #f6c343; background: #f6c343; color: #1b2a5c; box-shadow: inset 0 -2px 0 #b98d1c, 0 0 10px #f6c34388; }
  .belt.off { --bgk: #2b323a; background: #2b323a; color: #6b7682; opacity: 0.55; cursor: not-allowed; }
  .ann { flex: 1; min-width: 0; display: flex; align-items: center; justify-content: center; border-radius: 8px; background: #000; border: 1.5px solid var(--c); color: var(--c); font: 700 10.5px var(--mono); text-align: center; padding: 0 6px; overflow: hidden; }
  .appr { background: #39c8f0; color: #0b1a3a; box-shadow: inset 0 -2px 0 #1f8fb0; }
  .appr:disabled { background: #2b333c; color: #9aa6b2; box-shadow: none; cursor: default; }
  .end { background: #f6c343; color: #1b2a5c; box-shadow: inset 0 -2px 0 #b98d1c; }
  .askend { text-align: center; margin: 4px 0 10px; color: #cfd8e0; }
  .askend b { color: #fff; }
  .askend.warn { color: #ff5a4f; font-weight: 700; }
  .landacts .go { background: #f6c343; color: #1b2a5c; }
  .landacts .cancel { background: #2b333c; color: #e8eef3; }

  .sh-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .stepper2 { align-items: center; }
  .stepper2 button, .mini button { flex: none; width: 34px; background: #fff; }
  .sp-lbl { margin-left: auto; }
  .stepper2 span { min-width: 54px; text-align: center; font-size: 0.8rem; }
  .track { max-height: 50dvh; overflow: auto; }
  .sp { display: flex; align-items: center; gap: 8px; padding: 6px 10px; }
  .sp.cur { background: #fff7dc; }
  .idx { min-width: 64px; font: 700 0.75rem var(--mono); }
  .lab { font: 700 0.75rem var(--font); color: var(--muted); }
  .mini { align-items: center; padding: 2px; }
  .mini button { width: 30px; min-height: 30px; }
  .mini span { min-width: 22px; text-align: center; font-size: 0.85rem; }
</style>
