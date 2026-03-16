'use client'

import { useState, useCallback, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  Dumbbell, Plus, X, Timer, Check, ChevronRight,
  Trash2, Trophy, SkipForward, Clock, Pencil,
} from 'lucide-react'
import { useWorkoutStore } from '@/stores/workout-store'
import { useHydrated } from '@/hooks/use-hydration'
import { useWorkoutTimer } from '@/hooks/use-workout-timer'
import { useRestTimer } from '@/hooks/use-workout-timer'
import { formatDurationShort, calculateVolume, cn } from '@/lib/utils'
import { checkForPR, savePersonalRecord } from '@/lib/pr-engine'
import { saveWorkout, getLastSetsForExercise } from '@/lib/data-access'
import type { ActiveWorkoutExercise, ActiveWorkoutSet } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from '@/components/ui/sheet'
import { ExercisePicker } from '@/components/workout/exercise-picker'

// ─── Editable Timer ─────────────────────────────────────────────────────────

function EditableTimer({ elapsed, startTime }: { elapsed: number; startTime: string }) {
  const setStartTime = useWorkoutStore((s) => s.setStartTime)
  const [editing, setEditing] = useState(false)
  const [hours, setHours] = useState('0')
  const [minutes, setMinutes] = useState('0')
  const [seconds, setSeconds] = useState('0')

  const openEditor = () => {
    const h = Math.floor(elapsed / 3600)
    const m = Math.floor((elapsed % 3600) / 60)
    const s = elapsed % 60
    setHours(String(h))
    setMinutes(String(m))
    setSeconds(String(s))
    setEditing(true)
  }

  const applyTime = () => {
    const h = Math.max(0, parseInt(hours) || 0)
    const m = Math.max(0, Math.min(59, parseInt(minutes) || 0))
    const s = Math.max(0, Math.min(59, parseInt(seconds) || 0))
    const totalElapsed = h * 3600 + m * 60 + s
    const newStart = new Date(Date.now() - totalElapsed * 1000).toISOString()
    setStartTime(newStart)
    setEditing(false)
  }

  if (editing) {
    return (
      <Sheet open={editing} onOpenChange={setEditing}>
        <SheetContent side="bottom" className="pb-8">
          <SheetHeader>
            <SheetTitle>Edit Workout Duration</SheetTitle>
          </SheetHeader>
          <p className="text-sm text-muted-foreground mt-1 mb-5">
            Adjust the elapsed time for this workout.
          </p>
          <div className="flex items-center gap-2 justify-center">
            <div className="flex flex-col items-center gap-1">
              <Input
                type="number"
                inputMode="numeric"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                className="h-14 w-20 text-center text-2xl font-bold tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                min={0}
                max={23}
              />
              <span className="text-xs text-muted-foreground">hrs</span>
            </div>
            <span className="text-2xl font-bold text-muted-foreground pb-5">:</span>
            <div className="flex flex-col items-center gap-1">
              <Input
                type="number"
                inputMode="numeric"
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                className="h-14 w-20 text-center text-2xl font-bold tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                min={0}
                max={59}
              />
              <span className="text-xs text-muted-foreground">min</span>
            </div>
            <span className="text-2xl font-bold text-muted-foreground pb-5">:</span>
            <div className="flex flex-col items-center gap-1">
              <Input
                type="number"
                inputMode="numeric"
                value={seconds}
                onChange={(e) => setSeconds(e.target.value)}
                className="h-14 w-20 text-center text-2xl font-bold tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                min={0}
                max={59}
              />
              <span className="text-xs text-muted-foreground">sec</span>
            </div>
          </div>
          <div className="flex flex-col gap-3 mt-6">
            <Button size="lg" onClick={applyTime}>
              Apply
            </Button>
            <Button variant="outline" size="lg" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <button
      type="button"
      onClick={openEditor}
      className="flex items-center gap-1.5 text-primary rounded-lg px-2 py-1 -mx-2 -my-1 transition-colors hover:bg-primary/10 active:bg-primary/20"
    >
      <Timer className="h-4 w-4" />
      <span className="text-lg font-bold tabular-nums tracking-tight">
        {formatDurationShort(elapsed)}
      </span>
      <Pencil className="h-3 w-3 opacity-50" />
    </button>
  )
}

// ─── Empty State ─────────────────────────────────────────────────────────────

function EmptyWorkoutState({ onStart }: { onStart: () => void }) {
  const router = useRouter()

  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] gap-6 px-6">
      <div className="rounded-full bg-primary/10 p-6">
        <Dumbbell className="h-12 w-12 text-primary" />
      </div>
      <div className="text-center space-y-2">
        <h1 className="text-2xl font-bold">Ready to train?</h1>
        <p className="text-muted-foreground max-w-xs">
          Start an empty workout and add exercises as you go, or pick a routine.
        </p>
      </div>
      <div className="flex flex-col gap-3 w-full max-w-xs">
        <Button size="xl" className="w-full text-lg" onClick={onStart}>
          <Plus className="mr-2 h-5 w-5" />
          Start Empty Workout
        </Button>
        <Button
          size="xl"
          variant="outline"
          className="w-full"
          onClick={() => router.push('/routines')}
        >
          Start from Routine
          <ChevronRight className="ml-2 h-5 w-5" />
        </Button>
      </div>
    </div>
  )
}

