'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ActiveWorkout, ActiveWorkoutExercise, ActiveWorkoutSet, Exercise } from '@/lib/types'
import { generateId } from '@/lib/utils'

interface WorkoutStore {
  activeWorkout: ActiveWorkout | null
  restTimer: { seconds: number; isRunning: boolean; targetSeconds: number }
  defaultRestSeconds: number
  weightUnit: 'kg' | 'lbs'

  startWorkout: (exercises?: ActiveWorkoutExercise[]) => void
  cancelWorkout: () => void
  finishWorkout: () => ActiveWorkout | null

  addExercise: (exercise: Exercise, prefillSets?: { weight_kg: number; reps: number }[]) => void
  removeExercise: (exerciseId: string) => void
  reorderExercises: (exercises: ActiveWorkoutExercise[]) => void

  addSet: (workoutExerciseId: string) => void
  removeSet: (workoutExerciseId: string, setId: string) => void
  updateSet: (workoutExerciseId: string, setId: string, data: Partial<ActiveWorkoutSet>) => void
  toggleSetComplete: (workoutExerciseId: string, setId: string) => void

  setStartTime: (startTime: string) => void
  setNotes: (notes: string) => void
  setBodyWeight: (weight: number) => void
  setPhotoUrl: (url: string) => void
  setOverallEffort: (effort: number) => void

  setRestTimer: (seconds: number) => void
  startRestTimer: () => void
  stopRestTimer: () => void
  tickRestTimer: () => void

  setWeightUnit: (unit: 'kg' | 'lbs') => void
  setDefaultRestSeconds: (seconds: number) => void
}

