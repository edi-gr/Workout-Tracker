'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { Clock, Dumbbell, Trophy, ChevronRight } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { getWorkoutSummaries } from '@/lib/data-access'
import { formatDuration, getRelativeDate, formatWeight } from '@/lib/utils'
import type { WorkoutSummary } from '@/lib/types'

export default function FeedPage() {
  const [summaries, setSummaries] = useState<WorkoutSummary[]>([])
  const [loading, setLoading] = useState(true)
  const lastFetch = useRef(0)

  useEffect(() => {
    let cancelled = false

    async function load() {
      const data = await getWorkoutSummaries()
      if (!cancelled) {
        setSummaries(data)
        setLoading(false)
        lastFetch.current = Date.now()
      }
    }

    load()

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastFetch.current > 2000) {
        load()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [])

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-lg px-4 pt-6">
      <div className="mb-6 flex items-baseline justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Workout History</h1>
        {summaries.length > 0 && (
          <span className="text-sm text-muted-foreground">
            {summaries.length} workout{summaries.length !== 1 && 's'}
          </span>
        )}
      </div>

      {summaries.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-20 text-center">
          <Dumbbell className="h-16 w-16 text-muted-foreground/40" />
          <div>
            <p className="text-lg font-medium text-muted-foreground">No workouts yet</p>
            <p className="mt-1 text-sm text-muted-foreground/70">
              Your first rep is the hardest — let&apos;s go.
            </p>
          </div>
          <Link
            href="/workout"
            className="mt-2 inline-flex h-11 items-center rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Start Workout
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-3 pb-6">
          {summaries.map((s) => (
            <Link key={s.id} href={`/feed/${s.id}`}>
              <Card className="transition-colors active:bg-secondary/60">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">{getRelativeDate(s.date)}</span>
                        {s.pr_count > 0 && (
                          <Badge variant="outline" className="border-yellow-500/40 bg-yellow-500/10 text-yellow-400 gap-1 px-1.5 py-0">
                            <Trophy className="h-3 w-3" />
                            {s.pr_count}
                          </Badge>
                        )}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {formatDuration(s.duration_seconds)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Dumbbell className="h-3.5 w-3.5" />
                          {s.exercise_count} exercise{s.exercise_count !== 1 && 's'}
                        </span>
                        <span>{formatWeight(s.total_volume)}</span>
                      </div>

                      {s.exercises.length > 0 && (
                        <div className="mt-2.5 flex flex-col gap-0.5">
                          {s.exercises.map((ex, i) => (
                            <span key={i} className="text-xs text-muted-foreground/80">
                              {ex.name}
                              <span className="ml-1 text-muted-foreground/50">
                                — {ex.sets} set{ex.sets !== 1 && 's'}
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <ChevronRight className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground/40" />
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
