import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from "react"
import { loadWatchedMovies, pushMoviesToBackend } from "./api.ts"
import { availableYears } from "./data.ts"
import { clearUnsaved, readUnsaved, writeUnsaved } from "./unsavedFilms.ts"

type Edit = (watched: Set<number>) => Set<number>

const storageKey = (year: string) => `watchedMovies-${year}`

export const readSavedMovies = (year: string): Set<number> => {
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey(year)) || "[]")
        return new Set(Array.isArray(saved) ? (saved as number[]) : [])
    } catch {
        return new Set()
    }
}

export const saveLocally = (watched: Set<number>, year: string) =>
    localStorage.setItem(storageKey(year), JSON.stringify([...watched]))

const readEveryYear = () =>
    Object.fromEntries(
        availableYears.map(year => [year, [...readSavedMovies(year)]]),
    )

/** Forgets that a film still needs saving once you've unticked it. */
const dropUnsaved = (year: string, watched: Set<number>) => {
    const unsaved = readUnsaved()
    if (!unsaved[year]) return
    const left = unsaved[year].filter(id => watched.has(id))
    writeUnsaved({ ...unsaved, [year]: left })
}

/** The films seen for a year, kept in this browser and in your account. */
export const useWatched = (year: string) => {
    const [state, setState] = useState(() => ({
        year,
        watched: readSavedMovies(year),
    }))
    // Switching year shows that year's films straight away, never the last one's.
    let { watched } = state
    if (state.year !== year) {
        watched = readSavedMovies(year)
        setState({ year, watched })
    }

    const latest = useRef(watched)
    useLayoutEffect(() => {
        latest.current = watched
    }, [watched])

    // Changes made while the account's list is still loading. They're applied
    // on top of it, so an early tap can't overwrite the saved list.
    const early = useRef<Edit[] | null>(null)

    const load = useCallback(async () => {
        const edits: Edit[] = []
        early.current = edits
        const loaded = await loadWatchedMovies(year)
        const next = edits.reduce((set, edit) => edit(set), loaded)
        if (edits.length > 0) pushMoviesToBackend([...next], year)
        if (early.current !== edits) return
        early.current = null
        latest.current = next
        setState({ year, watched: next })
        // So the next visit starts from this, and not from an older list.
        saveLocally(next, year)
    }, [year])

    useEffect(() => {
        load()
        return () => {
            early.current = null
        }
    }, [load])

    const change = useCallback(
        (edit: Edit, push = true) => {
            const next = edit(latest.current)
            latest.current = next
            setState({ year, watched: next })
            saveLocally(next, year)
            dropUnsaved(year, next)
            if (early.current) early.current.push(edit)
            else if (push) pushMoviesToBackend([...next], year)
            return next
        },
        [year],
    )

    /** Marks or unmarks a film and returns the new list. */
    const toggle = useCallback(
        (id: number) => {
            const on = !latest.current.has(id)
            return change(set => {
                const next = new Set(set)
                if (on) next.add(id)
                else next.delete(id)
                return next
            })
        },
        [change],
    )

    const replace = useCallback(
        (ids: number[]) => change(() => new Set(ids)),
        [change],
    )

    /** Marks or unmarks films here. Saving them to the account is up to you. */
    const show = useCallback(
        (ids: number[], on: boolean) => {
            change(set => {
                const next = new Set(set)
                ids.forEach(id => (on ? next.add(id) : next.delete(id)))
                return next
            }, false)
        },
        [change],
    )

    /** Adds every year's films to the account you've just signed in to. */
    const join = useCallback(() => {
        writeUnsaved(readEveryYear())
        return load()
    }, [load])

    /**
     * Empties every year's list here and leaves the account's copy alone. Films
     * that never reached the account stay, as this is the only copy.
     */
    const forget = useCallback(() => {
        const unsaved = readUnsaved()
        clearUnsaved()
        availableYears.forEach(each =>
            saveLocally(new Set(unsaved[each]), each),
        )
        const left = new Set(unsaved[year])
        early.current = null
        latest.current = left
        setState({ year, watched: left })
    }, [year])

    return { watched, join, toggle, show, replace, forget }
}
