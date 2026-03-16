'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, Clock, Dumbbell, Trophy, Save, ArrowLeft, ImageIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { useWorkoutStore } from '@/stores/workout-store'
import { saveWorkout, getLatestBodyWeight } from '@/lib/data-access'
import { checkForPR, checkVolumeRecord, savePersonalRecord } from '@/lib/pr-engine'
import { formatDuration, calculateVolume } from '@/lib/utils'
import type { ActiveWorkout } from '@/lib/types'

export default function WorkoutFinishPage() {
  const router = useRouter()
  const { activeWorkout, setNotes, setBodyWeight, setOverallEffort, finishWorkout } = useWorkoutStore()
  const workoutSnapshotRef = useRef<ActiveWorkout | null>(activeWorkout)
  const [notes, setLocalNotes] = useState(activeWorkout?.notes || '')
  const [bodyWeight, setLocalBodyWeight] = useState<string>('')
  const [effort, setLocalEffort] = useState(activeWorkout?.overall_effort || 5)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [prsFound, setPrsFound] = useState<{ exercise: string; type: string }[]>([])

  // Capture the workout data on first render so it survives store clearing
  useEffect(() => {
    if (activeWorkout) {
      workoutSnapshotRef.current = activeWorkout
    }
  }, [activeWorkout])

  useEffect(() => {
    if (!activeWorkout && !saving && !saved) {
      router.replace('/workout')
      return
    }

    async function loadDefaults() {
      const lastWeight = await getLatestBodyWeight()
      if (lastWeight) setLocalBodyWeight(String(lastWeight))
    }
    loadDefaults()
  }, [activeWorkout, saving, saved, router])

  const workoutData = activeWorkout ?? workoutSnapshotRef.current
  if (!workoutData) return null

  const startTime = new Date(workoutData.start_time)
  const durationSeconds = Math.floor((Date.now() - startTime.getTime()) / 1000)

  const completedExercises = workoutData.exercises.filter(
    (e) => e.sets.some((s) => s.is_completed)
  )

  let totalVolume = 0
  let totalSets = 0
  for (const ex of completedExercises) {
    for (const s of ex.sets) {
      if (s.is_completed && s.weight_kg && s.reps) {
        totalVolume += calculateVolume(s.weight_kg, s.reps)
        totalSets++
      }
    }
  }

  const handleSave = async () => {
    if (saving) return
    setSaving(true)

    const payload = {
      ...workoutData,
      notes,
      body_weight_kg: bodyWeight ? parseFloat(bodyWeight) : undefined,
      overall_effort: effort,
    }

    // Save to Dexie BEFORE clearing the Zustand store
    const workoutId = await saveWorkout(payload)

    const foundPRs: { exercise: string; type: string }[] = []
    for (const ex of completedExercises) {
      let exerciseVolume = 0
      for (const s of ex.sets) {
        if (s.is_completed && s.weight_kg && s.reps) {
          exerciseVolume += calculateVolume(s.weight_kg, s.reps)
          const prs = await checkForPR(ex.exercise_id, s.weight_kg, s.reps, workoutId)
          for (const pr of prs) {
            if (pr.is_pr && pr.pr_type) {
              await savePersonalRecord(ex.exercise_id, pr.pr_type, pr.new_value, workoutId)
              foundPRs.push({ exercise: ex.exercise.name, type: pr.pr_type })
            }
          }
        }
      }

      if (exerciseVolume > 0) {
        const volumePR = await checkVolumeRecord(ex.exercise_id, exerciseVolume, workoutId)
        if (volumePR?.is_pr && volumePR.pr_type) {
          await savePersonalRecord(ex.exercise_id, volumePR.pr_type, volumePR.new_value, workoutId)
          foundPRs.push({ exercise: ex.exercise.name, type: 'max_volume' })
        }
      }
    }

    setPrsFound(foundPRs)
    setSaved(true)
    finishWorkout()

    setTimeout(() => router.push('/feed'), foundPRs.length > 0 ? 2000 : 500)
  }

  const handlePhotoCapture = () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.capture = 'environment'
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0]
      if (file) {
        const url = URL.createObjectURL(file)
        useWorkoutStore.getState().setPhotoUrl(url)
      }
    }
    input.click()
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-6 space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-xl font-bold">Finish Workout</h1>
      </div>

      {prsFound.length > 0 && (
        <Card className="border-yellow-500/50 bg-yellow-500/10">
          <CardContent className="p-4 text-center">
            <div className="text-4xl mb-2">🏆</div>
            <h2 className="text-lg font-bold text-yellow-400">
              {prsFound.length} Personal Record{prsFound.length > 1 ? 's' : ''} Broken!
            </h2>
            <div className="mt-2 flex flex-wrap gap-2 justify-center">
              {prsFound.map((pr, i) => (
                <Badge key={i} variant="pr">
                  {pr.exercise} — {pr.type.replace('_', ' ')}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Workout Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <Clock className="h-5 w-5 mx-auto text-primary mb-1" />
              <p className="text-lg font-bold">{formatDuration(durationSeconds)}</p>
              <p className="text-xs text-muted-foreground">Duration</p>
            </div>
            <div>
              <Dumbbell className="h-5 w-5 mx-auto text-primary mb-1" />
              <p className="text-lg font-bold">{totalVolume.toLocaleString()} kg</p>
              <p className="text-xs text-muted-foreground">Volume</p>
            </div>
            <div>
              <Trophy className="h-5 w-5 mx-auto text-primary mb-1" />
              <p className="text-lg font-bold">{totalSets}</p>
              <p className="text-xs text-muted-foreground">Sets</p>
            </div>
          </div>

          <div className="space-y-1 pt-2">
            {completedExercises.map((ex) => {
              const completedSets = ex.sets.filter((s) => s.is_completed).length
              return (
                <div key={ex.id} className="flex justify-between text-sm">
                  <span>{ex.exercise.name}</span>
                  <span className="text-muted-foreground">{completedSets} sets</span>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 space-y-4">
          <div>
            <label className="text-sm font-medium mb-1.5 block">Notes</label>
            <Textarea
              placeholder="How was the workout?"
              value={notes}
              onChange={(e) => setLocalNotes(e.target.value)}
              rows={3}
            />
          </div>

          <div>
            <label className="text-sm font-medium mb-1.5 block">Body Weight (kg)</label>
            <Input
              type="number"
              placeholder="e.g. 75"
              value={bodyWeight}
              onChange={(e) => setLocalBodyWeight(e.target.value)}
              className="h-12"
            />
          </div>

          <div>
            <label className="text-sm font-medium mb-1.5 block">
              Overall Effort: {effort}/10
            </label>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <button
                  key={n}
                  onClick={() => setLocalEffort(n)}
                  className={`flex-1 rounded-md py-2 text-xs font-medium transition-colors ${
                    n <= effort
                      ? n <= 3
                        ? 'bg-green-600 text-white'
                        : n <= 6
                          ? 'bg-yellow-600 text-white'
                          : n <= 8
                            ? 'bg-orange-600 text-white'
                            : 'bg-red-600 text-white'
                      : 'bg-secondary text-muted-foreground'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <Button variant="outline" className="w-full h-12" onClick={handlePhotoCapture}>
            <Camera className="h-5 w-5 mr-2" />
            Add Photo
          </Button>
        </CardContent>
      </Card>

      <Button
        size="xl"
        className="w-full"
        variant="success"
        onClick={handleSave}
        disabled={saving}
      >
        <Save className="h-5 w-5 mr-2" />
        {saving ? 'Saving...' : 'Save Workout'}
      </Button>
    </div>
  )
}