export const useWorkoutStore = create<WorkoutStore>()(
  persist(
    (set, get) => ({
      activeWorkout: null,
      restTimer: { seconds: 0, isRunning: false, targetSeconds: 90 },
      defaultRestSeconds: 90,
      weightUnit: 'kg',

      startWorkout: (exercises) => {
        set({
          activeWorkout: {
            id: generateId(),
            start_time: new Date().toISOString(),
            exercises: exercises || [],
          },
        })
      },

      cancelWorkout: () => {
        set({ activeWorkout: null })
      },

      finishWorkout: () => {
        const workout = get().activeWorkout
        set({ activeWorkout: null })
        return workout
      },

      addExercise: (exercise, prefillSets) => {
        const workout = get().activeWorkout
        if (!workout) return

        const firstPrefill = prefillSets?.[0]
        const newExercise: ActiveWorkoutExercise = {
          id: generateId(),
          exercise_id: exercise.id,
          exercise,
          order: workout.exercises.length,
          sets: [
            {
              id: generateId(),
              set_number: 1,
              reps: firstPrefill?.reps ?? null,
              weight_kg: firstPrefill?.weight_kg ?? null,
              effort: null,
              is_completed: false,
            },
          ],
        }

        if (prefillSets && prefillSets.length > 1) {
          for (let i = 1; i < prefillSets.length; i++) {
            newExercise.sets.push({
              id: generateId(),
              set_number: i + 1,
              reps: prefillSets[i].reps ?? null,
              weight_kg: prefillSets[i].weight_kg ?? null,
              effort: null,
              is_completed: false,
            })
          }
        }

        set({
          activeWorkout: {
            ...workout,
            exercises: [...workout.exercises, newExercise],
          },
        })
      },

      removeExercise: (exerciseId) => {
        const workout = get().activeWorkout
        if (!workout) return

        set({
          activeWorkout: {
            ...workout,
            exercises: workout.exercises
              .filter((e) => e.id !== exerciseId)
              .map((e, i) => ({ ...e, order: i })),
          },
        })
      },

      reorderExercises: (exercises) => {
        const workout = get().activeWorkout
        if (!workout) return
        set({ activeWorkout: { ...workout, exercises } })
      },

      addSet: (workoutExerciseId) => {
        const workout = get().activeWorkout
        if (!workout) return

        set({
          activeWorkout: {
            ...workout,
            exercises: workout.exercises.map((e) => {
              if (e.id !== workoutExerciseId) return e
              const lastSet = e.sets[e.sets.length - 1]
              return {
                ...e,
                sets: [
                  ...e.sets,
                  {
                    id: generateId(),
                    set_number: e.sets.length + 1,
                    reps: lastSet?.reps ?? null,
                    weight_kg: lastSet?.weight_kg ?? null,
                    effort: null,
                    is_completed: false,
                  },
                ],
              }
            }),
          },
        })
      },

      removeSet: (workoutExerciseId, setId) => {
        const workout = get().activeWorkout
        if (!workout) return

        set({
          activeWorkout: {
            ...workout,
            exercises: workout.exercises.map((e) => {
              if (e.id !== workoutExerciseId) return e
              return {
                ...e,
                sets: e.sets
                  .filter((s) => s.id !== setId)
                  .map((s, i) => ({ ...s, set_number: i + 1 })),
              }
            }),
          },
        })
      },

      updateSet: (workoutExerciseId, setId, data) => {
        const workout = get().activeWorkout
        if (!workout) return

        set({
          activeWorkout: {
            ...workout,
            exercises: workout.exercises.map((e) => {
              if (e.id !== workoutExerciseId) return e
              return {
                ...e,
                sets: e.sets.map((s) => {
                  if (s.id !== setId) return s
                  return { ...s, ...data }
                }),
              }
            }),
          },
        })
      },

      toggleSetComplete: (workoutExerciseId, setId) => {
        const workout = get().activeWorkout
        if (!workout) return

        set({
          activeWorkout: {
            ...workout,
            exercises: workout.exercises.map((e) => {
              if (e.id !== workoutExerciseId) return e
              return {
                ...e,
                sets: e.sets.map((s) => {
                  if (s.id !== setId) return s
                  return { ...s, is_completed: !s.is_completed }
                }),
              }
            }),
          },
        })
      },

      setStartTime: (startTime) => {
        const workout = get().activeWorkout
        if (!workout) return
        set({ activeWorkout: { ...workout, start_time: startTime } })
      },

      setNotes: (notes) => {
        const workout = get().activeWorkout
        if (!workout) return
        set({ activeWorkout: { ...workout, notes } })
      },

      setBodyWeight: (weight) => {
        const workout = get().activeWorkout
        if (!workout) return
        set({ activeWorkout: { ...workout, body_weight_kg: weight } })
      },

      setPhotoUrl: (url) => {
        const workout = get().activeWorkout
        if (!workout) return
        set({ activeWorkout: { ...workout, photo_url: url } })
      },

      setOverallEffort: (effort) => {
        const workout = get().activeWorkout
        if (!workout) return
        set({ activeWorkout: { ...workout, overall_effort: effort } })
      },

      setRestTimer: (seconds) => {
        set((state) => ({
          restTimer: { ...state.restTimer, seconds, targetSeconds: seconds },
        }))
      },

      startRestTimer: () => {
        const { defaultRestSeconds } = get()
        set({
          restTimer: {
            seconds: defaultRestSeconds,
            isRunning: true,
            targetSeconds: defaultRestSeconds,
          },
        })
      },

      stopRestTimer: () => {
        set((state) => ({
          restTimer: { ...state.restTimer, isRunning: false, seconds: 0 },
        }))
      },

      tickRestTimer: () => {
        set((state) => {
          if (!state.restTimer.isRunning) return state
          const newSeconds = state.restTimer.seconds - 1
          if (newSeconds <= 0) {
            return {
              restTimer: { ...state.restTimer, seconds: 0, isRunning: false },
            }
          }
          return {
            restTimer: { ...state.restTimer, seconds: newSeconds },
          }
        })
      },

      setWeightUnit: (unit) => set({ weightUnit: unit }),
      setDefaultRestSeconds: (seconds) => set({ defaultRestSeconds: seconds }),
    }),
    {
      name: 'workout-store',
      partialize: (state) => ({
        activeWorkout: state.activeWorkout,
        weightUnit: state.weightUnit,
        defaultRestSeconds: state.defaultRestSeconds,
      }),
    }
  )
)
