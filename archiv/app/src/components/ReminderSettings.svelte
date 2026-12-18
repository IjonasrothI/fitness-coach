<script lang="ts">
  import Toggle from './Toggle.svelte';
  import { REMINDER_TEXT, reminderSetup } from '../lib/reminders';
  import { app } from '../lib/state.svelte';
  import type { Profile } from '../lib/types';

  let { profile }: { profile: Profile } = $props();

  // svelte-ignore state_referenced_locally
  const start = reminderSetup(profile);
  let morning = $state(start.morning);
  let evening = $state(start.evening);
  let openCheckIn = $state(start.openCheckIn);
  let copied = $state<string | null>(null);
  let saved = $state(false);

  async function save() {
    await app.save({ ...profile, reminders: { morning, evening, openCheckIn } });
    saved = true;
    setTimeout(() => (saved = false), 2000);
  }
  async function copy(kind: 'morning' | 'evening') {
    try {
      await navigator.clipboard.writeText(REMINDER_TEXT[kind]);
      copied = kind;
      setTimeout(() => (copied = null), 2000);
    } catch { /* Zwischenablage nicht verfügbar */ }
  }
</script>

<h2>Erinnerungen</h2>
<div class="card">
  <div class="grid2">
    <label class="field"><span>Morgens</span><input type="time" bind:value={morning} /></label>
    <label class="field"><span>Abends</span><input type="time" bind:value={evening} /></label>
  </div>
  <Toggle label="Morgens direkt mit dem Check-in starten" hint="Öffnest du die App vor 12 Uhr ohne Check-in, kommt er sofort" bind:checked={openCheckIn} />
  <button class="primary block" onclick={save}>{saved ? 'Gespeichert ✓' : 'Speichern'}</button>
  <p class="small muted">Ab etwa 30 Minuten vor der Abendzeit steht die Abendroutine oben auf „Heute".</p>
</div>

<details class="card guide">
  <summary><b>So richtest du die Erinnerung ein</b> (einmalig, ca. 2 Minuten)</summary>
  <p class="small">Web-Apps dürfen auf dem iPhone keine Mitteilungen zu festen Uhrzeiten schicken. Das übernimmt die Kurzbefehle-App – kostenlos und ohne Server.</p>
  <ol class="small">
    <li>Öffne <b>Kurzbefehle</b> → unten <b>Automation</b> → <b>+</b> (bzw. „Neue Automation").</li>
    <li>Wähle <b>Tageszeit</b> → Uhrzeit <b>{morning}</b> → <b>Täglich</b>.</li>
    <li>Stelle <b>Sofort ausführen</b> ein und schalte „Bei Ausführung benachrichtigen" aus → <b>Weiter</b>.</li>
    <li><b>Neue leere Automation</b> → Aktion <b>„Mitteilung anzeigen"</b> suchen und hinzufügen.</li>
    <li>Text einfügen:
      <button class="copy" onclick={() => copy('morning')}>{copied === 'morning' ? 'Kopiert ✓' : 'Morgen-Text kopieren'}</button>
    </li>
    <li>Fertig. Für abends dasselbe mit <b>{evening}</b>:
      <button class="copy" onclick={() => copy('evening')}>{copied === 'evening' ? 'Kopiert ✓' : 'Abend-Text kopieren'}</button>
    </li>
  </ol>
  <p class="small muted">Ein Tippen auf die Mitteilung öffnet die Kurzbefehle-App, nicht den Coach – öffne den Coach danach über sein Symbol auf dem Home-Bildschirm. Morgens startet er dann direkt mit dem Check-in.</p>
</details>

<style>
  .guide summary { cursor: pointer; }
  .guide ol { padding-left: 20px; }
  .guide li { margin: 6px 0; }
  .copy { display: block; margin-top: 6px; min-height: 36px; font-size: 14px; }
</style>
