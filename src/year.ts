import { filmData, type Movie } from "./data.ts"
import { slugify } from "./utils.ts"

export type Film = {
    id: number
    title: string
    poster: string | null
    noms: number
    wins: number
}

export type Category = {
    id: string
    name: string
    filmIds: number[]
    winners: number[]
    /** Films nominated twice in this category. */
    doubles: number[]
    credits: Record<number, string>
    winnerCredit?: string
}

export type Year = {
    year: string
    films: Film[]
    categories: Category[]
    /** Every category a film is up for, wins first. */
    categoriesOf: Map<number, Category[]>
    totalNominations: number
    hasWinners: boolean
}

// "Music (Original Song)*" and "Original Song*" both read as "Original Song".
const displayName = (name: string) =>
    name.replace(/\*$/, "").replace(/^(Music|Writing) \((.*)\)$/, "$2")

// Only categories where a name helps you recognize the nomination.
const CREDITED =
    /^(Act|Directing|International|Best (Dir|Act|Sup)|Original Song|Music \(Original Song\))/

const creditFor = (movie: Movie, award: string) => {
    const credit = movie[award as keyof Movie]
    if (!CREDITED.test(award) || typeof credit !== "string") return undefined
    return award.includes("Original Song") ? credit.split(" - ")[0] : credit
}

const buildYear = (year: string): Year => {
    const { movies, awards, totalNominations } = filmData[year]

    const categories = awards.map((award): Category => {
        const filmIds = [...new Set(award.nominees)]
        const credits: Record<number, string> = {}
        filmIds.forEach(id => {
            const credit = creditFor(movies[id], award.name)
            if (credit) credits[id] = credit
        })
        return {
            id: `award-${slugify(award.name)}`,
            name: displayName(award.name),
            filmIds,
            winners: [award.winner ?? []].flat(),
            doubles: filmIds.filter(
                id => award.nominees.filter(n => n === id).length > 1,
            ),
            credits,
            winnerCredit: award.winnerCredit,
        }
    })

    const categoriesOf = new Map(
        movies.map(({ id }) => {
            const upFor = categories.filter(c => c.filmIds.includes(id))
            const won = upFor.filter(c => c.winners.includes(id))
            return [id, [...won, ...upFor.filter(c => !won.includes(c))]]
        }),
    )

    const films = movies.map(({ id, title, poster }): Film => {
        const upFor = categoriesOf.get(id) ?? []
        return {
            id,
            title,
            poster,
            noms: countNominations(upFor, id),
            wins: upFor.filter(c => c.winners.includes(id)).length,
        }
    })

    return {
        year,
        films,
        categories,
        categoriesOf,
        totalNominations,
        hasWinners: categories.some(c => c.winners.length > 0),
    }
}

const countNominations = (categories: Category[], filmId: number) =>
    categories.reduce(
        (total, c) => total + (c.doubles.includes(filmId) ? 2 : 1),
        0,
    )

const years = new Map<string, Year>()

export const getYear = (year: string): Year => {
    const known = years.get(year)
    if (known) return known
    const built = buildYear(year)
    years.set(year, built)
    return built
}

export type Progress = {
    seen: number
    nominationsSeen: number
    winningFilms: number
    winningFilmsSeen: number
    awardsGiven: number
    /** Awards where you've seen every winner. */
    awardsSeen: number
}

export const getProgress = (year: Year, watched: Set<number>): Progress => {
    const seen = year.films.filter(film => watched.has(film.id))
    const given = year.categories.filter(c => c.winners.length > 0)
    return {
        seen: seen.length,
        nominationsSeen: seen.reduce((total, film) => total + film.noms, 0),
        winningFilms: year.films.filter(film => film.wins > 0).length,
        winningFilmsSeen: seen.filter(film => film.wins > 0).length,
        awardsGiven: given.length,
        awardsSeen: given.filter(c => c.winners.every(id => watched.has(id)))
            .length,
    }
}

/** Nominations in a category that belong to films you have or haven't seen. */
export const countIn = (category: Category, include: (id: number) => boolean) =>
    category.filmIds.reduce(
        (total, id) =>
            include(id)
                ? total + (category.doubles.includes(id) ? 2 : 1)
                : total,
        0,
    )
