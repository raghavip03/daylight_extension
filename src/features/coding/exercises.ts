import codingData from '../../data/coding.json'
import { CODING_KINDS, type CodingExercise } from '../../types'
import { isOneOf, isOptionalString, isRecord } from '../../utils/validate'
import { checkCodingAnswer } from './codingCheck'

const isString = (value: unknown): value is string => typeof value === 'string'
const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every(isString)

function parseExercise(raw: unknown): CodingExercise | undefined {
  if (!isRecord(raw)) return undefined
  const { id, chapter, topic, kind, title, prompt, code, options, answer, accepted, hint, explanation } = raw
  if (!isString(id) || !isString(chapter) || !isString(topic) || !isString(title) || !isString(prompt)) return undefined
  if (!isString(answer) || !isString(hint) || !isString(explanation)) return undefined
  if (!isOneOf(CODING_KINDS, kind) || !isOptionalString(code)) return undefined
  if (options !== undefined && !isStringArray(options)) return undefined
  if (accepted !== undefined && !isStringArray(accepted)) return undefined
  if (kind === 'choice' && (!options || options.length < 2)) return undefined
  if (kind === 'fill' && (!code || code.split('____').length !== 2)) return undefined
  return { id, chapter, topic, kind, title, prompt, code, options, answer, accepted, hint, explanation }
}

/**
 * Validates coding.json. A malformed exercise, a duplicate id, or one whose own
 * answer fails its check is logged and skipped. Progress is keyed by id, so
 * skipping never shifts anyone's position.
 */
function loadExercises(raw: unknown): CodingExercise[] {
  if (!Array.isArray(raw)) {
    console.error('[coding] coding.json must be an array')
    return []
  }
  const exercises: CodingExercise[] = []
  const seen = new Set<string>()
  raw.forEach((entry, index) => {
    const exercise = parseExercise(entry)
    if (!exercise) {
      console.error(`[coding] exercise #${index + 1} is malformed and was skipped`, entry)
    } else if (seen.has(exercise.id)) {
      console.error(`[coding] duplicate exercise id "${exercise.id}" was skipped`)
    } else if (exercise.kind !== 'write' && checkCodingAnswer(exercise, exercise.answer) !== 'correct') {
      console.error(`[coding] "${exercise.id}" does not accept its own answer and was skipped`)
    } else {
      seen.add(exercise.id)
      exercises.push(exercise)
    }
  })
  return exercises
}

export const EXERCISES: CodingExercise[] = loadExercises(codingData)