// ─── Rest Timer Floating Widget ──────────────────────────────────────────────

function RestTimerWidget() {
  const rest = useRestTimer()

  // Sync store rest timer via the hook's own interval
  const storeRestTimer = useWorkoutStore((s) => s.restTimer)
  const storeStartRestTimer = useWorkoutStore((s) => s.startRestTimer)
  const storeStopRestTimer = useWorkoutStore((s) => s.stopRestTimer)

  useEffect(() => {
    if (storeRestTimer.isRunning && !rest.isRunning) {
      rest.start(storeRestTimer.seconds)
    }
  }, [storeRestTimer.isRunning]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!rest.isRunning) return null

  const progress = rest.targetSeconds > 0
    ? ((rest.targetSeconds - rest.seconds) / rest.targetSeconds) * 100
    : 0

  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 animate-in slide-in-from-bottom-4">
      <div className="bg-card border rounded-2xl shadow-2xl px-5 py-3 flex items-center gap-4">
        <div className="relative flex items-center justify-center">
          <svg className="h-12 w-12 -rotate-90" viewBox="0 0 48 48">
            <circle
              cx="24" cy="24" r="20"
              fill="none" stroke="currentColor"
              className="text-muted/30"
              strokeWidth="4"
            />
            <circle
              cx="24" cy="24" r="20"
              fill="none" stroke="currentColor"
              className="text-primary transition-all duration-1000"
              strokeWidth="4"
              strokeDasharray={`${2 * Math.PI * 20}`}
              strokeDashoffset={`${2 * Math.PI * 20 * (1 - progress / 100)}`}
              strokeLinecap="round"
            />
          </svg>
          <span className="absolute text-sm font-bold tabular-nums">
            {rest.seconds}s
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            className="h-8 px-2 text-xs"
            onClick={() => rest.addTime(15)}
          >
            +15s
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-8 px-2 text-xs"
            onClick={() => rest.addTime(30)}
          >
            +30s
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={rest.stop}
          >
            <SkipForward className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}

// ─── Set Row ─────────────────────────────────────────────────────────────────

