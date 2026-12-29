import { useEffect, useRef, type FormEvent } from "react"

export type AuthModalProps = {
    isLoginMode: boolean
    error: string
    onToggleMode: () => void
    onClose: () => void
    onSubmit: (e: FormEvent<HTMLFormElement>) => void
}

const AuthModal = ({
    isLoginMode,
    error,
    onToggleMode,
    onClose,
    onSubmit,
}: AuthModalProps) => {
    const dialogRef = useRef<HTMLDialogElement>(null)

    useEffect(() => {
        const dialog = dialogRef.current
        dialog?.showModal()
        return () => dialog?.close()
    }, [])

    return (
        <dialog
            ref={dialogRef}
            className="auth"
            aria-labelledby="auth-title"
            onCancel={event => {
                event.preventDefault()
                onClose()
            }}
            onClick={event => {
                if (event.target === event.currentTarget) onClose()
            }}
        >
            <form onSubmit={onSubmit}>
                <h2 id="auth-title">
                    {isLoginMode ? "Sign in" : "Create an account"}
                </h2>
                <p>
                    {isLoginMode
                        ? "Your list follows you to any device."
                        : "The films you’ve marked come with you."}
                </p>
                {error && (
                    <p role="alert" className="error">
                        {error}
                    </p>
                )}
                <label>
                    Username
                    <input
                        type="text"
                        name="username"
                        autoComplete="username"
                        autoCapitalize="none"
                        required
                    />
                </label>
                <label>
                    Password
                    <input
                        type="password"
                        name="password"
                        autoComplete={
                            isLoginMode ? "current-password" : "new-password"
                        }
                        required
                    />
                </label>
                <button type="submit" className="go">
                    {isLoginMode ? "Sign in" : "Create account"}
                </button>
                <div className="also">
                    <button type="button" onClick={onToggleMode}>
                        {isLoginMode
                            ? "Create an account"
                            : "I already have an account"}
                    </button>
                    <button type="button" onClick={onClose}>
                        Cancel
                    </button>
                </div>
            </form>
        </dialog>
    )
}

export default AuthModal
