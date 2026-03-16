'use client'

import { useState, useEffect, useRef, useCallback } from 'react'

export function useWorkoutTimer(startTime: string | null) {
  const [elapsed, setElapsed] = useState(0)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    if (!startTime) {
      setElapsed(0)
      return
    }

    const updateElapsed = () => {
      const start = new Date(startTime).getTime()
      const now = Date.now()
      setElapsed(Math.floor((now - start) / 1000))
    }

    updateElapsed()
    intervalRef.current = setInterval(updateElapsed, 1000)

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [startTime])

  return elapsed
}

export function useRestTimer() {
  const [seconds, setSeconds] = useState(0)
  const [isRunning, setIsRunning] = useState(false)
  const [targetSeconds, setTargetSeconds] = useState(90)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    if (!isRunning) {
      if (intervalRef.current) clearInterval(intervalRef.current)
      return
    }

    intervalRef.current = setInterval(() => {
      setSeconds((prev) => {
        if (prev <= 1) {
          setIsRunning(false)
          if (typeof window !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate([200, 100, 200])
          }
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [isRunning])

  const start = useCallback((duration?: number) => {
    const d = duration ?? targetSeconds
    setTargetSeconds(d)
    setSeconds(d)
    setIsRunning(true)
  }, [targetSeconds])

  const stop = useCallback(() => {
    setIsRunning(false)
    setSeconds(0)
  }, [])

  const addTime = useCallback((extra: number) => {
    setSeconds((prev) => prev + extra)
  }, [])

  return { seconds, isRunning, targetSeconds, start, stop, addTime, setTargetSeconds }
}
