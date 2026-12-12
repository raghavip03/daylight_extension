import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown, Clock, RotateCw, Sparkles } from 'lucide-react'
import { useNow } from '../../hooks/useNow'
import { useStorage } from '../../hooks/useStorage'
import { TAB_ID } from '../../services/storage'
import { requestDailyTask, TaskApiError } from '../../services/taskApi'
import type { DailyTask } from '../../types'
import { toLocalDateKey } from '../../utils/date'
import ConnectForm from './ConnectForm'
import { CATEGORY_LABELS } from './labels'
import PreferencesForm from './PreferencesForm'
import { decide, EMPTY_TASK_STATE, failGeneration, finishGeneration, setTaskStatus, startGeneration } from './taskEngine'
import {
  AI_BACKEND_KEY,
  DAILY_TASK_KEY,
  DEFAULT_PREFERENCES,
  loadTaskContext,
  TASK_PREFERENCES_KEY,
  wonGenerationClaim,
} from './taskStore'

const headerLink = 'text-xs text-ink-faint hover:text-sage-deep'
const linkButton = 'rounded-full px-2 py-1 text-sm text-ink-muted transition-colors hover:bg-sage-soft hover:text-sage-deep'

interface TaskViewProps {
  task: DailyTask
  /** True when today's task was already generated, so nothing new comes until tomorrow. */
  generatedToday: boolean
  onStatus: (status: DailyTask['status']) => void
}

