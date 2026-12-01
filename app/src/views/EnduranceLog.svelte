<script lang="ts">
  import Toggle from '../components/Toggle.svelte';
  import { REGION_LABELS } from '../lib/defaults';
  import { checkRunDistance, durationInput, durationMinStr, longestRun, parseDuration, parsePace, paceStr, SPORT_LABELS, TYPE_LABELS } from '../lib/endurance';
  import { saveEndurance, type Note } from '../lib/enduranceStore';
  import type { BodyRegion, EnduranceSession, EnduranceType, Profile, Sport, Workout, WorkoutSplit } from '../lib/types';
  import TimeInput from '../components/TimeInput.svelte';
  import WorkoutEditor from '../components/WorkoutEditor.svelte';
  import { pacingNote, PRESETS, segStr, splitPace, splitStats, workoutLines, workoutSeconds, workoutTitle, workReps } from '../lib/workout';

  interface Props {
    profile: Profile;
    history: EnduranceSession[];
    prefill?: { sport: Sport; type: EnduranceType; minutes: number; workout?: Workout };
    sports: Sport[];
    onclose: (saved: boolean) => void;
  }
  let { profile, history, prefill, sports, onclose }: Props = $props();

  const today = new Date().toISOString().slice(0, 10);
  // svelte-ignore state_referenced_locally
  let sport = $state<Sport>(prefill?.sport ?? sports[0] ?? 'run');
  // svelte-ignore state_referenced_locally
  let type = $state<EnduranceType>(prefill?.type ?? 'easy');
  let date = $state(today);
  // svelte-ignore state_referenced_locally
  let durationText = $state(prefill?.workout ? durationInput(workoutSeconds(prefill.workout) / 60) : prefill?.minutes ? String(prefill.minutes) : '');
  // M9: Struktur und Werte je Intervall
  // svelte-ignore state_referenced_locally
  let workout = $state<Workout | null>(prefill?.workout ? $state.snapshot(prefill.workout) as Workout : null);
  let editStructure = $state(false);
  let splits = $state<WorkoutSplit[]>([]);
  let reps = $derived(workout ? workReps(workout) : []);
  $effect(() => {
    // Anzahl der Eingabefelder an die Struktur anpassen, Werte behalten
    const n = reps.length;
    if (splits.length !== n) splits = Array.from({ length: n }, (_, i) => splits[i] ?? {});
  });
  let stats = $derived(workout ? splitStats(workout, splits) : null);
  function startStructure() {
    workout = PRESETS.find((x) => x.type === (type === 'tempo' ? 'tempo' : 'intervals') && (x.sports === 'all' || x.sports.includes(sport)))!.make();
    editStructure = true;
  }
  let durSec = $derived(parseDuration(durationText));
  let duration = $derived(durSec ? durSec / 60 : null);
  let distance = $state<number | null>(null);
  let avgHr = $state<number | null>(null);
  let maxHrV = $state<number | null>(null);
  let avgPower = $state<number | null>(null);
  let intervalPace = $state('');
  let intervalPower = $state<number | null>(null);
  let hr2 = $state<number | null>(null);
  let elevation = $state<number | null>(null);
  let sRpe = $state(3);
  let painOn = $state(false);
  let painRegion = $state<BodyRegion>('knee');
  let painScore = $state(3);
  let note = $state('');
  let errors = $state<string[]>([]);
  let result = $state<Note[] | null>(null);
  let confirmLong = $state(false);

  const types: EnduranceType[] = ['easy', 'long', 'tempo', 'intervals', 'recovery'];
  let hard = $derived(type === 'intervals' || type === 'tempo');
  let ref = $derived(longestRun(history, profile).km);
  let runCheck = $derived(sport === 'run' && distance ? checkRunDistance(distance, ref) : null);
  let pace = $derived(sport === 'run' && distance && duration ? (duration * 60) / distance : null);
  const RPE: Record<number, string> = { 0: 'Ruhe', 1: 'Sehr leicht', 2: 'Leicht', 3: 'Locker-moderat', 4: 'Etwas schwer', 5: 'Schwer', 6: 'Schwer+', 7: 'Sehr schwer', 8: 'Sehr schwer+', 9: 'Fast maximal', 10: 'Maximal' };

  const num = (v: number | null) => (v === null || v === undefined || Number.isNaN(v) || v === 0 ? undefined : Number(v));

  async function save() {
    errors = [];
    if (!durSec || durSec < 60 || durSec > 36000) errors.push('Dauer eintragen, z. B. 52:37 oder 1:05:20.');
    if (sport === 'run' && (!distance || distance <= 0 || distance > 100)) errors.push('Distanz in km eintragen.');
    if (avgHr && (avgHr < 60 || avgHr > 220)) errors.push('Ø-Puls unplausibel.');
    if (maxHrV && (maxHrV < 100 || maxHrV > 230)) errors.push('Max-Puls unplausibel.');
    const ip = intervalPace ? parsePace(intervalPace) : null;
    if (intervalPace && ip === null) errors.push('Intervall-Pace als mm:ss eingeben, z. B. 4:20.');
    if (runCheck?.level === 'confirm' || runCheck?.level === 'block') {
      if (!confirmLong) errors.push('Bitte bestätige den sehr langen Lauf.');
    }
    if (errors.length) return;
    const st = workout ? splitStats(workout, splits) : null;
    const hasSplits = !!st && st.count > 0;
    const isToday = date === today;
    const s: EnduranceSession = {
      id: crypto.randomUUID(), profileId: profile.id,
      date: isToday ? new Date().toISOString() : new Date(`${date}T12:00:00`).toISOString(),
      sport, type, durationMin: duration!, distanceKm: num(distance), avgHr: num(avgHr), maxHr: num(maxHrV),
      avgPower: sport === 'bikeIndoor' ? num(avgPower) : undefined,
      intervalPaceSec: st?.avgPace ?? ip ?? undefined, intervalPower: st?.avgWatt ?? num(intervalPower),
      workout: hard && workout ? $state.snapshot(workout) : undefined,
      splits: hard && hasSplits ? $state.snapshot(splits).map((x) => (Object.keys(x).length ? x : null)) : undefined,
      hrSecondHalf: num(hr2), elevationM: sport === 'bikeOutdoor' ? num(elevation) : undefined,
      sRpe, pain: painOn ? [{ region: painRegion, score: painScore }] : undefined, note: note || undefined
    };
    const notes = await saveEndurance(profile, s);
    const pn = hard && st ? pacingNote(st) : null;
    result = pn ? [...notes, pn] : notes;
    window.scrollTo(0, 0);
  }
