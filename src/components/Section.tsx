import type { CSSProperties, ReactNode } from "react"
import { roomColor } from "../look.ts"

export type SectionProps = {
    id: string
    name: string
    /** Decides the wall color, and stays put when a filter is on. */
    index: number
    seen: number
    total: number
    /** Columns taken in the three and two column layouts. */
    spans: [number, number]
    justFinished: boolean
    piles: ReactNode[]
}

const Section = ({
    id,
    name,
    index,
    seen,
    total,
    spans,
    justFinished,
    piles,
}: SectionProps) => {
    const finished = seen === total
    return (
        <section
            id={id}
            className={`bay ${finished ? "full" : ""} ${finished && justFinished ? "wave" : ""} ${piles.length > 1 ? "two" : ""}`}
            style={
                {
                    "--room": roomColor(index),
                    "--s3": spans[0],
                    "--s2": spans[1],
                } as CSSProperties
            }
        >
            <div className="hd">
                <h2>{name}</h2>
                <span className="count">
                    {finished ? "All seen" : `${seen} of ${total}`}
                </span>
            </div>
            <div className="piles">
                {piles.map((pile, i) => (
                    <ul key={i}>{pile}</ul>
                ))}
            </div>
        </section>
    )
}

export default Section
