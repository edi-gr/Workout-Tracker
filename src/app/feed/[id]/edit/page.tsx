'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'
import {
  ArrowLeft, Clock, Save, Plus, X, Trash2, Dumbbell,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from '@/components/ui/sheet'
import { ExercisePicker } from '@/components/workout/exercise-picker'
import { getWorkoutById, updateWorkout, initializeExercises, getLastSetsForExercise } from '@/lib/data-access'
import { formatDateFull, formatWeight, calculateVolume, generateId } from '@/lib/utils'
import type { Workout, WorkoutExercise, WorkoutSet, Exercise } from '@/lib/types'

interface EditableSet {
  id: string
  set_number: number
  reps: number
  weight_kg: number
  effort?: number
  is_completed: boolean
}

interface EditableExercise {
  id: string
  exercise_id: string
  exercise_name: string
  primary_muscle: string
  exercise_type: string
  order: number
  sets: EditableSet[]
}

export default function EditWorkoutPage() {
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [notes, setNotes] = useState('')
  const [bodyWeight, setBodyWeight] = useState('')
  const [effort, setEffort] = useState('')
  const [exercises, setExercises] = useState<EditableExercise[]>([])

  const [showPicker, setShowPicker] = useState(false)

  const [editHours, setEditHours] = useState('0')
  const [editMinutes, setEditMinutes] = useState('0')
  const [editSeconds, setEditSeconds] = useState('0')

  useEffect(() => {
    if (!params.id) return
    loadWorkout()
  }, [params.id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function loadWorkout() {
    await initializeExercises()
    const w = await getWorkoutById(params.id)
    if (!w) { setLoading(false); return }

    setStartTime(w.start_time)
    setEndTime(w.end_time ?? '')
    setNotes(w.notes ?? '')
    setBodyWeight(w.body_weight_kg != null ? String(w.body_weight_kg) : '')
    setEffort(w.overall_effort != null ? String(w.overall_effort) : '')

    const dur = w.duration_seconds ?? 0
    setEditHours(String(Math.floor(dur / 3600)))
    setEditMinutes(String(Math.floor((dur % 3600) / 60)))
    setEditSeconds(String(dur % 60))

    setExercises(
      (w.workout_exercises ?? []).map((we) => ({
        id: we.id,
        exercise_id: we.exercise_id,
        exercise_name: we.exercise?.name ?? 'Unknown',
        primary_muscle: we.exercise?.primary_muscle ?? '',
        exercise_type: we.exercise?.type ?? 'weighted',
        order: we.order,
        sets: we.sets.map((s) => ({
          id: s.id,
          set_number: s.set_number,
          reps: s.reps,
          weight_kg: s.weight_kg,
          effort: s.effort,
          is_completed: s.is_completed,
        })),
      }))
    )
    setLoading(false)
  }

  const updateSetField = useCallback(
    (exIdx: number, setIdx: number, field: keyof EditableSet, value: number) => {
      setExercises((prev) => {
        const next = [...prev]
        const ex = { ...next[exIdx], sets: [...next[exIdx].sets] }
        ex.sets[setIdx] = { ...ex.sets[setIdx], [field]: value }
        next[exIdx] = ex
        return next
      })
    },
    []
  )

  const addSet = useCallback((exIdx: number) => {
    setExercises((prev) => {
      const next = [...prev]
      const ex = { ...next[exIdx], sets: [...next[exIdx].sets] }
      const last = ex.sets[ex.sets.length - 1]
      ex.sets.push({
        id: generateId(),
        set_number: ex.sets.length + 1,
        reps: last?.reps ?? 0,
        weight_kg: last?.weight_kg ?? 0,
        is_completed: true,
      })
      next[exIdx] = ex
      return next
    })
  }, [])

  const removeSet = useCallback((exIdx: number, setIdx: number) => {
    setExercises((prev) => {
      const next = [...prev]
      const ex = { ...next[exIdx], sets: [...next[exIdx].sets] }
      ex.sets.splice(setIdx, 1)
      ex.sets = ex.sets.map((s, i) => ({ ...s, set_number: i + 1 }))
      next[exIdx] = ex
      return next
    })
  }, [])

  const removeExercise = useCallback((exIdx: number) => {
    setExercises((prev) => {
      const next = [...prev]
      next.splice(exIdx, 1)
      return next.map((e, i) => ({ ...e, order: i }))
    })
  }, [])

  const addExercise = useCallback(async (exercise: Exercise) => {
    const lastSets = await getLastSetsForExercise(exercise.id)
    const defaultSet: EditableSet = {
      id: generateId(),
      set_number: 1,
      reps: lastSets[0]?.reps ?? 0,
      weight_kg: lastSets[0]?.weight_kg ?? 0,
      is_completed: true,
    }

    setExercises((prev) => [
      ...prev,
      {
        id: generateId(),
        exercise_id: exercise.id,
        exercise_name: exercise.name,
        primary_muscle: exercise.primary_muscle,
        exercise_type: exercise.type,
        order: prev.length,
        sets: [defaultSet],
      },
    ])
    setShowPicker(false)
  }, [])

  const handleSave = useCallback(async () => {
    setSaving(true)
    const h = Math.max(0, parseInt(editHours) || 0)
    const m = Math.max(0, parseInt(editMinutes) || 0)
    const s = Math.max(0, parseInt(editSeconds) || 0)
    const durationSeconds = h * 3600 + m * 60 + s

    const newStart = startTime
    const computedEnd = new Date(new Date(startTime).getTime() + durationSeconds * 1000).toISOString()

    await updateWorkout(params.id, {
      start_time: newStart,
      end_time: computedEnd,
      duration_seconds: durationSeconds,
      notes: notes || undefined,
      body_weight_kg: bodyWeight ? parseFloat(bodyWeight) : undefined,
      overall_effort: effort ? parseInt(effort) : undefined,
      exercises: exercises.map((ex) => ({
        id: ex.id,
        exercise_id: ex.exercise_id,
        order: ex.order,
        sets: ex.sets.map((st) => ({
          id: st.id,
          set_number: st.set_number,
          reps: st.reps,
          weight_kg: st.weight_kg,
          effort: st.effort,
          is_completed: st.is_completed,
        })),
      })),
    })

    router.push(`/feed/${params.id}`)
  }, [
    params.id, startTime, editHours, editMinutes, editSeconds,
    notes, bodyWeight, effort, exercises, router,
  ])

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  const totalVolume = exercises.reduce(
    (sum, ex) => sum + ex.sets.reduce((s, st) => s + calculateVolume(st.weight_kg, st.reps), 0),
    0
  )

  return (
    <div className="mx-auto max-w-lg px-4 pt-6 pb-32">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={() => router.back()}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
        <Button onClick={handleSave} disabled={saving} className="min-w-[100px]">
          {saving ? (
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
          ) : (
            <>
              <Save className="h-4 w-4 mr-1.5" />
              Save
            </>
          )}
        </Button>
      </div>

      <h1 className="text-xl font-bold tracking-tight mb-6">Edit Workout</h1>

      {/* Duration */}
      <div className="space-y-2 mb-6">
        <label className="text-sm font-medium text-muted-foreground flex items-center gap-1.5">
          <Clock className="h-4 w-4" />
          Duration
        </label>
        <div className="flex items-center gap-2">
          <div className="flex-1">
            <Input
              type="number"
              inputMode="numeric"
              value={editHours}
              onChange={(e) => setEditHours(e.target.value)}
              className="h-12 text-center text-lg font-bold tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              min={0}
            />
            <span className="block text-center text-xs text-muted-foreground mt-1">hrs</span>
          </div>
          <span className="text-xl font-bold text-muted-foreground pb-4">:</span>
          <div className="flex-1">
            <Input
              type="number"
              inputMode="numeric"
              value={editMinutes}
              onChange={(e) => setEditMinutes(e.target.value)}
              className="h-12 text-center text-lg font-bold tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              min={0}
              max={59}
            />
            <span className="block text-center text-xs text-muted-foreground mt-1">min</span>
          </div>
          <span className="text-xl font-bold text-muted-foreground pb-4">:</span>
          <div className="flex-1">
            <Input
              type="number"
              inputMode="numeric"
              value={editSeconds}
              onChange={(e) => setEditSeconds(e.target.value)}
              className="h-12 text-center text-lg font-bold tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              min={0}
              max={59}
            />
            <span className="block text-center text-xs text-muted-foreground mt-1">sec</span>
          </div>
        </div>
      </div>

      {/* Notes */}
      <div className="space-y-2 mb-6">
        <label className="text-sm font-medium text-muted-foreground">Notes</label>
        <Textarea
          placeholder="How did this workout go?"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="resize-none"
          rows={2}
        />
      </div>

      {/* Body weight + effort row */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <div className="space-y-2">
          <label className="text-sm font-medium text-muted-foreground">Body Weight (kg)</label>
          <Input
            type="number"
            inputMode="decimal"
            placeholder="—"
            value={bodyWeight}
            onChange={(e) => setBodyWeight(e.target.value)}
            className="h-12 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-muted-foreground">Effort (1-10)</label>
          <Input
            type="number"
            inputMode="numeric"
            placeholder="—"
            value={effort}
            onChange={(e) => setEffort(e.target.value)}
            className="h-12 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            min={1}
            max={10}
          />
        </div>
      </div>

      {/* Exercises */}
      <div className="space-y-4">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
          Exercises
        </h2>

        {exercises.map((ex, exIdx) => {
          const exVolume = ex.sets.reduce((s, st) => s + calculateVolume(st.weight_kg, st.reps), 0)
          const isBodyweight = ex.exercise_type === 'bodyweight' || ex.exercise_type === 'bodyweight_weighted'

          return (
            <Card key={ex.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <div className="space-y-1">
                    <h3 className="font-semibold text-base">{ex.exercise_name}</h3>
                    <Badge variant="secondary" className="text-[10px] capitalize">
                      {ex.primary_muscle.replace('_', ' ')}
                    </Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => removeExercise(exIdx)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>

                {/* Header row */}
                <div className="grid grid-cols-[2rem_1fr_1fr_2rem] gap-2 mb-1">
                  <span className="text-center text-[10px] font-medium text-muted-foreground uppercase">Set</span>
                  <span className="text-center text-[10px] font-medium text-muted-foreground uppercase">kg</span>
                  <span className="text-center text-[10px] font-medium text-muted-foreground uppercase">Reps</span>
                  <span />
                </div>

                {ex.sets.map((st, setIdx) => (
                  <div key={st.id} className="grid grid-cols-[2rem_1fr_1fr_2rem] items-center gap-2 py-1">
                    <span className="text-center text-sm font-medium text-muted-foreground">
                      {st.set_number}
                    </span>
                    <Input
                      type="number"
                      inputMode="decimal"
                      placeholder={isBodyweight ? 'BW' : '0'}
                      value={st.weight_kg || ''}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value)
                        updateSetField(exIdx, setIdx, 'weight_kg', isNaN(v) ? 0 : v)
                      }}
                      className="h-11 text-center tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <Input
                      type="number"
                      inputMode="numeric"
                      placeholder="0"
                      value={st.reps || ''}
                      onChange={(e) => {
                        const v = parseInt(e.target.value)
                        updateSetField(exIdx, setIdx, 'reps', isNaN(v) ? 0 : v)
                      }}
                      className="h-11 text-center tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <button
                      type="button"
                      onClick={() => removeSet(exIdx, setIdx)}
                      className="flex items-center justify-center h-11 w-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}

                <div className="flex items-center justify-between mt-3">
                  <Button variant="outline" size="sm" className="h-9" onClick={() => addSet(exIdx)}>
                    <Plus className="h-4 w-4 mr-1" />
                    Add Set
                  </Button>
                  {exVolume > 0 && (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      Vol: {formatWeight(exVolume)}
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          )
        })}

        <Button
          variant="outline"
          size="lg"
          className="w-full border-dashed"
          onClick={() => setShowPicker(true)}
        >
          <Plus className="h-5 w-5 mr-2" />
          Add Exercise
        </Button>
      </div>

      {/* Volume total */}
      {totalVolume > 0 && (
        <div className="mt-6 flex items-center justify-between rounded-lg bg-secondary/50 px-4 py-3">
          <span className="text-sm font-medium text-muted-foreground">Total Volume</span>
          <span className="text-lg font-bold tabular-nums">{formatWeight(totalVolume)}</span>
        </div>
      )}

      {/* Floating save button */}
      <div className="fixed bottom-20 left-0 right-0 z-30 px-4 pb-2">
        <Button
          size="lg"
          className="w-full max-w-lg mx-auto"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>

      {/* Exercise Picker */}
      <Sheet open={showPicker} onOpenChange={setShowPicker}>
        <SheetContent side="bottom" className="h-[85vh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Add Exercise</SheetTitle>
          </SheetHeader>
          <ExercisePicker onSelect={addExercise} />
        </SheetContent>
      </Sheet>
    </div>
  )
}
