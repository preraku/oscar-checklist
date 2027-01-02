import React from "react"
import ReactDOM from "react-dom/client"
import Pages from "./Pages.tsx"
import { showText } from "./typefaces.ts"
import "./index.css"

const root = document.getElementById("root");
if (!root) throw new Error("Root element not found");
ReactDOM.createRoot(root).render(
    <React.StrictMode>
        <Pages />
    </React.StrictMode>,
)
showText()
