import type { ReactNode } from "react"

const ICONS = {
    view: "M1.5 1.5h5v5h-5zM9.5 1.5h5v5h-5zM1.5 9.5h5v5h-5zM9.5 9.5h5v5h-5z",
    filter: "M1 3.5h14M4 8h8M6.5 12.5h3",
    sort: "M4.5 2v12M1.5 11l3 3 3-3M11.5 14V2M8.5 5l3-3 3 3",
}

export type MenuProps = {
    /** What the menu is for, read out by screen readers. */
    name: string
    /** The current choice, as shown on the button. */
    label: string
    /** A shorter version for phones. */
    shortLabel?: string
    icon?: keyof typeof ICONS
    className?: string
    value: string
    onChange: (value: string) => void
    /** The options. */
    children: ReactNode
}

/**
 * A dropdown only as wide as its current choice. The real select lies on top,
 * unseen, so phones still open their own picker.
 */
const Menu = ({
    name,
    label,
    shortLabel = label,
    icon,
    className = "",
    value,
    onChange,
    children,
}: MenuProps) => (
    <div className={`menu ${icon ? "has-icon" : ""} ${className}`}>
        {icon && (
            <svg className="icon" viewBox="0 0 16 16" aria-hidden="true">
                <path d={ICONS[icon]} />
            </svg>
        )}
        <span className="long" aria-hidden="true">
            {label}
        </span>
        <span className="short" aria-hidden="true">
            {shortLabel}
        </span>
        <svg className="chevron" viewBox="0 0 12 8" aria-hidden="true">
            <path d="m1 1 5 5 5-5" />
        </svg>
        <select
            aria-label={name}
            value={value}
            onChange={event => onChange(event.target.value)}
        >
            {children}
        </select>
    </div>
)

export default Menu
