import { useLayoutEffect, useRef, useSyncExternalStore } from "react"
import App from "./App.tsx"
import YearsIndex from "./YearsIndex.tsx"
import { availableYears } from "./data.ts"

const onHashChange = (callback: () => void) => {
    window.addEventListener("hashchange", callback)
    return () => window.removeEventListener("hashchange", callback)
}

/** Picks the page from the part of the address after the #. */
const Pages = () => {
    const hash = useSyncExternalStore(onHashChange, () => window.location.hash)
    const path = hash.replace(/\/$/, "")
    const isIndex = path === "#/years"

    // Going to or from the page with every year starts at the top.
    const wasIndex = useRef(isIndex)
    useLayoutEffect(() => {
        if (wasIndex.current !== isIndex) window.scrollTo(0, 0)
        wasIndex.current = isIndex
    }, [isIndex])

    if (isIndex) return <YearsIndex />

    // Any other address shows the newest year.
    const year = availableYears.find(year => path === `#/years/${year}`)
    return <App year={year ?? availableYears[0]} />
}

export default Pages
