<script lang="ts">
  import { onMount } from 'svelte';
  import { EXERCISES, PATTERNS } from '../lib/exercises';
  import { exerciseAvailable, stepLabel } from '../lib/strength';
  import { editPattern, ensureStates } from '../lib/training';
  import type { PatternId, PatternState, Profile } from '../lib/types';

  let { profile, onclose }: { profile: Profile; onclose: () => void } = $props();

  let states = $state<PatternState[]>([]);
  let open = $state<PatternId | null>(null);
  let msg = $state<string | null>(null);
  onMount(async () => { states = await ensureStates(profile); });

  let rows = $derived(PATTERNS.map((pt) => ({ pt, st: states.find((s) => s.pattern === pt.id) })).filter((r) => r.st));

  async function act(pattern: PatternId, a: { choose: string } | { block: string; on: boolean }) {
    const r = await editPattern(profile, pattern, a);
    if (!r) { msg = 'Das geht nicht – es muss mindestens eine Übung in diesem Bereich übrig bleiben.'; return; }
    msg = null;
    states = states.map((s) => (s.pattern === pattern ? r : s));
  }
  const reason = (id: string) => {
    const ex = EXERCISES.find((e) => e.id === id)!;
    const hurt = profile.health.injuries.some((i) => i.current && ex.regions.includes(i.region));
    return hurt ? 'wegen aktueller Beschwerde' : 'Equipment fehlt';
  };
</script>

<main>
  <button class="ghost" onclick={onclose}>Fertig</button>
  <h1>Kraftübungen wählen</h1>
  <p class="small muted">Der Coach nimmt pro Bereich eine Übung und steigert sie über Varianten. Hier legst du fest, welche er nimmt und welche nie vorkommen sollen. Jede Änderung steht im Änderungsprotokoll und lässt sich rückgängig machen.</p>
  {#if msg}<div class="card warn"><p class="small">{msg}</p></div>{/if}

  <ul class="list card">
    {#each rows as { pt, st } (pt.id)}
      <li>
        <button class="item" aria-expanded={open === pt.id} onclick={() => (open = open === pt.id ? null : pt.id)}>
          <span><b>{pt.name}</b><br /><span class="small muted">{stepLabel(st!.step, profile)}{st!.blocked.length ? ` · ${st!.blocked.length} ausgeschlossen` : ''}</span></span>
          <span class="chev" aria-hidden="true">{open === pt.id ? '⌃' : '›'}</span>
        </button>
        {#if open === pt.id}
          <div class="opts">
            {#each EXERCISES.filter((e) => e.pattern === pt.id) as ex (ex.id)}
              {@const cur = st!.step.exerciseId === ex.id}
              {@const blocked = st!.blocked.includes(ex.id)}
              {@const avail = exerciseAvailable(ex, profile)}
              <div class="opt" class:cur class:off={blocked || !avail}>
                <span class="nm"><b>{ex.name}</b><br />
                  <span class="small muted">{cur ? 'aktuell' : blocked ? 'ausgeschlossen' : !avail ? reason(ex.id) : ''}</span>
                </span>
                {#if avail}
                  {#if !cur && !blocked}<button onclick={() => act(pt.id, { choose: ex.id })}>Nehmen</button>{/if}
                  {#if blocked}
                    <button onclick={() => act(pt.id, { block: ex.id, on: false })}>Erlauben</button>
                  {:else}
                    <button class="ghost" aria-label="{ex.name} nie vorschlagen" onclick={() => act(pt.id, { block: ex.id, on: true })}>Nie</button>
                  {/if}
                {/if}
              </div>
            {/each}
          </div>
        {/if}
      </li>
    {/each}
  </ul>
</main>

<style>
  .item { width: 100%; display: flex; justify-content: space-between; align-items: center; text-align: left; background: none; border: 0; padding: 12px 0; color: var(--text); font-weight: 400; }
  .list > li { border-bottom: 1px solid var(--line); }
  .chev { color: var(--muted); font-size: 20px; }
  .opts { padding: 0 0 10px; }
  .opt { display: flex; align-items: center; gap: 6px; padding: 8px 10px; border-radius: 10px; margin: 4px 0; background: var(--surface-2); }
  .opt.cur { outline: 1.5px solid var(--accent); background: var(--accent-soft); }
  .opt.off .nm b { color: var(--muted); font-weight: 500; }
  .nm { flex: 1; min-width: 0; }
  .opt button { min-height: 36px; padding: 4px 10px; font-size: 14px; flex: none; }
</style>
