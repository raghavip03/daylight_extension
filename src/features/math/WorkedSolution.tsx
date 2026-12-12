import type { MathLesson } from '../../types'
import MathText from './MathText'
import Tex from './Tex'

export default function WorkedSolution({ lesson }: { lesson: MathLesson }) {
  return (
    <div className="text-sm">
      <p>
        <MathText>{lesson.explanation}</MathText>
      </p>
      {lesson.solutionSteps.length > 0 && (
        <ol className="mt-2 flex flex-col gap-1.5 text-ink">
          {lesson.solutionSteps.map((step, index) => (
            <li key={index} className="flex items-baseline gap-2">
              <span className="w-4 shrink-0 text-xs opacity-70">{index + 1}.</span>
              {/* \displaystyle keeps fractions full size while staying inline. */}
              <Tex>{`\\displaystyle ${step}`}</Tex>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
