import { useMemo, type CSSProperties } from "react"
import Shelf from "./components/Shelf.tsx"
import { getCeremonyEdition } from "./constants.ts"
import { availableYears } from "./data.ts"
import { roomColor } from "./look.ts"
import { useLooks } from "./useLooks.ts"
import { readSavedMovies } from "./useWatched.ts"
import { getYear, type Year } from "./year.ts"

const YearRow = ({ year, index }: { year: Year; index: number }) => {
    const looks = useLooks(year)
    const watched = useMemo(() => readSavedMovies(year.year), [year])
    const seen = year.films.filter(film => watched.has(film.id)).length

    return (
        <li style={{ "--room": roomColor(index) } as CSSProperties}>
            <a href={`#/years/${year.year}`}>
                <h2>{year.year}</h2>
                <p>
                    {getCeremonyEdition(year.year)}.{" "}
                    {seen > 0 ? (
                        <>
                            You’ve seen{" "}
                            <b>
                                {seen} of {year.films.length}
                            </b>{" "}
                            films.
                        </>
                    ) : (
                        `${year.films.length} films, none marked yet.`
                    )}
                </p>
            </a>
            {looks && (
                <Shelf
                    year={year}
                    looks={looks}
                    watched={watched}
                    showTitles={false}
                />
            )}
        </li>
    )
}

const YearsIndex = () => (
    <div className="page years">
        <div className="masthead">
            <h1>Every year</h1>
            <div className="acts">
                <a href="#/">Back to {availableYears[0]}</a>
            </div>
        </div>
        <ul>
            {availableYears.map((year, index) => (
                <YearRow key={year} year={getYear(year)} index={index} />
            ))}
        </ul>
    </div>
)

export default YearsIndex
