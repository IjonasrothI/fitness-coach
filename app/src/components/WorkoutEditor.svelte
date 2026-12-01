<script lang="ts">
  import TimeInput from './TimeInput.svelte';
  import { durationMinStr } from '../lib/endurance';
  import { emptyBlock, presetsFor, workoutSeconds } from '../lib/workout';
  import type { Sport, Workout, WorkoutSegment } from '../lib/types';

  let { workout = $bindable(), sport, power = false }:
    { workout: Workout; sport: Sport; power?: boolean } = $props();

  let run = $derived(sport === 'run');
  let total = $derived(workoutSeconds(workout));
  let presets = $derived(presetsFor(sport));

  function usePreset(id: string) {
    const p = presets.find((x) => x.id === id);
    if (p) workout = { ...p.make(), name: undefined };
  }
  const addBlock = () => { workout.blocks = [...workout.blocks, emptyBlock()]; };
  const removeBlock = (i: number) => { workout.blocks = workout.blocks.filter((_, k) => k !== i); };
  const reps = (i: number, d: number) => { const b = workout.blocks[i]!; b.reps = Math.max(1, Math.min(30, b.reps + d)); };
  function setMode(seg: WorkoutSegment, mode: 'sec' | 'm') {
    if (mode === 'm' && !seg.m) { seg.m = 400; seg.sec = undefined; }
    if (mode === 'sec' && !seg.sec) { seg.sec = 180; seg.m = undefined; }
  }
  function toggle(key: 'warmup' | 'cooldown', on: boolean) { workout[key] = on ? { sec: 600 } : undefined; }
  function toggleRest(i: number, key: 'rest' | 'after', on: boolean) {
    workout.blocks[i]![key] = on ? { sec: key === 'rest' ? 120 : 180, how: 'jog' } : undefined;
  }
</script>

<div class="we">
  <p class="small muted">Vorlage wählen oder unten frei zusammenstellen. Zeiten als mm:ss (z. B. 0:30 oder 4:00).</p>
  <div class="chips">
    {#each presets as p (p.id)}<button onclick={() => usePreset(p.id)}>{p.label}</button>{/each}
  </div>

  <div class="seg">
    <label class="chk"><input type="checkbox" checked={!!workout.warmup} onchange={(e) => toggle('warmup', e.currentTarget.checked)} /> Einlaufen / Einfahren</label>
    {#if workout.warmup}<TimeInput label="Dauer" bind:value={workout.warmup.sec} placeholder="10:00" small />{/if}
  </div>

  {#each workout.blocks as b, i (i)}
    <div class="block card">
      <div class="bhead">
        <b>Block {i + 1}</b>
        <div class="reps">
          <button aria-label="weniger Wiederholungen" onclick={() => reps(i, -1)}>−</button>
          <span>{b.reps} ×</span>
          <button aria-label="mehr Wiederholungen" onclick={() => reps(i, 1)}>+</button>
        </div>
        <button class="x" aria-label="Block {i + 1} entfernen" onclick={() => removeBlock(i)}>✕</button>
      </div>
      <div class="small lab">Hart</div>
      {#if run}
        <div class="mini">
          <button class:on={!b.work.m} onclick={() => setMode(b.work, 'sec')}>Zeit</button>
          <button class:on={!!b.work.m} onclick={() => setMode(b.work, 'm')}>Distanz</button>
        </div>
      {/if}
      <div class="grid2">
        {#if b.work.m}
          <label class="field small"><span>Meter</span><input type="number" inputmode="numeric" step="50" bind:value={b.work.m} /></label>
        {:else}
          <TimeInput label="Dauer" bind:value={b.work.sec} placeholder="3:00" small />
        {/if}
        {#if run}
          <TimeInput label="Ziel-Pace /km (optional)" kind="pace" bind:value={b.work.pace} placeholder="4:30" small />
        {:else if power}
          <label class="field small"><span>Ziel-Watt (optional)</span><input type="number" inputmode="numeric" bind:value={b.work.watt} /></label>
        {/if}
      </div>
      {#if b.reps > 1}
        <label class="chk"><input type="checkbox" checked={!!b.rest} onchange={(e) => toggleRest(i, 'rest', e.currentTarget.checked)} /> Pause zwischen den Wiederholungen</label>
        {#if b.rest}
          <div class="grid2">
            <TimeInput label="Pause" bind:value={b.rest.sec} placeholder="2:00" small />
            <label class="field small"><span>Art</span>
              <select bind:value={b.rest.how}><option value="jog">{run ? 'traben' : 'locker rollen'}</option><option value="walk">gehen</option><option value="stand">stehen</option></select>
            </label>
          </div>
        {/if}
      {/if}
      {#if i < workout.blocks.length - 1}
        <label class="chk"><input type="checkbox" checked={!!b.after} onchange={(e) => toggleRest(i, 'after', e.currentTarget.checked)} /> Pause nach dem Block</label>
        {#if b.after}<TimeInput label="Pause bis Block {i + 2}" bind:value={b.after.sec} placeholder="3:00" small />{/if}
      {/if}
    </div>
  {/each}
  <button class="block" onclick={addBlock}>+ Block hinzufügen</button>

  <div class="seg">
    <label class="chk"><input type="checkbox" checked={!!workout.cooldown} onchange={(e) => toggle('cooldown', e.currentTarget.checked)} /> Auslaufen / Ausfahren</label>
    {#if workout.cooldown}<TimeInput label="Dauer" bind:value={workout.cooldown.sec} placeholder="10:00" small />{/if}
  </div>
  <p class="small"><b>Gesamt ca. {durationMinStr(total / 60)}</b>{run && workout.blocks.some((b) => b.work.m && !b.work.pace) ? ' (Distanzen geschätzt)' : ''}</p>
</div>

<style>
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 12px; }
  .chips button { border: 1.5px solid var(--line); background: var(--surface); font-weight: 500; padding: 6px 10px; min-height: 36px; font-size: 14px; }
  .block { padding: 12px; margin: 10px 0; }
  .bhead { display: flex; align-items: center; gap: 8px; }
  .bhead b { flex: 1; }
  .reps { display: flex; align-items: center; gap: 8px; }
  .reps button, .x { min-width: 40px; min-height: 36px; padding: 0; font-size: 18px; }
  .reps span { min-width: 36px; text-align: center; font-weight: 650; font-variant-numeric: tabular-nums; }
  .lab { margin-top: 8px; font-weight: 600; color: var(--muted); }
  .mini { display: inline-flex; gap: 4px; background: var(--surface-2); padding: 3px; border-radius: 10px; margin-top: 6px; }
  .mini button { min-height: 32px; padding: 2px 12px; font-size: 14px; border: 0; background: transparent; color: var(--muted); border-radius: 8px; }
  .mini button.on { background: var(--surface); color: var(--text); font-weight: 600; }
  .chk { display: flex; align-items: center; gap: 8px; margin: 10px 0 0; font-size: 15px; }
  .chk input { width: 20px; height: 20px; }
  .grid2 :global(.field) { margin: 8px 0; }
  .seg { margin: 6px 0; }
</style>
