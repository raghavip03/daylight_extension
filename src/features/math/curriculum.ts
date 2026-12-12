import curriculumData from '../../data/curriculum.json'
import type { LessonAnswer, MathLesson } from '../../types'
import { isOptionalString, isRecord } from '../../utils/validate'
import { checkAnswer } from './answerCheck'

const isString = (value: unknown): value is string => typeof value === 'string'
const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every(isString)

function parseAnswer(raw: unknown): LessonAnswer | undefined {
  if (!isRecord(raw)) return undefined
  switch (raw.kind) {
    case 'number':
    case 'inequality':
      return isString(raw.value) ? { kind: raw.kind, value: raw.value } : undefined
    case 'set':
      return isStringArray(raw.values) && raw.values.length > 0 ? { kind: 'set', values: raw.values } : undefined
    case 'pair':
      return isStringArray(raw.values) && raw.values.length === 2
        ? { kind: 'pair', values: [raw.values[0], raw.values[1]] }
        : undefined
    case 'expression': {
      const form = raw.form
      if (!isString(raw.value)) return undefined
      if (form !== undefined && form !== 'simplified' && form !== 'expanded' && form !== 'factored') return undefined
      return { kind: 'expression', value: raw.value, form }
    }
    default:
      return undefined
  }
}

function parseLesson(raw: unknown): MathLesson | undefined {
  if (!isRecord(raw)) return undefined
  const { id, topic, subtopic, difficulty, concept, question, expression, answerLabel, hint, explanation, solutionSteps } = raw
  const answer = parseAnswer(raw.answer)
  if (
    !answer ||
    !isString(id) ||
    !isString(topic) ||
    !isString(subtopic) ||
    typeof difficulty !== 'number' ||
    !isString(concept) ||
    !isString(question) ||
    !isOptionalString(expression) ||
    !isOptionalString(answerLabel) ||
    !isString(hint) ||
    !isString(explanation) ||
    !isStringArray(solutionSteps)
  ) {
    return undefined
  }
  return { id, topic, subtopic, difficulty, concept, question, expression, answer, answerLabel, hint, explanation, solutionSteps }
}

/** The canonical answer written the way a learner would type it. */
export function canonicalInput(answer: LessonAnswer): string {
  switch (answer.kind) {
    case 'set':
      return answer.values.join(', ')
    case 'pair':
      return `(${answer.values[0]}, ${answer.values[1]})`
    default:
      return answer.value
  }
}

/**
 * Validates curriculum.json. A malformed lesson, a duplicate id, or a lesson
 * whose own answer fails its checker is logged and skipped, so one bad entry
 * can't take down the dashboard. Progress is keyed by lesson id, so skipping
 * a lesson never shifts anyone's position.
 */
function loadCurriculum(raw: unknown): MathLesson[] {
  if (!Array.isArray(raw)) {
    console.error('[curriculum] curriculum.json must be an array')
    return []
  }
  const lessons: MathLesson[] = []
  const seen = new Set<string>()
  raw.forEach((entry, index) => {
    const lesson = parseLesson(entry)
    if (!lesson) {
      console.error(`[curriculum] lesson #${index + 1} is malformed and was skipped`, entry)
    } else if (seen.has(lesson.id)) {
      console.error(`[curriculum] duplicate lesson id "${lesson.id}" was skipped`)
    } else if (checkAnswer(lesson.answer, canonicalInput(lesson.answer)).status !== 'correct') {
      console.error(`[curriculum] "${lesson.id}" does not accept its own answer and was skipped`)
    } else {
      seen.add(lesson.id)
      lessons.push(lesson)
    }
  })
  return lessons
}

export const LESSONS: MathLesson[] = loadCurriculum(curriculumData)
