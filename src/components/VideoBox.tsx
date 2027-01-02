import { memo, useEffect, useState, type CSSProperties } from "react"
import type { Look } from "../look.ts"
import type { Film } from "../year.ts"
import { Cover, Statuette } from "./Drawings.tsx"

export type VideoBoxProps = {
    film: Film
    look: Look
    year: string
    seen: boolean
    /** Position in its pile, used to stagger the boxes a little. */
    index: number
    /** The line under the title. */
    detail?: string
    /** Won this category, so the whole box is gold. */
    gold?: boolean
    /** Statuettes to show on the box, in the By film view. */
    wins?: number
    onToggle: (id: number) => void
}

const VideoBox = ({
    film,
    look,
    year,
    seen,
    index,
    detail,
    gold = false,
    wins = 0,
    onToggle,
}: VideoBoxProps) => {
    // Posters are fetched the first time they're needed, then slide in.
    const [wanted, setWanted] = useState(seen)
    // Films already seen have theirs in place, fetched as they scroll near.
    const [wasSeen] = useState(seen)
    const [failed, setFailed] = useState(false)
    const [ratio, setRatio] = useState<number | null>(null)

    useEffect(() => {
        if (seen) setWanted(true)
    }, [seen])

    // A long "Won …" line wraps, and the box grows to hold it.
    const wraps = !gold && wins > 0 && (detail?.length ?? 0) > 27
    const height = Math.round(
        look.height + (detail ? 17 : 0) + (gold || wraps ? 14 : 0),
    )
    const statuettes = wins > 3 ? wins * 11 + 8 : wins * 16

    return (
        <button
            type="button"
            role="checkbox"
            aria-checked={seen}
            aria-label={detail ? `${film.title}, ${detail}` : film.title}
            data-film={film.id}
            className={`box tape ${gold ? "won" : ""}`}
            style={
                {
                    ...look.vars,
                    "--h": `${height}px`,
                    "--aw": `${Math.max(42, Math.round(height * (ratio ?? 2 / 3)))}px`,
                    "--x": `${(film.id * 7 + index * 5) % 9}px`,
                    "--w0": `${statuettes}px`,
                } as CSSProperties
            }
            onClick={() => onToggle(film.id)}
        >
            <span className="art">
                <Cover year={year} filmId={film.id} />
                {wanted && film.poster && !failed && (
                    <img
                        // Before src, or Safari fetches it right away.
                        loading={wasSeen ? "lazy" : "eager"}
                        src={film.poster}
                        alt=""
                        decoding="async"
                        className={
                            seen && ratio
                                ? "in"
                                : seen && wasSeen
                                  ? "waiting"
                                  : ""
                        }
                        onLoad={event => {
                            const { naturalWidth, naturalHeight } =
                                event.currentTarget
                            setRatio(
                                Math.min(
                                    0.8,
                                    Math.max(
                                        0.6,
                                        naturalWidth / naturalHeight || 2 / 3,
                                    ),
                                ),
                            )
                        }}
                        onError={() => setFailed(true)}
                    />
                )}
            </span>
            <span className="title">
                {film.title}
                {detail && <small>{detail}</small>}
            </span>
            {wins > 0 && (
                <span className={`wins ${wins > 3 ? "lots" : ""}`}>
                    {Array.from({ length: wins }, (_, i) => (
                        <Statuette key={i} />
                    ))}
                </span>
            )}
            <span className="end">
                <span className="dot">
                    <svg viewBox="0 0 14 14" aria-hidden="true">
                        <path
                            d="m2 7.5 3.5 3.5L12 3.5"
                            fill="none"
                            stroke="#fff"
                            strokeWidth="3"
                        />
                    </svg>
                </span>
            </span>
        </button>
    )
}

export default memo(VideoBox)
