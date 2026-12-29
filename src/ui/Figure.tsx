/**
 * Zeichnet eine Übungshaltung aus einer Kurzschrift (Winkel in Grad: 0 = rechts, 90 = unten).
 * Seitlich: „Rumpf Oberschenkel Unterschenkel Oberarm Unterarm [/ hinteres Bein und hinterer Arm] Hilfsmittel“
 * Von vorn: „vorn Oberarm Unterarm Oberschenkel Unterschenkel Hilfsmittel“ (gespiegelt für die linke Seite)
 */
type P = [number, number];
const W = 210, H = 200, GROUND = 190;
const TORSO = 46, THIGH = 36, SHIN = 36, UPPER = 26, LOWER = 24;
const go = ([x, y]: P, deg: number, len: number): P => [x + len * Math.cos((deg * Math.PI) / 180), y + len * Math.sin((deg * Math.PI) / 180)];
const mirror = (deg: number) => 180 - deg;

interface Limbs { shoulder: P; elbow: P; hand: P; hip: P; knee: P; ankle: P; toe: P }
interface Pose { front: boolean; near: Limbs; far: Limbs; neck: P; head: P; pelvis: P; has: (f: string) => boolean }

export function parsePose(art: string): Pose {
  const [first, second = ''] = art.split('/');
  const words = `${first} ${second}`.split(/\s+/).filter(Boolean);
  const nums = (s: string) => s.split(/\s+/).filter((w) => /^-?\d+$/.test(w)).map(Number);
  const has = (f: string) => words.includes(f);
  const value = (f: string) => Number(words.find((w) => new RegExp(`^${f}-?\\d+$`).test(w))?.slice(f.length) ?? 0);
  const front = has('vorn');
  const pelvis: P = [0, 0];

  if (front) {
    const [upper, lower, thigh, shin] = nums(first);
    const lean = -90 + value('neige');
    const neck = go(pelvis, lean, has('gebeugt') ? 24 : TORSO);
    const side = (s: 1 | -1): Limbs => {
      const a = (deg: number) => (s === 1 ? deg : mirror(deg));
      const shoulder = go(neck, lean + 90, 17 * s);
      const elbow = go(shoulder, a(upper), UPPER);
      const hip: P = [8 * s, 0];
      const knee = go(hip, a(thigh), THIGH);
      const ankle = go(knee, a(shin), SHIN);
      return { shoulder, elbow, hand: go(elbow, a(lower), LOWER), hip, knee, ankle, toe: go(ankle, a(35), 7) };
    };
    const head = has('gebeugt') ? go(neck, 90, 2) : go(neck, lean + value('kopf'), 18);
    return { front, near: side(1), far: side(-1), neck, head, pelvis, has };
  }

  const [torso, thigh, shin, upper, lower] = nums(first);
  const [thigh2 = thigh, shin2 = shin, upper2 = upper, lower2 = lower] = nums(second);
  const neck = go(pelvis, torso, TORSO);
  const limbs = (t: number, s: number, u: number, l: number): Limbs => {
    const knee = go(pelvis, t, THIGH);
    const ankle = go(knee, s, SHIN);
    const elbow = go(neck, u, UPPER);
    const foot = has('zehen') ? 55 : has('fussvor') ? -35 : has('fusshoch') ? -95 : s > 60 && s < 118 ? 0 : s > 170 && t > 60 && t < 135 ? 180 : s - 90;
    return { shoulder: neck, elbow, hand: go(elbow, l, LOWER), hip: pelvis, knee, ankle, toe: go(ankle, foot, 11) };
  };
  return { front, near: limbs(thigh, shin, upper, lower), far: limbs(thigh2, shin2, upper2, lower2), neck, head: go(neck, torso, 18), pelvis, has };
}

const path = (...ps: P[]) => ps.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

