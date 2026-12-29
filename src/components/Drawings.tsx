import { memo } from "react"
import { getCover } from "../covers/index.ts"

export const Statuette = () => (
    <svg className="fig" viewBox="0 0 40 100" aria-hidden="true">
        <path d="M8 100V90h4v-6h16v6h4v10z" fill="#5a3410" />
        <path d="M8 100V90h4v-6h8v16z" fill="#7a4a1a" />
        <path
            d="M14 84c1-14-1-22-2-31-4-3-5-9-4-17 1-5 6-7 9-8h6c3 1 8 3 9 8 1 8 0 14-4 17-1 9-3 17-2 31z"
            fill="#f2b61f"
        />
        <path
            d="M20 28h3c3 1 8 3 9 8 1 8 0 14-4 17-1 9-3 17-2 31h-6z"
            fill="#d18f10"
        />
        <circle cx="20" cy="17" r="9" fill="#f2b61f" />
        <path d="M20 8a9 9 0 0 1 0 18z" fill="#d18f10" />
        <path
            d="M12 39c5 5 11 5 16 0M20 44v38"
            stroke="#a86c08"
            strokeWidth="2"
            fill="none"
        />
    </svg>
)

type CoverProps = { year: string; filmId: number }

export const Cover = memo(({ year, filmId }: CoverProps) => (
    <svg
        className="cover"
        viewBox="0 0 60 60"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: getCover(year, filmId) }}
    />
))
Cover.displayName = "Cover"
