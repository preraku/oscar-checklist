import { useState, type FormEvent } from "react"
import { API_URL } from "./constants.ts"

type Handlers = {
    /** Called after signing up too. */
    onSignIn: () => Promise<void>
    onSignOut: () => void
}

/** Signing in, signing up and signing out. */
export const useAccount = ({ onSignIn, onSignOut }: Handlers) => {
    const [token, setToken] = useState(
        () => localStorage.getItem("token") || "",
    )
    const [username, setUsername] = useState(
        () => localStorage.getItem("username") || "",
    )
    const [isOpen, setIsOpen] = useState(false)
    const [isLoginMode, setIsLoginMode] = useState(true)
    const [error, setError] = useState("")

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        const formData = new FormData(event.currentTarget)
        const name = String(formData.get("username") || "")
        const password = String(formData.get("password") || "")

        try {
            const endpoint = isLoginMode ? "/auth/login" : "/auth/signup"
            const response = await fetch(`${API_URL}${endpoint}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username: name, password }),
            })
            const data = await response.json()
            if (!response.ok) {
                setError(
                    data.message ||
                        (isLoginMode
                            ? "That username and password don’t match."
                            : "That didn’t work. Try another username."),
                )
                return
            }

            localStorage.setItem("username", name)
            localStorage.setItem("token", data.token)
            setToken(data.token)
            setUsername(name)
            setError("")
            setIsOpen(false)
            await onSignIn()
        } catch {
            setError(
                "Can’t reach the server. Check your connection and try again.",
            )
        }
    }

    const signOut = () => {
        localStorage.removeItem("username")
        localStorage.removeItem("token")
        setToken("")
        setUsername("")
        setError("")
        onSignOut()
    }

    return {
        isSignedIn: Boolean(token),
        username,
        isOpen,
        isLoginMode,
        error,
        open: () => {
            setIsLoginMode(true)
            setIsOpen(true)
        },
        openSignUp: () => {
            setIsLoginMode(false)
            setIsOpen(true)
        },
        close: () => {
            setError("")
            setIsOpen(false)
        },
        toggleMode: () => {
            setError("")
            setIsLoginMode(mode => !mode)
        },
        submit,
        signOut,
    }
}
