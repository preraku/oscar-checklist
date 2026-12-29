import { useEffect, useMemo, useState } from "react"
import { buildLooks, loadFaces, type Look } from "./look.ts"
import type { Year } from "./year.ts"

// On a slow connection, show the page in a fallback face rather than wait.
const LONGEST_WAIT = 1200

/** Box styles for a year, or null until the typefaces are ready to measure. */
export const useLooks = (year: Year): Map<number, Look> | null => {
    // 0 = waiting, 1 = gave up waiting, 2 = loaded
    const [stage, setStage] = useState(0)

    useEffect(() => {
        const timer = window.setTimeout(
            () => setStage(current => Math.max(current, 1)),
            LONGEST_WAIT,
        )
        loadFaces().then(() => {
            clearTimeout(timer)
            setStage(2)
        })
        return () => clearTimeout(timer)
    }, [])

    return useMemo(() => (stage > 0 ? buildLooks(year) : null), [year, stage])
}
