'use client'

import { useEffect } from 'react'
import { initializeExercises } from '@/lib/data-access'

export function DbInitializer() {
  useEffect(() => {
    initializeExercises().catch(console.error)
  }, [])

  return null
}
