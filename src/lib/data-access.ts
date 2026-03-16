import { getDb } from '@/lib/dexie/db'
import { exercisesData } from '@/lib/exercises-data'
import { generateId } from '@/lib/utils'
import type {
  Exercise, Workout, WorkoutExercise,
  Routine, RoutineExercise, BodyMeasurement, WorkoutSummary,
  ActiveWorkout,
} from '@/lib/types'

// ─── In-memory exercise cache ────────────────────────────────────────────────
// Exercises are static seed data + rare custom additions. We cache them in
// memory so every lookup is O(1) with zero IndexedDB round-trips.

let _exerciseCache: Map<string, Exercise> | null = null
let _initPromise: Promise<void> | null = null

function parseExercise(e: { id: string; name: string; category: string; type: string; primary_muscle: string; secondary_muscles: string; is_custom: boolean; created_at: string; instructions?: string }): Exercise {
  return {
    ...e,
    secondary_muscles: JSON.parse(e.secondary_muscles),
    category: e.category as Exercise['category'],
    type: e.type as Exercise['type'],
    primary_muscle: e.primary_muscle as Exercise['primary_muscle'],
  }
}

async function getSupabase() {
  const mod = await import('@/lib/supabase/client')
  if (!mod.isSupabaseConfigured()) return null
  return mod.supabase
}

let _exercisesPushed = false

async function pushExercisesToSupabase(): Promise<void> {
  if (_exercisesPushed) return
  const supabase = await getSupabase()
  if (!supabase) return
  const db = getDb()

  const all = await db.exercises.toArray()
  if (all.length === 0) return

  const BATCH = 50
  let allOk = true
  for (let i = 0; i < all.length; i += BATCH) {
    const batch = all.slice(i, i + BATCH)
    const { error } = await supabase.from('exercises').upsert(
      batch.map((e) => ({
        id: e.id, name: e.name, category: e.category, type: e.type,
        primary_muscle: e.primary_muscle,
        secondary_muscles: JSON.parse(e.secondary_muscles),
        is_custom: e.is_custom, created_at: e.created_at,
      }))
    )
    if (error) {
      console.error('Exercise push error:', error)
      allOk = false
      break
    }
  }

  if (allOk) {
    _exercisesPushed = true
    await db.exercises.toCollection().modify({ synced: true })
  }
}

