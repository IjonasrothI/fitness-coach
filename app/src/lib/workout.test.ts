import { describe, expect, it } from 'vitest';
import { pacingNote, PRESETS, splitStats, workoutFor, workoutLines, workoutSeconds, workoutTitle, workReps } from './workout';
import { isEvening, shouldOpenCheckIn, DEFAULT_REMINDERS } from './reminders';

describe('Strukturierte Einheiten', () => {
  it('Vorschlag 4×4 passt zur Dauer', () => {
    const w = workoutFor('intervals', 45, 0)!;
    expect(w.blocks[0]).toMatchObject({ reps: 4, work: { sec: 240 } });
    expect(Math.abs(workoutSeconds(w) - 45 * 60)).toBeLessThanOrEqual(5 * 60);
  });
  it('30/15 hat Serien mit Pause dazwischen', () => {
    const w = workoutFor('intervals', 45, 2)!;
    expect(w.blocks).toHaveLength(3);
    expect(w.blocks[0]!.after?.sec).toBe(180);
    expect(w.blocks[2]!.after).toBeUndefined();
    expect(workReps(w)).toHaveLength(39);
  });
  it('lockere Einheiten haben keine Struktur', () => {
    expect(workoutFor('easy', 45)).toBeNull();
  });
  it('Texte für Anzeige', () => {
    const w = PRESETS.find((p) => p.id === '5x1000')!.make();
    expect(workoutTitle(w)).toBe('5 × 1 km');
    expect(workoutLines(w)).toContain('5 × 1 km, Pause 2:30 min traben');
    const pyr = PRESETS.find((p) => p.id === 'pyr')!.make();
    expect(workoutTitle(pyr)).toBe('1 min · 2 min · 3 min · 2 min · 1 min');
  });
  it('Splits: Pace aus Zeit über Distanz, Abfall erkannt', () => {
    const w = PRESETS.find((p) => p.id === '5x1000')!.make();
    const st = splitStats(w, [{ sec: 240 }, { sec: 242 }, { sec: 250 }, { sec: 258 }, { sec: 265 }]);
    expect(st.avgPace).toBe(251);
    expect(st.fade!).toBeGreaterThan(0.05);
    expect(pacingNote(st)?.text).toMatch(/langsamer/);
    const even = splitStats(w, [{ sec: 240 }, { sec: 241 }, { sec: 239 }, { sec: 240 }, { sec: 241 }]);
    expect(pacingNote(even)?.kind).toBe('good');
  });
  it('fehlende Splits werden ignoriert', () => {
    const w = PRESETS.find((p) => p.id === '4x4')!.make();
    const st = splitStats(w, [{ pace: 270 }, null, {}]);
    expect(st.count).toBe(1);
    expect(st.fade).toBeUndefined();
  });
});

describe('Erinnerungen', () => {
  it('Check-in morgens automatisch, nicht nachmittags oder wenn schon erledigt', () => {
    const r = DEFAULT_REMINDERS;
    expect(shouldOpenCheckIn(r, false, new Date('2026-12-01T07:10:00'))).toBe(true);
    expect(shouldOpenCheckIn(r, true, new Date('2026-12-01T07:10:00'))).toBe(false);
    expect(shouldOpenCheckIn(r, false, new Date('2026-12-01T14:00:00'))).toBe(false);
    expect(shouldOpenCheckIn({ ...r, openCheckIn: false }, false, new Date('2026-12-01T07:10:00'))).toBe(false);
  });
  it('Abend beginnt 30 min vor der Erinnerung', () => {
    expect(isEvening(DEFAULT_REMINDERS, new Date('2026-12-01T19:00:00'))).toBe(true);
    expect(isEvening(DEFAULT_REMINDERS, new Date('2026-12-01T18:59:00'))).toBe(false);
  });
});
