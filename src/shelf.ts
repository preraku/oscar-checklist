/*
 * Packs every film onto as few shelves as possible, filled from the left.
 * A box is a base width plus a little for each nomination. Phones are too
 * narrow for that, so there it's one long shelf to swipe along.
 */
export type ShelfSlot = { index: number; width: number }

export type PackedShelf = {
    rows: ShelfSlot[][]
    tall: boolean
    titlesFit: boolean
}

type Size = [base: number, perNomination: number]

const SHORT: Size = [13, 2.4]
const TALL: Size[] = [
    [22, 3.8],
    [19, 3.2],
    [17, 2.8],
    [16, 2.5],
]
const SWIPED: Size = [27, 3.4]
const SWIPED_GAP = 3
const MAX_TALL_ROWS = 2
const MAX_SHORT_ROWS = 3

const pack = (
    nominations: number[],
    [base, perNomination]: Size,
    scale: number,
    room: number,
    gap: number,
) => {
    const rows: ShelfSlot[][] = [[]]
    let used = 0
    nominations.forEach((count, index) => {
        const width =
            Math.floor((base + perNomination * count) * scale * 10) / 10
        if (used && used + width > room) {
            rows.push([])
            used = 0
        }
        rows[rows.length - 1].push({ index, width })
        used += width + gap
    })
    return rows
}

/** One long row, sized so the screen edge cuts a box in half: keep swiping. */
const swipedRow = (nominations: number[], visible: number) => {
    const at = (scale: number) =>
        pack(nominations, SWIPED, scale, Infinity, SWIPED_GAP)[0]
    const isCutInHalf = (row: ShelfSlot[]) => {
        let left = 0
        for (const { width } of row) {
            const shown = (visible - left) / width
            if (shown < 1) return shown > 0.35 && shown < 0.65
            left += width + SWIPED_GAP
        }
        return true
    }
    for (let scale = 1; scale < 1.3; scale += 0.01)
        if (isCutInHalf(at(scale))) return at(scale)
    return at(1)
}

/**
 * Packs the films in `shown`, a subset of `nominations` when a filter is on,
 * with both in shelf order.
 * A filter takes boxes off the shelves but never changes the size of a box or
 * the number of shelves, so the controls below don't move as you press them.
 */
export const packShelf = (
    nominations: number[],
    shown: number[],
    wallWidth: number,
    { phone, showTitles }: { phone: boolean; showTitles: boolean },
): PackedShelf => {
    if (wallWidth <= 0) return { rows: [], tall: false, titlesFit: false }

    const margin = Math.max(window.innerWidth * 0.04, 16)
    if (phone) {
        const row = swipedRow(shown, wallWidth - margin)
        return { rows: [row], tall: true, titlesFit: false }
    }

    const room = wallWidth - 2 * margin - 1
    const tallSize = TALL.find(
        size => pack(nominations, size, 1, room, 3).length <= MAX_TALL_ROWS,
    )
    const tall = showTitles && tallSize !== undefined
    const size = tall ? tallSize : SHORT
    const gap = tall ? 3 : 2
    const at = (scale: number) => pack(nominations, size, scale, room, gap)

    // Shrink the short boxes until they fit on three shelves, then grow
    // everything to fill the shelves it ended up with.
    let scale = 1
    while (!tall && scale > 0.7 && at(scale).length > MAX_SHORT_ROWS)
        scale -= 0.02
    const count = at(scale).length
    while (scale < 1.7 && at(scale + 0.01).length <= count) scale += 0.01

    const titlesFit = tallSize !== undefined
    if (shown.length === nominations.length)
        return { rows: at(scale), tall, titlesFit }

    // Share the films that are left evenly between the shelves.
    const within = (width: number) => pack(shown, size, scale, width, gap)
    const all = within(Infinity)[0].reduce((sum, b) => sum + b.width + gap, 0)
    let rows = within(room)
    for (let width = all / count; width < room; width += 4) {
        if (within(width).length > count) continue
        rows = within(width)
        break
    }
    while (rows.length < count) rows.push([])
    return { rows, tall, titlesFit }
}