function SetRow({
  workoutExercise,
  set,
  isBodyweight,
  weightUnit,
}: {
  workoutExercise: ActiveWorkoutExercise
  set: ActiveWorkoutSet
  isBodyweight: boolean
  weightUnit: 'kg' | 'lbs'
}) {
  const updateSet = useWorkoutStore((s) => s.updateSet)
  const toggleSetComplete = useWorkoutStore((s) => s.toggleSetComplete)
  const removeSet = useWorkoutStore((s) => s.removeSet)
  const startRestTimer = useWorkoutStore((s) => s.startRestTimer)
  const activeWorkout = useWorkoutStore((s) => s.activeWorkout)

  const [prBadges, setPrBadges] = useState<string[]>([])
  const [animatePr, setAnimatePr] = useState(false)

  const displayWeight = useCallback(
    (kg: number | null) => {
      if (kg === null) return ''
      if (weightUnit === 'lbs') return Math.round(kg * 2.20462).toString()
      return kg.toString()
    },
    [weightUnit]
  )

  const parseWeight = useCallback(
    (val: string): number | null => {
      const num = parseFloat(val)
      if (isNaN(num) || num < 0) return null
      if (weightUnit === 'lbs') return Math.round((num / 2.20462) * 10) / 10
      return num
    },
    [weightUnit]
  )

  const handleToggleComplete = useCallback(async () => {
    const wasCompleted = set.is_completed
    toggleSetComplete(workoutExercise.id, set.id)

    if (!wasCompleted && set.weight_kg && set.reps) {
      startRestTimer()

      try {
        const prResults = await checkForPR(
          workoutExercise.exercise_id,
          set.weight_kg,
          set.reps,
          activeWorkout!.id
        )
        const prs = prResults.filter((r) => r.is_pr)

        if (prs.length > 0) {
          setPrBadges(prs.map((p) => p.pr_type!))
          setAnimatePr(true)
          setTimeout(() => setAnimatePr(false), 2000)

          updateSet(workoutExercise.id, set.id, {
            is_pr: true,
            pr_type: prs[0].pr_type ?? undefined,
          })

          for (const pr of prs) {
            await savePersonalRecord(
              workoutExercise.exercise_id,
              pr.pr_type!,
              pr.new_value,
              activeWorkout!.id
            )
          }
        }
      } catch {
        // PR check is non-blocking
      }
    }
  }, [
    set, workoutExercise, toggleSetComplete, startRestTimer,
    activeWorkout, updateSet,
  ])

  const volume =
    set.weight_kg && set.reps
      ? calculateVolume(set.weight_kg, set.reps)
      : null

  return (
    <div
      className={cn(
        'grid grid-cols-[2.5rem_1fr_1fr_2.5rem_2.5rem] items-center gap-2 py-1.5',
        set.is_completed && 'opacity-60'
      )}
    >
      {/* Set number */}
      <span className="text-center text-sm font-medium text-muted-foreground">
        {set.set_number}
      </span>

      {/* Weight input */}
      <div className="relative">
        <Input
          type="number"
          inputMode="decimal"
          placeholder={isBodyweight ? 'BW' : '0'}
          value={displayWeight(set.weight_kg)}
          onChange={(e) =>
            updateSet(workoutExercise.id, set.id, {
              weight_kg: parseWeight(e.target.value),
            })
          }
          className="h-12 text-center text-base tabular-nums pr-8 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
          {weightUnit}
        </span>
      </div>

      {/* Reps input */}
      <div className="relative">
        <Input
          type="number"
          inputMode="numeric"
          placeholder="0"
          value={set.reps ?? ''}
          onChange={(e) => {
            const v = parseInt(e.target.value)
            updateSet(workoutExercise.id, set.id, {
              reps: isNaN(v) ? null : v,
            })
          }}
          className="h-12 text-center text-base tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
        {volume !== null && (
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">
            {volume}
          </span>
        )}
      </div>

      {/* Complete button */}
      <button
        type="button"
        onClick={handleToggleComplete}
        className={cn(
          'flex items-center justify-center h-12 w-10 rounded-lg transition-colors',
          set.is_completed
            ? 'bg-green-500/20 text-green-400'
            : 'bg-muted/50 text-muted-foreground hover:bg-muted'
        )}
      >
        <Check className="h-5 w-5" />
      </button>

      {/* Delete set */}
      <button
        type="button"
        onClick={() => removeSet(workoutExercise.id, set.id)}
        className="flex items-center justify-center h-12 w-10 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
      >
        <X className="h-4 w-4" />
      </button>

      {/* PR badges */}
      {(prBadges.length > 0 || set.is_pr) && (
        <div
          className={cn(
            'col-span-full flex items-center gap-1 pl-10',
            animatePr && 'animate-in zoom-in-50 duration-300'
          )}
        >
          <Trophy className="h-3.5 w-3.5 text-yellow-400" />
          {(prBadges.length > 0 ? prBadges : [set.pr_type]).map(
            (type) =>
              type && (
                <Badge key={type} variant="pr" className="text-[10px]">
                  {type === 'max_weight'
                    ? 'Weight PR'
                    : type === 'max_reps'
                      ? 'Reps PR'
                      : type === 'max_1rm'
                        ? '1RM PR'
                        : 'PR'}
                </Badge>
              )
          )}
        </div>
      )}
    </div>
  )
}

