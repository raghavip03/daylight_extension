import type { CodingExercise, CodingSession } from '../../types'

/**
 * Exact, local answer checks. Pure functions.
 *
 * - choice:  the chosen option must be the answer.
 * - predict: the typed output must match, ignoring whitespace that Python wouldn't
 *            change the meaning of (spacing after commas and inside brackets, quote style).
 * - fill:    must match the answer or an accepted variant, ignoring whitespace and a
 *            trailing colon. Other correct spellings are judged by the AI review.
 * - write:   can't be run in the extension (no eval in Chrome extensions): unchecked.
 */

export type LocalCheck = CodingSession['localCheck']

export function normalizeOutput(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) =>
      line
        .trim()
        .replace(/\s+/g, ' ')
        .replace(/\s*([,[\](){}:])\s*/g, '$1')
        .replace(/"/g, "'"),
    )
    .join('\n')
    .trim()
}

export function normalizeFill(text: string): string {
  return text.replace(/\s+/g, '').replace(/:$/, '')
}

export function checkCodingAnswer(exercise: CodingExercise, input: string): LocalCheck {
  switch (exercise.kind) {
    case 'choice':
      return input === exercise.answer ? 'correct' : 'incorrect'
    case 'predict':
      return normalizeOutput(input) === normalizeOutput(exercise.answer) ? 'correct' : 'incorrect'
    case 'fill': {
      const typed = normalizeFill(input)
      const ok = [exercise.answer, ...(exercise.accepted ?? [])].some((variant) => normalizeFill(variant) === typed)
      return ok ? 'correct' : 'incorrect'
    }
    case 'write':
      return 'unchecked'
  }
}
