'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Dumbbell, BookOpen, BarChart3, User } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useWorkoutStore } from '@/stores/workout-store'
import { useHydrated } from '@/hooks/use-hydration'

const tabs = [
  { href: '/feed', icon: Home, label: 'Feed' },
  { href: '/routines', icon: BookOpen, label: 'Routines' },
  { href: '/workout', icon: Dumbbell, label: 'Start' },
  { href: '/progress', icon: BarChart3, label: 'Progress' },
  { href: '/profile', icon: User, label: 'Profile' },
]

export function BottomNav() {
  const pathname = usePathname()
  const hydrated = useHydrated()
  const activeWorkout = useWorkoutStore((s) => s.activeWorkout)
  const hasActive = hydrated && !!activeWorkout

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 safe-bottom">
      <div className="mx-auto flex max-w-lg items-center justify-around">
        {tabs.map((tab) => {
          const isActive = pathname.startsWith(tab.href)
          const isWorkout = tab.href === '/workout'
          const Icon = tab.icon

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                'flex flex-col items-center gap-0.5 px-3 py-2 text-xs transition-colors min-w-[64px]',
                isActive ? 'text-primary' : 'text-muted-foreground'
              )}
            >
              {isWorkout && hasActive ? (
                <div className="relative">
                  <Icon className="h-6 w-6" />
                  <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-success animate-pulse" />
                </div>
              ) : (
                <Icon className={cn('h-6 w-6', isWorkout && 'h-7 w-7')} />
              )}
              <span className={cn('font-medium', isActive && 'font-semibold')}>
                {isWorkout && hasActive ? 'Active' : tab.label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
