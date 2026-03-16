'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Plus, BookOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { getRoutines } from '@/lib/data-access'
import type { Routine, RoutineExercise } from '@/lib/types'

type RoutineWithExercises = Routine & { exercises: RoutineExercise[] }

export default function RoutinesPage() {
  const [routines, setRoutines] = useState<RoutineWithExercises[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getRoutines().then((data) => {
      setRoutines(data)
      setLoading(false)
    })
  }, [])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 px-4 pb-24 pt-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Routines</h1>
        <Button size="icon" asChild>
          <Link href="/routines/create">
            <Plus className="h-5 w-5" />
          </Link>
        </Button>
      </div>

      {routines.length === 0 ? (
        <div className="mt-16 flex flex-col items-center gap-4 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
            <BookOpen className="h-8 w-8 text-muted-foreground" />
          </div>
          <div>
            <p className="text-lg font-medium">No routines yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Create your first routine to quickly start workouts with your favourite exercises.
            </p>
          </div>
          <Button asChild className="mt-2">
            <Link href="/routines/create">
              <Plus className="mr-2 h-4 w-4" />
              Create Routine
            </Link>
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {routines.map((routine) => (
            <Link key={routine.id} href={`/routines/${routine.id}`}>
              <Card className="transition-colors active:bg-accent/50">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold">{routine.name}</h3>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        <Badge variant="secondary" className="text-xs">
                          {routine.exercises.length} exercise{routine.exercises.length !== 1 ? 's' : ''}
                        </Badge>
                      </div>
                      {routine.exercises.length > 0 && (
                        <p className="mt-2 text-sm text-muted-foreground">
                          {routine.exercises
                            .map((re) => re.exercise?.name ?? 'Unknown')
                            .join(', ')}
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
