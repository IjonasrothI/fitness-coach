// M9: Strukturierte Ausdauer-Einheiten (Intervalle, Tempo, Pyramiden) – planen und eintragen.
// Reine Funktionen – testbar.
import { INTERVAL_FORMATS } from './endurance';
import type { EnduranceType, Sport, Workout, WorkoutBlock, WorkoutSegment, WorkoutSplit } from './types';

/** Anzeige „4:00", „1:30", „45 s" */
export function secStr(sec: number): string {
  if (sec < 60) return `${sec} s`;
  const m = Math.floor(sec / 60), s = sec % 60;
  return s ? `${m}:${String(s).padStart(2, '0')} min` : `${m} min`;
}
const mStr = (m: number) => (m >= 1000 ? `${(m / 1000).toLocaleString('de-DE')} km` : `${m} m`);
const paceTxt = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

export function segStr(s: WorkoutSegment): string {
  const amount = s.m ? mStr(s.m) : secStr(s.sec ?? 0);
  const target = s.pace ? ` @ ${paceTxt(s.pace)} /km` : s.watt ? ` @ ${s.watt} W` : '';
  return amount + target;
}
const REST_LABEL = { jog: 'traben', walk: 'gehen', stand: 'stehen' } as const;
const restStr = (s: WorkoutSegment) => `${s.m ? mStr(s.m) : secStr(s.sec ?? 0)} ${REST_LABEL[s.how ?? 'jog']}`;

export function blockStr(b: WorkoutBlock): string {
  const work = segStr(b.work);
  const core = b.reps > 1 ? `${b.reps} × ${work}` : work;
  return b.rest && b.reps > 1 ? `${core}, Pause ${restStr(b.rest)}` : core;
}

/** Lesbare Zeilen für Vorschlag/Verlauf */
export function workoutLines(w: Workout, sport?: Sport): string[] {
  const out: string[] = [];
  const [ein, aus] = sport === 'run' ? ['einlaufen', 'auslaufen'] : sport ? ['einfahren', 'ausfahren'] : ['einlaufen/-fahren', 'auslaufen/-fahren'];
  if (w.warmup?.sec) out.push(`${secStr(w.warmup.sec)} ${ein}`);
  w.blocks.forEach((b, i) => {
    out.push(blockStr(b));
    if (b.after?.sec && i < w.blocks.length - 1) out.push(`danach ${restStr(b.after)}`);
  });
  if (w.cooldown?.sec) out.push(`${secStr(w.cooldown.sec)} ${aus}`);
  return out;
}

export function workoutTitle(w: Workout): string {
  if (w.name) return w.name;
  if (w.blocks.length === 1) return blockStr({ ...w.blocks[0]!, rest: undefined });
  return w.blocks.map((b) => (b.reps > 1 ? `${b.reps}×` : '') + (b.work.m ? mStr(b.work.m) : secStr(b.work.sec ?? 0))).join(' · ');
}

/** Sekunden eines Abschnitts; Distanzen über die Ziel-Pace oder eine Ersatz-Pace geschätzt */
function segSec(s: WorkoutSegment | undefined, fallbackPace: number): number {
  if (!s) return 0;
  if (s.sec) return s.sec;
  if (s.m) return Math.round((s.m / 1000) * (s.pace ?? fallbackPace));
  return 0;
}

/** Geschätzte Gesamtdauer in Sekunden (easyPace für Trabpausen/Distanzen ohne Ziel) */
export function workoutSeconds(w: Workout, easyPace = 360): number {
  let t = segSec(w.warmup, easyPace) + segSec(w.cooldown, easyPace);
  w.blocks.forEach((b, i) => {
    t += b.reps * segSec(b.work, easyPace * 0.8);
    if (b.rest) t += (b.reps - 1) * segSec(b.rest, easyPace * 1.3);
    if (b.after && i < w.blocks.length - 1) t += segSec(b.after, easyPace * 1.3);
  });
  return t;
}

/** Alle harten Wiederholungen der Reihe nach (für das Eintragen je Intervall) */
export function workReps(w: Workout): { block: number; rep: number; seg: WorkoutSegment }[] {
  const out: { block: number; rep: number; seg: WorkoutSegment }[] = [];
  w.blocks.forEach((b, bi) => { for (let r = 0; r < b.reps; r++) out.push({ block: bi, rep: r, seg: b.work }); });
  return out;
}

