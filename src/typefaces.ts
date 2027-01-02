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

const load = async (fonts: string[], text = "A") => {
    await stylesheetsLoaded()
    await Promise.allSettled(fonts.map(font => document.fonts.load(font, text)))
}

const wait = (ms: number) => new Promise(done => setTimeout(done, ms))

const TITLES = Object.values(FACES).map(
    ({ family, weight }) => `${weight} 40px "${family}"`,
)
const TEXT = ["500 16px Archivo"]

// Set once this browser has the typefaces.
const KEY = "typefaces"
// Reading them back takes a moment. Any longer and they must be gone.
const LONGEST_HOLD = 150

/**
 * Draws the page. The first time, that's right away, with text fading in once
 * its typeface arrives. After that the typefaces are already in the browser, so
 * it gets them first and draws everything at once.
 */
export const drawPage = async (draw: () => void) => {
    // On its own timer, so nothing that goes wrong can keep text hidden.
    const mark = (name: string, fonts: string[]) => {
        const ready = () => document.documentElement.classList.add(name)
        setTimeout(ready, LONGEST_WAIT)
        return load(fonts).then(ready, ready)
    }
    const ready = Promise.all([
        mark("titles-ready", TITLES),
        mark("text-ready", TEXT),
    ])
    if (localStorage.getItem(KEY)) {
        const accents = load(TEXT, "é").catch(() => {})
        await Promise.race([Promise.all([ready, accents]), wait(LONGEST_HOLD)])
    }
    draw()
    await ready
    if (document.fonts.check(TEXT[0])) localStorage.setItem(KEY, "saved")
}
