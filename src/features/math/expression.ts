/**
 * A small, safe math expression parser and evaluator for checking answers.
 *
 * Supports numbers (incl. decimals), single-letter variables, + - * / ^,
 * parentheses, sqrt(...) / √, implicit multiplication (2x, 3(x+1), (x+1)(x-1)),
 * and common Unicode symbols (− × · ÷ ² ³). Multi-letter words like "xy" are
 * read as x·y. It never uses eval / new Function (MV3 CSP forbids both).
 */

export type Node =
  | { type: 'num'; value: number }
  | { type: 'var'; name: string }
  | { type: 'sum'; terms: { sign: 1 | -1; node: Node }[] }
  | { type: 'product'; factors: { op: '*' | '/'; node: Node }[] }
  | { type: 'pow'; base: Node; exponent: Node }
  | { type: 'neg'; node: Node }
  | { type: 'sqrt'; node: Node }

type Token =
  | { kind: 'num'; value: number }
  | { kind: 'var'; name: string }
  | { kind: 'sqrt' }
  | { kind: 'op'; value: '+' | '-' | '*' | '/' | '^' }
  | { kind: 'lparen' }
  | { kind: 'rparen' }

export class ParseError extends Error {}

const UNICODE_REPLACEMENTS: [RegExp, string][] = [
  [/[−–—]/g, '-'],
  [/[×·⋅∙]/g, '*'],
  [/÷/g, '/'],
  [/²/g, '^2'],
  [/³/g, '^3'],
  [/\*\*/g, '^'],
  [/[[{]/g, '('],
  [/[\]}]/g, ')'],
]

function tokenize(input: string): Token[] {
  let text = input.toLowerCase()
  for (const [pattern, replacement] of UNICODE_REPLACEMENTS) text = text.replace(pattern, replacement)

  const tokens: Token[] = []
  let i = 0
  while (i < text.length) {
    const ch = text[i]
    if (/\s/.test(ch)) {
      i++
    } else if (/[\d.]/.test(ch)) {
      const match = /^\d*\.?\d+|^\d+\.?/.exec(text.slice(i))
      if (!match) throw new ParseError(`Unexpected "${ch}"`)
      tokens.push({ kind: 'num', value: Number(match[0]) })
      i += match[0].length
    } else if (text.startsWith('sqrt', i)) {
      tokens.push({ kind: 'sqrt' })
      i += 4
    } else if (ch === '√') {
      tokens.push({ kind: 'sqrt' })
      i++
    } else if (/[a-z]/.test(ch)) {
      tokens.push({ kind: 'var', name: ch })
      i++
    } else if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ kind: 'op', value: ch })
      i++
    } else if (ch === '(') {
      tokens.push({ kind: 'lparen' })
      i++
    } else if (ch === ')') {
      tokens.push({ kind: 'rparen' })
      i++
    } else {
      throw new ParseError(`Unexpected "${ch}"`)
    }
  }
  return tokens
}

class Parser {
  private pos = 0
  private readonly tokens: Token[]

  constructor(tokens: Token[]) {
    this.tokens = tokens
  }

  parse(): Node {
    if (this.tokens.length === 0) throw new ParseError('Empty expression')
    const node = this.sum()
    if (this.pos < this.tokens.length) throw new ParseError('Unexpected input after expression')
    return node
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos]
  }

  private isOp(value: string): boolean {
    const token = this.peek()
    return token?.kind === 'op' && token.value === value
  }

  private sum(): Node {
    const terms: { sign: 1 | -1; node: Node }[] = [{ sign: 1, node: this.product() }]
    while (this.isOp('+') || this.isOp('-')) {
      const sign = this.isOp('+') ? 1 : -1
      this.pos++
      terms.push({ sign, node: this.product() })
    }
    return terms.length === 1 ? terms[0].node : { type: 'sum', terms }
  }

  /** A token that can start a factor directly after another (implicit ×). */
  private startsImplicitFactor(): boolean {
    const token = this.peek()
    return token !== undefined && (token.kind === 'num' || token.kind === 'var' || token.kind === 'lparen' || token.kind === 'sqrt')
  }

  private product(): Node {
    const factors: { op: '*' | '/'; node: Node }[] = [{ op: '*', node: this.unary() }]
    for (;;) {
      if (this.isOp('*') || this.isOp('/')) {
        const op = this.isOp('*') ? '*' : '/'
        this.pos++
        factors.push({ op, node: this.unary() })
      } else if (this.startsImplicitFactor()) {
        factors.push({ op: '*', node: this.power() })
      } else {
        break
      }
    }
    return factors.length === 1 ? factors[0].node : { type: 'product', factors }
  }

  private unary(): Node {
    if (this.isOp('-')) {
      this.pos++
      return { type: 'neg', node: this.unary() }
    }
    if (this.isOp('+')) {
      this.pos++
      return this.unary()
    }
    return this.power()
  }

  private power(): Node {
    const base = this.primary()
    if (this.isOp('^')) {
      this.pos++
      // Right-associative, and allows a signed exponent: 2^-3.
      return { type: 'pow', base, exponent: this.unary() }
    }
    return base
  }

  private primary(): Node {
    const token = this.peek()
    if (!token) throw new ParseError('Expression ends too early')
    this.pos++
    switch (token.kind) {
      case 'num':
        return { type: 'num', value: token.value }
      case 'var':
        return { type: 'var', name: token.name }
      case 'sqrt':
        return { type: 'sqrt', node: this.power() }
      case 'lparen': {
        const inner = this.sum()
        if (this.peek()?.kind !== 'rparen') throw new ParseError('Missing closing parenthesis')
        this.pos++
        return inner
      }
      default:
        throw new ParseError('Unexpected symbol')
    }
  }
}

