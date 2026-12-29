import { emptyData, completeData, type AppData } from '../../src/domain/types';
import { mergeData, purgeTombstones } from '../../src/domain/merge';
import { CATALOG } from '../../src/domain/exercises';
import { START_PLANS, dueOn, estimateMinutes, exercises, finishWorkout, lastSets, movePlanDay, plans, suggest, switchGear, variants, videoUrl, weekCount } from '../../src/domain/sport';

const MO = '2026-12-21', DI = '2026-12-22', MI = '2026-12-23';
const withPlan = (weekdays: number[]): AppData => {
  const d = emptyData(0);
  const p = START_PLANS[0];
  return { ...d, plans: { [p.id]: { ...p, updatedAt: 1, weekdays } } };
};
const done = (d: AppData, date: string, sets: { exerciseId: string; amount: number; weight?: number }[], short = false) =>
  finishWorkout({ planId: START_PLANS[0].id, title: 'Ganzkörper', date, minutes: 20, short, sets: sets.map((s) => ({ name: 'x', target: 10, ...s })) })(d, 5);

test('alte Daten ohne Sport werden ergänzt und nichts geht verloren', () => {
  const alt: any = emptyData(3);
  alt.tasks.a = { id: 'a', updatedAt: 1, title: 'A', date: null, durationMin: 30, done: false };
  for (const k of ['exercises', 'plans', 'planDays', 'workouts']) delete alt[k];
  const neu = completeData(alt);
  expect(neu.tasks.a.title).toBe('A');
  expect(neu.workouts).toEqual({});
  expect(() => purgeTombstones(neu, 1, 1)).not.toThrow();
  const local = done(withPlan([0]), MO, [{ exerciseId: 'kniebeuge', amount: 10 }]);
  expect(Object.keys(mergeData(local, completeData(alt)).workouts)).toHaveLength(1);
});

test('Übungen: vollständig beschrieben, IDs eindeutig, jede Kraft-Bewegung mit allen drei Varianten', () => {
  expect(new Set(CATALOG.map((e) => e.id)).size).toBe(CATALOG.length);
  for (const e of CATALOG) {
    expect(e.steps.length, e.id).toBeGreaterThanOrEqual(3);
    expect(e.watch, e.id).toBeTruthy();
    expect(e.art.length, e.id).toBe(2);
  }
  const strength = CATALOG.filter((e) => !['Ausdauer', 'Ausgleich'].includes(e.area));
  for (const m of new Set(strength.map((e) => e.movement))) {
    expect(new Set(strength.filter((e) => e.movement === m).map((e) => e.gear)), m).toEqual(new Set(['hanteln', 'baender', 'eigengewicht']));
  }
});

test('mitgelieferte Pläne verweisen auf vorhandene Übungen', () => {
  for (const p of START_PLANS) for (const i of p.items) expect(CATALOG.some((e) => e.id === i.exerciseId), i.exerciseId).toBe(true);
});

test('eigene Änderungen überschreiben Mitgeliefertes, eigene Übungen kommen dazu', () => {
  const d = emptyData(0);
  const k = CATALOG.find((e) => e.id === 'kniebeuge')!;
  d.exercises.kniebeuge = { ...k, updatedAt: 1, name: 'Meine Kniebeuge' };
  d.exercises.neu = { ...k, id: 'neu', updatedAt: 1, name: 'Wandsitz' };
  expect(exercises(d)).toHaveLength(CATALOG.length + 1);
  expect(variants(d, 'kniebeuge').map((e) => e.name)).toEqual(expect.arrayContaining(['Meine Kniebeuge', 'Wandsitz']));
});

test('ausgeblendeter mitgelieferter Plan kommt nicht zurück', () => {
  const d = emptyData(0);
  d.plans[START_PLANS[0].id] = { ...START_PLANS[0], updatedAt: 1, hidden: true };
  expect(plans(purgeTombstones(d, 1e13, 1)).some((p) => p.id === START_PLANS[0].id)).toBe(false);
});

