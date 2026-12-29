/*
 * A link can open the checklist at one category: ?award=award-sound#/years/2026
 * It's followed once, as the page loads. Going to another year or page drops it
 * from the address, so it can't pull you back to that category later.
 */
const readAward = () =>
    new URLSearchParams(window.location.search).get("award") ?? ""

const writeAward = (id: string) => {
    const url = new URL(window.location.href)
    if (id) url.searchParams.set("award", id)
    else url.searchParams.delete("award")
    window.history.replaceState(window.history.state, "", url)
}

let linked = readAward()

window.addEventListener("hashchange", () => {
    linked = ""
    if (readAward()) writeAward("")
})

/** The category the page was opened at, the first time this is asked. */
export const takeLinkedAward = () => {
    const id = linked
    linked = ""
    return id
}

/** Keeps the address pointing at the category last jumped to. */
export const setAwardInUrl = writeAward

/** A link that opens the checklist at one category. */
export const awardHref = (id: string, year: string) =>
    `?award=${id}#/years/${year}`