</script>

<main>
  {#if result}
    <h1>Gespeichert</h1>
    {#if result.length === 0}
      <div class="card accent"><p class="small">Alles im grünen Bereich.</p></div>
    {/if}
    {#each result as n (n.text)}
      <div class="card" class:warn={n.kind === 'warn'} class:accent={n.kind === 'good'}>
        <p class="small">{n.text} {#if n.rule}<span class="rule">{n.rule}</span>{/if}</p>
      </div>
    {/each}
    <button class="primary block" onclick={() => onclose(true)}>Fertig</button>
  {:else}
    <div class="top">
      <button class="ghost" onclick={() => onclose(false)}>Abbrechen</button>
    </div>
    <h1>Einheit eintragen</h1>

    <div class="chips">
      {#each sports as sp (sp)}
        <button class:on={sport === sp} onclick={() => (sport = sp)}>{SPORT_LABELS[sp]}</button>
      {/each}
    </div>
    <div class="chips">
      {#each types as t (t)}
        <button class:on={type === t} onclick={() => (type = t)}>{TYPE_LABELS[t]}</button>
      {/each}
    </div>

    <div class="grid2">
      <label class="field"><span>Datum</span><input type="date" bind:value={date} max={today} /></label>
      <label class="field"><span>Dauer (mm:ss oder h:mm:ss)</span><input type="text" inputmode="decimal" placeholder="45:30" bind:value={durationText} /></label>
    </div>
    <div class="grid2">
      <label class="field"><span>Distanz (km){sport === 'run' ? '' : ' – optional'}</span><input type="number" inputmode="decimal" step="0.01" bind:value={distance} /></label>
      <label class="field"><span>Ø-Puls</span><input type="number" inputmode="numeric" bind:value={avgHr} /></label>
    </div>
    {#if durationText && !durSec}<p class="small warn">Dauer als mm:ss oder h:mm:ss, z. B. 52:37.</p>
    {:else if duration}<p class="small muted">{durationMinStr(duration)}{pace ? ` · Ø-Pace ${paceStr(pace)}` : ''}</p>{/if}

    {#if runCheck && runCheck.level !== 'ok'}
      <div class="card warn">
        <p class="small">{runCheck.text}</p>
        {#if runCheck.level === 'confirm' || runCheck.level === 'block'}
          <Toggle label="Ja, die Distanz stimmt" bind:checked={confirmLong} />
        {/if}
      </div>
    {/if}

    {#if sport === 'bikeIndoor' && profile.endurance.bikeIndoorPower}
      <label class="field"><span>Ø-Leistung (Watt)</span><input type="number" inputmode="numeric" bind:value={avgPower} /></label>
    {/if}
    {#if hard}
      <h2>Intervalle</h2>
      {#if !workout}
        <p class="small muted">Trag die Struktur ein, dann kannst du jedes Intervall einzeln erfassen.</p>
        <button class="block" onclick={startStructure}>Struktur eintragen</button>
        {#if sport === 'run'}
          <label class="field"><span>Oder nur Ø-Pace der harten Abschnitte (mm:ss)</span><input type="text" inputmode="decimal" placeholder="4:20" bind:value={intervalPace} /></label>
        {:else if sport === 'bikeIndoor' && profile.endurance.bikeIndoorPower}
          <label class="field"><span>Oder nur Ø-Watt der harten Abschnitte</span><input type="number" inputmode="numeric" bind:value={intervalPower} /></label>
        {/if}
      {:else}
        <div class="card">
          <b>{workoutTitle(workout)}</b>
          <ul class="small wl">{#each workoutLines(workout, sport) as x, i (i)}<li>{x}</li>{/each}</ul>
          <button class="ghost" onclick={() => (editStructure = !editStructure)}>{editStructure ? 'Struktur fertig' : 'Struktur ändern'}</button>
        </div>
        {#if editStructure}
          <WorkoutEditor bind:workout {sport} power={sport === 'bikeIndoor' && profile.endurance.bikeIndoorPower} />
        {:else}
          <p class="small muted">{sport === 'run' ? 'Optional: je Intervall Zeit (bei Distanz) oder Pace (bei Zeit) eintragen – z. B. aus der Uhr.' : 'Optional: Ø-Watt je Intervall eintragen.'}</p>
          <div class="splits">
            {#each reps as r, i (i)}
              {@const sp = splits[i]}
              {#if sp}
                <div class="split">
                  <span class="small n">{i + 1}. {segStr(r.seg)}</span>
                  {#if sport === 'run' && r.seg.m}
                    <TimeInput label="Zeit" bind:value={sp.sec} placeholder="3:45" small />
                  {:else if sport === 'run'}
                    <TimeInput label="Pace /km" kind="pace" bind:value={sp.pace} placeholder="4:30" small />
                  {:else}
                    <label class="field small"><span>Watt</span><input type="number" inputmode="numeric" bind:value={sp.watt} /></label>
                  {/if}
                  {#if sport === 'run'}
                    {@const p = splitPace(sp, r.seg)}
                    <span class="small muted pace">{p ? paceStr(p) : ''}</span>
                  {/if}
                </div>
              {/if}
            {/each}
          </div>
          {#if stats && stats.count}
            <p class="small"><b>Ø {stats.avgPace ? paceStr(stats.avgPace) : `${stats.avgWatt} W`}</b>{stats.fade !== undefined ? ` · Abfall ${Math.round(stats.fade * 100)} %` : ''}</p>
          {/if}
        {/if}
      {/if}
    {/if}
    <details>
      <summary class="small">Mehr Werte (optional)</summary>
      <div class="grid2">
        <label class="field"><span>Max-Puls</span><input type="number" inputmode="numeric" bind:value={maxHrV} /></label>
        <label class="field"><span>Ø-Puls 2. Hälfte</span><input type="number" inputmode="numeric" bind:value={hr2} /></label>
      </div>
      {#if sport === 'bikeOutdoor'}
        <label class="field"><span>Höhenmeter</span><input type="number" inputmode="numeric" bind:value={elevation} /></label>
      {/if}
      <label class="field"><span>Notiz</span><input type="text" bind:value={note} /></label>
    </details>

    <h2>Wie anstrengend insgesamt?</h2>
    <div class="rpe"><span class="stat">{sRpe}</span> <span>{RPE[sRpe]}</span></div>
    <input type="range" min="0" max="10" bind:value={sRpe} aria-label="Anstrengung 0 bis 10" />

    <h2>Schmerzen?</h2>
    <div class="chips two">
      <button class:on={!painOn} onclick={() => (painOn = false)}>Nein</button>
      <button class:on={painOn} onclick={() => (painOn = true)}>Ja</button>
    </div>
    {#if painOn}
      <label class="field"><span>Wo?</span>
        <select bind:value={painRegion}>
          {#each Object.entries(REGION_LABELS) as [k, v] (k)}<option value={k}>{v}</option>{/each}
        </select>
      </label>
      <span class="lbl">Stärke: {painScore}/10</span>
      <input type="range" min="1" max="10" bind:value={painScore} aria-label="Schmerzstärke" />
    {/if}

    {#if errors.length}
      <div class="card danger" role="alert">{#each errors as e (e)}<p class="small">{e}</p>{/each}</div>
    {/if}
    <button class="primary block save" onclick={save}>Speichern</button>
  {/if}
</main>

<style>
  .top { display: flex; justify-content: space-between; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0; }
  .chips button { border: 1.5px solid var(--line); background: var(--surface); font-weight: 500; padding: 9px 14px; min-height: 42px; }
  .chips button.on { border-color: var(--accent); background: var(--accent-soft); font-weight: 650; }
  .chips.two button { flex: 1; }
  details { margin: 8px 0; }
  summary { color: var(--accent); font-weight: 600; cursor: pointer; }
  .rpe { display: flex; align-items: baseline; gap: 10px; }
  .lbl { display: block; font-size: 14px; color: var(--muted); font-weight: 600; margin: 12px 0 6px; }
  .save { margin-top: 24px; min-height: 56px; }
  .wl { padding-left: 20px; margin: 6px 0; }
  .splits { display: flex; flex-direction: column; gap: 2px; }
  .split { display: grid; grid-template-columns: 1fr 110px 80px; gap: 8px; align-items: end; border-bottom: 1px solid var(--line); }
  .split .n { padding-bottom: 14px; }
  .split .pace { padding-bottom: 14px; text-align: right; }
  .split :global(.field) { margin: 6px 0; }
  .rule { font-size: 12px; background: var(--surface-2); padding: 1px 6px; border-radius: 6px; }
</style>
