/*
 * The pieces every cut-paper cover drawing is made from, on a 60 by 60 sheet.
 * a = main paper, b = second paper, w = background paper, l = a line.
 */
export const a = (d: string) => `<path class="a" d="${d}"/>`
export const b = (d: string) => `<path class="b" d="${d}"/>`
export const w = (d: string) => `<path class="w" d="${d}"/>`
export const c = (paper: string, x: number, y: number, r: number) =>
    `<circle class="${paper}" cx="${x}" cy="${y}" r="${r}"/>`
export const l = (paper: string, d: string, width = 4) =>
    `<path class="l${paper}" d="${d}" stroke-width="${width}"/>`
export const ray = (
    count: number,
    x: number,
    y: number,
    from: number,
    to: number,
    paper = "b",
    width = 4,
) =>
    Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2
        const at = (r: number) =>
            `${(x + Math.cos(angle) * r).toFixed(1)} ${(y + Math.sin(angle) * r).toFixed(1)}`
        return l(paper, `M${at(from)}L${at(to)}`, width)
    }).join("")
