'use client'

import { useState, useEffect } from 'react'
import { Flame, Calendar, Trophy, Dumbbell, Weight, Clock, Heart, Star, Plus, RefreshCw, Cloud, CloudOff } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getUserStats, getBodyMeasurements, saveBodyMeasurement, getLatestBodyWeight, syncAllToSupabase } from '@/lib/data-access'
import { useWorkoutStore } from '@/stores/workout-store'
import { formatDuration, formatWeight } from '@/lib/utils'
import type { UserStats, BodyMeasurement } from '@/lib/types'

interface StatCardProps {
  icon: React.ReactNode
  label: string
  value: string | number
  accent?: string
}

function StatCard({ icon, label, value, accent = 'text-primary' }: StatCardProps) {
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <div className={`shrink-0 ${accent}`}>{icon}</div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground truncate">{label}</p>
          <p className="text-lg font-bold truncate">{value}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function SyncSection() {
  const [syncing, setSyncing] = useState(false)
  const [result, setResult] = useState<{ pushed: number; pulled: number; errors: number; detail: string } | null>(null)

  async function handleSync() {
    setSyncing(true)
    setResult(null)
    try {
      const r = await syncAllToSupabase()
      setResult(r)
    } catch (err) {
      setResult({ pushed: 0, pulled: 0, errors: 1, detail: String(err) })
    }
    setSyncing(false)
  }

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Cloud Sync</h2>
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cloud className="h-5 w-5 text-blue-500" />
              <div>
                <p className="text-sm font-medium">Supabase Sync</p>
                <p className="text-xs text-muted-foreground">Sync data to view on other devices</p>
              </div>
            </div>
            <Button onClick={handleSync} disabled={syncing} size="sm" variant="outline">
              <RefreshCw className={`h-4 w-4 mr-1.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing...' : 'Sync Now'}
            </Button>
          </div>
          {result && (
            <div className="rounded-lg bg-secondary/50 px-3 py-2 text-xs space-y-1.5">
              {result.errors > 0 ? (
                <span className="flex items-center gap-1.5 text-destructive">
                  <CloudOff className="h-3.5 w-3.5" />
                  {result.errors} error(s)
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-green-400">
                  <Cloud className="h-3.5 w-3.5" />
                  Pushed {result.pushed} workout(s), pulled {result.pulled}
                </span>
              )}
              {result.detail && (
                <pre className="text-[10px] text-muted-foreground whitespace-pre-wrap max-h-40 overflow-y-auto mt-1 font-mono">
                  {result.detail}
                </pre>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  )
}

export default function ProfilePage() {
  const [stats, setStats] = useState<UserStats | null>(null)
  const [measurements, setMeasurements] = useState<BodyMeasurement[]>([])
  const [currentWeight, setCurrentWeight] = useState<number | null>(null)
  const [newWeight, setNewWeight] = useState('')
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)

  const weightUnit = useWorkoutStore((s) => s.weightUnit)
  const setWeightUnit = useWorkoutStore((s) => s.setWeightUnit)
  const defaultRestSeconds = useWorkoutStore((s) => s.defaultRestSeconds)
  const setDefaultRestSeconds = useWorkoutStore((s) => s.setDefaultRestSeconds)

  useEffect(() => {
    async function load() {
      setLoading(true)
      const [s, m, w] = await Promise.all([
        getUserStats(),
        getBodyMeasurements(),
        getLatestBodyWeight(),
      ])
      setStats(s)
      setMeasurements(m)
      setCurrentWeight(w)
      setLoading(false)
    }
    load()
  }, [])

  async function handleLogWeight() {
    const val = parseFloat(newWeight)
    if (isNaN(val) || val <= 0) return

    setSaving(true)
    const weightKg = weightUnit === 'lbs' ? val / 2.20462 : val
    const today = new Date().toISOString().split('T')[0]
    await saveBodyMeasurement({ weight_kg: Math.round(weightKg * 10) / 10, date: today })

    const [m, w] = await Promise.all([getBodyMeasurements(), getLatestBodyWeight()])
    setMeasurements(m)
    setCurrentWeight(w)
    setNewWeight('')
    setSaving(false)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-pulse text-muted-foreground">Loading profile...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen pb-24 px-4 pt-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Profile</h1>
        <p className="text-sm text-muted-foreground mt-1">Your stats &amp; settings</p>
      </div>

      {/* Stats Grid */}
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Stats</h2>
        <div className="grid grid-cols-2 gap-3">
          <StatCard
            icon={<Flame className="h-5 w-5" />}
            label="Day Streak"
            value={stats?.day_streak ?? 0}
            accent="text-orange-500"
          />
          <StatCard
            icon={<Calendar className="h-5 w-5" />}
            label="Week Streak"
            value={stats?.week_streak ?? 0}
            accent="text-blue-500"
          />
          <StatCard
            icon={<Star className="h-5 w-5" />}
            label="Month Streak"
            value={stats?.month_streak ?? 0}
            accent="text-yellow-500"
          />
          <StatCard
            icon={<Dumbbell className="h-5 w-5" />}
            label="Total Workouts"
            value={stats?.total_workouts ?? 0}
            accent="text-primary"
          />
          <StatCard
            icon={<Heart className="h-5 w-5" />}
            label="Days Trained"
            value={stats?.total_days_trained ?? 0}
            accent="text-red-500"
          />
          <StatCard
            icon={<Weight className="h-5 w-5" />}
            label="Total Volume"
            value={stats ? `${(stats.total_volume / 1000).toFixed(0)}k kg` : '0'}
            accent="text-emerald-500"
          />
          <StatCard
            icon={<Trophy className="h-5 w-5" />}
            label="Favourite Exercise"
            value={stats?.favourite_exercise ?? 'N/A'}
            accent="text-amber-500"
          />
          <StatCard
            icon={<Clock className="h-5 w-5" />}
            label="Longest Workout"
            value={stats ? formatDuration(stats.longest_workout_seconds) : '0s'}
            accent="text-cyan-500"
          />
        </div>
      </section>

      {/* Body Weight */}
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Body Weight</h2>
        <Card>
          <CardContent className="p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Current Weight</p>
                <p className="text-2xl font-bold">
                  {currentWeight !== null ? formatWeight(currentWeight, weightUnit) : '—'}
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <Input
                type="number"
                placeholder={`Weight (${weightUnit})`}
                value={newWeight}
                onChange={(e) => setNewWeight(e.target.value)}
                className="flex-1"
                min={0}
                step={0.1}
              />
              <Button onClick={handleLogWeight} disabled={saving || !newWeight} size="sm">
                <Plus className="h-4 w-4 mr-1" />
                Log
              </Button>
            </div>

            {measurements.length > 0 && (
              <div className="space-y-2 max-h-40 overflow-y-auto scrollbar-hide">
                {measurements.slice(0, 10).map((m) => (
                  <div key={m.id} className="flex items-center justify-between text-sm py-1.5 border-b border-border last:border-0">
                    <span className="text-muted-foreground">{m.date}</span>
                    <span className="font-medium">{formatWeight(m.weight_kg, weightUnit)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Cloud Sync */}
      <SyncSection />

      {/* Settings */}
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Settings</h2>
        <Card>
          <CardContent className="p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Weight Unit</p>
                <p className="text-xs text-muted-foreground">Used across the app</p>
              </div>
              <div className="flex rounded-lg overflow-hidden border border-border">
                <button
                  onClick={() => setWeightUnit('kg')}
                  className={`px-3 py-1.5 text-sm font-medium transition-colors ${
                    weightUnit === 'kg'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary text-muted-foreground hover:text-foreground'
                  }`}
                >
                  kg
                </button>
                <button
                  onClick={() => setWeightUnit('lbs')}
                  className={`px-3 py-1.5 text-sm font-medium transition-colors ${
                    weightUnit === 'lbs'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary text-muted-foreground hover:text-foreground'
                  }`}
                >
                  lbs
                </button>
              </div>
            </div>

            <div className="border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Default Rest Timer</p>
                  <p className="text-xs text-muted-foreground">Time between sets</p>
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    value={defaultRestSeconds}
                    onChange={(e) => {
                      const v = parseInt(e.target.value)
                      if (!isNaN(v) && v >= 0) setDefaultRestSeconds(v)
                    }}
                    className="w-20 text-center"
                    min={0}
                    max={600}
                    step={5}
                  />
                  <span className="text-sm text-muted-foreground">sec</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
