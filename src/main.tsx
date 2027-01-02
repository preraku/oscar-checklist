import React from "react"
import ReactDOM from "react-dom/client"
import Pages from "./Pages.tsx"
import { drawPage } from "./typefaces.ts"
import "./index.css"

const root = document.getElementById("root");
if (!root) throw new Error("Root element not found");
drawPage(() =>
    ReactDOM.createRoot(root).render(
        <React.StrictMode>
            <Pages />
        </React.StrictMode>,
    ),
)