test('fällig nach Wochentag; verschieben nimmt es vom alten Tag', () => {
  const d = withPlan([0]);
  expect(dueOn(d, MO).map((p) => p.id)).toEqual([START_PLANS[0].id]);
  expect(dueOn(d, DI)).toEqual([]);
  const m = movePlanDay(START_PLANS[0].id, MO, DI)(d, 2);
  expect(dueOn(m, MO)).toEqual([]);
  expect(dueOn(m, DI)).toHaveLength(1);
  expect(dueOn(m, '2026-12-28')).toHaveLength(1);
});

test('Verschieben nimmt die Uhrzeit mit', () => {
  const d = movePlanDay(START_PLANS[0].id, MO, DI)(withPlan([0]), 1);
  const id = `${START_PLANS[0].id}_${DI}`;
  d.planDays[id] = { ...d.planDays[id], time: '17:00' };
  const m = movePlanDay(START_PLANS[0].id, DI, MI)(d, 2);
  expect(m.planDays[`${START_PLANS[0].id}_${MI}`]).toMatchObject({ on: true, time: '17:00' });
  expect(m.planDays[id]).toMatchObject({ on: false });
});

test('Abschluss zählt fürs Wochenziel und hakt die Routine „Sport“ ab, Kurzpläne nicht', () => {
  const d = withPlan([0]);
  d.routines.s = { id: 's', updatedAt: 1, title: 'Sport', weekdays: [0], order: 0 };
  const kurz = done(d, MO, [{ exerciseId: 'nacken', amount: 30 }], true);
  expect(weekCount(kurz, MI)).toBe(0);
  expect(kurz.routineChecks[`s_${MO}`]).toBeUndefined();
  const lang = done(d, MO, [{ exerciseId: 'kniebeuge', amount: 10 }]);
  expect(weekCount(lang, MI)).toBe(1);
  expect(weekCount(lang, '2026-12-28')).toBe(0);
  expect(lang.routineChecks[`s_${MO}`].done).toBe(true);
});

test('Gerätewechsel tauscht gegen die gleichwertige Übung und passt die Vorgabe an', () => {
  const d = emptyData(0);
  const item = { id: 'i', exerciseId: 'kniebeuge', sets: 3, target: 12, rest: 60 };
  expect(switchGear(d, item, 'hanteln')).toMatchObject({ exerciseId: 'kniebeuge-kh', sets: 3, target: 12 });
  expect(switchGear(d, { ...item, exerciseId: 'seitneigen-kh' }, 'eigengewicht')).toMatchObject({ exerciseId: 'seitstuetz', target: 20 });
  const nacken = { ...item, exerciseId: 'nacken' };
  expect(switchGear(d, nacken, 'hanteln')).toBe(nacken);
});

test('Steigerung: erst Wiederholungen, dann Gewicht; nicht geschafft bleibt gleich', () => {
  let d = done(withPlan([0]), MO, [{ exerciseId: 'kniebeuge-kh', amount: 10, weight: 8 }, { exerciseId: 'kniebeuge-kh', amount: 10, weight: 8 }]);
  const ex = CATALOG.find((e) => e.id === 'kniebeuge-kh')!;
  expect(suggest(ex, lastSets(d, ex.id))).toEqual({ amount: 12, weight: 8 });
  d = done(withPlan([0]), MO, [{ exerciseId: 'kniebeuge-kh', amount: 15, weight: 8 }]);
  expect(suggest(ex, lastSets(d, ex.id))).toEqual({ amount: 10, weight: 9 });
  d = done(withPlan([0]), MO, [{ exerciseId: 'kniebeuge-kh', amount: 7, weight: 8 }]);
  expect(suggest(ex, lastSets(d, ex.id))).toEqual({ amount: 10, weight: 8 });
  expect(suggest(ex, [])).toBeNull();
});

test('YouTube: Suche als Standard, eigener Link nur mit https', () => {
  const e = CATALOG[0];
  expect(videoUrl(e)).toBe(`https://www.youtube.com/results?search_query=${encodeURIComponent(e.name + ' richtige Ausführung')}`);
  expect(videoUrl({ ...e, video: 'https://youtu.be/abc' })).toBe('https://youtu.be/abc');
  expect(videoUrl({ ...e, video: 'javascript:alert(1)' })).toContain('/results?');
});

test('Dauer: Kurzplan bleibt unter zehn Minuten', () => {
  const d = emptyData(0);
  expect(estimateMinutes(d, START_PLANS.find((p) => p.short)!)).toBeLessThanOrEqual(10);
});
