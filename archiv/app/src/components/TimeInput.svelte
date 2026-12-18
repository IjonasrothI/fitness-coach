<script lang="ts">
  import { parseDuration, parsePace } from '../lib/endurance';

  /** Zeit (mm:ss, reine Zahl = Minuten) oder Pace (mm:ss /km) als Textfeld mit Prüfung */
  let { value = $bindable(), kind = 'time', label, placeholder = '', small = false }:
    { value: number | undefined; kind?: 'time' | 'pace'; label: string; placeholder?: string; small?: boolean } = $props();

  const fmt = (v: number | undefined) => {
    if (!v) return '';
    const h = Math.floor(v / 3600), m = Math.floor((v % 3600) / 60), s = Math.round(v % 60);
    return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
  };
  // svelte-ignore state_referenced_locally
  let text = $state(fmt(value));
  let bad = $state(false);
  // svelte-ignore state_referenced_locally
  let own: number | undefined = value;
  $effect(() => {
    // Wert wurde von außen geändert (z. B. Vorlage) → Text nachziehen
    const v = value;
    if (v !== own) { own = v; text = fmt(v); bad = false; }
  });
  function input() {
    if (text.trim() === '') { bad = false; own = undefined; value = undefined; return; }
    const v = kind === 'pace' ? parsePace(text) : parseDuration(text);
    bad = v === null;
    if (v !== null) { own = v; value = v; }
  }
</script>

<label class="field" class:small>
  <span>{label}</span>
  <input type="text" inputmode="decimal" {placeholder} bind:value={text} oninput={input} class:bad aria-invalid={bad} />
</label>

<style>
  .bad { border-color: var(--warn) !important; }
  .small input { min-height: 40px; padding: 6px 8px; }
</style>
