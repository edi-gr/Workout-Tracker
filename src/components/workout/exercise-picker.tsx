'use client'

import { useState, useEffect, useMemo } from 'react'
import { Search, Plus, Dumbbell } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { Exercise, MuscleGroup } from '@/lib/types'
import { getExercises, initializeExercises } from '@/lib/data-access'
import { cn } from '@/lib/utils'

const muscleGroups: { value: MuscleGroup | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'chest', label: 'Chest' },
  { value: 'back', label: 'Back' },
  { value: 'shoulders', label: 'Shoulders' },
  { value: 'biceps', label: 'Biceps' },
  { value: 'triceps', label: 'Triceps' },
  { value: 'quads', label: 'Quads' },
  { value: 'hamstrings', label: 'Hamstrings' },
  { value: 'glutes', label: 'Glutes' },
  { value: 'calves', label: 'Calves' },
  { value: 'abs', label: 'Abs' },
  { value: 'traps', label: 'Traps' },
  { value: 'lats', label: 'Lats' },
  { value: 'forearms', label: 'Forearms' },
  { value: 'lower_back', label: 'Lower Back' },
]

interface ExercisePickerProps {
  onSelect: (exercise: Exercise) => void
}

export function ExercisePicker({ onSelect }: ExercisePickerProps) {
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [query, setQuery] = useState('')
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'all'>('all')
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

  const filtered = useMemo(() => {
    let result = exercises

    if (selectedMuscle !== 'all') {
      result = result.filter((e) => e.primary_muscle === selectedMuscle)
    }

    if (query.trim()) {
      const q = query.toLowerCase()
      result = result.filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          e.primary_muscle.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q)
      )
    }

    return result
  }, [exercises, query, selectedMuscle])

  const grouped = useMemo(() => {
    const groups: Record<string, Exercise[]> = {}
    for (const ex of filtered) {
      const key = ex.primary_muscle
      if (!groups[key]) groups[key] = []
      groups[key].push(ex)
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b))
  }, [filtered])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Dumbbell className="h-6 w-6 animate-pulse text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search exercises..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-10 h-12"
          autoFocus
        />
      </div>

      <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
        {muscleGroups.map((mg) => (
          <button
            key={mg.value}
            onClick={() => setSelectedMuscle(mg.value)}
            className={cn(
              'whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
              selectedMuscle === mg.value
                ? 'bg-primary text-primary-foreground'
                : 'bg-secondary text-secondary-foreground'
            )}
          >
            {mg.label}
          </button>
        ))}
      </div>

      <ScrollArea className="h-[50vh]">
        <div className="space-y-4">
          {grouped.map(([muscle, exs]) => (
            <div key={muscle}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {muscle.replace('_', ' ')}
              </h3>
              <div className="space-y-1">
                {exs.map((exercise) => (
                  <button
                    key={exercise.id}
                    onClick={() => onSelect(exercise)}
                    className="flex w-full items-center justify-between rounded-lg p-3 text-left transition-colors hover:bg-secondary active:bg-secondary/80"
                  >
                    <div>
                      <p className="font-medium">{exercise.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {exercise.category} · {exercise.type.replace('_', ' ')}
                      </p>
                    </div>
                    <Plus className="h-5 w-5 text-primary" />
                  </button>
                ))}
              </div>
            </div>
          ))}

          {grouped.length === 0 && (
            <div className="py-8 text-center text-muted-foreground">
              <p>No exercises found</p>
              <p className="text-sm mt-1">Try a different search term</p>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
