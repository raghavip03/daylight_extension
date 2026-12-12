import { useId, useState, type FormEvent } from 'react'
import { checkConnection, normalizeBackendUrl, requestHostAccess, TaskApiError } from '../../services/taskApi'
import type { AiBackendConfig } from '../../types'

interface ConnectFormProps {
  initial: AiBackendConfig | null
  onConnected: (config: AiBackendConfig) => void
  onDisconnect?: () => void
  onCancel?: () => void
}

export default function ConnectForm({ initial, onConnected, onDisconnect, onCancel }: ConnectFormProps) {
  const [url, setUrl] = useState(initial?.url ?? '')
  const [token, setToken] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const ids = { url: useId(), token: useId(), error: useId() }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    const normalized = normalizeBackendUrl(url)
    if (!normalized) {
      setError('Enter the API address, starting with https:// (http:// is only allowed for localhost).')
      return
    }
    if (!token.trim()) {
      setError('Enter the access token.')
      return
    }
    setBusy(true)
    try {
      // Must run first, while this submit still counts as a user gesture.
      await requestHostAccess(normalized)
      const config = { url: normalized, token: token.trim() }
      await checkConnection(config)
      onConnected(config)
    } catch (caught) {
      setError(caught instanceof TaskApiError ? caught.message : "Couldn't connect to the API.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-4 flex max-w-xl flex-col gap-3" aria-describedby={error ? ids.error : undefined}>
      <div>
        <label htmlFor={ids.url} className="text-xs text-ink-muted">
          API address
        </label>
        <input
          id={ids.url}
          type="url"
          inputMode="url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://daylight-api.onrender.com"
          autoComplete="off"
          spellCheck={false}
          className="field mt-1 text-sm"
        />
      </div>
      <div>
        <label htmlFor={ids.token} className="text-xs text-ink-muted">
          Access token
        </label>
        <input
          id={ids.token}
          type="password"
          value={token}
          onChange={(event) => setToken(event.target.value)}
          placeholder={initial ? 'Enter the token again to reconnect' : 'DAYLIGHT_API_TOKEN from your server'}
          autoComplete="off"
          spellCheck={false}
          className="field mt-1 text-sm"
        />
      </div>
      {error && (
        <p id={ids.error} role="alert" className="text-sm text-clay">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-sage-deep px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-ink disabled:opacity-60"
        >
          {busy ? 'Connecting…' : 'Connect'}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="rounded-full px-3 py-1.5 text-sm text-ink-muted hover:bg-line/60">
            Cancel
          </button>
        )}
        {onDisconnect && (
          <button
            type="button"
            onClick={onDisconnect}
            className="ml-auto rounded-full px-3 py-1.5 text-sm text-clay hover:bg-clay-soft"
          >
            Disconnect
          </button>
        )}
      </div>
      <p className="text-xs text-ink-faint">
        The token is stored only in this browser's extension storage. The AI provider key stays on your server.
      </p>
    </form>
  )
}
