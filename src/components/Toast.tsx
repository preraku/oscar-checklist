import type { CSSProperties, ReactNode } from "react"
import type { Look } from "../look.ts"
import { Cover } from "./Drawings.tsx"

export type ToastProps = {
    isUp: boolean
    /** A big film gets a bigger message, in its own color. */
    big?: { year: string; filmId: number; look: Look }
    children: ReactNode
}

const Toast = ({ isUp, big, children }: ToastProps) => (
    <div
        role="status"
        className={`toast ${isUp ? "up" : ""} ${big ? "big" : ""}`}
        style={big?.look.vars as CSSProperties}
    >
        {big && <Cover year={big.year} filmId={big.filmId} />}
        {children}
    </div>
)

export default Toast
