import type { FilmsByYear } from "./api.ts"
import { filmData } from "./data.ts"

const KEY = "unsavedMovies"

/**
 * Films you ticked before signing in that your account doesn't have yet. Kept
 * in the browser, so a save that fails is tried again on the next visit.
 */
export const readUnsaved = (): FilmsByYear => {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) || "{}")
        const films: FilmsByYear = {}
        for (const year in filmData) {
            const ids: unknown = saved[year]
            if (!Array.isArray(ids)) continue
            // The server turns down the lot if one isn't a film.
            const known = filmData[year].movies
                .map(({ id }) => id)
                .filter(id => ids.includes(id))
            if (known.length > 0) films[year] = known
        }
        return films
    } catch {
        return {}
    }
}

export const writeUnsaved = (films: FilmsByYear) =>
    localStorage.setItem(KEY, JSON.stringify(films))

export const clearUnsaved = () => localStorage.removeItem(KEY)
