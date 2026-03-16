'use client'

import { Suspense, useEffect, useState, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Plus, Trash2, GripVertical } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  getRoutineById,
  saveRoutine,
  updateRoutine,
  getExercises,
} from '@/lib/data-access'
import type { Exercise } from '@/lib/types'

interface RoutineExerciseRow {
  exercise_id: string
  exercise: Exercise
  default_sets: number
}

export default function CreateRoutinePage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    }>
      <CreateRoutineContent />
    </Suspense>
  )
}

function CreateRoutineContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const editId = searchParams.get('edit')

  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  const [exercises, setExercises] = useState<RoutineExerciseRow[]>([])
  const [loading, setLoading] = useState(!!editId)
  const [saving, setSaving] = useState(false)

  const [showExercisePicker, setShowExercisePicker] = useState(false)
  const [allExercises, setAllExercises] = useState<Exercise[]>([])
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    getExercises().then(setAllExercises)
  }, [])

  useEffect(() => {
    if (!editId) return
    getRoutineById(editId).then((routine) => {
      if (!routine) {
        router.replace('/routines')
        return
      }
      setName(routine.name)
      setNotes(routine.notes ?? '')
      setExercises(
        routine.exercises.map((re) => ({
          exercise_id: re.exercise_id,
          exercise: re.exercise!,
          default_sets: re.default_sets,
        }))
      )
      setLoading(false)
    })
  }, [editId, router])

  const filteredExercises = allExercises.filter((ex) => {
    const alreadyAdded = exercises.some((e) => e.exercise_id === ex.id)
    if (alreadyAdded) return false
    if (!searchQuery) return true
    const q = searchQuery.toLowerCase()
    return (
      ex.name.toLowerCase().includes(q) ||
      ex.primary_muscle.toLowerCase().includes(q) ||
      ex.category.toLowerCase().includes(q)
    )
  })

  const addExercise = useCallback((exercise: Exercise) => {
    setExercises((prev) => [
      ...prev,
      { exercise_id: exercise.id, exercise, default_sets: 3 },
    ])
    setShowExercisePicker(false)
    setSearchQuery('')
  }, [])

  const removeExercise = useCallback((exerciseId: string) => {
    setExercises((prev) => prev.filter((e) => e.exercise_id !== exerciseId))
  }, [])

  const updateSets = useCallback((exerciseId: string, delta: number) => {
    setExercises((prev) =>
      prev.map((e) =>
        e.exercise_id === exerciseId
          ? { ...e, default_sets: Math.max(1, e.default_sets + delta) }
          : e
      )
    )
  }, [])

  const handleSave = async () => {
    if (!name.trim()) return
    if (exercises.length === 0) return

    setSaving(true)
    const payload = exercises.map((e) => ({
      exercise_id: e.exercise_id,
      default_sets: e.default_sets,
    }))

    if (editId) {
      await updateRoutine(editId, name.trim(), notes.trim(), payload)
    } else {
      await saveRoutine(name.trim(), notes.trim(), payload)
    }

    router.push('/routines')
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  const canSave = name.trim().length > 0 && exercises.length > 0

  return (
    <div className="flex flex-col gap-4 px-4 pb-24 pt-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/routines">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <h1 className="text-xl font-bold">
          {editId ? 'Edit Routine' : 'New Routine'}
        </h1>
      </div>

      <div className="flex flex-col gap-3">
        <Input
          placeholder="Routine name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="h-12 text-base"
        />
        <Textarea
          placeholder="Notes (optional)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
        />
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Exercises</h2>
          <Badge variant="secondary">{exercises.length} added</Badge>
        </div>

        {exercises.length === 0 && !showExercisePicker && (
          <p className="py-4 text-center text-sm text-muted-foreground">
            Add at least one exercise to your routine.
          </p>
        )}

        {exercises.map((row, index) => (
          <Card key={row.exercise_id}>
            <CardContent className="flex items-center gap-3 p-3">
              <GripVertical className="h-5 w-5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{row.exercise.name}</p>
                <p className="text-xs text-muted-foreground">
                  {row.exercise.primary_muscle}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="icon-sm"
                  onClick={() => updateSets(row.exercise_id, -1)}
                  disabled={row.default_sets <= 1}
                >
                  <span className="text-base font-bold">−</span>
                </Button>
                <span className="w-8 text-center text-sm font-medium">
                  {row.default_sets}s
                </span>
                <Button
                  variant="outline"
                  size="icon-sm"
                  onClick={() => updateSets(row.exercise_id, 1)}
                >
                  <span className="text-base font-bold">+</span>
                </Button>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => removeExercise(row.exercise_id)}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        ))}

        {showExercisePicker ? (
          <div className="flex flex-col gap-2">
            <Input
              placeholder="Search exercises..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-11"
              autoFocus
            />
            <div className="max-h-64 overflow-y-auto rounded-lg border bg-card">
              {filteredExercises.length === 0 ? (
                <p className="p-4 text-center text-sm text-muted-foreground">
                  No exercises found
                </p>
              ) : (
                filteredExercises.slice(0, 50).map((ex) => (
                  <button
                    key={ex.id}
                    onClick={() => addExercise(ex)}
                    className="flex w-full items-center gap-3 border-b border-border/50 px-4 py-3 text-left transition-colors last:border-0 active:bg-accent/50"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{ex.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {ex.primary_muscle} · {ex.category}
                      </p>
                    </div>
                    <Plus className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </button>
                ))
              )}
            </div>
            <Button
              variant="ghost"
              onClick={() => {
                setShowExercisePicker(false)
                setSearchQuery('')
              }}
            >
              Cancel
            </Button>
          </div>
        ) : (
          <Button
            variant="outline"
            className="h-12"
            onClick={() => setShowExercisePicker(true)}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Exercise
          </Button>
        )}
      </div>

      <Button
        className="mt-4 h-14 text-base"
        disabled={!canSave || saving}
        onClick={handleSave}
      >
        {saving ? 'Saving...' : editId ? 'Update Routine' : 'Save Routine'}
      </Button>
    </div>
  )
}