function TaskView({ task, generatedToday, onStatus }: TaskViewProps) {
  const checkboxId = useId()
  const done = task.status === 'completed'
  const skipped = task.status === 'skipped'

  return (
    <div className="mt-5 flex items-start gap-4">
      <input
        id={checkboxId}
        type="checkbox"
        checked={done}
        disabled={skipped}
        onChange={(event) => onStatus(event.target.checked ? 'completed' : 'pending')}
        className="peer sr-only"
      />
      <label
        htmlFor={checkboxId}
        aria-hidden="true"
        className="mt-0.5 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full border-[1.5px] border-line-strong bg-surface transition-colors peer-checked:border-sage-deep peer-checked:bg-sage-deep peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-sage peer-disabled:cursor-default peer-disabled:opacity-40 hover:border-sage"
      >
        <Check className={`size-4 text-white ${done ? 'opacity-100' : 'opacity-0'}`} strokeWidth={2.5} />
      </label>

      <div className="min-w-0 flex-1">
        <label
          htmlFor={checkboxId}
          className={`block max-w-3xl cursor-pointer text-lg leading-relaxed sm:text-xl ${
            done || skipped ? 'text-ink-muted line-through decoration-sage/60' : 'text-ink'
          }`}
        >
          {task.action}
        </label>

        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-muted">
          <span>{task.title.replace(/\.$/, '')}</span>
          <span aria-hidden="true">·</span>
          <span>{CATEGORY_LABELS[task.category]}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Clock aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
            {task.estimatedMinutes} min
          </span>
        </p>

        {task.reason && (
          <details className="group mt-3 max-w-3xl text-sm">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-full py-0.5 pr-2 text-ink-muted transition-colors select-none hover:text-sage-deep [&::-webkit-details-marker]:hidden">
              Why this?
              <ChevronDown aria-hidden="true" className="size-3.5 transition-transform group-open:rotate-180" strokeWidth={1.75} />
            </summary>
            <p className="mt-1.5 text-ink-muted">{task.reason}</p>
          </details>
        )}

        <div className="mt-3 flex min-h-8 flex-wrap items-center gap-2 text-sm" aria-live="polite">
          {done && <span className="text-sage-deep">Done for today. That's real progress.</span>}
          {skipped && (
            <>
              <span className="text-ink-muted">Skipped.{generatedToday ? ' A fresh task arrives tomorrow.' : ''}</span>
              <button type="button" onClick={() => onStatus('pending')} className={linkButton}>
                Undo
              </button>
            </>
          )}
          {!done && !skipped && (
            <button type="button" onClick={() => onStatus('skipped')} className={`${linkButton} -ml-2`}>
              Skip this one
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default function AITaskCard() {
  const headingId = useId()
  const now = useNow()
  const today = toLocalDateKey(now)
  const [config, setConfig, configStatus] = useStorage(AI_BACKEND_KEY, null)
  const [state, setState, stateStatus] = useStorage(DAILY_TASK_KEY, EMPTY_TASK_STATE)
  const [preferences, setPreferences, preferencesStatus] = useStorage(TASK_PREFERENCES_KEY, DEFAULT_PREFERENCES)
  const [panel, setPanel] = useState<'none' | 'connection' | 'preferences'>('none')
  const editingConnection = panel === 'connection'
  const inFlight = useRef(false)
  const ready = configStatus === 'ready' && stateStatus === 'ready' && preferencesStatus === 'ready'
  const decision = decide(state, today, now.getTime())

  const generate = useCallback(async () => {
    if (!config || inFlight.current) return
    inFlight.current = true
    setState((prev) => startGeneration({ ...prev, lastError: null }, Date.now(), TAB_ID))
    try {
      if (!(await wonGenerationClaim())) return // another tab is generating; its result syncs here
      const context = await loadTaskContext(new Date())
      const task = await requestDailyTask(config, today, context)
      setState((prev) => finishGeneration(prev, task, today))
    } catch (error) {
      const info =
        error instanceof TaskApiError
          ? { kind: error.kind, message: error.message }
          : { kind: 'network' as const, message: 'Something went wrong while getting your task.' }
      if (!(error instanceof TaskApiError)) console.error('[AITaskCard] unexpected error', error)
      setState((prev) => failGeneration(prev, info, Date.now()))
    } finally {
      inFlight.current = false
    }
  }, [config, today, setState])

  // If this tab closes mid-generation, release the lock so other tabs needn't wait for it to expire.
  useEffect(() => {
    const release = () => {
      if (inFlight.current) setState((prev) => (prev.generation?.tab === TAB_ID ? { ...prev, generation: null } : prev))
    }
    window.addEventListener('pagehide', release)
    return () => window.removeEventListener('pagehide', release)
  }, [setState])

  // Generate at most once per local day, on the first visit that needs it.
  useEffect(() => {
    if (ready && config && decision === 'generate') void generate()
  }, [ready, config, decision, generate])

  const task = state.task
  const error = state.lastError
  const busy = decision === 'wait' || (decision === 'generate' && config !== null)

  let body: ReactNode = null
  if (!ready) {
    body = null
  } else if (!config || editingConnection) {
    body = (
      <>
        <p className="mt-4 max-w-2xl text-ink-muted">
          {config
            ? 'Update the connection to your Daylight API.'
            : 'Connect your Daylight API to get one small, specific task each day.'}
        </p>
        <ConnectForm
          initial={config}
          onConnected={(next) => {
            setConfig(() => next)
            setPanel('none')
            // A reconnect after an auth error should retry right away.
            setState((prev) => ({ ...prev, lastError: null }))
          }}
          onDisconnect={config ? () => { setConfig(() => null); setPanel('none') } : undefined}
          onCancel={config ? () => setPanel('none') : undefined}
        />
      </>
    )
  } else if (panel === 'preferences') {
    body = (
      <PreferencesForm
        preferences={preferences}
        onChange={(next) => setPreferences(() => next)}
        onDone={() => setPanel('none')}
      />
    )
  } else {
    body = (
      <>
        {task && decision === 'show' ? (
          <TaskView
            task={task}
            generatedToday={state.lastGeneratedDate === today}
            onStatus={(status) => setState((prev) => setTaskStatus(prev, status, today))}
          />
        ) : busy ? (
          <p className="mt-5 animate-pulse text-ink-muted" role="status">
            Preparing today's task…
          </p>
        ) : null}

        {error && decision !== 'show' && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-field bg-clay-soft px-3 py-2 text-sm text-clay" role="alert">
            <span>{error.message}</span>
            {error.kind === 'unauthorized' || error.kind === 'permission' ? (
              <button type="button" onClick={() => setPanel('connection')} className="font-medium underline-offset-2 hover:underline">
                Reconnect
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void generate()}
                className="inline-flex items-center gap-1 font-medium underline-offset-2 hover:underline"
              >
                <RotateCw aria-hidden="true" className="size-3.5" strokeWidth={2} />
                Try again
              </button>
            )}
          </div>
        )}
      </>
    )
  }

  const tinted = task?.status === 'completed' && decision === 'show'
  return (
    <section
      aria-labelledby={headingId}
      className={`rounded-card border p-6 transition-colors sm:p-8 ${
        tinted ? 'border-sage/40 bg-sage-soft' : 'border-line bg-surface shadow-[0_1px_2px_rgba(46,42,38,0.04)]'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id={headingId} className="flex items-center gap-2.5 text-sm font-medium tracking-wide text-ink-muted">
          <Sparkles aria-hidden="true" className="size-4 text-sage" strokeWidth={1.75} />
          Task of the Day
        </h2>
        {ready && config && panel === 'none' && (
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setPanel('preferences')} className={headerLink}>
              Preferences
            </button>
            <button type="button" onClick={() => setPanel('connection')} className={headerLink}>
              Connection
            </button>
          </div>
        )}
      </div>
      {body}
    </section>
  )
}