// Pull all workout data from Supabase into IndexedDB (for new devices)
async function pullFromSupabase(): Promise<boolean> {
  const supabase = await getSupabase()
  if (!supabase) return false
  const db = getDb()

  try {
    const { data: remoteWorkouts, error: wErr } = await supabase
      .from('workouts').select('*').order('date', { ascending: false })
    if (wErr || !remoteWorkouts || remoteWorkouts.length === 0) return false

    const { data: remoteWe } = await supabase
      .from('workout_exercises').select('*')
    const { data: remoteSets } = await supabase
      .from('sets').select('*')
    const { data: remotePrs } = await supabase
      .from('personal_records').select('*')
    const { data: remoteBm } = await supabase
      .from('body_measurements').select('*')
    const { data: remoteRoutines } = await supabase
      .from('routines').select('*')
    const { data: remoteRe } = await supabase
      .from('routine_exercises').select('*')

    await db.transaction('rw',
      [db.workouts, db.workout_exercises, db.workout_sets,
       db.personal_records, db.body_measurements, db.routines, db.routine_exercises],
      async () => {
        if (remoteWorkouts?.length) {
          const existingIds = new Set(await db.workouts.toCollection().primaryKeys())
          const newWorkouts = remoteWorkouts.filter((w: Record<string, unknown>) => !existingIds.has(w.id as string))
          if (newWorkouts.length) {
            await db.workouts.bulkAdd(newWorkouts.map((w: Record<string, unknown>) => ({
              id: w.id as string, date: w.date as string,
              start_time: w.start_time as string, end_time: (w.end_time ?? undefined) as string | undefined,
              duration_seconds: (w.duration_seconds ?? undefined) as number | undefined,
              notes: (w.notes ?? undefined) as string | undefined,
              body_weight_kg: (w.body_weight_kg ?? undefined) as number | undefined,
              photo_url: (w.photo_url ?? undefined) as string | undefined,
              overall_effort: (w.overall_effort ?? undefined) as number | undefined,
              created_at: w.created_at as string, synced: true,
            })))
          }
        }

        if (remoteWe?.length) {
          const existingIds = new Set(await db.workout_exercises.toCollection().primaryKeys())
          const newWe = remoteWe.filter((we: Record<string, unknown>) => !existingIds.has(we.id as string))
          if (newWe.length) {
            await db.workout_exercises.bulkAdd(newWe.map((we: Record<string, unknown>) => ({
              id: we.id as string, workout_id: we.workout_id as string,
              exercise_id: we.exercise_id as string, order: (we.order ?? 0) as number, synced: true,
            })))
          }
        }

        if (remoteSets?.length) {
          const existingIds = new Set(await db.workout_sets.toCollection().primaryKeys())
          const newSets = remoteSets.filter((s: Record<string, unknown>) => !existingIds.has(s.id as string))
          if (newSets.length) {
            await db.workout_sets.bulkAdd(newSets.map((s: Record<string, unknown>) => ({
              id: s.id as string,
              workout_exercise_id: s.workout_exercise_id as string,
              set_number: (s.set_number ?? 1) as number,
              reps: (s.reps ?? 0) as number,
              weight_kg: (s.weight_kg ?? 0) as number,
              effort: (s.effort ?? undefined) as number | undefined,
              is_completed: (s.is_completed ?? true) as boolean,
              synced: true,
            })))
          }
        }

        if (remotePrs?.length) {
          const existingIds = new Set(await db.personal_records.toCollection().primaryKeys())
          const newPrs = remotePrs.filter((pr: Record<string, unknown>) => !existingIds.has(pr.id as string))
          if (newPrs.length) {
            await db.personal_records.bulkAdd(newPrs.map((pr: Record<string, unknown>) => ({
              id: pr.id as string, exercise_id: pr.exercise_id as string,
              record_type: pr.record_type as string, value: pr.value as number,
              achieved_at: pr.achieved_at as string, workout_id: pr.workout_id as string, synced: true,
            })))
          }
        }

        if (remoteBm?.length) {
          const existingIds = new Set(await db.body_measurements.toCollection().primaryKeys())
          const newBm = remoteBm.filter((bm: Record<string, unknown>) => !existingIds.has(bm.id as string))
          if (newBm.length) {
            await db.body_measurements.bulkAdd(newBm.map((bm: Record<string, unknown>) => ({
              id: bm.id as string, date: bm.date as string,
              weight_kg: bm.weight_kg as number,
              notes: (bm.notes ?? undefined) as string | undefined,
              created_at: bm.created_at as string, synced: true,
            })))
          }
        }

        if (remoteRoutines?.length) {
          const existingIds = new Set(await db.routines.toCollection().primaryKeys())
          const newR = remoteRoutines.filter((r: Record<string, unknown>) => !existingIds.has(r.id as string))
          if (newR.length) {
            await db.routines.bulkAdd(newR.map((r: Record<string, unknown>) => ({
              id: r.id as string, name: r.name as string,
              notes: (r.notes ?? undefined) as string | undefined,
              created_at: r.created_at as string,
              updated_at: r.updated_at as string, synced: true,
            })))
          }
        }

        if (remoteRe?.length) {
          const existingIds = new Set(await db.routine_exercises.toCollection().primaryKeys())
          const newRe = remoteRe.filter((re: Record<string, unknown>) => !existingIds.has(re.id as string))
          if (newRe.length) {
            await db.routine_exercises.bulkAdd(newRe.map((re: Record<string, unknown>) => ({
              id: re.id as string, routine_id: re.routine_id as string,
              exercise_id: re.exercise_id as string, order: (re.order ?? 0) as number,
              default_sets: (re.default_sets ?? 3) as number, synced: true,
            })))
          }
        }
      }
    )

    return true
  } catch (err) {
    console.error('Pull from Supabase failed:', err)
    return false
  }
}

export async function initializeExercises(): Promise<void> {
  if (_exerciseCache) return
  if (_initPromise) return _initPromise

  _initPromise = (async () => {
    const db = getDb()
    const count = await db.exercises.count()
    if (count === 0) {
      await db.exercises.bulkAdd(
        exercisesData.map((e) => ({
          ...e,
          secondary_muscles: JSON.stringify(e.secondary_muscles),
          created_at: e.created_at,
          synced: false,
        }))
      )
    }
    const raw = await db.exercises.toArray()
    _exerciseCache = new Map(raw.map((e) => [e.id, parseExercise(e)]))

    // After exercises are cached, handle Supabase sync
    const workoutCount = await db.workouts.count()
    if (workoutCount === 0) {
      // New device: pull data from Supabase before continuing
      try { await pullFromSupabase() } catch { /* logged inside */ }
    }
    // Push unsynced exercises in background
    pushExercisesToSupabase().catch(() => {})
  })()

  return _initPromise
}

