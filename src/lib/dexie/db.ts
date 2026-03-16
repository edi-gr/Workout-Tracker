import Dexie, { type Table } from 'dexie'

export interface DexieExercise {
  id: string
  name: string
  category: string
  type: string
  primary_muscle: string
  secondary_muscles: string
  instructions?: string
  is_custom: boolean
  created_at: string
  synced?: boolean
}

export interface DexieWorkout {
  id: string
  date: string
  start_time: string
  end_time?: string
  duration_seconds?: number
  notes?: string
  body_weight_kg?: number
  photo_url?: string
  overall_effort?: number
  created_at: string
  synced?: boolean
}

export interface DexieWorkoutExercise {
  id: string
  workout_id: string
  exercise_id: string
  order: number
  synced?: boolean
}

export interface DexieWorkoutSet {
  id: string
  workout_exercise_id: string
  set_number: number
  reps: number
  weight_kg: number
  effort?: number
  is_completed: boolean
  synced?: boolean
}

export interface DexieRoutine {
  id: string
  name: string
  notes?: string
  created_at: string
  updated_at: string
  synced?: boolean
}

export interface DexieRoutineExercise {
  id: string
  routine_id: string
  exercise_id: string
  order: number
  default_sets: number
  synced?: boolean
}

export interface DexiePersonalRecord {
  id: string
  exercise_id: string
  record_type: string
  value: number
  achieved_at: string
  workout_id: string
  synced?: boolean
}

export interface DexieBodyMeasurement {
  id: string
  date: string
  weight_kg: number
  notes?: string
  created_at: string
  synced?: boolean
}

export interface DexieSyncQueue {
  id?: number
  table_name: string
  record_id: string
  action: 'create' | 'update' | 'delete'
  data: string
  created_at: string
}

class WorkoutDatabase extends Dexie {
  exercises!: Table<DexieExercise, string>
  workouts!: Table<DexieWorkout, string>
  workout_exercises!: Table<DexieWorkoutExercise, string>
  workout_sets!: Table<DexieWorkoutSet, string>
  routines!: Table<DexieRoutine, string>
  routine_exercises!: Table<DexieRoutineExercise, string>
  personal_records!: Table<DexiePersonalRecord, string>
  body_measurements!: Table<DexieBodyMeasurement, string>
  sync_queue!: Table<DexieSyncQueue, number>

  constructor() {
    super('WorkoutTrackerDB')
    this.version(1).stores({
      exercises: 'id, name, category, type, primary_muscle, is_custom',
      workouts: 'id, date, start_time, synced',
      workout_exercises: 'id, workout_id, exercise_id, order',
      workout_sets: 'id, workout_exercise_id, set_number',
      routines: 'id, name, synced',
      routine_exercises: 'id, routine_id, exercise_id, order',
      personal_records: 'id, exercise_id, record_type, workout_id, [exercise_id+record_type]',
      body_measurements: 'id, date, synced',
      sync_queue: '++id, table_name, record_id, created_at',
    })
  }
}

let _db: WorkoutDatabase | null = null

export function getDb(): WorkoutDatabase {
  if (!_db && typeof window !== 'undefined') {
    _db = new WorkoutDatabase()
  }
  return _db!
}
