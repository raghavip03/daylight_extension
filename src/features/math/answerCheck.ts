import type { LessonAnswer } from '../../types'
import {
  evaluate,
  hasUnexpandedGroup,
  isFactoredForm,
  parseExpression,
  termCount,
  variableOccurrences,
  variablesOf,
  type Node,
} from './expression'

export type CheckResult =
  | { status: 'correct' }
  | { status: 'incorrect'; message?: string }
  /** Mathematically equal, but not in the requested form (e.g. not factored). */
  | { status: 'wrong-form'; message: string }
  /** The input could not be read. */
  | { status: 'invalid'; message: string }

export const ANSWER_EXAMPLES: Record<LessonAnswer['kind'], string> = {
  number: 'e.g. 5, -3/4 or 0.75',
  set: 'e.g. 2, -3',
  pair: 'e.g. (2, 5)',
  expression: 'e.g. 3x - 2',
  inequality: 'e.g. x < -3',
}

/** Removes a leading "x =" / "y=" label, as people often type the whole equation. */
function stripLabel(text: string): string {
  return text.trim().replace(/^[a-z]\s*=\s*/i, '')
}

function close(a: number, b: number): boolean {
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b))
}

function tryParse(text: string): Node | undefined {
  try {
    return parseExpression(text)
  } catch {
    return undefined
  }
}

/** Parses a constant (no variables) like "-3/4", "0.75" or "6√2". */
function parseNumber(text: string): number | undefined {
  const node = tryParse(stripLabel(text))
  if (!node || variablesOf(node).size > 0) return undefined
  const value = evaluate(node)
  return Number.isFinite(value) ? value : undefined
}

function invalid(kind: LessonAnswer['kind']): CheckResult {
  return { status: 'invalid', message: `I couldn't read that. Try something like ${ANSWER_EXAMPLES[kind].replace(/^e\.g\. /, '')}.` }
}

/** Sample points for comparing expressions; avoids 0, ±1 and integers where coincidences are common. */
const SAMPLES = [0.731, -1.37, 2.19, 3.71, -2.53, 1.618]

export function expressionsEquivalent(expected: Node, given: Node): boolean {
  const names = [...new Set([...variablesOf(expected), ...variablesOf(given)])]
  let compared = 0
  for (let i = 0; i < SAMPLES.length; i++) {
    const vars = Object.fromEntries(names.map((name, j) => [name, SAMPLES[(i + j * 2) % SAMPLES.length] + j * 0.113]))
    const a = evaluate(expected, vars)
    if (!Number.isFinite(a)) continue
    const b = evaluate(given, vars)
    if (!Number.isFinite(b) || !close(a, b)) return false
    compared++
  }
  return compared >= 3
}

function splitList(text: string): string[] {
  return text
    .split(/,|;|\bor\b|\band\b/i)
    .map((part) => part.trim())
    .filter(Boolean)
}

function checkSet(expected: string[], input: string): CheckResult {
  const parts = splitList(input.replace(/^\s*\{|\}\s*$/g, ''))
  const given = parts.map(parseNumber)
  if (given.length === 0 || given.some((value) => value === undefined)) return invalid('set')
  const remaining = expected.map((value) => parseNumber(value) ?? Number.NaN)
  let matched = 0
  for (const value of given) {
    const index = remaining.findIndex((candidate) => value !== undefined && close(candidate, value))
    if (index === -1) return { status: 'incorrect' }
    remaining.splice(index, 1)
    matched++
  }
  if (remaining.length > 0) {
    const total = expected.length
    return {
      status: 'incorrect',
      message: `${matched === 1 ? 'That one is' : 'Those are'} right, but there ${total === 1 ? 'is' : 'are'} ${total} solutions in total.`,
    }
  }
  return { status: 'correct' }
}

