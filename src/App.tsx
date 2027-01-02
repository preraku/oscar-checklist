import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type CSSProperties,
    type ReactNode,
} from "react"
import AccountMenu, {
    type AccountMenuHandle,
} from "./components/AccountMenu.tsx"
import AuthModal from "./components/AuthModal.tsx"
import { Statuette } from "./components/Drawings.tsx"
import FilmEntry from "./components/FilmEntry.tsx"
import Header from "./components/Header.tsx"
import { setAwardInUrl, takeLinkedAward } from "./awardLink.ts"
import Menu from "./components/Menu.tsx"
import Section from "./components/Section.tsx"
import Shelf from "./components/Shelf.tsx"
import Toast from "./components/Toast.tsx"
import VideoBox from "./components/VideoBox.tsx"
import { getCeremonyEdition } from "./constants.ts"
import { fillRows, groupFilms, splitPile, type FilmSort } from "./groups.ts"
import { buildLooks, CARPET, roomColor } from "./look.ts"
import { landInPile, pointOut } from "./motion.ts"
import { shouldNudge } from "./nudge.ts"
import { useAccount } from "./useAccount.ts"
import { useLetterboxd, type Pulled } from "./useLetterboxd.ts"
import { useShelfTitles } from "./useShelfTitles.ts"
import { useWatched } from "./useWatched.ts"
import { plural, prefersReducedMotion } from "./utils.ts"
import { countIn, getProgress, getYear, type Film } from "./year.ts"

type AppProps = {
    year: string
}

type View = "category" | "film"

type StatusFilter = "all" | "unwatched" | "watched" | "winners"

type Notice =
    | {
          kind: "marked"
          film: Film
          finished: string[]
          /** Suggests an account instead of saying what you marked. */
          nudge: boolean
      }
    | { kind: "cleared"; films: number[] }
    | ({ kind: "pulled" } & Pulled)

const FILTERS: { id: StatusFilter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "unwatched", label: "Not seen" },
    { id: "watched", label: "Seen" },
    { id: "winners", label: "Winners" },
]

const VIEWS: { id: View; label: string }[] = [
    { id: "category", label: "By category" },
    { id: "film", label: "By film" },
]

const SORTS: Record<FilmSort, { label: string; short: string }> = {
    nominations: { label: "Most nominations", short: "Most noms" },
    wins: { label: "Most wins", short: "Most wins" },
    unwatched: { label: "Not seen first", short: "Unseen" },
    title: { label: "A to Z", short: "A to Z" },
}

// Films with this many nominations make a scene when you mark them.
const BIG_FILM = 5
const MAX_ONE_COLUMN = 6

// How long each message stays up. The ones with an Undo stay longer, and a pull
// longest, as it can take a while to see that the username was wrong.
const NOTICE_MS = { marked: 2800, cleared: 6000, pulled: 10_000 }
const NUDGE_MS = 15_000

const pulledMessage = (
    { from, added, stopped, failed }: Pulled,
    yearName: string,
) => {
    const count = Object.values(added).flat().length
    const elsewhere = count - (added[yearName]?.length ?? 0)
    const films = `Added ${plural(count, "film")}`
    if (failed === "saving")
        return "Couldn’t save the films to your account. Try again in a moment."
    if (failed)
        return count
            ? `${films}, then lost the connection. Try again for the rest.`
            : "Can’t reach the server. Check your connection and try again."
    if (stopped)
        return count
            ? `${films}, then Letterboxd stopped responding. Try again later.`
            : "Letterboxd stopped responding. Try again later."
    if (!count)
        return "No new logged films found. Any you only marked as watched, you can tick here yourself."
    const where =
        elsewhere === 0
            ? ""
            : elsewhere === count
              ? ", from other years"
              : `, ${elsewhere} of them from other years`
    return `${films} from ${from}${where}`
}

const markedMessage = (
    { film, finished }: Extract<Notice, { kind: "marked" }>,
    totalNominations: number,
) => {
    const parts = []
    if (film.noms >= BIG_FILM) {
        const share = Math.round((film.noms / totalNominations) * 100)
        parts.push(
            `${film.noms} nominations down! That’s ${share}% of the year.`,
        )
    }
    if (finished.length) {
        const names =
            finished.length > 2
                ? `${finished.length} categories`
                : finished.join(" and ")
        parts.push(`You’ve finished ${names}!`)
    }
    return (
        parts.join(" ") ||
        `${film.title}: ${plural(film.noms, "nomination")} down`
    )
}