export async function getExercises(): Promise<Exercise[]> {
  await initializeExercises()
  return Array.from(_exerciseCache!.values())
}

export function getCachedExercise(id: string): Exercise | undefined {
  return _exerciseCache?.get(id)
}

export async function getExerciseById(id: string): Promise<Exercise | undefined> {
  await initializeExercises()
  return _exerciseCache!.get(id)
}

export async function searchExercises(query: string): Promise<Exercise[]> {
  await initializeExercises()
  const q = query.toLowerCase()
  return Array.from(_exerciseCache!.values()).filter(
    (e) =>
      e.name.toLowerCase().includes(q) ||
      e.primary_muscle.toLowerCase().includes(q) ||
      e.category.toLowerCase().includes(q)
  )
}

export async function addCustomExercise(exercise: Omit<Exercise, 'id' | 'created_at' | 'is_custom'>): Promise<Exercise> {
  const newExercise: Exercise = {
    ...exercise,
    id: generateId(),
    is_custom: true,
    created_at: new Date().toISOString(),
  }
  await getDb().exercises.add({
    ...newExercise,
    secondary_muscles: JSON.stringify(newExercise.secondary_muscles),
    synced: false,
  })
  _exerciseCache?.set(newExercise.id, newExercise)
  return newExercise
}

// ─── Workouts ────────────────────────────────────────────────────────────────

export async function saveWorkout(activeWorkout: ActiveWorkout): Promise<string> {
  const db = getDb()
  const now = new Date().toISOString()
  const startTime = new Date(activeWorkout.start_time)
  const durationSeconds = Math.floor((Date.now() - startTime.getTime()) / 1000)
  const workoutId = activeWorkout.id
  const dateStr = startTime.toISOString().split('T')[0]

  await db.transaction('rw', [db.workouts, db.workout_exercises, db.workout_sets, db.body_measurements], async () => {
    await db.workouts.add({
      id: workoutId,
      date: dateStr,
      start_time: activeWorkout.start_time,
      end_time: now,
      duration_seconds: durationSeconds,
      notes: activeWorkout.notes,
      body_weight_kg: activeWorkout.body_weight_kg,
      photo_url: activeWorkout.photo_url,
      overall_effort: activeWorkout.overall_effort,
      created_at: now,
      synced: false,
    })

    const weBulk: { id: string; workout_id: string; exercise_id: string; order: number; synced: boolean }[] = []
    const setBulk: { id: string; workout_exercise_id: string; set_number: number; reps: number; weight_kg: number; effort?: number; is_completed: boolean; synced: boolean }[] = []

    for (const ex of activeWorkout.exercises) {
      const weId = generateId()
      weBulk.push({ id: weId, workout_id: workoutId, exercise_id: ex.exercise_id, order: ex.order, synced: false })

      for (const s of ex.sets) {
        if (s.is_completed) {
          setBulk.push({
            id: generateId(),
            workout_exercise_id: weId,
            set_number: s.set_number,
            reps: s.reps ?? 0,
            weight_kg: s.weight_kg ?? 0,
            effort: s.effort ?? undefined,
            is_completed: true,
            synced: false,
          })
        }
      }
    }

    if (weBulk.length) await db.workout_exercises.bulkAdd(weBulk)
    if (setBulk.length) await db.workout_sets.bulkAdd(setBulk)

    if (activeWorkout.body_weight_kg) {
      const existing = await db.body_measurements.where('date').equals(dateStr).first()
      if (existing) {
        await db.body_measurements.update(existing.id, { weight_kg: activeWorkout.body_weight_kg })
      } else {
        await db.body_measurements.add({
          id: generateId(), date: dateStr, weight_kg: activeWorkout.body_weight_kg,
          created_at: now, synced: false,
        })
      }
    }
  })

  pushWorkoutToSupabase(workoutId).catch(() => {})

  return workoutId
}

// ─── Supabase Sync ───────────────────────────────────────────────────────────

