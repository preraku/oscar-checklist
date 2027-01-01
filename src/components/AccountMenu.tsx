import {
    forwardRef,
    useEffect,
    useImperativeHandle,
    useRef,
    useState,
    type FormEvent,
} from "react"
import { flushSync } from "react-dom"

export type AccountMenuProps = {
    username: string
    letterboxd: {
        /** The name used last time. */
        name: string
        isPulling: boolean
        /** A name that was pulled from moments ago, and can wait. */
        restingName: string
        error: string
        clearError: () => void
        loadName: () => void
        /** Resolves to false if the name was no good. */
        pull: (name: string) => Promise<boolean>
    }
    onSignOut: () => void
}

export type AccountMenuHandle = {
    /** Opens the menu, ready for a Letterboxd username. */
    openLetterboxd: () => void
}

/** Your name, with a menu for Letterboxd and signing out. */
const AccountMenu = forwardRef<AccountMenuHandle, AccountMenuProps>(
    function AccountMenu({ username, letterboxd, onSignOut }, ref) {
        const { isPulling, restingName, error, clearError, loadName } =
            letterboxd
        const [isOpen, setIsOpen] = useState(false)
        const [typed, setTyped] = useState<string | null>(null)
        const root = useRef<HTMLDivElement>(null)
        const opener = useRef<HTMLButtonElement>(null)
        const input = useRef<HTMLInputElement>(null)

        const name = typed ?? letterboxd.name
        const isResting =
            restingName !== "" && name.trim().toLowerCase() === restingName

        const open = () => {
            setTyped(null)
            clearError()
            loadName()
            setIsOpen(true)
        }
        useImperativeHandle(ref, () => ({
            openLetterboxd: () => {
                // Phones only bring up the keyboard during the tap itself.
                flushSync(open)
                input.current?.focus()
            },
        }))

        useEffect(() => {
            if (!isOpen) return
            const onPointerDown = (event: PointerEvent) => {
                if (!root.current?.contains(event.target as Node))
                    setIsOpen(false)
            }
            const onKeyDown = (event: KeyboardEvent) => {
                if (event.key !== "Escape") return
                setIsOpen(false)
                opener.current?.focus()
            }
            document.addEventListener("pointerdown", onPointerDown)
            document.addEventListener("keydown", onKeyDown)
            return () => {
                document.removeEventListener("pointerdown", onPointerDown)
                document.removeEventListener("keydown", onKeyDown)
            }
        }, [isOpen])

        const submit = async (event: FormEvent) => {
            event.preventDefault()
            if (isPulling || isResting) return
            if (!(await letterboxd.pull(name))) return
            // Out of the way, so you can watch the films being ticked.
            setIsOpen(false)
            opener.current?.focus({ preventScroll: true })
        }

        return (
            <div className="account" ref={root}>
                <button
                    ref={opener}
                    type="button"
                    className={isPulling ? "pulling" : undefined}
                    aria-expanded={isOpen}
                    aria-controls="account-menu"
                    aria-label={
                        isPulling
                            ? `${username}, pulling from Letterboxd`
                            : username
                    }
                    title={username}
                    onClick={() => (isOpen ? setIsOpen(false) : open())}
                >
                    {isPulling ? (
                        <span className="dots" aria-hidden="true">
                            <i />
                            <i />
                            <i />
                        </span>
                    ) : (
                        // Stands in for the name on phones
                        <svg
                            className="person"
                            viewBox="0 0 20 20"
                            aria-hidden="true"
                        >
                            <circle cx="10" cy="6" r="4" />
                            <path d="M2.5 18.5a7.5 7.5 0 0 1 15 0" />
                        </svg>
                    )}
                    <span className="who">{username}</span>
                    <svg
                        className="chevron"
                        viewBox="0 0 12 8"
                        aria-hidden="true"
                    >
                        <path d="m1 1 5 5 5-5" />
                    </svg>
                </button>
                {isOpen && (
                    <div id="account-menu" className="panel">
                        <form onSubmit={submit}>
                            <h2>Pull from Letterboxd</h2>
                            <p id="letterboxd-help" className="help">
                                Films must be <b>Logged</b>, not just{" "}
                                <b>Watched</b>
                            </p>
                            <div className="row">
                                <input
                                    ref={input}
                                    type="text"
                                    name="letterboxd"
                                    aria-label="Letterboxd username"
                                    placeholder="Letterboxd username"
                                    autoComplete="off"
                                    autoCapitalize="none"
                                    autoCorrect="off"
                                    spellCheck={false}
                                    enterKeyHint="go"
                                    required
                                    aria-invalid={error !== ""}
                                    aria-describedby="letterboxd-help"
                                    value={name}
                                    onChange={event => {
                                        setTyped(event.target.value)
                                        clearError()
                                    }}
                                />
                                <button
                                    type="submit"
                                    className="go"
                                    aria-disabled={isPulling || isResting}
                                >
                                    {isPulling
                                        ? "Pulling…"
                                        : isResting
                                          ? "Pulled"
                                          : "Pull"}
                                </button>
                            </div>
                            {error && (
                                <p role="alert" className="error">
                                    {error}
                                </p>
                            )}
                        </form>
                        <div className="you">
                            <b>{username}</b>
                            <button type="button" onClick={onSignOut}>
                                Sign out
                            </button>
                        </div>
                    </div>
                )}
            </div>
        )
    },
)

export default AccountMenu
