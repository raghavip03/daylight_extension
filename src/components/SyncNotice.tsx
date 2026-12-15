import { useEffect, useState } from 'react'
import { subscribeSyncIssues } from '../services/storage'

const LABELS: Record<string, string> = {
  companies: 'Target Companies',
  colleges: "Master's Applications",
  mathProgress: 'Daily Math progress',
  dailyTask: 'Task of the Day',
  taskPreferences: 'task preferences',
  codingProgress: 'Daily Coding progress',
}

/** A quiet note shown only when some data is too large to sync to other computers. */
export default function SyncNotice() {
  const [keys, setKeys] = useState<string[]>([])
  useEffect(() => subscribeSyncIssues(setKeys), [])
  if (keys.length === 0) return null
  const names = keys.map((key) => LABELS[key] ?? (key.startsWith('note:') ? `Notes for ${key.slice(5)}` : key)).join(', ')
  return (
    <p role="status" className="text-center text-xs text-ink-faint">
      {names} {keys.length === 1 ? 'is' : 'are'} too large to sync to your other computers, so{' '}
      {keys.length === 1 ? 'it is' : 'they are'} saved on this one only. Shorter notes or fewer entries will let it sync.
    </p>
  )
}
