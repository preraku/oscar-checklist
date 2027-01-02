import { useCallback, useEffect, useRef, useState } from "react"
import {
    checkLetterboxd,
    editMovies,
    fetchLetterboxdName,
    fetchWatchedMovies,
    saveLetterboxdName,
    type FilmsByYear,
} from "./api.ts"
import { availableYears, filmData } from "./data.ts"
import { readSavedMovies, saveLocally } from "./useWatched.ts"

/** What a pull did, for the message at the end. */
export type Pulled = {
    from: string
    added: FilmsByYear
    /** Letterboxd refused before every film was checked. */
    stopped: boolean
    /** Our own server let us down, either part way or when saving. */
    failed: false | "checking" | "saving"
}

type Options = {
    year: string
    watched: Set<number>
    /** Ticks or unticks films on the page without saving them to the account. */
    show: (ids: number[], on: boolean) => void
    /** Called as each film on the page is ticked. */
    onTick: (id: number) => void
    onDone: (result: Pulled) => void
}

const NAME_KEY = "letterboxd"
const FILMS_PER_CHECK = 40 // The most the server takes at once
const REST_MS = 60_000

// The films are ticked one by one, but never take long about it.
const TICK_MS = 140
const ALL_TICKS_MS = 900

const wait = (ms: number) => new Promise(done => setTimeout(done, ms))

