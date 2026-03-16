import { getDb } from '@/lib/dexie/db'
import { supabase, isSupabaseConfigured } from '@/lib/supabase/client'

export async function syncToSupabase(): Promise<{ synced: number; errors: number }> {
  if (!isSupabaseConfigured()) return { synced: 0, errors: 0 }

  const db = getDb()
  let synced = 0
  let errors = 0
  const pendingItems = await db.sync_queue.orderBy('created_at').toArray()

  for (const item of pendingItems) {
    try {
      const data = JSON.parse(item.data)
      switch (item.action) {
        case 'create': { const { error } = await supabase.from(item.table_name).insert(data); if (error) throw error; break }
        case 'update': { const { error } = await supabase.from(item.table_name).update(data).eq('id', item.record_id); if (error) throw error; break }
        case 'delete': { const { error } = await supabase.from(item.table_name).delete().eq('id', item.record_id); if (error) throw error; break }
      }
      await db.sync_queue.delete(item.id!)
      synced++
    } catch (err) {
      console.error(`Sync error for ${item.table_name}/${item.record_id}:`, err)
      errors++
    }
  }
  return { synced, errors }
}

export async function addToSyncQueue(
  tableName: string, recordId: string,
  action: 'create' | 'update' | 'delete', data: Record<string, unknown>
): Promise<void> {
  await getDb().sync_queue.add({
    table_name: tableName, record_id: recordId, action,
    data: JSON.stringify(data), created_at: new Date().toISOString(),
  })
}

export function setupAutoSync(): () => void {
  if (!isSupabaseConfigured()) return () => {}
  const handleOnline = () => { syncToSupabase() }
  window.addEventListener('online', handleOnline)
  const interval = setInterval(() => { if (navigator.onLine) syncToSupabase() }, 5 * 60 * 1000)
  return () => { window.removeEventListener('online', handleOnline); clearInterval(interval) }
}

export async function getPendingSyncCount(): Promise<number> {
  return getDb().sync_queue.count()
}