export function parseExpression(input: string): Node {
  return new Parser(tokenize(input)).parse()
}

export function evaluate(node: Node, vars: Record<string, number> = {}): number {
  switch (node.type) {
    case 'num':
      return node.value
    case 'var': {
      const value = vars[node.name]
      return value === undefined ? Number.NaN : value
    }
    case 'sum':
      return node.terms.reduce((total, term) => total + term.sign * evaluate(term.node, vars), 0)
    case 'product':
      return node.factors.reduce((total, factor) => {
        const value = evaluate(factor.node, vars)
        return factor.op === '*' ? total * value : total / value
      }, 1)
    case 'pow':
      return evaluate(node.base, vars) ** evaluate(node.exponent, vars)
    case 'neg':
      return -evaluate(node.node, vars)
    case 'sqrt':
      return Math.sqrt(evaluate(node.node, vars))
  }
}

export function variablesOf(node: Node, into: Set<string> = new Set()): Set<string> {
  switch (node.type) {
    case 'var':
      into.add(node.name)
      break
    case 'sum':
      node.terms.forEach((term) => variablesOf(term.node, into))
      break
    case 'product':
      node.factors.forEach((factor) => variablesOf(factor.node, into))
      break
    case 'pow':
      variablesOf(node.base, into)
      variablesOf(node.exponent, into)
      break
    case 'neg':
    case 'sqrt':
      variablesOf(node.node, into)
      break
    case 'num':
      break
  }
  return into
}

/** Counts every variable occurrence, e.g. "4x + 3 - 2x" → 2. */
export function variableOccurrences(node: Node): number {
  switch (node.type) {
    case 'var':
      return 1
    case 'num':
      return 0
    case 'sum':
      return node.terms.reduce((n, term) => n + variableOccurrences(term.node), 0)
    case 'product':
      return node.factors.reduce((n, factor) => n + variableOccurrences(factor.node), 0)
    case 'pow':
      return variableOccurrences(node.base) + variableOccurrences(node.exponent)
    case 'neg':
    case 'sqrt':
      return variableOccurrences(node.node)
  }
}

function unwrapNeg(node: Node): Node {
  return node.type === 'neg' ? unwrapNeg(node.node) : node
}

/** Number of top-level added/subtracted terms. */
export function termCount(node: Node): number {
  const inner = unwrapNeg(node)
  return inner.type === 'sum' ? inner.terms.length : 1
}

function isSum(node: Node): boolean {
  return unwrapNeg(node).type === 'sum'
}

/** True when a sum is multiplied, divided, raised to a power or negated: (x+1)(x-1), 2(x+3), -(x+1). */
export function hasUnexpandedGroup(node: Node): boolean {
  switch (node.type) {
    case 'num':
    case 'var':
      return false
    case 'sum':
      return node.terms.some((term) => (term.node.type === 'neg' && isSum(term.node)) || hasUnexpandedGroup(term.node))
    case 'product':
      return node.factors.some((factor) => isSum(factor.node) || hasUnexpandedGroup(factor.node))
    case 'pow':
      return isSum(node.base) || hasUnexpandedGroup(node.base)
    case 'neg':
      return isSum(node.node) || hasUnexpandedGroup(node.node)
    case 'sqrt':
      return hasUnexpandedGroup(node.node)
  }
}

/** True for a product (or power) that contains a grouped sum: 3x(2x+3), (x-7)(x+7), (x+3)^2. */
export function isFactoredForm(node: Node): boolean {
  const inner = unwrapNeg(node)
  if (inner.type === 'pow') return isSum(inner.base)
  if (inner.type !== 'product') return false
  return inner.factors.some(
    (factor) => factor.op === '*' && (isSum(factor.node) || (factor.node.type === 'pow' && isSum(factor.node.base))),
  )
}
