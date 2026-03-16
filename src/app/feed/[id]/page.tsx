'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter, useParams } from 'next/navigation'
import {
  ArrowLeft,
  Clock,
  Weight,
  Flame,
  Dumbbell,
  Trash2,
  Pencil,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getWorkoutById, deleteWorkout } from '@/lib/data-access'
import {
  formatDuration,
  formatDateFull,
  formatTime,
  formatWeight,
  calculateVolume,
} from '@/lib/utils'
import type { Workout } from '@/lib/types'

export default function WorkoutDetailPage() {
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const [workout, setWorkout] = useState<Workout | null>(null)
  const [loading, setLoading] = useState(true)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!params.id) return
    getWorkoutById(params.id)
      .then((w) => setWorkout(w ?? null))
      .finally(() => setLoading(false))
  }, [params.id])

  async function handleDelete() {
    if (!workout) return
    setDeleting(true)
    await deleteWorkout(workout.id)
    router.replace('/feed')
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (!workout) {
    return (
      <div className="mx-auto max-w-lg px-4 pt-6">
        <Link
          href="/feed"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <div className="flex flex-col items-center gap-3 py-20 text-center">
          <Dumbbell className="h-12 w-12 text-muted-foreground/40" />
          <p className="text-muted-foreground">Workout not found</p>
        </div>
      </div>
    )
  }

  const exercises = workout.workout_exercises ?? []
  const grandTotal = exercises.reduce(
    (sum, ex) =>
      sum + ex.sets.reduce((s, set) => s + calculateVolume(set.weight_kg, set.reps), 0),
    0
  )

  return (
    <div className="mx-auto max-w-lg px-4 pt-6 pb-8">
      {/* Back */}
      <Link
        href="/feed"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4"
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </Link>

      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold tracking-tight">
          {formatDateFull(workout.date)}
        </h1>
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push(`/feed/${workout.id}/edit`)}
        >
          <Pencil className="h-4 w-4 mr-1.5" />
          Edit
        </Button>
      </div>

      {/* Meta row */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
        {workout.start_time && (
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-4 w-4" />
            {formatTime(workout.start_time)}
            {workout.end_time && ` – ${formatTime(workout.end_time)}`}
          </span>
        )}
        {workout.duration_seconds != null && (
          <Badge variant="secondary" className="gap-1">
            <Clock className="h-3 w-3" />
            {formatDuration(workout.duration_seconds)}
          </Badge>
        )}
        {workout.body_weight_kg != null && (
          <span className="inline-flex items-center gap-1.5">
            <Weight className="h-4 w-4" />
            {formatWeight(workout.body_weight_kg)}
          </span>
        )}
        {workout.overall_effort != null && (
          <span className="inline-flex items-center gap-1.5">
            <Flame className="h-4 w-4" />
            Effort {workout.overall_effort}/10
          </span>
        )}
      </div>

      {workout.notes && (
        <p className="mt-3 rounded-lg bg-secondary/50 px-3 py-2 text-sm text-muted-foreground">
          {workout.notes}
        </p>
      )}

      {/* Exercises */}
      <div className="mt-6 flex flex-col gap-4">
        {exercises.map((ex) => {
          const exVolume = ex.sets.reduce(
            (s, set) => s + calculateVolume(set.weight_kg, set.reps),
            0
          )
          return (
            <Card key={ex.id}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  {ex.exercise?.name ?? 'Unknown Exercise'}
                </CardTitle>
                {ex.exercise?.primary_muscle && (
                  <Badge variant="outline" className="w-fit text-xs capitalize">
                    {ex.exercise.primary_muscle.replace('_', ' ')}
                  </Badge>
                )}
              </CardHeader>
              <CardContent className="pt-0">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-muted-foreground">
                      <th className="pb-1.5 text-left font-medium">Set</th>
                      <th className="pb-1.5 text-right font-medium">Weight</th>
                      <th className="pb-1.5 text-right font-medium">Reps</th>
                      <th className="pb-1.5 text-right font-medium">Volume</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ex.sets.map((set) => (
                      <tr
                        key={set.id}
                        className="border-t border-border/40"
                      >
                        <td className="py-1.5 tabular-nums">
                          {set.set_number}
                        </td>
                        <td className="py-1.5 text-right tabular-nums">
                          {formatWeight(set.weight_kg)}
                        </td>
                        <td className="py-1.5 text-right tabular-nums">
                          {set.reps}
                        </td>
                        <td className="py-1.5 text-right tabular-nums">
                          {formatWeight(calculateVolume(set.weight_kg, set.reps))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-border font-medium">
                      <td colSpan={3} className="pt-1.5 text-xs text-muted-foreground">
                        Total
                      </td>
                      <td className="pt-1.5 text-right text-xs tabular-nums">
                        {formatWeight(exVolume)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Grand total */}
      {exercises.length > 0 && (
        <div className="mt-4 flex items-center justify-between rounded-lg bg-secondary/50 px-4 py-3">
          <span className="text-sm font-medium text-muted-foreground">
            Total Volume
          </span>
          <span className="text-lg font-bold tabular-nums">
            {formatWeight(grandTotal)}
          </span>
        </div>
      )}

      {/* Delete */}
      <div className="mt-10">
        {!confirmDelete ? (
          <Button
            variant="ghost"
            className="w-full text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete Workout
          </Button>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-center text-sm text-muted-foreground">
              This can&apos;t be undone. Delete this workout?
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting…' : 'Confirm Delete'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
