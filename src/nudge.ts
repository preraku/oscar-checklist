import { availableYears } from "./data.ts"
import { readSavedMovies } from "./useWatched.ts"

const KEY = "accountNudge"

// By now you have a list worth keeping.
const ENOUGH_FILMS = 5

/**
 * Whether to suggest an account to someone whose list is only in this browser,
 * where clearing data loses it. Says yes once, ever.
 */
export const shouldNudge = () => {
    if (localStorage.getItem("token") || localStorage.getItem(KEY)) return false
    const films = availableYears.reduce(
        (sum, year) => sum + readSavedMovies(year).size,
        0,
    )
    if (films < ENOUGH_FILMS) return false
    localStorage.setItem(KEY, "shown")
    return true
}
