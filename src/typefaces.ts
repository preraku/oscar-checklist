import { FACES } from "./look.ts"

// On a slow connection, show text in a fallback face rather than wait.
const LONGEST_WAIT = 2500

/** Safari can run this before the stylesheets that name the typefaces. */
const stylesheetsLoaded = () =>
    Promise.all(
        Array.from(
            document.querySelectorAll<HTMLLinkElement>(
                'link[rel="stylesheet"]',
            ),
            link =>
                link.sheet ??
                new Promise(resolve => {
                    link.addEventListener("load", resolve)
                    link.addEventListener("error", resolve)
                }),
        ),
    )

/** Marks the page once these have loaded, which fades in the text in them. */
const mark = (name: string, fonts: string[]) => {
    const ready = () => document.documentElement.classList.add(name)
    // On its own timer, so nothing that goes wrong can keep text hidden.
    setTimeout(ready, LONGEST_WAIT)
    stylesheetsLoaded()
        .then(() =>
            Promise.allSettled(
                fonts.map(font => document.fonts.load(font, "A")),
            ),
        )
        .then(ready, ready)
}

/** Fades text in once it can be drawn in the right typeface. */
export const showText = () => {
    mark(
        "titles-ready",
        Object.values(FACES).map(
            ({ family, weight }) => `${weight} 40px "${family}"`,
        ),
    )
    mark("text-ready", ["500 16px Archivo"])
}