function App({ year: yearName }: AppProps) {
    const year = getYear(yearName)
    const looks = useMemo(() => buildLooks(year), [year])
    const { watched, join, toggle, show, replace, forget } =
        useWatched(yearName)
    const account = useAccount({
        onSignIn: join,
        onSignOut: () => {
            forget()
            letterboxd.forget()
            hideNotice()
        },
    })

    const [view, setView] = useState<View>("category")
    const [filter, setFilter] = useState<StatusFilter>("all")
    const [sort, setSort] = useState<FilmSort>("nominations")
    const [showTitles, toggleTitles] = useShelfTitles()
    const [titlesFit, setTitlesFit] = useState(false)

    // Boxes only move once you've touched something, not while loading.
    const [isLive, setIsLive] = useState(false)
    const [notice, setNotice] = useState<Notice | null>(null)
    const [isNoticeOn, setIsNoticeUp] = useState(false)
    const noticeTimer = useRef<number>()
    const isNudging = useRef(false)

    // Unticking a film says nothing, and takes back what ticking it said.
    const isMarkUp =
        isNoticeOn && notice?.kind === "marked" && watched.has(notice.film.id)
    const isNudge = notice?.kind === "marked" && notice.nudge
    const isNoticeUp =
        isNoticeOn && (notice?.kind !== "marked" || isMarkUp || isNudge)

    const progress = useMemo(() => getProgress(year, watched), [year, watched])

    const hideNotice = useCallback(() => {
        isNudging.current = false
        setIsNoticeUp(false)
    }, [])
    const announce = useCallback(
        (next: Notice) => {
            isNudging.current = next.kind === "marked" && next.nudge
            setNotice(next)
            setIsNoticeUp(true)
            clearTimeout(noticeTimer.current)
            noticeTimer.current = window.setTimeout(
                hideNotice,
                isNudging.current ? NUDGE_MS : NOTICE_MS[next.kind],
            )
        },
        [hideNotice],
    )
    useEffect(() => () => clearTimeout(noticeTimer.current), [])
    useEffect(hideNotice, [yearName, hideNotice])

    const letterboxd = useLetterboxd({
        year: yearName,
        watched,
        show,
        onTick: id => {
            setIsLive(true)
            requestAnimationFrame(() =>
                document
                    .querySelectorAll(
                        `[data-spine="${id}"], main [data-film="${id}"]`,
                    )
                    .forEach(pointOut),
            )
        },
        onDone: result => announce({ kind: "pulled", ...result }),
    })
    const { touch, loadName } = letterboxd
    const accountMenu = useRef<AccountMenuHandle>(null)
    const { isSignedIn } = account
    useEffect(() => {
        if (isSignedIn) loadName()
    }, [isSignedIn, loadName])

    const toggleFilm = useCallback(
        (id: number) => {
            touch(yearName, [id])
            const after = toggle(id)
            setIsLive(true)
            if (!after.has(id)) return
            const finished = year.categories.filter(
                ({ filmIds }) =>
                    filmIds.includes(id) &&
                    filmIds.every(filmId => after.has(filmId)),
            )
            announce({
                kind: "marked",
                film: year.films[id],
                finished: finished.map(({ name }) => name),
                // It stays up while you carry on ticking.
                nudge: isNudging.current || shouldNudge(),
            })
        },
        [announce, toggle, touch, year, yearName],
    )

    const reset = () => {
        touch(
            yearName,
            year.films.map(({ id }) => id),
        )
        announce({ kind: "cleared", films: [...watched] })
        replace([])
    }

    const undoReset = () => {
        if (notice?.kind === "cleared") replace(notice.films)
        hideNotice()
    }

    const undoPull = () => {
        if (notice?.kind === "pulled") letterboxd.undo(notice.added)
        hideNotice()
    }

    const justMarked = isMarkUp ? notice.film.id : null

    // After the page has settled into its new shape, drop the big film in.
    useLayoutEffect(() => {
        if (notice?.kind !== "marked") return
        const { id, noms } = notice.film
        if (noms < BIG_FILM) return
        document.querySelectorAll(`main [data-film="${id}"]`).forEach(box => {
            // A finished category does its own dance.
            if (!box.closest(".wave")) landInPile(box, noms)
        })
    }, [notice])

    // Give the finished box time to land before the panel moves on.
    const [settled, setSettled] = useState({ yearName, watched })
    useEffect(() => {
        const timer = window.setTimeout(
            () => setSettled({ yearName, watched }),
            isLive ? 900 : 0,
        )
        return () => clearTimeout(timer)
    }, [yearName, watched, isLive])
    const upNext = useMemo(() => {
        const seen = settled.yearName === yearName ? settled.watched : watched
        return year.films
            .filter(film => !seen.has(film.id))
            .sort((a, b) => b.noms - a.noms)
            .slice(0, 3)
    }, [settled, watched, year, yearName])

    // Moving around the page
    const [target, setTarget] = useState<{ id: string; film?: number }>()
    useEffect(() => {
        if (!target) return
        const section = document.getElementById(target.id)
        if (!section) return
        const isFar = target.film !== undefined || prefersReducedMotion()
        section.scrollIntoView({ behavior: isFar ? "auto" : "smooth" })
        const box = section.querySelector<HTMLElement>(
            `[data-film="${target.film}"]`,
        )
        if (box) {
            box.focus({ preventScroll: true })
            pointOut(box)
        }
    }, [target])

    const passes = useCallback(
        (id: number, isWinner: boolean) =>
            filter === "all" ||
            (filter === "watched" && watched.has(id)) ||
            (filter === "unwatched" && !watched.has(id)) ||
            (filter === "winners" && isWinner),
        [filter, watched],
    )
    const onShelf = useMemo(() => {
        if (filter === "all") return undefined
        const films = year.films.filter(({ id, wins }) => passes(id, wins > 0))
        return {
            name: FILTERS.find(({ id }) => id === filter)!.label,
            ids: new Set(films.map(({ id }) => id)),
        }
    }, [filter, passes, year])

    // Filtering changes the height of everything, so if you've scrolled into the
    // list, come back to the category you were reading, or the next one left.
    // Trying several filters in a row keeps the place you started from.
    const place = useRef<{ ids: string[]; scrollY?: number } | null>(null)
    const changeFilter = (next: StatusFilter) => {
        const main = document.querySelector("main")
        const bar = document.querySelector("nav")?.offsetHeight ?? 0
        if (!main || Math.round(main.getBoundingClientRect().top) >= bar) {
            place.current = null
        } else if (place.current?.scrollY !== window.scrollY) {
            const sections = [...main.querySelectorAll("section[id]")]
            const current = sections.find(
                section => section.getBoundingClientRect().bottom > bar + 1,
            )
            const ids =
                view === "category"
                    ? year.categories.map(({ id }) => id)
                    : sections.map(({ id }) => id)
            place.current = current
                ? { ids: ids.slice(ids.indexOf(current.id)) }
                : null
        }
        setFilter(next)
    }
    useLayoutEffect(() => {
        if (!place.current) return
        const id = place.current.ids.find(id => document.getElementById(id))
        const section = id
            ? document.getElementById(id)
            : document.querySelector("main")
        section?.scrollIntoView({ behavior: "instant" })
        place.current.scrollY = window.scrollY
    }, [filter])

    const openCategory = (id: string, film?: number) => {
        const category = year.categories.find(c => c.id === id)
        if (!category) return
        const wanted = film === undefined ? category.filmIds : [film]
        if (!wanted.some(f => passes(f, category.winners.includes(f))))
            setFilter("all")
        setView("category")
        setAwardInUrl(id)
        setTarget({ id, film })
    }

    // Links can point at a category.
    useEffect(() => {
        const id = takeLinkedAward()
        if (id) setTarget({ id })
    }, [])

    useEffect(() => {
        if (year.hasWinners) return
        setFilter(current => (current === "winners" ? "all" : current))
        setSort(current => (current === "wins" ? "nominations" : current))
    }, [year])

    const shareText = () => {
        const { origin, pathname } = window.location
        const url = `${origin}${pathname.replace(/\/?$/, "/")}#/years/${yearName}`
        const winners = year.hasWinners
            ? ` (${progress.winningFilmsSeen}/${progress.winningFilms} winning films, ${progress.awardsSeen}/${progress.awardsGiven} winning awards)`
            : ""
        return (
            `I've watched ${progress.seen}/${year.films.length} movies and ${progress.nominationsSeen}/${year.totalNominations} nominations${winners} for the ${yearName} Oscars.\n` +
            `How about you? ${url}`
        )
    }

    const entry = (film: Film, index: number, brief = false) => (
        <FilmEntry
            key={film.id}
            film={film}
            look={looks.get(film.id)!}
            year={yearName}
            categories={year.categoriesOf.get(film.id) ?? []}
            seen={watched.has(film.id)}
            index={index}
            brief={brief}
            onToggle={toggleFilm}
            onOpenCategory={openCategory}
        />
    )

    type Block = {
        key: string
        span: number
        render: (spans: [number, number]) => ReactNode
    }

    const categoryBlocks = (): Block[] =>
        year.categories.flatMap((category, index) => {
            const { id, name, winners, credits } = category
            const visible = category.filmIds
                .filter(film => passes(film, winners.includes(film)))
                .map(film => year.films[film])
            if (!visible.length) return []

            // Winner on top, and the heaviest boxes at the bottom of the pile.
            const isWinner = (film: Film) => winners.includes(film.id)
            const stacked = [
                ...visible.filter(isWinner),
                ...visible
                    .filter(film => !isWinner(film))
                    .sort((a, b) => a.noms - b.noms),
            ]
            const isTwo = stacked.length > MAX_ONE_COLUMN
            const pile = (films: Film[], isFirst: boolean) => [
                isFirst && stacked.some(isWinner) && (
                    <li key="winner" className="top">
                        {stacked.filter(isWinner).map(film => (
                            <Statuette key={film.id} />
                        ))}
                    </li>
                ),
                ...films.map((film, i) => {
                    const gold = isWinner(film)
                    const credit =
                        (gold && category.winnerCredit) || credits[film.id]
                    return (
                        <li key={film.id} style={{ "--i": i } as CSSProperties}>
                            <VideoBox
                                film={film}
                                look={looks.get(film.id)!}
                                year={yearName}
                                seen={watched.has(film.id)}
                                index={i}
                                detail={
                                    gold
                                        ? ["Winner", credit]
                                              .filter(Boolean)
                                              .join(", ")
                                        : credit
                                }
                                gold={gold}
                                onToggle={toggleFilm}
                            />
                        </li>
                    )
                }),
            ]
            return {
                key: id,
                span: isTwo ? 2 : 1,
                render: spans => (
                    <Section
                        key={id}
                        id={id}
                        name={name}
                        index={index}
                        seen={countIn(category, film => watched.has(film))}
                        total={countIn(category, () => true)}
                        spans={spans}
                        justFinished={
                            justMarked !== null &&
                            category.filmIds.includes(justMarked)
                        }
                        piles={
                            isTwo
                                ? [
                                      pile(
                                          stacked.filter((_, i) => i % 2 === 0),
                                          true,
                                      ),
                                      pile(
                                          stacked.filter((_, i) => i % 2 === 1),
                                          false,
                                      ),
                                  ]
                                : [pile(stacked, true)]
                        }
                    />
                ),
            }
        })

    const filmGroups =
        view === "film"
            ? groupFilms(
                  year.films.filter(film => passes(film.id, film.wins > 0)),
                  sort,
                  watched,
              )
            : []

    const filmBlocks = (): Block[] =>
        filmGroups.map(({ id, name, films, wide }, index) => {
            const pile = (list: Film[]) => list.map((film, i) => entry(film, i))
            return {
                key: id,
                span: wide ? 2 : 1,
                render: spans => (
                    <Section
                        key={id}
                        id={id}
                        name={name}
                        index={index}
                        seen={films.filter(film => watched.has(film.id)).length}
                        total={films.length}
                        spans={spans}
                        justFinished={films.some(({ id }) => id === justMarked)}
                        piles={
                            wide ? splitPile(films).map(pile) : [pile(films)]
                        }
                    />
                ),
            }
        })

    const nextBlock: Block = {
        key: "next",
        span: 1,
        render: spans => (
            <section
                key="next"
                className="bay next"
                style={{ "--s3": spans[0], "--s2": spans[1] } as CSSProperties}
            >
                <div className="pitch">
                    {upNext.length > 0 ? (
                        <>
                            <h2>
                                Biggest {upNext.length > 1 ? "films" : "film"}{" "}
                                you haven’t seen
                            </h2>
                            <p>
                                {upNext.length > 1
                                    ? "Watch these and you’d knock"
                                    : "Watch it and you’d knock"}{" "}
                                out another{" "}
                                {plural(
                                    upNext.reduce((n, f) => n + f.noms, 0),
                                    "nomination",
                                )}
                                .
                            </p>
                        </>
                    ) : (
                        <h2>That’s every film. Go to bed.</h2>
                    )}
                </div>
                {upNext.length > 0 && (
                    <div className="piles">
                        <ul>
                            {upNext.map((film, i) =>
                                entry(film, i, view === "film"),
                            )}
                        </ul>
                    </div>
                )}
            </section>
        ),
    }

    const emptyBlock: Block = {
        key: "empty",
        span: 2,
        render: spans => (
            <section
                key="empty"
                className="bay"
                style={
                    {
                        "--room": roomColor(0),
                        "--s3": spans[0],
                        "--s2": spans[1],
                    } as CSSProperties
                }
            >
                <div className="pitch">
                    <h2>
                        {filter === "watched"
                            ? "Nothing marked yet"
                            : "Nothing left to see"}
                    </h2>
                    <p>
                        {filter === "watched"
                            ? "Press a film when you’ve seen it and it’ll show up here."
                            : `You’ve seen every film nominated in ${yearName}.`}
                    </p>
                    <button type="button" onClick={() => setFilter("all")}>
                        Show every film
                    </button>
                </div>
            </section>
        ),
    }

    const found = view === "category" ? categoryBlocks() : filmBlocks()
    const blocks = found.length ? found : [emptyBlock]
    blocks.splice(view === "film" ? 1 : blocks.length, 0, nextBlock)
    const wanted = blocks.map(({ span }) => span)
    const threes = fillRows(wanted, 3)
    const twos = fillRows(wanted, 2)

    const filters = FILTERS.filter(
        ({ id }) => id !== "winners" || year.hasWinners,
    )
    const places = view === "category" ? year.categories : filmGroups

    return (
        <div
            className={`page ${isLive ? "live" : ""}`}
            style={{ "--carpet": CARPET } as CSSProperties}
        >
            <header>
                <Header
                    year={year}
                    progress={progress}
                    isSignedIn={account.isSignedIn}
                    onSignIn={account.open}
                    accountMenu={
                        <AccountMenu
                            ref={accountMenu}
                            username={account.username || "Account"}
                            letterboxd={letterboxd}
                            onSignOut={account.signOut}
                        />
                    }
                    onYear={next => {
                        window.location.hash = next
                            ? `/years/${next}`
                            : "/years"
                    }}
                    onReset={reset}
                    shareText={shareText}
                >
                    {isSignedIn && letterboxd.isNew && (
                        <button
                            type="button"
                            className="letterboxd"
                            onClick={() =>
                                accountMenu.current?.openLetterboxd()
                            }
                        >
                            Pull from Letterboxd
                        </button>
                    )}
                    {titlesFit && (
                        <button
                            type="button"
                            aria-expanded={showTitles}
                            onClick={toggleTitles}
                        >
                            {showTitles ? "Hide titles" : "Show titles"}
                        </button>
                    )}
                </Header>
                <Shelf
                    year={year}
                    looks={looks}
                    watched={watched}
                    showTitles={showTitles}
                    only={onShelf}
                    onFit={setTitlesFit}
                    onToggle={toggleFilm}
                />
            </header>

            <nav aria-label="Checklist">
                {/* Buttons where there's room, small menus on a phone. */}
                <div className="views" role="group" aria-label="Group by">
                    {VIEWS.map(({ id, label }) => (
                        <button
                            key={id}
                            type="button"
                            aria-pressed={view === id}
                            onClick={() => setView(id)}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                <Menu
                    className="compact"
                    icon="view"
                    name="Group by"
                    label={VIEWS.find(({ id }) => id === view)!.label}
                    value={view}
                    onChange={value => setView(value as View)}
                >
                    {VIEWS.map(({ id, label }) => (
                        <option key={id} value={id}>
                            {label}
                        </option>
                    ))}
                </Menu>
                <div className="filters" role="group" aria-label="Show">
                    {filters.map(({ id, label }) => (
                        <button
                            key={id}
                            type="button"
                            aria-pressed={filter === id}
                            onClick={() => changeFilter(id)}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                <Menu
                    className="compact"
                    icon="filter"
                    name="Show"
                    label={FILTERS.find(({ id }) => id === filter)!.label}
                    value={filter}
                    onChange={value => changeFilter(value as StatusFilter)}
                >
                    {filters.map(({ id, label }) => (
                        <option key={id} value={id}>
                            {label}
                        </option>
                    ))}
                </Menu>
                {view === "film" && (
                    <Menu
                        className="sort"
                        icon="sort"
                        name="Sort films"
                        label={SORTS[sort].label}
                        shortLabel={SORTS[sort].short}
                        value={sort}
                        onChange={value => setSort(value as FilmSort)}
                    >
                        {Object.entries(SORTS)
                            .filter(([id]) => id !== "wins" || year.hasWinners)
                            .map(([id, { label }]) => (
                                <option key={id} value={id}>
                                    {label}
                                </option>
                            ))}
                    </Menu>
                )}
                <Menu
                    className={`jump ${view}`}
                    name="Jump to"
                    label="Jump to…"
                    shortLabel="Jump to"
                    value=""
                    onChange={id =>
                        view === "category"
                            ? openCategory(id)
                            : setTarget({ id })
                    }
                >
                    <option value="" disabled>
                        Jump to…
                    </option>
                    {places.map(({ id, name }) => (
                        <option key={id} value={id}>
                            {name}
                        </option>
                    ))}
                </Menu>
            </nav>

            <main className="bays">
                {blocks.map((block, i) => block.render([threes[i], twos[i]]))}
            </main>

            <footer>
                <span>{getCeremonyEdition(yearName)}</span>
                <a href="#/years">Every year</a>
                <a
                    href="https://github.com/preraku/oscar-checklist"
                    target="_blank"
                    rel="noreferrer"
                >
                    Code on GitHub
                </a>
                {/* On phones, Reset lives down here instead of the header. */}
                {progress.seen > 0 && (
                    <button type="button" className="reset" onClick={reset}>
                        Reset {yearName}
                    </button>
                )}
            </footer>

            {account.isOpen && !account.isSignedIn && (
                <AuthModal
                    isLoginMode={account.isLoginMode}
                    error={account.error}
                    onToggleMode={account.toggleMode}
                    onClose={account.close}
                    onSubmit={account.submit}
                />
            )}

            <Toast
                isUp={isNoticeUp}
                big={
                    notice?.kind === "marked" &&
                    !isNudge &&
                    notice.film.noms >= BIG_FILM &&
                    year.films[notice.film.id] === notice.film
                        ? {
                              year: yearName,
                              filmId: notice.film.id,
                              look: looks.get(notice.film.id)!,
                          }
                        : undefined
                }
            >
                {notice?.kind === "marked" && !isNudge && (
                    <span>{markedMessage(notice, year.totalNominations)}</span>
                )}
                {isNudge && (
                    <>
                        <span>
                            Your list is only saved in this browser. Create an
                            account to keep it.
                        </span>
                        <div className="choices">
                            <button
                                type="button"
                                onClick={() => {
                                    hideNotice()
                                    account.openSignUp()
                                }}
                                tabIndex={isNoticeUp ? 0 : -1}
                            >
                                Create account
                            </button>
                            <button
                                type="button"
                                onClick={hideNotice}
                                tabIndex={isNoticeUp ? 0 : -1}
                            >
                                Not now
                            </button>
                        </div>
                    </>
                )}
                {notice?.kind === "cleared" && (
                    <>
                        <span>
                            Cleared {plural(notice.films.length, "film")}
                        </span>
                        <button
                            type="button"
                            onClick={undoReset}
                            tabIndex={isNoticeUp ? 0 : -1}
                        >
                            Undo
                        </button>
                    </>
                )}
                {notice?.kind === "pulled" && (
                    <>
                        <span>{pulledMessage(notice, yearName)}</span>
                        {Object.values(notice.added).flat().length > 0 && (
                            <button
                                type="button"
                                onClick={undoPull}
                                tabIndex={isNoticeUp ? 0 : -1}
                            >
                                Undo
                            </button>
                        )}
                    </>
                )}
            </Toast>
        </div>
    )
}

export default App
