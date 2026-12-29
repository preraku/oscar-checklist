import { useEffect, useRef, useState, type ReactNode } from "react"
import { availableYears } from "../data.ts"
import type { Progress, Year } from "../year.ts"

export type HeaderProps = {
    year: Year
    progress: Progress
    isSignedIn: boolean
    username: string
    onSignIn: () => void
    onSignOut: () => void
    /** Given an empty string for the page that lists every year. */
    onYear: (year: string) => void
    onReset: () => void
    /** Text to share, copied to the clipboard. */
    shareText: () => string
    /** Extra buttons beside the tally. */
    children?: ReactNode
}

const Header = ({
    year,
    progress,
    isSignedIn,
    username,
    onSignIn,
    onSignOut,
    onYear,
    onReset,
    shareText,
    children,
}: HeaderProps) => {
    const [copied, setCopied] = useState(false)
    const timer = useRef<number>()
    useEffect(() => () => clearTimeout(timer.current), [])

    const share = async () => {
        try {
            await navigator.clipboard.writeText(shareText())
            setCopied(true)
            clearTimeout(timer.current)
            timer.current = window.setTimeout(() => setCopied(false), 3000)
        } catch {
            // Clipboard unavailable
        }
    }

    const { films, totalNominations, hasWinners } = year
    const { seen, nominationsSeen, winningFilms, winningFilmsSeen } = progress
    const isAhead =
        seen > 0 && nominationsSeen / totalNominations > seen / films.length

    return (
        <>
            <div className="masthead">
                <h1>
                    Oscars{" "}
                    <select
                        value={year.year}
                        onChange={event => onYear(event.target.value)}
                        aria-label="Select awards year"
                    >
                        {availableYears.map(option => (
                            <option key={option}>{option}</option>
                        ))}
                        <option value="">Every year</option>
                    </select>
                </h1>
                <div className="acts">
                    {isSignedIn && username && (
                        <span className="who" title={username}>
                            {username}
                        </span>
                    )}
                    <button type="button" onClick={share}>
                        <span aria-live="polite">
                            {copied ? "Copied!" : "Share"}
                        </span>
                    </button>
                    {isSignedIn ? (
                        <button type="button" onClick={onSignOut}>
                            Sign out
                        </button>
                    ) : (
                        <button type="button" onClick={onSignIn}>
                            Sign in
                        </button>
                    )}
                </div>
            </div>
            <div className="tally">
                <p>
                    You’ve seen{" "}
                    <b>
                        {seen} of {films.length}
                    </b>{" "}
                    films, which {isAhead ? "already covers" : "covers"}{" "}
                    <b>
                        {nominationsSeen} of {totalNominations}
                    </b>{" "}
                    nominations
                    {hasWinners ? (
                        <>
                            {" "}
                            and{" "}
                            <b>
                                {winningFilmsSeen} of {winningFilms}
                            </b>{" "}
                            winners.
                        </>
                    ) : (
                        ". The winners are still to come."
                    )}
                </p>
                <div className="extras">
                    {children}
                    {seen > 0 && (
                        <button type="button" onClick={onReset}>
                            Reset
                        </button>
                    )}
                </div>
            </div>
        </>
    )
}

export default Header
