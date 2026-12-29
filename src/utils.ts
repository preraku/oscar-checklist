export const slugify = (value: string) => {
    return value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")
}

export const plural = (count: number, word: string) =>
    `${count} ${word}${count === 1 ? "" : "s"}`

export const getAwardFromUrl = () => {
    if (typeof window === "undefined") return ""
    const params = new URLSearchParams(window.location.search)
    return params.get("award") ?? ""
}

export const setAwardInUrl = (id: string) => {
    const url = new URL(window.location.href)
    url.searchParams.set("award", id)
    window.history.replaceState(null, "", url.toString())
}

/** A link that opens the checklist at one category. */
export const awardHref = (id: string, year: string) =>
    `?award=${id}#/years/${year}`

export const prefersReducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
