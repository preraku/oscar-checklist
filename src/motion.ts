import { prefersReducedMotion } from "./utils.ts"

const UP = "cubic-bezier(.3,.7,.4,1)"
const DOWN = "cubic-bezier(.4,.1,.5,1)"

const hop = (element: Element, lift: number, order: number) => {
    const tilt = (order % 2 ? 1 : -1) * Math.min(lift / 22, 1.8)
    element.animate(
        [
            { translate: "0 0", rotate: "0deg", easing: UP },
            {
                translate: `0 ${-lift}px`,
                rotate: `${tilt}deg`,
                offset: 0.32,
                easing: UP,
            },
            { translate: "0 0", rotate: "0deg", offset: 0.62, easing: UP },
            { translate: `0 ${-lift * 0.24}px`, offset: 0.78, easing: UP },
            { translate: "0 0", offset: 0.92 },
            { translate: "0 0", rotate: "0deg" },
        ],
        { duration: 660, delay: 110 + order * 30, fill: "backwards" },
    )
}

/** One box jumps, to show you where it is. */
export const pointOut = (box: Element) => {
    // On the shelf a box stands alone, and in a pile its whole row jumps.
    const item = box.closest("li") ?? box
    if (!prefersReducedMotion()) hop(item, 20, 0)
}

/** A big film drops into its pile and everything stacked on it jumps. */
export const landInPile = (box: Element, nominations: number) => {
    const item = box.closest("li")
    if (!item || prefersReducedMotion()) return
    const lift = 14 + nominations * 1.7
    const transformOrigin = "50% 100%"
    item.animate(
        [
            {
                translate: `0 ${-lift * 0.55}px`,
                scale: "1 1",
                transformOrigin,
                easing: DOWN,
            },
            {
                translate: "0 0",
                scale: "1 1",
                transformOrigin,
                offset: 0.38,
                easing: DOWN,
            },
            { scale: "1.015 .86", transformOrigin, offset: 0.55, easing: DOWN },
            { scale: "1 1.04", transformOrigin, offset: 0.78, easing: DOWN },
            { translate: "0 0", scale: "1 1", transformOrigin },
        ],
        { duration: 420 },
    )
    let order = 0
    for (
        let above = item.previousElementSibling;
        above;
        above = above.previousElementSibling
    )
        hop(above, lift, order++)
}
