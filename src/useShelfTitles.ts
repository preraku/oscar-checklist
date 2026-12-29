import { useState } from "react"
import { availableYears } from "./data.ts"
import { readSavedMovies } from "./useWatched.ts"

const STORAGE_KEY = "oscar-shelf-titles"

// With nothing marked, a shelf of blank boxes doesn't say what it is, so it
// starts open. After that it stays however you last left it.
const startsOpen = () => {
    const choice = localStorage.getItem(STORAGE_KEY)
    if (choice) return choice === "shown"
    return availableYears.every(year => readSavedMovies(year).size === 0)
}

/** Whether the shelf at the top shows its titles. */
export const useShelfTitles = () => {
    const [isShown, setIsShown] = useState(startsOpen)

    const toggle = () => {
        localStorage.setItem(STORAGE_KEY, isShown ? "hidden" : "shown")
        setIsShown(!isShown)
    }

    return [isShown, toggle] as const
}