async function pushWorkoutToSupabase(workoutId: string): Promise<void> {
  const supabase = await getSupabase()
  if (!supabase) return
  const db = getDb()

  // Ensure exercises exist in Supabase first (FK dependency)
  await pushExercisesToSupabase()

  const workout = await db.workouts.get(workoutId)
  if (!workout) return

  const { error: wErr } = await supabase.from('workouts').upsert({
    id: workout.id, date: workout.date, start_time: workout.start_time,
    end_time: workout.end_time, duration_seconds: workout.duration_seconds,
    notes: workout.notes, body_weight_kg: workout.body_weight_kg,
    photo_url: workout.photo_url, overall_effort: workout.overall_effort,
    created_at: workout.created_at,
  })
  if (wErr) { console.error('Supabase workout upsert error:', wErr); return }

  const weRows = await db.workout_exercises.where('workout_id').equals(workoutId).toArray()
  if (weRows.length) {
    const { error: weErr } = await supabase.from('workout_exercises').upsert(
      weRows.map((we) => ({ id: we.id, workout_id: we.workout_id, exercise_id: we.exercise_id, order: we.order }))
    )
    if (weErr) { console.error('Supabase workout_exercises upsert error:', weErr); return }
  }

  const weIds = weRows.map((we) => we.id)
  if (weIds.length) {
    const sets = await db.workout_sets.where('workout_exercise_id').anyOf(weIds).toArray()
    if (sets.length) {
      const { error: sErr } = await supabase.from('sets').upsert(
        sets.map((s) => ({
          id: s.id, workout_exercise_id: s.workout_exercise_id,
          set_number: s.set_number, reps: s.reps, weight_kg: s.weight_kg,
          effort: s.effort, is_completed: s.is_completed,
        }))
      )
      if (sErr) { console.error('Supabase sets upsert error:', sErr); return }
    }
  }

  await db.workouts.update(workoutId, { synced: true })
  for (const we of weRows) await db.workout_exercises.update(we.id, { synced: true })
}

// ─── Previous workout data for auto-populate ─────────────────────────────────

export async function getLastSetsForExercise(exerciseId: string): Promise<{ weight_kg: number; reps: number }[]> {
  const db = getDb()
  const allWe = await db.workout_exercises.where('exercise_id').equals(exerciseId).toArray()
  if (allWe.length === 0) return []

  const workoutIds = Array.from(new Set(allWe.map((we) => we.workout_id)))
  const workouts = await db.workouts.where('id').anyOf(workoutIds).toArray()
  if (workouts.length === 0) return []

  workouts.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  const latestWorkout = workouts[0]

  const latestWe = allWe.find((we) => we.workout_id === latestWorkout.id)
  if (!latestWe) return []

  const sets = await db.workout_sets
    .where('workout_exercise_id').equals(latestWe.id).toArray()

  return sets
    .filter((s) => s.is_completed)
    .sort((a, b) => a.set_number - b.set_number)
    .map((s) => ({ weight_kg: s.weight_kg, reps: s.reps }))
}

// ─── Update saved workout ────────────────────────────────────────────────────

export async function updateWorkout(
  workoutId: string,
  data: {
    start_time?: string
    end_time?: string
    duration_seconds?: number
    notes?: string
    body_weight_kg?: number
    overall_effort?: number
    exercises?: {
      id: string
      exercise_id: string
      order: number
      sets: { id: string; set_number: number; reps: number; weight_kg: number; effort?: number; is_completed: boolean }[]
    }[]
  }
): Promise<void> {
  const db = getDb()

  await db.transaction('rw', [db.workouts, db.workout_exercises, db.workout_sets], async () => {
    const updates: Record<string, unknown> = { synced: false }
    if (data.start_time !== undefined) updates.start_time = data.start_time
    if (data.end_time !== undefined) updates.end_time = data.end_time
    if (data.duration_seconds !== undefined) updates.duration_seconds = data.duration_seconds
    if (data.notes !== undefined) updates.notes = data.notes
    if (data.body_weight_kg !== undefined) updates.body_weight_kg = data.body_weight_kg
    if (data.overall_effort !== undefined) updates.overall_effort = data.overall_effort

    await db.workouts.update(workoutId, updates)

    if (data.exercises) {
      const oldWeIds = await db.workout_exercises.where('workout_id').equals(workoutId).primaryKeys()
      if (oldWeIds.length) await db.workout_sets.where('workout_exercise_id').anyOf(oldWeIds).delete()
      await db.workout_exercises.where('workout_id').equals(workoutId).delete()

      const weBulk: { id: string; workout_id: string; exercise_id: string; order: number; synced: boolean }[] = []
      const setBulk: { id: string; workout_exercise_id: string; set_number: number; reps: number; weight_kg: number; effort?: number; is_completed: boolean; synced: boolean }[] = []

      for (const ex of data.exercises) {
        const weId = ex.id
        weBulk.push({ id: weId, workout_id: workoutId, exercise_id: ex.exercise_id, order: ex.order, synced: false })
        for (const s of ex.sets) {
          setBulk.push({ ...s, workout_exercise_id: weId, synced: false })
        }
      }

      if (weBulk.length) await db.workout_exercises.bulkAdd(weBulk)
      if (setBulk.length) await db.workout_sets.bulkAdd(setBulk)
    }
  })

  pushWorkoutToSupabase(workoutId).catch(() => {})
}

