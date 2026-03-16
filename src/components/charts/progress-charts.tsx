'use client'

import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Filter } from 'lucide-react'

const CHART_COLORS = {
  primary: '#7c3aed',
  success: '#16a34a',
  warning: '#f59e0b',
}

const PIE_COLORS = ['#7c3aed', '#16a34a', '#f59e0b', '#ef4444', '#3b82f6', '#ec4899', '#14b8a6', '#f97316']

const tooltipStyle = {
  contentStyle: {
    backgroundColor: 'hsl(0 0% 10%)',
    border: '1px solid hsl(0 0% 18%)',
    borderRadius: '0.5rem',
    color: 'hsl(0 0% 95%)',
    fontSize: '0.75rem',
  },
  labelStyle: { color: 'hsl(0 0% 64%)' },
}

function EmptyState({ message }: { message: string }) {
  return <div className="flex items-center justify-center h-32 text-sm text-muted-foreground">{message}</div>
}

interface Props {
  volumeData: { date: string; volume: number }[]
  weeklyData: { week: string; count: number }[]
  weightData: { date: string; weight: number }[]
  muscleData: { name: string; value: number }[]
}

export default function ProgressCharts({ volumeData, weeklyData, weightData, muscleData }: Props) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-primary" />
            Volume Over Time
          </CardTitle>
        </CardHeader>
        <CardContent>
          {volumeData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={volumeData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(0 0% 18%)" />
                <XAxis dataKey="date" tick={{ fill: 'hsl(0 0% 64%)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fill: 'hsl(0 0% 64%)', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                <Tooltip {...tooltipStyle} formatter={(value: number) => [`${value.toLocaleString()} kg`, 'Volume']} />
                <Line type="monotone" dataKey="volume" stroke={CHART_COLORS.primary} strokeWidth={2} dot={{ fill: CHART_COLORS.primary, r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : <EmptyState message="No volume data for this period" />}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <div className="h-2 w-2 rounded-full" style={{ backgroundColor: CHART_COLORS.success }} />
            Workouts Per Week
          </CardTitle>
        </CardHeader>
        <CardContent>
          {weeklyData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={weeklyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(0 0% 18%)" />
                <XAxis dataKey="week" tick={{ fill: 'hsl(0 0% 64%)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fill: 'hsl(0 0% 64%)', fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip {...tooltipStyle} formatter={(value: number) => [`${value}`, 'Workouts']} />
                <Bar dataKey="count" fill={CHART_COLORS.success} radius={[4, 4, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          ) : <EmptyState message="No workout data for this period" />}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <div className="h-2 w-2 rounded-full" style={{ backgroundColor: CHART_COLORS.warning }} />
            Body Weight
          </CardTitle>
        </CardHeader>
        <CardContent>
          {weightData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={weightData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(0 0% 18%)" />
                <XAxis dataKey="date" tick={{ fill: 'hsl(0 0% 64%)', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fill: 'hsl(0 0% 64%)', fontSize: 11 }} tickLine={false} axisLine={false} domain={['dataMin - 2', 'dataMax + 2']} tickFormatter={(v) => `${v}kg`} />
                <Tooltip {...tooltipStyle} formatter={(value: number) => [`${value} kg`, 'Weight']} />
                <Line type="monotone" dataKey="weight" stroke={CHART_COLORS.warning} strokeWidth={2} dot={{ fill: CHART_COLORS.warning, r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : <EmptyState message="No body weight data" />}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Filter className="h-4 w-4 text-primary" />
            Muscle Group Frequency
          </CardTitle>
        </CardHeader>
        <CardContent>
          {muscleData.length > 0 ? (
            <div className="flex flex-col items-center">
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie data={muscleData} cx="50%" cy="50%" innerRadius={50} outerRadius={90} paddingAngle={2} dataKey="value" nameKey="name">
                    {muscleData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip {...tooltipStyle} formatter={(value: number, name: string) => [`${value} exercises`, name]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-wrap gap-2 mt-2 justify-center">
                {muscleData.slice(0, 8).map((m, i) => (
                  <div key={m.name} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <div className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                    <span className="capitalize">{m.name}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : <EmptyState message="No exercise data" />}
        </CardContent>
      </Card>
    </div>
  )
}