export function Figure({ art, label }: { art: string; label?: string }) {
  const p = parsePose(art);
  const { near, far, has } = p;
  const pts: [P, number][] = [[p.pelvis, 8], [p.neck, 7], [p.head, 10]];
  for (const l of [near, far]) pts.push([l.elbow, 4], [l.hand, 4], [l.knee, 5], [l.ankle, 4], [l.toe, 3]);
  const floor = Math.max(...pts.map(([q, r]) => q[1] + r));
  const xs = pts.flatMap(([q, r]) => [q[0] - r, q[0] + r]);
  const dx = W / 2 - (Math.min(...xs) + Math.max(...xs)) / 2;
  const dy = GROUND - floor;

  const bench = (x1: number, x2: number, top: number) => (
    <g className="fig-bench">
      <rect x={x1} y={top} width={x2 - x1} height={8} rx={3} />
      <path d={`M${x1 + 9} ${top + 8}V${floor}M${x2 - 9} ${top + 8}V${floor}`} />
    </g>
  );
  const dumbbell = ([x, y]: P, key: string) => (
    <g key={key} className="fig-tool"><path d={`M${x - 9} ${y}H${x + 9}`} strokeWidth={4} /><path d={`M${x - 10} ${y - 6}V${y + 6}M${x + 10} ${y - 6}V${y + 6}`} strokeWidth={6} /></g>
  );
  const band = (d: string, key: string) => <path key={key} className="fig-band" d={d} />;
  const hands = has('kh1') ? [near.hand] : p.front ? [near.hand, far.hand] : [near.hand];

  const limb = (l: Limbs, cls: string) => (
    <g className={cls}>
      <path className="leg" d={path(l.hip, l.knee, l.ankle)} />
      <path className="shoe" d={path(l.ankle, l.toe)} />
    </g>
  );
  const arm = (l: Limbs, cls: string) => (
    <g className={cls}>
      <path className="arm" d={path(l.shoulder, l.elbow, l.hand)} />
      {(has('handhoch') || has('handtief')) && l === near && <path className="arm" d={path(l.hand, go(l.hand, has('handhoch') ? -90 : 90, 10))} />}
    </g>
  );
  const doorX = Math.max(near.hand[0], near.elbow[0]) + 8;

  return (
    <svg className="figure" viewBox={`0 0 ${W} ${H}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path className="fig-floor" d={`M12 ${GROUND + 2}H${W - 12}`} />
      <g transform={`translate(${dx.toFixed(1)} ${dy.toFixed(1)})`}>
        {has('tuer') && <path className="fig-frame" d={`M${-doorX} ${floor}V${floor - 172}H${doorX}V${floor}`} />}
        {has('laufband') && <path className="fig-frame" d={`M-52 ${floor + 1}H46L58 ${floor - 84}H42`} />}
        {has('bank') && bench(p.neck[0] - 30, p.pelvis[0] + 8, p.pelvis[1] + 8)}
        {has('schulterbank') && bench(p.neck[0] - 26, p.neck[0] + 10, p.neck[1] + 8)}
        {has('stuetzbank') && bench(far.hand[0] - 24, far.hand[0] + 34, far.hand[1] + 4)}
        {limb(far, p.front ? 'near' : 'far')}
        {!p.front && arm(far, 'far')}
        {limb(near, 'near')}
        <path className="torso" d={p.front ? path(go(far.shoulder, 0, 6), go(near.shoulder, 180, 6), near.hip, far.hip) + 'Z' : path(p.pelvis, p.neck)} />
        <path className="arm neck" d={path(p.neck, p.head)} />
        <circle className="head" cx={p.head[0]} cy={p.head[1]} r={10} />
        {has('fussband') && band(path(near.toe, near.hand), 'a')}
        {has('fussband') && p.front && band(path(far.toe, far.hand), 'b')}
        {has('fussband1') && band(path(near.toe, near.hand), 'a')}
        {has('handband') && band(path(far.hand, near.hand), 'a')}
        {has('rueckenband') && band(path(near.hand, [p.neck[0] - 9, p.neck[1] + 7]), 'a')}
        {has('knieband') && band(path(go(near.knee, 0, 7), go(near.knee, 180, 7)), 'a')}
        {has('beinband') && band(path(near.hand, [(far.hip[0] + far.knee[0]) / 2 + 6, (far.hip[1] + far.knee[1]) / 2 + 6]), 'a')}
        {p.front && arm(far, 'near')}
        {arm(near, 'near')}
        {(has('kh') || has('kh1')) && hands.map((h, i) => dumbbell(h, String(i)))}
        {has('huefthantel') && dumbbell([p.pelvis[0] + 4, p.pelvis[1] - 11], 'h')}
        {has('sz') && <g className="fig-tool"><circle cx={near.hand[0]} cy={near.hand[1]} r={11} fill="none" strokeWidth={5} /><circle cx={near.hand[0]} cy={near.hand[1]} r={2} strokeWidth={3} /></g>}
        {has('kreis') && <path className="fig-arrow" d={`M${p.neck[0] + 20} ${p.neck[1] - 4}a14 14 0 1 0 2 12m0 0l5 -7m-5 7l-8 -4`} />}
      </g>
    </svg>
  );
}
