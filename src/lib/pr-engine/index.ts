import { getDb } from '@/lib/dexie/db'
import { calculateEstimated1RM, generateId } from '@/lib/utils'
import type { RecordType, PersonalRecord } from '@/lib/types'

export interface PRCheckResult {
  is_pr: boolean
  pr_type: RecordType | null
  previous_value: number | null
  new_value: number
}

export async function checkForPR(
  exerciseId: string,
  weight: number,
  reps: number,
  workoutId: string
): Promise<PRCheckResult[]> {
  const results: PRCheckResult[] = []
  if (weight <= 0 && reps <= 0) return results

  const existingRecords = await getDb().personal_records
    .where('exercise_id').equals(exerciseId).toArray()

  const recordMap = new Map(existingRecords.map(r => [r.record_type, r]))

  if (weight > 0) {
    const maxWeight = recordMap.get('max_weight')
    if (!maxWeight || weight > maxWeight.value) {
      results.push({ is_pr: true, pr_type: 'max_weight', previous_value: maxWeight?.value ?? null, new_value: weight })
    }
  }

  if (reps > 0) {
    const maxReps = recordMap.get('max_reps')
    if (!maxReps || reps > maxReps.value) {
      results.push({ is_pr: true, pr_type: 'max_reps', previous_value: maxReps?.value ?? null, new_value: reps })
    }
  }

  if (weight > 0 && reps > 0) {
    const estimated1RM = calculateEstimated1RM(weight, reps)
    const max1RM = recordMap.get('max_1rm')
    if (!max1RM || estimated1RM > max1RM.value) {
      results.push({ is_pr: true, pr_type: 'max_1rm', previous_value: max1RM?.value ?? null, new_value: estimated1RM })
    }
  }

  return results
}

export async function checkVolumeRecord(
  exerciseId: string,
  totalVolume: number,
  workoutId: string
): Promise<PRCheckResult | null> {
  const maxVolume = await getDb().personal_records
    .where({ exercise_id: exerciseId, record_type: 'max_volume' }).first()

  if (!maxVolume || totalVolume > maxVolume.value) {
    return { is_pr: true, pr_type: 'max_volume', previous_value: maxVolume?.value ?? null, new_value: totalVolume }
  }
  return null
}

export async function savePersonalRecord(
  exerciseId: string,
  recordType: RecordType,
  value: number,
  workoutId: string
): Promise<void> {
  const db = getDb()
  const existing = await db.personal_records
    .where({ exercise_id: exerciseId, record_type: recordType }).first()
  const now = new Date().toISOString()

  if (existing) {
    await db.personal_records.update(existing.id, { value, achieved_at: now, workout_id: workoutId })
  } else {
    await db.personal_records.add({
      id: generateId(), exercise_id: exerciseId, record_type: recordType,
      value, achieved_at: now, workout_id: workoutId,
    })
  }
}

export async function getPersonalRecords(exerciseId: string): Promise<PersonalRecord[]> {
  return (await getDb().personal_records.where('exercise_id').equals(exerciseId).toArray()) as PersonalRecord[]
}

export async function getAllPersonalRecords(): Promise<PersonalRecord[]> {
  return (await getDb().personal_records.toArray()) as PersonalRecord[]
}