/** Pace eines Splits in s/km (aus Zeit + Distanz, oder direkt eingetragen) */
export function splitPace(sp: WorkoutSplit, seg: WorkoutSegment): number | null {
  if (sp.pace) return sp.pace;
  const sec = sp.sec ?? seg.sec, m = sp.m ?? seg.m;
  return sec && m ? (sec * 1000) / m : null;
}

export interface SplitStats { avgPace?: number; avgWatt?: number; fade?: number; spread?: number; count: number }

/** Auswertung der Intervalle: Ø, Abfall (letztes Drittel vs. erstes) und Streuung */
export function splitStats(w: Workout, splits: (WorkoutSplit | null)[]): SplitStats {
  const reps = workReps(w);
  const paces: number[] = [], watts: number[] = [];
  reps.forEach((r, i) => {
    const sp = splits[i];
    if (!sp) return;
    const p = splitPace(sp, r.seg);
    if (p) paces.push(p);
    if (sp.watt) watts.push(sp.watt);
  });
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const series = paces.length >= 3 ? paces : watts.length >= 3 ? watts.map((x) => -x) : [];
  let fade: number | undefined, spread: number | undefined;
  if (series.length >= 3) {
    const k = Math.max(1, Math.floor(series.length / 3));
    const first = avg(series.slice(0, k)), last = avg(series.slice(-k));
    // > 0 = gegen Ende langsamer bzw. weniger Watt
    fade = (last - first) / Math.abs(first);
    spread = (Math.max(...series) - Math.min(...series)) / Math.abs(avg(series));
  }
  return {
    avgPace: paces.length ? Math.round(avg(paces)) : undefined,
    avgWatt: watts.length ? Math.round(avg(watts)) : undefined,
    fade, spread, count: Math.max(paces.length, watts.length)
  };
}

/** Rückmeldung zur Gleichmäßigkeit (Pacing) */
export function pacingNote(st: SplitStats): { kind: 'good' | 'info'; text: string } | null {
  if (st.fade === undefined) return null;
  if (st.fade > 0.05) return { kind: 'info', text: `Die letzten Intervalle waren ${Math.round(st.fade * 100)} % langsamer als die ersten. Nächstes Mal etwas ruhiger beginnen – gleichmäßig bringt mehr Zeit im Zielbereich.` };
  if (st.fade < -0.05) return { kind: 'info', text: 'Du bist deutlich schneller geworden. Wahrscheinlich ging zu Beginn mehr – nächstes Mal etwas zügiger starten.' };
  if ((st.spread ?? 0) <= 0.04) return { kind: 'good', text: 'Sehr gleichmäßig gelaufen – genau so sollen Intervalle aussehen.' };
  return null;
}

// ---------- Vorlagen ----------

const T = (sec: number): WorkoutSegment => ({ sec });
const jog = (sec: number, how: WorkoutSegment['how'] = 'jog'): WorkoutSegment => ({ sec, how });

export interface Preset { id: string; label: string; sports: Sport[] | 'all'; type: EnduranceType; make: () => Workout }

export const PRESETS: Preset[] = [
  { id: '4x4', label: '4 × 4 min', sports: 'all', type: 'intervals', make: () => ({ warmup: T(600), blocks: [{ reps: 4, work: T(240), rest: jog(180) }], cooldown: T(600) }) },
  { id: '6x3', label: '6 × 3 min', sports: 'all', type: 'intervals', make: () => ({ warmup: T(600), blocks: [{ reps: 6, work: T(180), rest: jog(120) }], cooldown: T(600) }) },
  { id: '5x1000', label: '5 × 1000 m', sports: ['run'], type: 'intervals', make: () => ({ warmup: T(900), blocks: [{ reps: 5, work: { m: 1000 }, rest: jog(150) }], cooldown: T(600) }) },
  { id: '8x400', label: '8 × 400 m', sports: ['run'], type: 'intervals', make: () => ({ warmup: T(900), blocks: [{ reps: 8, work: { m: 400 }, rest: jog(90) }], cooldown: T(600) }) },
  { id: '3015', label: '30/15 s', sports: 'all', type: 'intervals', make: () => ({ warmup: T(600), blocks: [{ reps: 13, work: T(30), rest: jog(15) , after: jog(180) }, { reps: 13, work: T(30), rest: jog(15) }], cooldown: T(600) }) },
  { id: 'pyr', label: 'Pyramide 1-2-3-2-1', sports: 'all', type: 'intervals', make: () => ({ warmup: T(600), blocks: [60, 120, 180, 120, 60].map((s) => ({ reps: 1, work: T(s), after: jog(Math.round(s / 2)) })), cooldown: T(600) }) },
  { id: 'tempo3x10', label: 'Tempo 3 × 10 min', sports: 'all', type: 'tempo', make: () => ({ warmup: T(600), blocks: [{ reps: 3, work: T(600), rest: jog(180) }], cooldown: T(300) }) },
  { id: 'tempo20', label: 'Tempo 20 min am Stück', sports: 'all', type: 'tempo', make: () => ({ warmup: T(900), blocks: [{ reps: 1, work: T(1200) }], cooldown: T(600) }) }
];

