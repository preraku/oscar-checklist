import type { Film } from "./year.ts"

export type FilmSort = "nominations" | "wins" | "title" | "unwatched"

export type FilmGroup = {
    id: string
    name: string
    films: Film[]
    /** Two columns of boxes rather than one. */
    wide: boolean
}

const MOST_PER_GROUP = 10
const FEWEST_PER_GROUP = 4

const sortTitle = (film: Film) => film.title.replace(/^(The|A) /, "")
const byTitle = (a: Film, b: Film) => sortTitle(a).localeCompare(sortTitle(b))
const byNominations = (a: Film, b: Film) => b.noms - a.noms || a.id - b.id
const byWins = (a: Film, b: Film) => b.wins - a.wins || byNominations(a, b)

/** An alphabetical list cut into short piles that fill the last row. */
const alphabetical = (name: string, films: Film[], columnsUsed: number) => {
    const sorted = [...films].sort(byTitle)
    const fewest = Math.ceil(sorted.length / MOST_PER_GROUP)
    const filled = fewest + ((3 - ((columnsUsed + fewest) % 3)) % 3)
    const parts = sorted.length / filled >= FEWEST_PER_GROUP ? filled : fewest
    const size = Math.ceil(sorted.length / parts)
    const letter = (film: Film) => sortTitle(film)[0].toUpperCase()

    return Array.from({ length: parts }, (_, i): FilmGroup => {
        const part = sorted.slice(i * size, (i + 1) * size)
        const first = letter(part[0])
        const last = letter(part[part.length - 1])
        const range = first === last ? first : `${first} to ${last}`
        const parted = name ? `${name}, ${range}` : range
        return {
            id: `films-${name ? "one" : "az"}-${i}`,
            name: parts > 1 ? parted : name || "Every film",
            films: part,
            wide: false,
        }
    })
}

export const groupFilms = (
    films: Film[],
    sort: FilmSort,
    watched: Set<number>,
): FilmGroup[] => {
    const group = (id: string, name: string, list: Film[]): FilmGroup => ({
        id: `films-${id}`,
        name,
        films: list,
        wide: list.length > 3,
    })
    const filled = (groups: FilmGroup[]) =>
        groups.filter(({ films }) => films.length > 0)
    // The "Biggest films you haven't seen" panel takes the column after the
    // first group.
    const columns = (groups: FilmGroup[]) =>
        1 + groups.reduce((sum, g) => sum + (g.wide ? 2 : 1), 0)

    if (sort === "title") return films.length ? alphabetical("", films, 1) : []

    if (sort === "wins") {
        const sorted = [...films].sort(byWins)
        return filled([
            group(
                "won",
                "Won an Oscar",
                sorted.filter(f => f.wins > 0),
            ),
            group(
                "lost",
                "No wins",
                sorted.filter(f => f.wins === 0),
            ),
        ])
    }

    if (sort === "unwatched") {
        const sorted = [...films].sort(byNominations)
        return filled([
            group(
                "unseen",
                "Not seen yet",
                sorted.filter(f => !watched.has(f.id)),
            ),
            group(
                "seen",
                "Seen",
                sorted.filter(f => watched.has(f.id)),
            ),
        ])
    }

    const sorted = [...films].sort(byNominations)
    const big = filled([
        group(
            "many",
            "Five or more nominations",
            sorted.filter(f => f.noms >= 5),
        ),
        group(
            "some",
            "Two to four nominations",
            sorted.filter(f => f.noms > 1 && f.noms < 5),
        ),
    ])
    const single = sorted.filter(f => f.noms === 1)
    return single.length
        ? [...big, ...alphabetical("One nomination", single, columns(big))]
        : big
}

/** Roughly how tall a film is with its list of categories, in pixels. */
const heightOf = ({ noms, wins }: Film) =>
    67 + noms * 2.8 + (noms > 1 ? 29 + noms * 11 + (wins ? 14 : 0) : 0)

/** Cut a list into two piles of about the same height, keeping its order. */
export const splitPile = (films: Film[]): [Film[], Film[]] => {
    const total = films.reduce((sum, film) => sum + heightOf(film), 0)
    let left = 0
    let cut = 0
    while (cut < films.length && left + heightOf(films[cut]) / 2 < total / 2) {
        left += heightOf(films[cut])
        cut += 1
    }
    return [films.slice(0, cut), films.slice(cut)]
}

/**
 * How many columns each block takes, widening the last block in a row so the
 * page never has a hole in it.
 */
export const fillRows = (wanted: number[], columns: number) => {
    const spans: number[] = []
    let used = 0
    for (const want of wanted) {
        const span = Math.min(want, columns)
        if (used + span > columns) {
            spans[spans.length - 1] += columns - used
            used = 0
        }
        spans.push(span)
        used = (used + span) % columns
    }
    if (used) spans[spans.length - 1] += columns - used
    return spans
}