export async function syncAllToSupabase(): Promise<{ pushed: number; pulled: number; errors: number; detail: string }> {
  const supabase = await getSupabase()
  if (!supabase) return { pushed: 0, pulled: 0, errors: 0, detail: 'Supabase not configured — check env vars' }
  const db = getDb()
  const logs: string[] = []
  let pushed = 0
  let errors = 0

  // 1) Push ALL exercises (not just unsynced — force push)
  const allExercises = await db.exercises.toArray()
  logs.push(`Local exercises: ${allExercises.length}`)
  const BATCH = 50
  for (let i = 0; i < allExercises.length; i += BATCH) {
    const batch = allExercises.slice(i, i + BATCH)
    const { error } = await supabase.from('exercises').upsert(
      batch.map((e) => ({
        id: e.id, name: e.name, category: e.category, type: e.type,
        primary_muscle: e.primary_muscle,
        secondary_muscles: JSON.parse(e.secondary_muscles),
        is_custom: e.is_custom, created_at: e.created_at,
      }))
    )
    if (error) {
      logs.push(`Exercise batch ${i} error: ${error.message}`)
      errors++
    }
  }
  if (errors === 0 && allExercises.length > 0) {
    logs.push(`Pushed ${allExercises.length} exercises`)
    _exercisesPushed = true
  }

  // 2) Push ALL workouts (force push regardless of synced flag)
  const allWorkouts = await db.workouts.toArray()
  logs.push(`Local workouts: ${allWorkouts.length}`)

  for (const w of allWorkouts) {
    const { error: wErr } = await supabase.from('workouts').upsert({
      id: w.id, date: w.date, start_time: w.start_time,
      end_time: w.end_time, duration_seconds: w.duration_seconds,
      notes: w.notes, body_weight_kg: w.body_weight_kg,
      photo_url: w.photo_url, overall_effort: w.overall_effort,
      created_at: w.created_at,
    })
    if (wErr) {
      logs.push(`Workout ${w.id} error: ${wErr.message}`)
      errors++
      continue
    }

    const weRows = await db.workout_exercises.where('workout_id').equals(w.id).toArray()
    if (weRows.length) {
      const { error: weErr } = await supabase.from('workout_exercises').upsert(
        weRows.map((we) => ({ id: we.id, workout_id: we.workout_id, exercise_id: we.exercise_id, order: we.order }))
      )
      if (weErr) {
        logs.push(`workout_exercises for ${w.id} error: ${weErr.message}`)
        errors++
        continue
      }
    }

    const weIds = weRows.map((we) => we.id)
    if (weIds.length) {
      const sets = await db.workout_sets.where('workout_exercise_id').anyOf(weIds).toArray()
      if (sets.length) {
        const { error: sErr } = await supabase.from('sets').upsert(
          sets.map((s) => ({
            id: s.id, workout_exercise_id: s.workout_exercise_id,
            set_number: s.set_number, reps: s.reps, weight_kg: s.weight_kg,
            effort: s.effort, is_completed: s.is_completed,
          }))
        )
        if (sErr) {
          logs.push(`sets for workout ${w.id} error: ${sErr.message}`)
          errors++
          continue
        }
      }
      logs.push(`Workout ${w.date}: ${weRows.length} exercises, ${weIds.length ? 'sets OK' : 'no sets'}`)
    }

    await db.workouts.update(w.id, { synced: true })
    pushed++
  }

  // 3) Push body measurements
  const bm = await db.body_measurements.toArray()
  if (bm.length) {
    const { error } = await supabase.from('body_measurements').upsert(
      bm.map((m) => ({ id: m.id, date: m.date, weight_kg: m.weight_kg, notes: m.notes, created_at: m.created_at }))
    )
    if (error) logs.push(`body_measurements error: ${error.message}`)
    else logs.push(`Pushed ${bm.length} body measurements`)
  }

  // 4) Push personal records
  const prs = await db.personal_records.toArray()
  if (prs.length) {
    const { error } = await supabase.from('personal_records').upsert(
      prs.map((pr) => ({
        id: pr.id, exercise_id: pr.exercise_id, record_type: pr.record_type,
        value: pr.value, achieved_at: pr.achieved_at, workout_id: pr.workout_id,
      }))
    )
    if (error) logs.push(`personal_records error: ${error.message}`)
    else logs.push(`Pushed ${prs.length} PRs`)
  }

  // 5) Pull anything remote we don't have
  let pulled = 0
  try {
    const { data: remoteWorkouts } = await supabase.from('workouts').select('id')
    if (remoteWorkouts) {
      const localIds = new Set(await db.workouts.toCollection().primaryKeys())
      const missing = remoteWorkouts.filter((w: { id: string }) => !localIds.has(w.id))
      if (missing.length > 0) {
        await pullFromSupabase()
        pulled = missing.length
      }
    }
  } catch {
    errors++
  }

  const detail = logs.join('\n')
  console.log('Sync result:', detail)
  return { pushed, pulled, errors, detail }
}

