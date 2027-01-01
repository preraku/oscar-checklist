import { API_URL } from "./constants.ts"

/** Film ids by year. */
export type FilmsByYear = Record<string, number[]>

const callApi = (method: string, path: string, body?: unknown) =>
    fetch(`${API_URL}/api/v1/${path}`, {
        method,
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
    })

/** The account's list for a year. Throws if it can't be reached. */
export const fetchWatchedMovies = async (
    year: string,
): Promise<Set<number>> => {
    const response = await callApi(
        "GET",
        `movies?${new URLSearchParams({ year })}`,
    )
    if (!response.ok) {
        throw new Error(`Movies request failed: ${response.status}`)
    }
    const movies = await response.json()
    if (!Array.isArray(movies)) {
        throw new Error("Movies response was not an array")
    }
    return new Set(movies)
}

export const loadWatchedMovies = async (year: string): Promise<Set<number>> => {
    if (!localStorage.getItem("token")) {
        const localMovies = localStorage.getItem(`watchedMovies-${year}`)
        if (!localMovies) return new Set()
        const watchedMovies = new Set(JSON.parse(localMovies) as number[])
        return watchedMovies
    }

    try {
        return await fetchWatchedMovies(year)
    } catch (error) {
        console.error("Error loading user movies:", error)
        const localMovies = localStorage.getItem(`watchedMovies-${year}`)
        if (!localMovies) return new Set()
        try {
            return new Set(JSON.parse(localMovies) as number[])
        } catch {
            return new Set()
        }
    }
}

export const pushMoviesToBackend = async (movies: number[], year: string) => {
    if (!localStorage.getItem("token")) return

    try {
        await callApi("POST", "movies", { movies, year })
    } catch (error) {
        console.error("Error syncing movies:", error)
    }
}

/**
 * Adds and removes films in any number of years. Throws if it can't. The
 * account can only be written to about once a second, so if you've just ticked
 * something this may be refused, and is worth a second try.
 */
export const editMovies = async (edit: {
    add?: FilmsByYear
    remove?: FilmsByYear
}) => {
    let response = await callApi("PATCH", "movies", edit)
    if (response.status >= 500) {
        await new Promise(done => setTimeout(done, 1100))
        response = await callApi("PATCH", "movies", edit)
    }
    if (!response.ok) {
        throw new Error(`Saving movies failed: ${response.status}`)
    }
}

/** The Letterboxd name saved on the account, empty if there is none, or null if
 * the server didn’t say. */
export const fetchLetterboxdName = async (): Promise<string | null> => {
    try {
        const response = await callApi("GET", "letterboxd")
        return response.ok ? ((await response.json()).username ?? "") : null
    } catch {
        return null
    }
}

/** Saves a Letterboxd name, once the server has checked that it exists. */
export const saveLetterboxdName = async (
    username: string,
): Promise<{ ok: true; username: string } | { ok: false; message: string }> => {
    try {
        const response = await callApi("PUT", "letterboxd", { username })
        return await response.json()
    } catch {
        return {
            ok: false,
            message:
                "Can’t reach the server. Check your connection and try again.",
        }
    }
}

/** Which of these films a Letterboxd member has logged. */
export const checkLetterboxd = async (
    username: string,
    year: string,
    movies: number[],
): Promise<{ logged: number[]; stopped: boolean }> => {
    const response = await callApi("POST", "letterboxd/check", {
        username,
        year,
        movies,
    })
    if (!response.ok) {
        throw new Error(`Letterboxd check failed: ${response.status}`)
    }
    return await response.json()
}