/** Ticks the films you've logged on Letterboxd, in every year. */
export const useLetterboxd = (options: Options) => {
    // A pull outlives the render it started in, so it reads these as they are now.
    const now = useRef(options)
    useEffect(() => {
        now.current = options
    })

    const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? "")
    /**
     * The account has never pulled, as far as the server knows. Kept as an empty
     * name, so the button for it is there from the start on the next visit.
     */
    const [isNew, setIsNew] = useState(
        () => localStorage.getItem(NAME_KEY) === "",
    )
    const [isPulling, setIsPulling] = useState(false)
    const [restingName, setRestingName] = useState("")
    const [error, setError] = useState("")
    const isBusy = useRef(false)
    const restTimer = useRef<number>()
    useEffect(() => () => clearTimeout(restTimer.current), [])

    // Films you've ticked or unticked yourself during a pull, which it leaves be.
    const touched = useRef(new Set<string>())
    const touch = useCallback((year: string, ids: number[]) => {
        ids.forEach(id => touched.current.add(`${year}/${id}`))
    }, [])

    const remember = (next: string) => {
        localStorage.setItem(NAME_KEY, next)
        setName(next)
        setIsNew(false)
    }

    /** Gets the name saved on your account, if this browser doesn't have it. */
    const loadName = useCallback(async () => {
        if (localStorage.getItem(NAME_KEY)) return
        const token = localStorage.getItem("token")
        const saved = await fetchLetterboxdName()
        // You may have signed out or pulled in the meantime.
        if (localStorage.getItem("token") !== token) return
        if (saved === null || localStorage.getItem(NAME_KEY)) return
        if (saved) return remember(saved)
        localStorage.setItem(NAME_KEY, "")
        setIsNew(true)
    }, [])

    const mark = (year: string, ids: number[], on: boolean) => {
        if (year === now.current.year) {
            now.current.show(ids, on)
            return
        }
        const films = readSavedMovies(year)
        ids.forEach(id => (on ? films.add(id) : films.delete(id)))
        saveLocally(films, year)
    }

    const run = async (from: string) => {
        const token = localStorage.getItem("token")
        const isSignedOut = () => localStorage.getItem("token") !== token
        const first = now.current.year
        const added: FilmsByYear = {}
        let stopped = false
        let failed: Pulled["failed"] = false
        let ticking = Promise.resolve()

        const tick = async (year: string, ids: number[]) => {
            const pause = Math.min(TICK_MS, ALL_TICKS_MS / ids.length)
            for (const id of ids) {
                if (isSignedOut()) return
                if (touched.current.has(`${year}/${id}`)) continue
                mark(year, [id], true)
                added[year] = [...(added[year] ?? []), id]
                if (year !== now.current.year) continue
                now.current.onTick(id)
                await wait(pause)
            }
        }

        try {
            // The year on screen first, then the others, newest to oldest.
            const others = availableYears.filter(year => year !== first)
            for (const year of [first, ...others]) {
                // Ask the account even about the year on screen. Undo must never
                // take away a film that it had and this page didn't.
                const seen = await fetchWatchedMovies(year)
                if (year === now.current.year)
                    now.current.watched.forEach(id => seen.add(id))
                const ids = filmData[year].movies
                    .map(({ id }) => id)
                    .filter(id => !seen.has(id))
                for (
                    let i = 0;
                    i < ids.length && !stopped;
                    i += FILMS_PER_CHECK
                ) {
                    const result = await checkLetterboxd(
                        from,
                        year,
                        ids.slice(i, i + FILMS_PER_CHECK),
                    )
                    if (isSignedOut()) return failed
                    stopped = result.stopped
                    ticking = ticking.then(() => tick(year, result.logged))
                }
                if (stopped) break
            }
        } catch (error) {
            console.error("Error pulling from Letterboxd:", error)
            failed = "checking"
        }

        await ticking
        if (isSignedOut()) return failed
        // You may have unticked some of them since.
        for (const year in added)
            added[year] = added[year].filter(
                id => !touched.current.has(`${year}/${id}`),
            )
        if (Object.values(added).some(ids => ids.length > 0)) {
            try {
                await editMovies({ add: added })
            } catch (error) {
                console.error("Error saving films from Letterboxd:", error)
                failed = "saving"
            }
            if (isSignedOut()) return failed
            if (failed === "saving") {
                // Ticks that aren't on the account would be gone next time.
                for (const year in added) {
                    mark(year, added[year], false)
                    delete added[year]
                }
            }
            // If you changed year meanwhile, its list may have loaded too early
            // to have these.
            const { year } = now.current
            if (added[year]) now.current.show(added[year], true)
        }
        now.current.onDone({ from, added, stopped, failed })
        return failed
    }

    /**
     * Starts a pull. Resolves as soon as Letterboxd knows the name, or to false
     * with an error to show if it doesn't.
     */
    const pull = async (input: string): Promise<boolean> => {
        if (isBusy.current) return false
        isBusy.current = true
        setIsPulling(true)
        setError("")
        const finish = () => {
            isBusy.current = false
            setIsPulling(false)
        }

        const token = localStorage.getItem("token")
        const result = await saveLetterboxdName(input)
        if (localStorage.getItem("token") !== token) {
            finish()
            return false
        }
        if (!result.ok) {
            setError(result.message)
            finish()
            return false
        }

        const from = result.username
        remember(from)
        touched.current.clear()
        run(from).then(failed => {
            finish()
            // No need to wait if it wasn't Letterboxd that gave up.
            if (failed || localStorage.getItem("token") !== token) return
            setRestingName(from)
            clearTimeout(restTimer.current)
            restTimer.current = window.setTimeout(
                () => setRestingName(""),
                REST_MS,
            )
        })
        return true
    }

    /** Unticks only the films a pull added. */
    const undo = async (added: FilmsByYear) => {
        for (const year in added) mark(year, added[year], false)
        try {
            await editMovies({ remove: added })
        } catch (error) {
            console.error("Error undoing a pull from Letterboxd:", error)
        }
    }

    const forget = useCallback(() => {
        localStorage.removeItem(NAME_KEY)
        setName("")
        setIsNew(false)
        setError("")
        setRestingName("")
    }, [])

    return {
        name,
        isNew,
        isPulling,
        restingName,
        error,
        clearError: () => setError(""),
        loadName,
        pull,
        undo,
        touch,
        forget,
    }
}
