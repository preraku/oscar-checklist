import { availableYears } from "../src/data.ts"
import {
    dealFaces,
    FACES,
    SPINE_LENGTH,
    spineSize,
    type Face,
} from "../src/look.ts"
import { getYear } from "../src/year.ts"

/*
 * Runs in a browser, for scripts/titles.js and the tests. It never ships.
 */

const round = (ems: number) => Math.round(ems * 1000) / 1000

const ruler = document.createElement("span")
ruler.style.cssText =
    "position:fixed;visibility:hidden;white-space:nowrap;font-size:100px;letter-spacing:-.015em"

/** Width of a line of type, in ems. */
const widthOf = (text: string, face: Face) => {
    const { family, weight, stretch } = FACES[face]
    ruler.style.fontFamily = `"${family}", Archivo`
    ruler.style.fontWeight = String(weight)
    ruler.style.fontStretch = stretch
    ruler.textContent = text
    return round(ruler.getBoundingClientRect().width / 100)
}

const pen = document.createElement("canvas").getContext("2d")!

/** Height of a capital letter, in ems. */
const capHeightOf = (face: Face) => {
    const { family, weight } = FACES[face]
    pen.font = `${weight} 100px "${family}"`
    return round(pen.measureText("H").actualBoundingBoxAscent / 100)
}

/** Drops words from the end until the title fits along a box. */
const shorten = (title: string, face: Face, size: number) => {
    let short = title
    while (
        widthOf(short, face) * size > SPINE_LENGTH &&
        /\s/.test(short.trim())
    ) {
        short = short.replace(/…$/, "").replace(/[\s:"“,]*\S+$/, "") + "…"
    }
    return short
}

const years = availableYears.map(getYear)

/** The characters each typeface needs, for the titles it was dealt. */
export const titleCharacters = () => {
    // An H to measure, and an ellipsis for titles that get shortened.
    const needed = Object.fromEntries(
        Object.keys(FACES).map(face => [face, new Set("H…")]),
    )
    for (const year of years) {
        const faces = dealFaces(year)
        for (const { id, title } of year.films)
            for (const character of title) needed[faces[id]].add(character)
    }
    return Object.fromEntries(
        Object.entries(needed).map(([face, set]) => [
            face,
            [...set].sort().join(""),
        ]),
    )
}

/** What belongs in src/titleSizes.json. */
export const measureTitles = async () => {
    document.body.append(ruler)
    for (const { family, weight } of Object.values(FACES)) {
        const font = `${weight} 40px "${family}"`
        const loaded = await document.fonts.load(font)
        if (!loaded.length) throw new Error(`${family} didn't load`)
    }

    const caps = Object.fromEntries(
        (Object.keys(FACES) as Face[]).map(face => [face, capHeightOf(face)]),
    )
    const widths: Record<string, number[]> = {}
    const spines: Record<string, Record<string, string>> = {}
    for (const year of years) {
        const faces = dealFaces(year)
        widths[year.year] = []
        spines[year.year] = {}
        for (const film of year.films) {
            const face = faces[film.id]
            const width = widthOf(film.title, face)
            widths[year.year][film.id] = width
            const size = spineSize(film, width, caps[face])
            const spine = shorten(film.title, face, size)
            if (spine !== film.title) spines[year.year][film.id] = spine
        }
    }
    ruler.remove()
    return { caps, widths, spines }
}
