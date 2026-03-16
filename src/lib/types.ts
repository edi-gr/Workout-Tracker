export type ExerciseCategory = 'push' | 'pull' | 'legs' | 'core' | 'cardio' | 'olympic' | 'arms' | 'shoulders' | 'full_body'

export type ExerciseType = 'weighted' | 'bodyweight' | 'bodyweight_weighted' | 'cardio'

export type MuscleGroup =
  | 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps'
  | 'forearms' | 'quads' | 'hamstrings' | 'glutes' | 'calves'
  | 'abs' | 'obliques' | 'traps' | 'lats' | 'lower_back'
  | 'hip_flexors' | 'adductors' | 'abductors' | 'neck' | 'full_body'

export type RecordType = 'max_weight' | 'max_reps' | 'max_volume' | 'max_1rm'

export interface Exercise {
  id: string
  name: string
  category: ExerciseCategory
  type: ExerciseType
  primary_muscle: MuscleGroup
  secondary_muscles: MuscleGroup[]
  instructions?: string
  is_custom: boolean
  created_at: string
}

export interface Routine {
  id: string
  name: string
  notes?: string
  created_at: string
  updated_at: string
}

export interface RoutineExercise {
  id: string
  routine_id: string
  exercise_id: string
  order: number
  default_sets: number
  exercise?: Exercise
}

export interface Workout {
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
  workout_exercises?: WorkoutExercise[]
}

export interface WorkoutExercise {
  id: string
  workout_id: string
  exercise_id: string
  order: number
  exercise?: Exercise
  sets: WorkoutSet[]
}

export interface WorkoutSet {
  id: string
  workout_exercise_id: string
  set_number: number
  reps: number
  weight_kg: number
  effort?: number
  is_completed: boolean
  is_pr?: boolean
  pr_type?: RecordType
}

export interface BodyMeasurement {
  id: string
  date: string
  weight_kg: number
  notes?: string
  created_at: string
}

export interface PersonalRecord {
  id: string
  exercise_id: string
  record_type: RecordType
  value: number
  achieved_at: string
  workout_id: string
}

export interface WorkoutSummary {
  id: string
  date: string
  duration_seconds: number
  total_volume: number
  exercise_count: number
  set_count: number
  pr_count: number
  exercises: { name: string; sets: number }[]
  photo_url?: string
}

export interface ActiveWorkout {
  id: string
  start_time: string
  exercises: ActiveWorkoutExercise[]
  notes?: string
  body_weight_kg?: number
  photo_url?: string
  overall_effort?: number
}

export interface ActiveWorkoutExercise {
  id: string
  exercise_id: string
  exercise: Exercise
  order: number
  sets: ActiveWorkoutSet[]
}

export interface ActiveWorkoutSet {
  id: string
  set_number: number
  reps: number | null
  weight_kg: number | null
  effort: number | null
  is_completed: boolean
  is_pr?: boolean
  pr_type?: RecordType
}

export interface UserStats {
  total_workouts: number
  total_days_trained: number
  total_volume: number
  day_streak: number
  week_streak: number
  month_streak: number
  favourite_exercise: string | null
  longest_workout_seconds: number
}