export async function getWorkouts(): Promise<Workout[]> {
  return (await getDb().workouts.orderBy('date').reverse().toArray()) as Workout[]
}

export async function getWorkoutById(id: string): Promise<Workout | undefined> {
  await initializeExercises()
  const db = getDb()
  const workout = await db.workouts.get(id)
  if (!workout) return undefined

  const [weRows, allSets] = await Promise.all([
    db.workout_exercises.where('workout_id').equals(id).sortBy('order'),
    db.workout_sets.where('workout_exercise_id').anyOf(
      (await db.workout_exercises.where('workout_id').equals(id).primaryKeys())
    ).toArray(),
  ])

  const setsByWe = new Map<string, typeof allSets>()
  for (const s of allSets) {
    const arr = setsByWe.get(s.workout_exercise_id) || []
    arr.push(s)
    setsByWe.set(s.workout_exercise_id, arr)
  }

  const exercises: WorkoutExercise[] = weRows.map((we) => ({
    id: we.id,
    workout_id: we.workout_id,
    exercise_id: we.exercise_id,
    order: we.order,
    exercise: _exerciseCache?.get(we.exercise_id),
    sets: (setsByWe.get(we.id) || [])
      .sort((a, b) => a.set_number - b.set_number)
      .map((s) => ({ ...s, is_pr: false })),
  }))

  return { ...workout, workout_exercises: exercises } as Workout
}

export async function getWorkoutSummaries(): Promise<WorkoutSummary[]> {
  await initializeExercises()
  const db = getDb()

  const [workouts, allWe, allSets, allPRs] = await Promise.all([
    db.workouts.orderBy('date').reverse().toArray(),
    db.workout_exercises.toArray(),
    db.workout_sets.toArray(),
    db.personal_records.toArray(),
  ])

  if (workouts.length === 0) return []

  const weByWorkout = new Map<string, typeof allWe>()
  const weIdToExId = new Map<string, string>()
  for (const we of allWe) {
    const arr = weByWorkout.get(we.workout_id) || []
    arr.push(we)
    weByWorkout.set(we.workout_id, arr)
    weIdToExId.set(we.id, we.exercise_id)
  }

  const setsByWe = new Map<string, typeof allSets>()
  for (const s of allSets) {
    const arr = setsByWe.get(s.workout_exercise_id) || []
    arr.push(s)
    setsByWe.set(s.workout_exercise_id, arr)
  }

  const prsByWorkout = new Map<string, number>()
  for (const pr of allPRs) {
    prsByWorkout.set(pr.workout_id, (prsByWorkout.get(pr.workout_id) || 0) + 1)
  }

  return workouts.map((w) => {
    const wes = weByWorkout.get(w.id) || []
    let totalVolume = 0
    let setCount = 0
    const exerciseNames: { name: string; sets: number }[] = []

    for (const we of wes) {
      const sets = (setsByWe.get(we.id) || []).filter((s) => s.is_completed)
      setCount += sets.length
      for (const s of sets) totalVolume += s.weight_kg * s.reps
      exerciseNames.push({
        name: _exerciseCache?.get(we.exercise_id)?.name ?? 'Unknown',
        sets: sets.length,
      })
    }

    return {
      id: w.id,
      date: w.date,
      duration_seconds: w.duration_seconds ?? 0,
      total_volume: totalVolume,
      exercise_count: wes.length,
      set_count: setCount,
      pr_count: prsByWorkout.get(w.id) || 0,
      exercises: exerciseNames,
      photo_url: w.photo_url,
    }
  })
}