export const presetsFor = (sport: Sport, type?: EnduranceType) =>
  PRESETS.filter((p) => (p.sports === 'all' || p.sports.includes(sport)) && (!type || p.type === type));

/** Struktur passend zum Coach-Vorschlag (gleiche Formate wie bisher als Text) */
export function workoutFor(type: EnduranceType, minutes: number, format = 0): Workout | null {
  if (type === 'tempo') {
    const n = minutes >= 50 ? 3 : 2;
    return { warmup: T(600), blocks: [{ reps: n, work: T(600), rest: jog(180) }], cooldown: T(Math.max(300, (minutes - 10 - n * 10 - (n - 1) * 3) * 60)) };
  }
  if (type !== 'intervals') return null;
  const f = INTERVAL_FORMATS[format % INTERVAL_FORMATS.length]!;
  const long = minutes >= 45;
  let blocks: WorkoutBlock[];
  if (f.name === '30/15 s') {
    const series = long ? 3 : 2;
    blocks = Array.from({ length: series }, (_, i) => ({ reps: 13, work: T(30), rest: jog(15), after: i < series - 1 ? jog(180) : undefined }));
  } else if (f.name === '4 × 4 min') {
    blocks = [long ? { reps: 4, work: T(240), rest: jog(180) } : { reps: 5, work: T(180), rest: jog(120) }];
  } else {
    blocks = [{ reps: long ? 6 : 4, work: T(180), rest: jog(120) }];
  }
  const w: Workout = { warmup: T(600), blocks };
  const rest = minutes * 60 - workoutSeconds(w);
  w.cooldown = T(Math.max(300, Math.round(rest / 60) * 60));
  return w;
}

/** Ziel-Pace/Watt auf alle harten Abschnitte setzen, die noch keins haben */
export function withTarget(w: Workout, t: { pace?: number; watt?: number }): Workout {
  return { ...w, blocks: w.blocks.map((b) => ({ ...b, work: { ...b.work, pace: b.work.pace ?? t.pace, watt: b.work.watt ?? t.watt } })) };
}

export const emptyBlock = (): WorkoutBlock => ({ reps: 4, work: T(180), rest: jog(120) });

// ---------- Heute gewählte Einheit (nur auf diesem Gerät, für den Tag) ----------

export interface TodayWorkout { sport: Sport; type: EnduranceType; workout: Workout }
const key = (pid: string, day: string) => `fc:workout:${pid}:${day}`;

export function loadTodayWorkout(pid: string, day: string): TodayWorkout | null {
  try {
    const raw = localStorage.getItem(key(pid, day));
    return raw ? (JSON.parse(raw) as TodayWorkout) : null;
  } catch { return null; }
}
export function saveTodayWorkout(pid: string, day: string, w: TodayWorkout | null): void {
  try {
    if (w) localStorage.setItem(key(pid, day), JSON.stringify(w));
    else localStorage.removeItem(key(pid, day));
  } catch { /* Speicher nicht verfügbar */ }
}

/** Ziel aus den Zonen: Mitte des Intervall- bzw. Tempobereichs */
export function zoneTarget(z: { tempo: { paceSec?: [number, number]; power?: [number, number] }; intervals: { paceSec?: [number, number]; power?: [number, number] } }, type: EnduranceType, sport: Sport, power: boolean): { pace?: number; watt?: number } {
  const r = type === 'tempo' ? z.tempo : z.intervals;
  const mid = (x?: [number, number]) => (x ? Math.round((x[0] + x[1]) / 2) : undefined);
  if (sport === 'run') return { pace: mid(r.paceSec) };
  return power ? { watt: mid(r.power) } : {};
}
