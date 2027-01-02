import sizes from "./titleSizes.json"
import type { Film, Year } from "./year.ts"

/*
 * How each film's box looks: a paper color, a typeface and a printed end.
 * Both are dealt out by rule, so a new year needs nothing added here. Films
 * nominated together avoid sharing a color or a typeface where possible.
 * Gold is kept for winners, so no film is ever painted yellow.
 */

const PAPERS = {
    red: { fill: "#d2412a", accent: "#ffbfa8", ink: "#fff" },
    rose: { fill: "#c9476f", accent: "#ffd0c2", ink: "#fff" },
    plum: { fill: "#6d2f60", accent: "#f9a878", ink: "#fff" },
    navy: { fill: "#2c4899", accent: "#8fd0f0", ink: "#fff" },
    sky: { fill: "#62abd6", accent: "#fff3d0", ink: "#14342a" },
    green: { fill: "#2f7f5c", accent: "#c3e6b8", ink: "#fff" },
    olive: { fill: "#98a236", accent: "#fff0b8", ink: "#14342a" },
    peach: { fill: "#f19f73", accent: "#8f2f3f", ink: "#14342a" },
    lilac: { fill: "#a68acb", accent: "#43256b", ink: "#14342a" },
    teal: { fill: "#15827f", accent: "#ffd98a", ink: "#fff" },
    wine: { fill: "#8f3d4a", accent: "#f7a98b", ink: "#fff" },
}
type Paper = keyof typeof PAPERS

export const FACES = {
    archivo: { family: "Archivo Titles", weight: 800, stretch: "122%" },
    gabarito: { family: "Gabarito", weight: 900, stretch: "100%" },
    jost: { family: "Jost", weight: 600, stretch: "100%" },
    anton: { family: "Anton", weight: 400, stretch: "100%" },
    protest: { family: "Protest Strike", weight: 400, stretch: "100%" },
    unbounded: { family: "Unbounded", weight: 700, stretch: "100%" },
}
export type Face = keyof typeof FACES

// Optional. Colors in film id order, picked to suit each poster.
const PAPERS_BY_YEAR: Record<string, string> = {
    2024: "olive sky rose red wine navy peach teal lilac green teal teal plum olive peach teal sky red navy plum sky red rose plum teal navy rose olive olive wine teal sky red red sky plum peach navy rose green olive lilac sky red navy teal peach rose wine green peach navy teal",
    2025: "sky red rose wine olive rose green olive peach wine sky navy wine peach rose teal lilac red peach rose plum teal rose navy red teal green wine navy olive navy green sky rose peach plum olive red red teal navy peach wine olive plum peach olive wine lilac red",
    2026: "wine red peach navy red olive peach green teal navy wine teal red navy lilac olive sky teal plum wine green olive green rose rose red peach olive sky rose rose teal plum olive olive sky peach wine green rose teal red olive navy peach wine rose plum red rose",
}

// Optional. A typeface for the odd film that deserves a say.
const FACES_BY_YEAR: Record<string, Record<number, Face>> = {
    2026: { 0: "gabarito", 2: "jost", 10: "archivo" },
}

// Optional. Films about real killings, war and abuse, which get the plain face.
const SERIOUS_BY_YEAR: Record<string, number[]> = {
    2024: [4, 6, 9, 14, 16, 19, 27, 33, 35, 36, 37, 38, 39, 48, 49, 51],
    2025: [25, 26, 27, 28, 29, 30, 31, 32, 47],
    2026: [24, 28, 29, 30, 31, 37],
}

const facesFor = (film: Film, serious: boolean): Face[] => {
    if (serious) return ["anton"]
    if (film.title.length > 20) return ["anton", "protest"]
    if (film.title.length > 12) return ["gabarito", "protest", "jost", "anton"]
    return ["archivo", "unbounded", "gabarito", "jost", "protest"]
}

/** Deal one option to every film, biggest first, keeping rivals apart. */
const deal = <T extends string>(
    { films, categoriesOf }: Year,
    fixed: Record<number, T>,
    optionsFor: (film: Film) => T[],
) => {
    const dealt: Record<number, T> = { ...fixed }
    const used: Partial<Record<T, number>> = {}
    const byNominations = [...films].sort(
        (a, b) => b.noms - a.noms || a.id - b.id,
    )
    for (const film of byNominations) {
        if (!fixed[film.id]) {
            const rivals = (categoriesOf.get(film.id) ?? []).flatMap(c =>
                c.filmIds.filter(id => id !== film.id),
            )
            const cost = (option: T) =>
                rivals.filter(id => dealt[id] === option).length * 10 +
                (used[option] ?? 0)
            dealt[film.id] = optionsFor(film).reduce((best, option) =>
                cost(option) < cost(best) ? option : best,
            )
        }
        const option = dealt[film.id]
        used[option] = (used[option] ?? 0) + 1
    }
    return dealt
}

