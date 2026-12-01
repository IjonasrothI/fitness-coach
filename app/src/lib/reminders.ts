// M9: Erinnerungen. Eine PWA kann auf dem iPhone keine zeitgesteuerten Mitteilungen auslösen –
// deshalb übernimmt eine Kurzbefehle-Automation die Mitteilung, die App reagiert beim Öffnen.
import type { Profile, ReminderSetup } from './types';

export const DEFAULT_REMINDERS: ReminderSetup = { morning: '07:00', evening: '19:30', openCheckIn: true };

export const reminderSetup = (p: Profile): ReminderSetup => ({ ...DEFAULT_REMINDERS, ...p.reminders });

const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** Morgens (vor 12 Uhr) ohne Check-in → Formular direkt öffnen. */
export function shouldOpenCheckIn(r: ReminderSetup, hasCheckIn: boolean, now = new Date()): boolean {
  return r.openCheckIn && !hasCheckIn && now.getHours() < 12;
}

/** Ab der Abend-Uhrzeit (minus 30 min) steht die Abendroutine oben. */
export function isEvening(r: ReminderSetup, now = new Date()): boolean {
  return now.getHours() * 60 + now.getMinutes() >= minutesOf(r.evening) - 30;
}

export const REMINDER_TEXT = {
  morning: 'Guten Morgen! Check-in und Morgenroutine warten – dauert nur ein paar Minuten.',
  evening: 'Zeit für die Abendroutine – 10 lockere Minuten.'
} as const;
