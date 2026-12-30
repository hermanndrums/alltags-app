import type { Repeat } from './types';
import { addDays, parseISODate, toISODate, weekdayIndex } from './dates';

export interface QuickParts {
  title: string;
  /** fehlt = kein Tag genannt, null = „irgendwann“ */
  date?: string | null;
  time?: string;
  durationMin?: number;
  repeat?: Pick<Repeat, 'every' | 'unit'>;
}

const WEEKDAYS = ['montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag', 'sonntag'];
const MONTHS = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
// Bewusst ohne Lookbehind: ältere iPhones kennen das nicht und würden die ganze App nicht laden.
const PRE = '(^|[\\s,;(])';
const END = '(?=$|[\\s,;.!?)])';
const LEAD = '(?:(?:um|ab|gegen)\\s+)?';
const T = '(\\d{1,2})(?:[:.](\\d{2}))?';
const pad = (n: number) => String(n).padStart(2, '0');

const clock = (h: string | number, m: string | number = 0): string | null =>
  Number(h) <= 23 && Number(m) <= 59 ? `${pad(Number(h))}:${pad(Number(m))}` : null;
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

/** Liest Tag und Uhrzeit aus einem Satz wie „Saiten kaufen morgen 9 Uhr“. */
export function parseQuick(text: string, today: string, repeats = true): QuickParts {
  let rest = text.trim();
  /** Sucht ein Muster; liefert `read` einen Wert, wird die Stelle aus dem Text genommen. */
  function take<R>(pattern: string, read: (m: RegExpExecArray) => R | null, flags = 'iu'): R | null {
    const m = new RegExp(PRE + pattern, flags).exec(rest);
    const value = m && read(m);
    if (!m || value === null) return null;
    rest = `${rest.slice(0, m.index)}${m[1]} ${rest.slice(m.index + m[0].length)}`;
    return value;
  }

  const byDate = (d: string, mo: number, y?: string): string | null => {
    const make = (year: number) => {
      const iso = `${year}-${pad(mo)}-${pad(Number(d))}`;
      return toISODate(parseISODate(iso)) === iso ? iso : null;
    };
    if (y) return make(Number(y) < 100 ? 2000 + Number(y) : Number(y));
    const year = Number(today.slice(0, 4));
    const iso = make(year);
    return iso && iso >= today ? iso : make(year + 1);
  };
  const weekday = `(?:(?:am|nächsten|kommenden)\\s+)*(${WEEKDAYS.join('|')})${END}`;
  const readWeekday = (m: RegExpExecArray) => {
    if (/jeden\s*$/i.test(rest.slice(0, m.index))) return null;
    return addDays(today, (WEEKDAYS.indexOf(m[2].toLowerCase()) - weekdayIndex(today) + 7) % 7 || 7);
  };

  type Rep = { every: number; unit: Repeat['unit']; date?: string };
  const UNIT = { tag: 'day', woche: 'week', monat: 'month', jahr: 'month' } as const;
  const rep: Rep | null = !repeats ? null
    : take(`jeden\\s+(${WEEKDAYS.join('|')})${END}`, (m): Rep => ({ every: 1, unit: 'week', date: addDays(today, (WEEKDAYS.indexOf(m[2].toLowerCase()) - weekdayIndex(today) + 7) % 7) }))
    ?? take(`(?:an\\s+)?jede[nm]\\s+Monatsersten${END}`, (): Rep => {
      const d = parseISODate(today);
      return { every: 1, unit: 'month', date: d.getDate() === 1 ? today : toISODate(new Date(d.getFullYear(), d.getMonth() + 1, 1)) };
    })
    ?? take(`jede[ns]?\\s+(Tag|Woche|Monat|Jahr)${END}`, (m): Rep => ({ every: /jahr/i.test(m[2]) ? 12 : 1, unit: UNIT[m[2].toLowerCase() as keyof typeof UNIT] }))
    ?? take(`(täglich|wöchentlich|monatlich|jährlich)${END}`, (m): Rep => {
      const w = m[2].toLowerCase();
      return { every: w === 'jährlich' ? 12 : 1, unit: w === 'täglich' ? 'day' : w === 'wöchentlich' ? 'week' : 'month' };
    })
    ?? take(`alle\\s+(\\d{1,2})\\s+(Tage|Wochen|Monate)${END}`, (m): Rep | null =>
      (Number(m[2]) ? { every: Number(m[2]), unit: /^t/i.test(m[3]) ? 'day' : /^w/i.test(m[3]) ? 'week' : 'month' } : null));
  let date: string | null | undefined =
    take(`(?:am\\s+)?(\\d{1,2})\\.\\s*(${MONTHS.join('|')})(?:\\s+(\\d{4}))?${END}`, (m) => byDate(m[2], MONTHS.indexOf(m[3].toLowerCase()) + 1, m[4]))
    ?? take(`(?:am\\s+)?(\\d{1,2})\\.\\s?(\\d{1,2})\\.(\\d{4}|\\d{2})?${END}`, (m) => byDate(m[2], Number(m[3]), m[4]))
    ?? undefined;
  if (date) take(weekday, readWeekday); // „Samstag, 2. Januar“: der Wochentag gehört dazu
  else {
    const near = (m: RegExpExecArray) => {
      // „Guten Morgen“ ist kein Tag: großgeschrieben zählt nur am Satzanfang.
      if (/^\p{Lu}/u.test(m[2]) && rest.slice(0, m.index).trim()) return null;
      return addDays(today, { heute: 0, morgen: 1, übermorgen: 2 }[m[2].toLowerCase()]!);
    };
    date = take(`([Hh]eute|[Üü]bermorgen|[Mm]orgen)${END}`, near, 'u') ?? take(weekday, readWeekday) ?? undefined;
  }
  if (date === undefined && take(`irgendwann${END}`, () => true)) date = null;

  if (date === undefined && rep?.date) date = rep.date;

  let time: string | undefined;
  let durationMin: number | undefined;
  const range = take(`(?:von\\s+)?${T}(?:\\s*Uhr)?\\s*(?:bis|-|–)\\s*${T}(\\s*Uhr)?${END}`, (m) => {
    if (!/uhr|:/i.test(m[0])) return null;
    const a = clock(m[2], m[3]);
    const b = clock(m[4], m[5]);
    return a && b && minutes(b) > minutes(a) ? { a, min: minutes(b) - minutes(a) } : null;
  });
  if (range) { time = range.a; durationMin = range.min; } else {
    time = take(`${LEAD}(\\d{1,2})[:.](\\d{2})\\s*Uhr${END}`, (m) => clock(m[2], m[3]))
      ?? take(`${LEAD}(\\d{1,2}):(\\d{2})${END}`, (m) => clock(m[2], m[3]))
      ?? take(`${LEAD}(\\d{1,2})\\s*Uhr(?:\\s*(\\d{2}))?${END}`, (m) => clock(m[2], m[3]))
      ?? take(`${LEAD}halb\\s+(\\d{1,2})${END}`, (m) => (Number(m[2]) >= 1 && Number(m[2]) <= 12 ? clock(Number(m[2]) === 1 ? 12 : Number(m[2]) - 1, 30) : null))
      ?? take(`um\\s+(\\d{1,2})${END}(?!\\s*(?:€|%|Euro|Prozent|Cent|Minuten|Stunden|Tage))`, (m) => clock(m[2]))
      ?? undefined;
  }

  const untouched = date === undefined && time === undefined && !rep;
  const title = untouched ? text.trim() : rest.replace(/\s+/g, ' ').replace(/\s+([,;.!?])/g, '$1').replace(/([,;])(?:\s*[,;])+/g, '$1').replace(/^[\s,;–-]+|[\s,;–-]+$/g, '');
  return { title, ...(date !== undefined && { date }), ...(time && { time }), ...(durationMin && { durationMin }), ...(rep && { repeat: { every: rep.every, unit: rep.unit } }) };
}
