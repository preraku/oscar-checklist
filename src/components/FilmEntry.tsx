import { Fragment, type CSSProperties, type MouseEvent } from "react"
import type { Look } from "../look.ts"
import { awardHref } from "../awardLink.ts"
import { plural } from "../utils.ts"
import type { Category, Film } from "../year.ts"
import VideoBox from "./VideoBox.tsx"

export type FilmEntryProps = {
    film: Film
    look: Look
    year: string
    categories: Category[]
    seen: boolean
    index: number
    /** Leave out the list of categories. */
    brief?: boolean
    onToggle: (id: number) => void
    onOpenCategory: (categoryId: string, filmId: number) => void
}

const nbsp = (text: string) => text.replace(" ", "\u00a0")

/** A film on its own rather than in a category, with everything it's up for. */
const FilmEntry = ({
    film,
    look,
    year,
    categories,
    seen,
    index,
    brief = false,
    onToggle,
    onOpenCategory,
}: FilmEntryProps) => {
    const won = categories.filter(c => c.winners.includes(film.id))
    // Nominated twice and won once: it belongs in both lists.
    const others = [
        ...categories.filter(c => !won.includes(c)),
        ...won.filter(c => c.doubles.includes(film.id)),
    ]

    const detail =
        film.noms === 1
            ? `${film.wins ? "Won " : ""}${categories[0].name}`
            : nbsp(plural(film.noms, "nomination")) +
              (film.wins ? `, ${nbsp(plural(film.wins, "win"))}` : "")

    const open = (event: MouseEvent, category: Category) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return
        event.preventDefault()
        onOpenCategory(category.id, film.id)
    }

    const list = (label: string, items: Category[]) =>
        items.length > 0 && (
            <p>
                <b>{label}</b>{" "}
                {items.map((category, i) => (
                    <Fragment key={category.id}>
                        {i > 0 && ", "}
                        <a
                            href={awardHref(category.id, year)}
                            onClick={event => open(event, category)}
                        >
                            {category.name}
                        </a>
                        {!won.includes(category) &&
                            category.doubles.includes(film.id) &&
                            ", twice"}
                    </Fragment>
                ))}
            </p>
        )

    return (
        <li style={{ "--i": index, "--k": look.vars["--k"] } as CSSProperties}>
            <VideoBox
                film={film}
                look={look}
                year={year}
                seen={seen}
                index={index}
                detail={detail}
                wins={film.wins}
                onToggle={onToggle}
            />
            {!brief && film.noms > 1 && (
                <div className="card">
                    {list("Won", won)}
                    {list(won.length ? "Also up for" : "Up for", others)}
                </div>
            )}
        </li>
    )
}

export default FilmEntry
