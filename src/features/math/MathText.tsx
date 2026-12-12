import { Fragment } from 'react'
import Tex from './Tex'

/** Renders text containing inline math between dollar signs: "Solve for $x$." */
export default function MathText({ children }: { children: string }) {
  const parts = children.split(/\$([^$]+)\$/)
  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 1 ? <Tex key={index}>{part}</Tex> : <Fragment key={index}>{part}</Fragment>,
      )}
    </>
  )
}
