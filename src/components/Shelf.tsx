import {
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type CSSProperties,
} from "react"
import { flushSync } from "react-dom"
import type { Look } from "../look.ts"
import { packShelf } from "../shelf.ts"
import { plural } from "../utils.ts"
import type { Film, Year } from "../year.ts"
import { Cover, Statuette } from "./Drawings.tsx"

export type ShelfProps = {
    year: Year
    looks: Map<number, Look>
    watched: Set<number>
    showTitles: boolean
    /** The films to show, if not all of them, and what they have in common. */
    only?: { name: string; ids: Set<number> }
    /** Told whether titles would fit at this width. */
    onFit?: (fits: boolean) => void
    onToggle?: (id: number) => void
}

type Tip = { text: string; x: number; y: number }

const PHONE = 680

/** Every film of the year, side by side. More nominations, wider box. */
const Shelf = ({
    year,
    looks,
    watched,
    showTitles,
    only,
    onFit,
    onToggle,
}: ShelfProps) => {
    const wallRef = useRef<HTMLDivElement>(null)
    const [width, setWidth] = useState(0)
    const [tip, setTip] = useState<Tip | null>(null)

    useLayoutEffect(() => {
        const wall = wallRef.current
        if (!wall) return
        const measure = () => setWidth(wall.clientWidth)
        measure()
        // Right away, so a shelf of the wrong width is never on screen. Safari
        // gets here before the styles do, and measures it too narrow at first.
        const observer = new ResizeObserver(() => flushSync(measure))
        observer.observe(wall)
        return () => observer.disconnect()
    }, [])

    const phone = window.innerWidth <= PHONE

    // Shuffled, but the same way every time. When only the start of the shelf
    // can be seen, the films you've marked go there.
    const seenFirst = phone && !onToggle ? watched : null
    const everyFilm = useMemo(() => {
        const place = ({ id }: Film) =>
            ((id * 13) % year.films.length) +
            (seenFirst && !seenFirst.has(id) ? year.films.length : 0)
        return [...year.films].sort((a, b) => place(a) - place(b))
    }, [year, seenFirst])
    const films = useMemo(
        () => everyFilm.filter(film => !only || only.ids.has(film.id)),
        [everyFilm, only],
    )
    const { rows, tall, titlesFit } = useMemo(
        () =>
            packShelf(
                everyFilm.map(film => film.noms),
                films.map(film => film.noms),
                width,
                { phone, showTitles },
            ),
        [everyFilm, films, width, phone, showTitles],
    )

    // Before anything is drawn, as it adds a button to the header.
    useLayoutEffect(() => onFit?.(titlesFit), [onFit, titlesFit])

    // The short boxes are too small to press with a finger, so there the shelf
    // is a picture of your year. Everything on it is also in the list below.
    const still =
        !onToggle || (!tall && !window.matchMedia("(hover:hover)").matches)
    useLayoutEffect(() => {
        wallRef.current?.toggleAttribute("inert", still)
    }, [still])

    // A new year or filter starts from the beginning of a swiped shelf.
    const onlyName = only?.name
    useEffect(() => {
        if (wallRef.current) wallRef.current.scrollLeft = 0
    }, [year, onlyName])

    useEffect(() => {
        if (!tip) return
        const hide = () => setTip(null)
        window.addEventListener("scroll", hide, { passive: true })
        return () => window.removeEventListener("scroll", hide)
    }, [tip])

    const label = (element: HTMLElement, id: number) => {
        const film = year.films[id]
        const box = element.getBoundingClientRect()
        const wall = wallRef.current?.getBoundingClientRect()
        if (!wall) return
        setTip({
            text:
                `${film.title}, ${plural(film.noms, "nomination")}` +
                (film.wins ? `, ${plural(film.wins, "win")}` : ""),
            x: box.left + box.width / 2 - wall.left,
            y: box.bottom - wall.top + 8,
        })
    }

    return (
        <div className="shelf">
            <div
                ref={wallRef}
                className={`wall ${tall ? "tall" : ""} ${phone ? "swiped" : ""}`}
                role="group"
                aria-label={`${only?.name ?? "Every film"}. Wider means more nominations.`}
                onMouseLeave={() => setTip(null)}
            >
                {rows.map((row, i) => (
                    <div key={i} className="row">
                        {row.map(({ index, width: boxWidth }) => {
                            const film = films[index]
                            const look = looks.get(film.id)
                            if (!look) return null
                            return (
                                <button
                                    key={film.id}
                                    type="button"
                                    className="box spine"
                                    data-spine={film.id}
                                    aria-pressed={watched.has(film.id)}
                                    aria-label={film.title}
                                    style={
                                        {
                                            ...look.vars,
                                            "--wd": `${boxWidth}px`,
                                        } as CSSProperties
                                    }
                                    onClick={() => onToggle?.(film.id)}
                                    onMouseEnter={event =>
                                        label(event.currentTarget, film.id)
                                    }
                                    onFocus={event => {
                                        if (
                                            event.currentTarget.matches(
                                                ":focus-visible",
                                            )
                                        )
                                            label(event.currentTarget, film.id)
                                    }}
                                    onBlur={() => setTip(null)}
                                >
                                    <Cover year={year.year} filmId={film.id} />
                                    {tall && <b>{look.spineTitle}</b>}
                                    {film.wins > 0 && <Statuette />}
                                </button>
                            )
                        })}
                    </div>
                ))}
            </div>
            {tip && !still && !phone && (
                <div
                    className="tip"
                    aria-hidden="true"
                    ref={element => {
                        // Keep the label inside the page at either end.
                        if (!element) return
                        const half = element.offsetWidth / 2
                        const x = Math.max(
                            half + 8,
                            Math.min(tip.x, width - half - 8),
                        )
                        element.style.left = `${x}px`
                    }}
                    style={{ top: tip.y }}
                >
                    {tip.text}
                </div>
            )}
        </div>
    )
}

export default Shelf
