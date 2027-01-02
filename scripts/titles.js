/*
 * Gets film titles ready to draw. Run `npm run titles` after adding or renaming
 * a film, or changing the typefaces in src/look.ts. It makes:
 *   src/assets/titles/  the title typefaces, cut down to the characters in use
 *   src/titleSizes.json how wide each title is, measured in a real browser
 */
import { writeFile } from "node:fs/promises"
import { chromium } from "@playwright/test"
import { format } from "prettier"
import { createServer } from "vite"

// The rest of the page uses all of Archivo, which comes from Google. Titles get
// a copy of their own: the "ā" in "Sirāt" would take another 86 KB of it.
const TYPEFACES = {
    archivo: "Archivo:wdth,wght@122,800",
    gabarito: "Gabarito:wght@900",
    jost: "Jost:wght@600",
    anton: "Anton",
    protest: "Protest+Strike",
    unbounded: "Unbounded:wght@700",
}

const download = async (url, headers) => {
    const response = await fetch(url, { headers })
    if (!response.ok) throw new Error(`${response.status} from ${url}`)
    return response
}

const server = await createServer({ server: { port: 0 }, logLevel: "error" })
await server.listen()
const browser = await chromium.launch()

try {
    const page = await browser.newPage()
    // Tests and this script share the same measuring code.
    const run = async name => {
        await page.goto(server.resolvedUrls.local[0])
        return page.evaluate(
            `import("/scripts/measureTitles.ts").then(m => m.${name}())`,
        )
    }

    const characters = await run("titleCharacters")
    // Google sends the smallest format only to browsers it recognizes.
    const headers = {
        "User-Agent": await page.evaluate(() => navigator.userAgent),
    }
    for (const [name, family] of Object.entries(TYPEFACES)) {
        const css = await download(
            `https://fonts.googleapis.com/css2?family=${family}&text=${encodeURIComponent(characters[name])}`,
            headers,
        ).then(response => response.text())
        const [, url] = css.match(/url\((.+?)\) format\('woff2'\)/)
        const font = Buffer.from(await (await download(url)).arrayBuffer())
        await writeFile(`src/assets/titles/${name}.woff2`, font)
        console.log(`${name}: ${font.length} bytes`)
    }

    const sizes = JSON.stringify(await run("measureTitles"))
    await writeFile(
        "src/titleSizes.json",
        await format(sizes, { parser: "json", tabWidth: 4 }),
    )
    console.log("Measured every title.")
} finally {
    await browser.close()
    await server.close()
}
