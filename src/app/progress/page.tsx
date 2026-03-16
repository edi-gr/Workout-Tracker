'use client'

import { useState, useEffect, useMemo } from 'react'
import dynamic from 'next/dynamic'
import { subDays, subYears, format, isAfter, startOfWeek } from 'date-fns'
import { TrendingUp, Calendar, Filter } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { getWorkouts, getBodyMeasurements, getWorkoutSummaries } from '@/lib/data-access'
import { getDb } from '@/lib/dexie/db'
import { initializeExercises, getCachedExercise } from '@/lib/data-access'
import type { Workout, WorkoutSummary, BodyMeasurement } from '@/lib/types'

const LazyCharts = dynamic(() => import('@/components/charts/progress-charts'), {
  loading: () => <div className="flex items-center justify-center h-64 text-sm text-muted-foreground">Loading charts...</div>,
  ssr: false,
})

type DateRange = '30d' | '90d' | '1y' | 'all'

function getDateCutoff(range: DateRange): Date | null {
  const now = new Date()
  switch (range) {
    case '30d': return subDays(now, 30)
    case '90d': return subDays(now, 90)
    case '1y': return subYears(now, 1)
    case 'all': return null
  }
}

export default function ProgressPage() {
  const [summaries, setSummaries] = useState<WorkoutSummary[]>([])
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [measurements, setMeasurements] = useState<BodyMeasurement[]>([])
  const [muscleData, setMuscleData] = useState<{ name: string; value: number }[]>([])
  const [range, setRange] = useState<DateRange>('90d')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      await initializeExercises()
      const [s, w, m] = await Promise.all([
        getWorkoutSummaries(),
        getWorkouts(),
        getBodyMeasurements(),
      ])
      setSummaries(s)
      setWorkouts(w)
      setMeasurements(m)

      const weRows = await getDb().workout_exercises.toArray()
      const muscleCounts: Record<string, number> = {}
      for (const we of weRows) {
        const ex = getCachedExercise(we.exercise_id)
        if (ex) {
          const muscle = ex.primary_muscle.replace('_', ' ')
          muscleCounts[muscle] = (muscleCounts[muscle] || 0) + 1
        }
      }
      setMuscleData(
        Object.entries(muscleCounts)
          .map(([name, value]) => ({ name, value }))
          .sort((a, b) => b.value - a.value)
      )
      setLoading(false)
    }
    load()
  }, [])

  const cutoff = useMemo(() => getDateCutoff(range), [range])

  const volumeData = useMemo(() =>
    summaries
      .filter((s) => !cutoff || isAfter(new Date(s.date), cutoff))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .map((s) => ({ date: format(new Date(s.date), 'MMM d'), volume: Math.round(s.total_volume) })),
    [summaries, cutoff]
  )

  const weeklyData = useMemo(() => {
    const filtered = workouts.filter((w) => !cutoff || isAfter(new Date(w.date), cutoff))
    const weekMap: Record<string, number> = {}
    for (const w of filtered) {
      const key = format(startOfWeek(new Date(w.date), { weekStartsOn: 1 }), 'MMM d')
      weekMap[key] = (weekMap[key] || 0) + 1
    }
    return Object.entries(weekMap).map(([week, count]) => ({ week, count }))
  }, [workouts, cutoff])

  const weightData = useMemo(() =>
    measurements
      .filter((m) => !cutoff || isAfter(new Date(m.date), cutoff))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .map((m) => ({ date: format(new Date(m.date), 'MMM d'), weight: m.weight_kg })),
    [measurements, cutoff]
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  const rangeOptions: { label: string; value: DateRange }[] = [
    { label: '30D', value: '30d' },
    { label: '90D', value: '90d' },
    { label: '1Y', value: '1y' },
    { label: 'All', value: 'all' },
  ]

  return (
    <div className="min-h-screen pb-24 px-4 pt-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <TrendingUp className="h-6 w-6 text-primary" />
            Progress
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Track your training trends</p>
        </div>
        <Badge variant="secondary" className="gap-1">
          <Calendar className="h-3 w-3" />
          {summaries.length} workouts
        </Badge>
      </div>

      <div className="flex gap-2">
        {rangeOptions.map((opt) => (
          <Button
            key={opt.value}
            variant={range === opt.value ? 'default' : 'secondary'}
            size="sm"
            onClick={() => setRange(opt.value)}
            className="flex-1"
          >
            {opt.label}
          </Button>
        ))}
      </div>

      <LazyCharts
        volumeData={volumeData}
        weeklyData={weeklyData}
        weightData={weightData}
        muscleData={muscleData}
      />
    </div>
  )
}