export async function deleteWorkout(id: string): Promise<void> {
  const db = getDb()
  await db.transaction('rw', [db.workouts, db.workout_exercises, db.workout_sets], async () => {
    const weIds = await db.workout_exercises.where('workout_id').equals(id).primaryKeys()
    if (weIds.length) await db.workout_sets.where('workout_exercise_id').anyOf(weIds).delete()
    await db.workout_exercises.where('workout_id').equals(id).delete()
    await db.workouts.delete(id)
  })
}

// ─── Routines ────────────────────────────────────────────────────────────────

export async function getRoutines(): Promise<(Routine & { exercises: RoutineExercise[] })[]> {
  await initializeExercises()
  const db = getDb()
  const [routines, allRe] = await Promise.all([
    db.routines.toArray(),
    db.routine_exercises.toArray(),
  ])

  const reByRoutine = new Map<string, typeof allRe>()
  for (const re of allRe) {
    const arr = reByRoutine.get(re.routine_id) || []
    arr.push(re)
    reByRoutine.set(re.routine_id, arr)
  }

  return routines.map((r) => ({
    ...r,
    exercises: (reByRoutine.get(r.id) || [])
      .sort((a, b) => a.order - b.order)
      .map((re) => ({ ...re, exercise: _exerciseCache?.get(re.exercise_id) } as RoutineExercise)),
  })) as (Routine & { exercises: RoutineExercise[] })[]
}

export async function getRoutineById(id: string): Promise<(Routine & { exercises: RoutineExercise[] }) | undefined> {
  await initializeExercises()
  const db = getDb()
  const routine = await db.routines.get(id)
  if (!routine) return undefined

  const reRows = await db.routine_exercises.where('routine_id').equals(id).sortBy('order')
  return {
    ...routine,
    exercises: reRows.map((re) => ({ ...re, exercise: _exerciseCache?.get(re.exercise_id) } as RoutineExercise)),
  } as Routine & { exercises: RoutineExercise[] }
}

export async function saveRoutine(
  name: string,
  notes: string,
  exercises: { exercise_id: string; default_sets: number }[]
): Promise<string> {
  const db = getDb()
  const id = generateId()
  const now = new Date().toISOString()

  await db.transaction('rw', [db.routines, db.routine_exercises], async () => {
    await db.routines.add({ id, name, notes: notes || undefined, created_at: now, updated_at: now, synced: false })
    if (exercises.length) {
      await db.routine_exercises.bulkAdd(
        exercises.map((e, i) => ({
          id: generateId(), routine_id: id, exercise_id: e.exercise_id,
          order: i, default_sets: e.default_sets, synced: false,
        }))
      )
    }
  })

  return id
}

export async function updateRoutine(
  id: string,
  name: string,
  notes: string,
  exercises: { exercise_id: string; default_sets: number }[]
): Promise<void> {
  const db = getDb()
  const now = new Date().toISOString()

  await db.transaction('rw', [db.routines, db.routine_exercises], async () => {
    await db.routines.update(id, { name, notes: notes || undefined, updated_at: now })
    await db.routine_exercises.where('routine_id').equals(id).delete()
    if (exercises.length) {
      await db.routine_exercises.bulkAdd(
        exercises.map((e, i) => ({
          id: generateId(), routine_id: id, exercise_id: e.exercise_id,
          order: i, default_sets: e.default_sets, synced: false,
        }))
      )
    }
  })
}

export async function deleteRoutine(id: string): Promise<void> {
  const db = getDb()
  await db.transaction('rw', [db.routines, db.routine_exercises], async () => {
    await db.routine_exercises.where('routine_id').equals(id).delete()
    await db.routines.delete(id)
  })
}

// ─── Body Measurements ───────────────────────────────────────────────────────

export async function getBodyMeasurements(): Promise<BodyMeasurement[]> {
  return (await getDb().body_measurements.orderBy('date').reverse().toArray()) as BodyMeasurement[]
}