function checkPair(expected: [string, string], input: string): CheckResult {
  const parts = splitList(input.trim().replace(/^\(|\)$/g, ''))
  if (parts.length !== 2) return invalid('pair')
  // Accept "y = 5, x = 2" by reordering on labels when both are labelled.
  const labels = parts.map((part) => /^([a-z])\s*=/i.exec(part)?.[1].toLowerCase())
  const ordered = labels[0] === 'y' && labels[1] === 'x' ? [parts[1], parts[0]] : parts
  const given = ordered.map(parseNumber)
  if (given[0] === undefined || given[1] === undefined) return invalid('pair')
  const want = expected.map((value) => parseNumber(value) ?? Number.NaN)
  return close(want[0], given[0]) && close(want[1], given[1]) ? { status: 'correct' } : { status: 'incorrect' }
}

const INEQUALITY = /(<=|>=|≤|≥|<|>)/

type Comparison = '<' | '>' | '<=' | '>='

function normalizeOp(op: string): Comparison | undefined {
  if (op === '≤') return '<='
  if (op === '≥') return '>='
  return op === '<' || op === '>' || op === '<=' || op === '>=' ? op : undefined
}

const FLIP: Record<Comparison, Comparison> = { '<': '>', '>': '<', '<=': '>=', '>=': '<=' }

function parseInequality(text: string): { variable: string; op: Comparison; value: number } | undefined {
  const parts = text.split(INEQUALITY)
  if (parts.length !== 3) return undefined
  const op = normalizeOp(parts[1])
  if (!op) return undefined
  const left = parts[0].trim().toLowerCase()
  const right = parts[2].trim().toLowerCase()
  if (/^[a-z]$/.test(left)) {
    const value = parseNumber(right)
    return value === undefined ? undefined : { variable: left, op, value }
  }
  if (/^[a-z]$/.test(right)) {
    const value = parseNumber(left)
    return value === undefined ? undefined : { variable: right, op: FLIP[op], value }
  }
  return undefined
}

function checkInequality(expected: string, input: string): CheckResult {
  const want = parseInequality(expected)
  const given = parseInequality(input)
  if (!given) return invalid('inequality')
  if (!want) throw new Error(`Invalid expected inequality "${expected}"`)
  if (given.variable === want.variable && close(given.value, want.value)) {
    if (given.op === want.op) return { status: 'correct' }
    if (given.op === FLIP[want.op]) {
      return { status: 'incorrect', message: 'Right boundary, but check the direction of the inequality.' }
    }
    return { status: 'incorrect', message: 'Right boundary, but check whether it should be strict (< >) or inclusive (≤ ≥).' }
  }
  return { status: 'incorrect' }
}

function checkExpression(answer: Extract<LessonAnswer, { kind: 'expression' }>, input: string): CheckResult {
  const expected = parseExpression(answer.value)
  const given = tryParse(stripLabel(input))
  if (!given) return invalid('expression')
  if (!expressionsEquivalent(expected, given)) return { status: 'incorrect' }

  // "Simplified" is a heuristic: no more terms and no more variable
  // occurrences than the canonical answer (so 4x + 3 - 2x + 5 or x^6 * x^4
  // are flagged, while 2x + 8 or x^10 pass).
  const notSimplified = termCount(given) > termCount(expected) || variableOccurrences(given) > variableOccurrences(expected)

  if (answer.form === 'factored' && !isFactoredForm(given)) {
    return { status: 'wrong-form', message: "That's equivalent, but it isn't factored yet." }
  }
  if (answer.form === 'expanded' && hasUnexpandedGroup(given)) {
    return { status: 'wrong-form', message: "That's equivalent, but it isn't fully expanded yet." }
  }
  if ((answer.form === 'expanded' || answer.form === 'simplified') && notSimplified) {
    return { status: 'wrong-form', message: "That's equivalent, but it can be simplified further." }
  }
  return { status: 'correct' }
}

export function checkAnswer(answer: LessonAnswer, input: string): CheckResult {
  if (!input.trim()) return { status: 'invalid', message: 'Enter an answer first.' }
  switch (answer.kind) {
    case 'number': {
      const given = parseNumber(input)
      if (given === undefined) return invalid('number')
      return close(parseNumber(answer.value) ?? Number.NaN, given) ? { status: 'correct' } : { status: 'incorrect' }
    }
    case 'set':
      return checkSet(answer.values, input)
    case 'pair':
      return checkPair(answer.values, input)
    case 'inequality':
      return checkInequality(answer.value, input)
    case 'expression':
      return checkExpression(answer, input)
  }
}
