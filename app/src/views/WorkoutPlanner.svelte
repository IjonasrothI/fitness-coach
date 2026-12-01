<script lang="ts">
  import WorkoutEditor from '../components/WorkoutEditor.svelte';
  import { SPORT_LABELS, TYPE_LABELS } from '../lib/endurance';
  import { app } from '../lib/state.svelte';
  import { workoutLines, workoutTitle, type TodayWorkout } from '../lib/workout';
  import type { EnduranceType, Profile, Sport, Workout } from '../lib/types';

  interface Props { profile: Profile; sports: Sport[]; initial: TodayWorkout; onclose: (w: TodayWorkout | null) => void }
  let { profile, sports, initial, onclose }: Props = $props();

  // svelte-ignore state_referenced_locally
  let sport = $state<Sport>(initial.sport);
  // svelte-ignore state_referenced_locally
  let type = $state<EnduranceType>(initial.type);
  // svelte-ignore state_referenced_locally
  let workout = $state<Workout>(structuredClone($state.snapshot(initial.workout)));
  let name = $state('');
  let savedTpl = $state(false);
  let templates = $derived(profile.workoutTemplates ?? []);
  let power = $derived(sport === 'bikeIndoor' && profile.endurance.bikeIndoorPower);
  let valid = $derived(workout.blocks.length > 0 && workout.blocks.every((b) => (b.work.sec ?? 0) > 0 || (b.work.m ?? 0) > 0));

  async function saveTemplate() {
    const n = name.trim() || workoutTitle(workout);
    const t: Workout = { ...$state.snapshot(workout), name: n };
    await app.save({ ...profile, workoutTemplates: [...templates.filter((x) => x.name !== n), t] });
    savedTpl = true;
    setTimeout(() => (savedTpl = false), 2000);
  }
  async function removeTemplate(n: string) {
    if (!confirm(`Vorlage „${n}" löschen?`)) return;
    await app.save({ ...profile, workoutTemplates: templates.filter((x) => x.name !== n) });
  }
  function useTemplate(t: Workout) { workout = structuredClone($state.snapshot(t)); }
  function done() { onclose({ sport, type, workout: $state.snapshot(workout) }); }
</script>

<main>
  <button class="ghost" onclick={() => onclose(null)}>Abbrechen</button>
  <h1>Einheit planen</h1>
  <div class="chips">
    {#each sports as sp (sp)}<button class:on={sport === sp} onclick={() => (sport = sp)}>{SPORT_LABELS[sp]}</button>{/each}
  </div>
  <div class="chips">
    {#each ['intervals', 'tempo'] as const as t (t)}<button class:on={type === t} onclick={() => (type = t)}>{TYPE_LABELS[t]}</button>{/each}
  </div>

  {#if templates.length}
    <h3>Meine Vorlagen</h3>
    <ul class="list card tpl">
      {#each templates as t (t.name)}
        <li>
          <button class="item" onclick={() => useTemplate(t)}><b>{t.name}</b><span class="small muted">{workoutLines(t, sport).join(' · ')}</span></button>
          <button class="ghost x" aria-label="Vorlage {t.name} löschen" onclick={() => removeTemplate(t.name!)}>✕</button>
        </li>
      {/each}
    </ul>
  {/if}

  <WorkoutEditor bind:workout {sport} {power} />

  <details class="card">
    <summary><b>Als Vorlage speichern</b></summary>
    <label class="field"><span>Name</span><input type="text" bind:value={name} placeholder={workoutTitle(workout)} /></label>
    <button class="block" onclick={saveTemplate} disabled={!valid}>{savedTpl ? 'Gespeichert ✓' : 'Vorlage speichern'}</button>
  </details>

  <button class="primary block save" onclick={done} disabled={!valid}>Für heute übernehmen</button>
</main>

<style>
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0; }
  .chips button { border: 1.5px solid var(--line); background: var(--surface); font-weight: 500; padding: 8px 12px; min-height: 40px; font-size: 15px; }
  .chips button.on { border-color: var(--accent); background: var(--accent-soft); font-weight: 650; }
  .tpl li { display: flex; align-items: center; gap: 6px; border-bottom: 1px solid var(--line); }
  .tpl .item { flex: 1; display: flex; flex-direction: column; text-align: left; background: none; border: 0; padding: 10px 0; color: var(--text); }
  .x { min-width: 40px; }
  .save { min-height: 56px; margin-top: 16px; }
  details summary { cursor: pointer; }
</style>
