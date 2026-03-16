'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Play, Edit, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { getRoutineById, deleteRoutine, getLastSetsForExercise } from '@/lib/data-access'
import { useWorkoutStore } from '@/stores/workout-store'
import { generateId } from '@/lib/utils'
import type { Routine, RoutineExercise, ActiveWorkoutExercise, ActiveWorkoutSet } from '@/lib/types'

type RoutineWithExercises = Routine & { exercises: RoutineExercise[] }

export default function RoutineDetailPage() {
  const router = useRouter()
  const params = useParams()
  const routineId = params.id as string

  const startWorkout = useWorkoutStore((s) => s.startWorkout)

  const [routine, setRoutine] = useState<RoutineWithExercises | null>(null)
  const [loading, setLoading] = useState(true)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  useEffect(() => {
    getRoutineById(routineId).then((data) => {
      if (!data) {
        router.replace('/routines')
        return
      }
      setRoutine(data)
      setLoading(false)
    })
  }, [routineId, router])

  const handleStartWorkout = async () => {
    if (!routine) return

    const workoutExercises: ActiveWorkoutExercise[] = await Promise.all(
      routine.exercises
        .filter((re) => re.exercise)
        .map(async (re, index) => {
          const lastSets = await getLastSetsForExercise(re.exercise_id)

          const sets: ActiveWorkoutSet[] = Array.from(
            { length: re.default_sets },
            (_, i) => ({
              id: generateId(),
              set_number: i + 1,
              reps: lastSets[i]?.reps ?? null,
              weight_kg: lastSets[i]?.weight_kg ?? null,
              effort: null,
              is_completed: false,
            })
          )

          return {
            id: generateId(),
            exercise_id: re.exercise_id,
            exercise: re.exercise!,
            order: index,
            sets,
          }
        })
    )

    startWorkout(workoutExercises)
    router.push('/workout')
  }

  const handleDelete = async () => {
    if (!routine) return
    await deleteRoutine(routine.id)
    router.push('/routines')
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (!routine) return null

  return (
    <div className="flex flex-col gap-4 px-4 pb-24 pt-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/routines">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-xl font-bold">
          {routine.name}
        </h1>
        <Button variant="ghost" size="icon" asChild>
          <Link href={`/routines/create?edit=${routine.id}`}>
            <Edit className="h-5 w-5" />
          </Link>
        </Button>
      </div>

      {routine.notes && (
        <p className="text-sm text-muted-foreground">{routine.notes}</p>
      )}

      <Button
        size="xl"
        className="gap-2"
        onClick={handleStartWorkout}
      >
        <Play className="h-5 w-5" />
        Start Workout
      </Button>

      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">
          Exercises ({routine.exercises.length})
        </h2>

        {routine.exercises.map((re) => (
          <Card key={re.id}>
            <CardContent className="flex items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  {re.exercise?.name ?? 'Unknown exercise'}
                </p>
                {re.exercise && (
                  <p className="text-xs text-muted-foreground">
                    {re.exercise.primary_muscle}
                  </p>
                )}
              </div>
              <Badge variant="secondary">
                {re.default_sets} set{re.default_sets !== 1 ? 's' : ''}
              </Badge>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-4">
        {showDeleteConfirm ? (
          <div className="flex flex-col gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-4">
            <p className="text-sm font-medium">
              Delete &quot;{routine.name}&quot;?
            </p>
            <p className="text-xs text-muted-foreground">
              This action cannot be undone.
            </p>
            <div className="mt-1 flex gap-2">
              <Button
                variant="destructive"
                className="flex-1"
                onClick={handleDelete}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </Button>
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setShowDeleteConfirm(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button
            variant="ghost"
            className="w-full text-destructive hover:text-destructive"
            onClick={() => setShowDeleteConfirm(true)}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete Routine
          </Button>
        )}
      </div>
    </div>
  )
}
