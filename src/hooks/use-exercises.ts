'use client'

import { useState, useEffect, useCallback } from 'react'
import type { Exercise, MuscleGroup, ExerciseCategory } from '@/lib/types'
import { getExercises, searchExercises, initializeExercises } from '@/lib/data-access'

export function useExercises() {
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      await initializeExercises()
      const data = await getExercises()
      setExercises(data)
      setLoading(false)
    }
    load()
  }, [])

  const search = useCallback(async (query: string) => {
    if (!query.trim()) {
      const data = await getExercises()
      setExercises(data)
      return
    }
    const data = await searchExercises(query)
    setExercises(data)
  }, [])

  const filterByMuscle = useCallback(async (muscle: MuscleGroup | 'all') => {
    const all = await getExercises()
    if (muscle === 'all') {
      setExercises(all)
      return
    }
    setExercises(all.filter((e) => e.primary_muscle === muscle))
  }, [])

  const filterByCategory = useCallback(async (category: ExerciseCategory | 'all') => {
    const all = await getExercises()
    if (category === 'all') {
      setExercises(all)
      return
    }
    setExercises(all.filter((e) => e.category === category))
  }, [])

  const groupedByMuscle = exercises.reduce<Record<string, Exercise[]>>((acc, ex) => {
    const key = ex.primary_muscle
    if (!acc[key]) acc[key] = []
    acc[key].push(ex)
    return acc
  }, {})

  return { exercises, loading, search, filterByMuscle, filterByCategory, groupedByMuscle }
}