export async function saveBodyMeasurement(data: { weight_kg: number; date: string; notes?: string }): Promise<void> {
  const db = getDb()
  const existing = await db.body_measurements.where('date').equals(data.date).first()
  if (existing) {
    await db.body_measurements.update(existing.id, { weight_kg: data.weight_kg, notes: data.notes })
  } else {
    await db.body_measurements.add({
      id: generateId(), date: data.date, weight_kg: data.weight_kg,
      notes: data.notes, created_at: new Date().toISOString(), synced: false,
    })
  }
}

export async function getLatestBodyWeight(): Promise<number | null> {
  const latest = await getDb().body_measurements.orderBy('date').reverse().first()
  return latest?.weight_kg ?? null
}

// ─── Stats ───────────────────────────────────────────────────────────────────

export async function getUserStats() {
  await initializeExercises()
  const db = getDb()

  const [workouts, allWe, allSets] = await Promise.all([
    db.workouts.orderBy('date').toArray(),
    db.workout_exercises.toArray(),
    db.workout_sets.toArray(),
  ])

  if (workouts.length === 0) {
    return {
      total_workouts: 0, total_days_trained: 0, total_volume: 0,
      day_streak: 0, week_streak: 0, month_streak: 0,
      favourite_exercise: null, longest_workout_seconds: 0,
    }
  }

  const setsByWe = new Map<string, typeof allSets>()
  for (const s of allSets) {
    const arr = setsByWe.get(s.workout_exercise_id) || []
    arr.push(s)
    setsByWe.set(s.workout_exercise_id, arr)
  }

  const weByWorkout = new Map<string, typeof allWe>()
  for (const we of allWe) {
    const arr = weByWorkout.get(we.workout_id) || []
    arr.push(we)
    weByWorkout.set(we.workout_id, arr)
  }

  const uniqueDays = new Set(workouts.map((w) => w.date))
  let totalVolume = 0
  let longestWorkout = 0
  const exerciseCount: Record<string, number> = {}

  for (const w of workouts) {
    if (w.duration_seconds && w.duration_seconds > longestWorkout) longestWorkout = w.duration_seconds
    for (const we of (weByWorkout.get(w.id) || [])) {
      exerciseCount[we.exercise_id] = (exerciseCount[we.exercise_id] || 0) + 1
      for (const s of (setsByWe.get(we.id) || [])) {
        if (s.is_completed) totalVolume += s.weight_kg * s.reps
      }
    }
  }

  let favouriteExerciseId: string | null = null
  let maxCount = 0
  for (const [id, count] of Object.entries(exerciseCount)) {
    if (count > maxCount) { maxCount = count; favouriteExerciseId = id }
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  let dayStreak = 0
  for (let i = 0; i < 365; i++) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    if (uniqueDays.has(d.toISOString().split('T')[0])) dayStreak++
    else if (i > 0) break
  }

  const getWeekKey = (d: Date) => {
    const onejan = new Date(d.getFullYear(), 0, 1)
    const wn = Math.ceil(((d.getTime() - onejan.getTime()) / 86400000 + onejan.getDay() + 1) / 7)
    return `${d.getFullYear()}-W${wn}`
  }
  const weekSet = new Set(Array.from(uniqueDays).map((d) => getWeekKey(new Date(d))))
  let weekStreak = 0
  const wd = new Date(today)
  for (let i = 0; i < 52; i++) {
    if (weekSet.has(getWeekKey(wd))) weekStreak++
    else if (i > 0) break
    wd.setDate(wd.getDate() - 7)
  }

  const monthSet = new Set(Array.from(uniqueDays).map((d) => d.substring(0, 7)))
  let monthStreak = 0
  const md = new Date(today)
  for (let i = 0; i < 12; i++) {
    const key = `${md.getFullYear()}-${String(md.getMonth() + 1).padStart(2, '0')}`
    if (monthSet.has(key)) monthStreak++
    else if (i > 0) break
    md.setMonth(md.getMonth() - 1)
  }

  return {
    total_workouts: workouts.length,
    total_days_trained: uniqueDays.size,
    total_volume: totalVolume,
    day_streak: dayStreak,
    week_streak: weekStreak,
    month_streak: monthStreak,
    favourite_exercise: favouriteExerciseId ? (_exerciseCache?.get(favouriteExerciseId)?.name ?? null) : null,
    longest_workout_seconds: longestWorkout,
  }
}
