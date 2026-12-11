import type { MathLesson } from '../../types'
import curriculum from '../../data/curriculum.json'

const lessons: MathLesson[] = curriculum

/**
 * Phase 1: always returns the first lesson. The completion-based progression
 * engine (one lesson per local day, no backlog) arrives in Phase 3.
 */
export function getCurrentLesson(): MathLesson {
  return lessons[0]
}

/**
 * Normalizes whitespace and an optional "x =" prefix, then compares
 * numerically when both sides parse as numbers (so "5", "5.0" and "x = 5"
 * all match), falling back to a case-insensitive string comparison.
 */
export function checkAnswer(input: string, expected: string): boolean {
  const normalize = (value: string) =>
    value.trim().toLowerCase().replace(/^[a-z]\s*=\s*/, '').replace(/\s+/g, '')

  const given = normalize(input)
  const target = normalize(expected)
  if (given === '') return false

  const givenNum = Number(given)
  const targetNum = Number(target)
  if (Number.isFinite(givenNum) && Number.isFinite(targetNum)) {
    return Math.abs(givenNum - targetNum) < 1e-9
  }
  return given === target
}
