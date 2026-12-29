import { covers2024 } from "./2024.ts"
import { covers2025 } from "./2025.ts"
import { covers2026 } from "./2026.ts"

/*
 * Cut-paper cover drawings, shown until a film is marked as seen, and for good
 * when it has no poster. Films without a drawing get one of the plain shapes.
 */
const COVERS: Record<string, Record<number, string>> = {
    2024: covers2024,
    2025: covers2025,
    2026: covers2026,
}

const PLAIN_SHAPES = [
    `<path class="a" d="M4 8 40 4l12 30-20 22L8 48z"/><circle class="b" cx="42" cy="42" r="12"/>`,
    `<path class="b" d="M4 30 30 4l26 26-26 26z"/><path class="a" d="M4 30h52L30 56z"/>`,
    `<circle class="a" cx="26" cy="26" r="21"/><path class="b" d="M22 58 58 20v38z"/>`,
    `<path class="a" d="M6 6h20v48H6z"/><path class="b" d="M32 6l22 24-22 24z"/>`,
    `<path class="b" d="M2 44 20 10l16 34z"/><path class="a" d="M22 54 42 14l16 40z"/>`,
]

export const getCover = (year: string, filmId: number) =>
    COVERS[year]?.[filmId] ?? PLAIN_SHAPES[filmId % PLAIN_SHAPES.length]
