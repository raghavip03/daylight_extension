import type { CodeReviewRequest, CodingExercise, CodingSession } from '../../types'

/** The server's limit on an answer (server/app/coding.py). Inputs use it as maxLength. */
export const MAX_ANSWER_LENGTH = 4000

/** Builds the review request for the latest turn of `session`. Pure. */
export function buildReviewRequest(exercise: CodingExercise, session: CodingSession): CodeReviewRequest {
  const turns = session.turns
  const latest = turns[turns.length - 1]
  const history = turns.slice(0, -1).flatMap((turn) =>
    turn.review ? [{ answer: turn.answer, feedback: turn.review.feedback, followUp: turn.review.followUp }] : [],
  )
  return {
    exercise: {
      title: exercise.title,
      chapter: exercise.chapter,
      topic: exercise.topic,
      kind: exercise.kind,
      prompt: exercise.prompt,
      ...(exercise.code ? { code: exercise.code } : {}),
      ...(exercise.options ? { options: exercise.options } : {}),
      referenceAnswer: exercise.answer,
      explanation: exercise.explanation,
    },
    history,
    answer: latest.answer.slice(0, MAX_ANSWER_LENGTH),
    localCheck: session.localCheck,
  }
}
