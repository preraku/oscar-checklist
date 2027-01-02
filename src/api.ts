import { API_URL } from "./constants.ts"
import { clearUnsaved, readUnsaved } from "./unsavedFilms.ts"

/** Film ids by year. */
export type FilmsByYear = Record<string, number[]>

const callApi = (
    method: string,
    path: string,
    body?: unknown,
    token = localStorage.getItem("token"),
) =>
    fetch(`${API_URL}/api/v1/${path}`, {
        method,
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        // Lets a save finish if you close the page.
        keepalive: path === "movies",
    })

const wait = (ms: number) => new Promise(done => setTimeout(done, ms))

// The account can only be written to about once a second.
const REST_MS = 1100
let lastWrite: Promise<unknown> = Promise.resolve()

/**
 * Writes to the account in turn, with a rest after each. Another tab or device
 * may have just written too, so a refused one gets a second try.
 */
const write = (send: () => Promise<Response>) => {
    const sendTwice = async () => {
        const response = await send()
        if (response.status < 500) return response
        await wait(REST_MS)
        return send()
    }
    const result = lastWrite.then(sendTwice)
    lastWrite = result.catch(() => {}).then(() => wait(REST_MS))
    return result
}

type List = { year: string; movies: number[]; token: string }

/** Lists the account doesn't have yet. Ticking more films updates them. */
const unsent = new Map<string, List>()
const keyFor = (year: string, token: string | null) => `${year} ${token}`

const sendList = ({ year, movies, token }: List) =>
    callApi("POST", "movies", { movies, year }, token)

// Leaving the page may be the last chance. If not, they still go out in turn.
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden")
        unsent.forEach(list => sendList(list).catch(() => {}))
})

/**
 * The account's list for a year, with any changes still on their way to it.
 * Throws if it can't be reached.
 */
export const fetchWatchedMovies = async (
    year: string,
): Promise<Set<number>> => {
    const list = unsent.get(keyFor(year, localStorage.getItem("token")))
    if (list) return new Set(list.movies)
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

let saving: Promise<void> | null = null

/** Adds the films you ticked before signing in to your account. */
const saveUnsaved = () => {
    const save = async () => {
        const films = readUnsaved()
        if (Object.keys(films).length === 0) return
        const token = localStorage.getItem("token")
        try {
            await editMovies({ add: films })
            if (localStorage.getItem("token") === token) clearUnsaved()
        } catch (error) {
            console.error("Error adding films to the account:", error)
        }
    }
    saving ??= save().finally(() => (saving = null))
    return saving
}

export const loadWatchedMovies = async (year: string): Promise<Set<number>> => {
    if (!localStorage.getItem("token")) {
        const localMovies = localStorage.getItem(`watchedMovies-${year}`)
        if (!localMovies) return new Set()
        const watchedMovies = new Set(JSON.parse(localMovies) as number[])
        return watchedMovies
    }

    const unsaved = readUnsaved()[year] ?? []
    await saveUnsaved()
    try {
        const watched = await fetchWatchedMovies(year)
        unsaved.forEach(id => watched.add(id))
        return watched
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

const queueList = async (list: List) => {
    const key = keyFor(list.year, list.token)
    const isQueued = unsent.has(key)
    unsent.set(key, list)
    if (isQueued) return

    let sent: List | undefined
    try {
        await write(() => {
            sent = unsent.get(key)!
            return sendList(sent)
        })
    } catch (error) {
        console.error("Error syncing movies:", error)
    }
    const latest = unsent.get(key)!
    unsent.delete(key)
    // You ticked something while that was being sent.
    if (latest !== sent) queueList(latest)
}

/** Saves a year's list. Several in quick succession go out as one. */
export const pushMoviesToBackend = (movies: number[], year: string) => {
    const token = localStorage.getItem("token")
    if (token) queueList({ year, movies, token })
}

/** Adds and removes films in any number of years. Throws if it can't. */
export const editMovies = async (edit: {
    add?: FilmsByYear
    remove?: FilmsByYear
}) => {
    const token = localStorage.getItem("token")
    const response = await write(() => callApi("PATCH", "movies", edit, token))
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