const PRINTS = [
    "linear-gradient(90deg,#0000 8px,var(--c2) 8px 13px,#0000 13px 18px,var(--c2) 18px 23px,#0000 23px 28px,var(--c2) 28px)",
    "linear-gradient(115deg,#0000 32%,var(--c2) 33%)",
    "repeating-linear-gradient(var(--c2) 0 5px,#0000 5px 10px)",
    "radial-gradient(circle at 100% 50%,var(--c2) 0 30px,#0000 31px 36px,var(--c2) 37px 42px,#0000 43px)",
    "linear-gradient(var(--c2) 50%,#0000 50%)",
    "linear-gradient(245deg,var(--c2) 45%,#0000 46%)",
]

/*
 * How wide each title is and how tall each typeface's capitals are, in ems.
 * Measured ahead of time by `npm run titles`, so boxes can be drawn at their
 * final size before any typeface arrives, and come out the same in every
 * browser. A film that hasn't been measured gets a guess.
 */
type Sizes = {
    caps: Record<string, number>
    /** In film id order. */
    widths: Record<string, number[]>
    /** Titles too long to stand along a box, and what fits instead. */
    spines: Record<string, Record<string, string>>
}
const { caps, widths, spines }: Sizes = sizes

export const SPINE_LENGTH = 130
const SMALLEST_SPINE = 10.5

/** Size of a title standing along a box, before shortening it. */
export const spineSize = (film: Film, width: number, cap: number) => {
    const ideal = (10 + Math.min(film.noms, 9) * 0.9) / cap
    return Math.max(SMALLEST_SPINE, Math.min(ideal, SPINE_LENGTH / width))
}

export const dealFaces = (year: Year) => {
    const serious = SERIOUS_BY_YEAR[year.year] ?? []
    return deal(year, FACES_BY_YEAR[year.year] ?? {}, film =>
        facesFor(film, serious.includes(film.id)),
    )
}

export type Look = {
    vars: Record<string, string>
    /** Height of the box before a second line of text is added. */
    height: number
    spineTitle: string
}

export const buildLooks = (year: Year): Map<number, Look> => {
    const picked = (PAPERS_BY_YEAR[year.year]?.split(" ") ?? []) as Paper[]
    const papers = deal(
        year,
        { ...picked },
        () => Object.keys(PAPERS) as Paper[],
    )
    const faces = dealFaces(year)

    return new Map(
        year.films.map(film => {
            const face = faces[film.id]
            const paper = PAPERS[papers[film.id]]
            const width =
                widths[year.year]?.[film.id] ?? film.title.length * 0.55
            const cap = caps[face]
            // Every title gets capitals of the same height, whatever its face.
            const twoLines = Math.min(20 / cap, 190 / width) * cap < 11.5
            const capSize = twoLines ? 15 : film.noms > 7 ? 23 : 20
            return [
                film.id,
                {
                    vars: {
                        "--k": paper.fill,
                        "--k2": paper.accent,
                        "--on": paper.ink,
                        "--print": PRINTS[film.id % PRINTS.length],
                        "--ff": `"${FACES[face].family}"`,
                        "--fw": String(FACES[face].weight),
                        "--fstretch": FACES[face].stretch,
                        "--len": (width * (twoLines ? 0.6 : 1.02)).toFixed(2),
                        "--fz": `${(capSize / cap).toFixed(1)}px`,
                        "--spine": `${spineSize(film, width, cap).toFixed(1)}px`,
                    },
                    height: (twoLines ? 56 : 50) + film.noms * 2.8,
                    spineTitle: spines[year.year]?.[film.id] ?? film.title,
                },
            ]
        }),
    )
}

// Starts on blue: the header above is pink, and gold stands out on it.
const ROOMS = ["#bfdfee", "#f9c4a0", "#c5e2c4", "#d9cdf0", "#f8d3cd", "#fbe093"]

/** Wall color for a section, so neighbors differ in every direction. */
export const roomColor = (index: number) =>
    ROOMS[(index + Math.floor(index / 3)) % ROOMS.length]

const CARPET_COLORS = ["#ff7a59", "#29c2b3", "#ffcf33", "#f79ac0"]
const CARPET_SHAPES = [
    { d: "M0 12q6-12 12 0t12 0", line: true },
    { d: "M12 0l3 8 9 1-7 5 3 9-8-5-8 5 3-9-7-5 9-1z", line: false },
    { d: "M0 20 11 0l10 18z", line: false },
    { d: "M2 20A12 12 0 0 1 24 14z", line: false },
]

/** Movie theater carpet, for a finished category. */
export const CARPET = (() => {
    const shapes = Array.from({ length: 16 }, (_, i) => {
        const column = i % 4
        const row = i >> 2
        const { d, line } = CARPET_SHAPES[(i * 3 + row) % 4]
        const color = CARPET_COLORS[(i + row) % 4]
        const paint = line
            ? `fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"`
            : `fill="${color}"`
        const x = column * 60 + (row % 2) * 28 + 4
        return `<path transform="translate(${x} ${row * 60 + 16}) rotate(${(i * 67) % 360} 12 12)" d="${d}" ${paint}/>`
    })
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">${shapes.join("")}</svg>`
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
})()