// ─── Exercise Card ───────────────────────────────────────────────────────────

function ExerciseCard({
  workoutExercise,
  weightUnit,
}: {
  workoutExercise: ActiveWorkoutExercise
  weightUnit: 'kg' | 'lbs'
}) {
  const addSet = useWorkoutStore((s) => s.addSet)
  const removeExercise = useWorkoutStore((s) => s.removeExercise)

  const isBodyweight =
    workoutExercise.exercise.type === 'bodyweight' ||
    workoutExercise.exercise.type === 'bodyweight_weighted'

  const totalVolume = workoutExercise.sets.reduce((acc, s) => {
    if (s.is_completed && s.weight_kg && s.reps) {
      return acc + calculateVolume(s.weight_kg, s.reps)
    }
    return acc
  }, 0)

  const completedSets = workoutExercise.sets.filter((s) => s.is_completed).length

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-4">
        {/* Header */}
        <div className="flex items-start justify-between mb-3">
          <div className="space-y-1">
            <h3 className="font-semibold text-base leading-tight">
              {workoutExercise.exercise.name}
            </h3>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-[10px] capitalize">
                {workoutExercise.exercise.primary_muscle.replace('_', ' ')}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {completedSets}/{workoutExercise.sets.length} sets
              </span>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => removeExercise(workoutExercise.id)}
            className="text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>

        {/* Column headers */}
        <div className="grid grid-cols-[2.5rem_1fr_1fr_2.5rem_2.5rem] gap-2 mb-1">
          <span className="text-center text-[10px] font-medium text-muted-foreground uppercase">
            Set
          </span>
          <span className="text-center text-[10px] font-medium text-muted-foreground uppercase">
            {weightUnit}
          </span>
          <span className="text-center text-[10px] font-medium text-muted-foreground uppercase">
            Reps
          </span>
          <span />
          <span />
        </div>

        {/* Set rows */}
        <div className="space-y-0">
          {workoutExercise.sets.map((set) => (
            <SetRow
              key={set.id}
              workoutExercise={workoutExercise}
              set={set}
              isBodyweight={isBodyweight}
              weightUnit={weightUnit}
            />
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between mt-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => addSet(workoutExercise.id)}
            className="h-9"
          >
            <Plus className="h-4 w-4 mr-1" />
            Add Set
          </Button>
          {totalVolume > 0 && (
            <span className="text-xs text-muted-foreground tabular-nums">
              Vol: {totalVolume.toLocaleString()} {weightUnit}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

// ─── Active Workout View ─────────────────────────────────────────────────────

function ActiveWorkoutView() {
  const router = useRouter()
  const activeWorkout = useWorkoutStore((s) => s.activeWorkout)
  const cancelWorkout = useWorkoutStore((s) => s.cancelWorkout)
  const finishWorkout = useWorkoutStore((s) => s.finishWorkout)
  const addExercise = useWorkoutStore((s) => s.addExercise)
  const weightUnit = useWorkoutStore((s) => s.weightUnit)

  const [showExercisePicker, setShowExercisePicker] = useState(false)
  const [showCancelConfirm, setShowCancelConfirm] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  const elapsed = useWorkoutTimer(activeWorkout?.start_time ?? null)

  const totalVolume = activeWorkout?.exercises.reduce((acc, ex) => {
    return (
      acc +
      ex.sets.reduce((setAcc, s) => {
        if (s.is_completed && s.weight_kg && s.reps) {
          return setAcc + calculateVolume(s.weight_kg, s.reps)
        }
        return setAcc
      }, 0)
    )
  }, 0) ?? 0

  const totalCompletedSets =
    activeWorkout?.exercises.reduce(
      (acc, ex) => acc + ex.sets.filter((s) => s.is_completed).length,
      0
    ) ?? 0

  const handleFinish = useCallback(async () => {
    if (!activeWorkout) return
    setIsSaving(true)
    try {
      // Save BEFORE clearing the store to avoid race condition:
      // finishWorkout() sets activeWorkout=null which unmounts this component.
      await saveWorkout(activeWorkout)
      finishWorkout()
      router.push('/feed')
    } catch (err) {
      console.error('Failed to save workout:', err)
      setIsSaving(false)
    }
  }, [activeWorkout, finishWorkout, router])

  const handleCancel = useCallback(() => {
    cancelWorkout()
    setShowCancelConfirm(false)
  }, [cancelWorkout])

  if (!activeWorkout) return null

  return (
    <div className="flex flex-col min-h-screen pb-24">
      {/* Top bar */}
      <div className="sticky top-0 z-30 bg-background/95 backdrop-blur-sm border-b">
        <div className="flex items-center justify-between px-4 py-3">
          <EditableTimer elapsed={elapsed} startTime={activeWorkout.start_time} />

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowCancelConfirm(true)}
              className="text-muted-foreground"
            >
              Cancel
            </Button>
            <Button
              variant="success"
              size="sm"
              onClick={handleFinish}
              disabled={isSaving || totalCompletedSets === 0}
              className="min-w-[80px]"
            >
              {isSaving ? (
                <Clock className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Check className="h-4 w-4 mr-1" />
                  Finish
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Quick stats */}
        <div className="flex items-center gap-4 px-4 pb-2 text-xs text-muted-foreground">
          <span>{activeWorkout.exercises.length} exercises</span>
          <span>{totalCompletedSets} sets</span>
          {totalVolume > 0 && (
            <span>{totalVolume.toLocaleString()} {weightUnit}</span>
          )}
        </div>
      </div>

      {/* Exercise list */}
      <div className="flex-1 px-4 py-4 space-y-4">
        {activeWorkout.exercises.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <Dumbbell className="h-10 w-10 mx-auto mb-3 opacity-40" />
            <p className="font-medium">No exercises yet</p>
            <p className="text-sm mt-1">Tap below to add your first exercise</p>
          </div>
        )}

        {activeWorkout.exercises.map((ex) => (
          <ExerciseCard
            key={ex.id}
            workoutExercise={ex}
            weightUnit={weightUnit}
          />
        ))}

        {/* Add exercise button */}
        <Button
          variant="outline"
          size="lg"
          className="w-full border-dashed"
          onClick={() => setShowExercisePicker(true)}
        >
          <Plus className="h-5 w-5 mr-2" />
          Add Exercise
        </Button>
      </div>

      {/* Exercise Picker Sheet */}
      <Sheet open={showExercisePicker} onOpenChange={setShowExercisePicker}>
        <SheetContent side="bottom" className="h-[85vh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Add Exercise</SheetTitle>
          </SheetHeader>
          <ExercisePicker
            onSelect={async (exercise) => {
              const prefill = await getLastSetsForExercise(exercise.id)
              addExercise(exercise, prefill.length > 0 ? prefill : undefined)
              setShowExercisePicker(false)
            }}
          />
        </SheetContent>
      </Sheet>

      {/* Cancel confirmation Sheet */}
      <Sheet open={showCancelConfirm} onOpenChange={setShowCancelConfirm}>
        <SheetContent side="bottom" className="pb-8">
          <SheetHeader>
            <SheetTitle>Cancel Workout?</SheetTitle>
          </SheetHeader>
          <p className="text-sm text-muted-foreground mt-2 mb-6">
            All progress from this workout will be lost. This cannot be undone.
          </p>
          <div className="flex flex-col gap-3">
            <Button variant="destructive" size="lg" onClick={handleCancel}>
              Discard Workout
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={() => setShowCancelConfirm(false)}
            >
              Keep Training
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Rest Timer */}
      <RestTimerWidget />
    </div>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function WorkoutPage() {
  const hydrated = useHydrated()
  const activeWorkout = useWorkoutStore((s) => s.activeWorkout)
  const startWorkout = useWorkoutStore((s) => s.startWorkout)

  if (!hydrated) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (activeWorkout) {
    return <ActiveWorkoutView />
  }

  return <EmptyWorkoutState onStart={() => startWorkout()} />
}
