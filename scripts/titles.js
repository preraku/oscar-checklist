/*
 * Gets typefaces and film titles ready to draw. Run `npm run titles` after
 * adding or renaming a film, or changing the typefaces in src/look.ts. It makes:
 *   src/assets/titles/       title typefaces, cut down to the characters in use
 *   src/assets/archivo*.woff2 the typeface for everything else, also cut down
 *   src/titleSizes.json      how wide each title is, measured in a real browser
 */
import { readdir, readFile, writeFile } from "node:fs/promises"
import { chromium } from "@playwright/test"
import { format } from "prettier"
import { createServer } from "vite"

// Titles get their own small copy of Archivo, so they can be there from the
// start. The rest of the page needs all its widths and weights.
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

/** Cuts a typeface down to some characters, and saves it. */
const save = async (path, family, characters, headers) => {
    const css = await download(
        `https://fonts.googleapis.com/css2?family=${family}&text=${encodeURIComponent(characters)}`,
        headers,
    ).then(response => response.text())
    const [, url] = css.match(/url\((.+?)\) format\('woff2'\)/)
    const font = Buffer.from(await (await download(url)).arrayBuffer())
    await writeFile(path, font)
    console.log(`${path}: ${font.length} bytes`)
}

/** What a keyboard types, and any accents or symbols in the code and data. */
const pageCharacters = async () => {
    const keyboard = Array.from({ length: 95 }, (_, i) =>
        String.fromCodePoint(0x20 + i),
    )
    const files = (await readdir("src", { recursive: true })).filter(file =>
        /\.tsx?$/.test(file),
    )
    const code = await Promise.all(
        files.map(file => readFile(`src/${file}`, "utf8")),
    )
    const all = [...new Set([...keyboard, ...code.join("")])].sort()
    const isAccented = character => /[\u00c0-\u024f]/.test(character)
    return {
        plain: all.filter(c => c >= " " && !isAccented(c)).join(""),
        accented: all.filter(isAccented).join(""),
    }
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
        const path = `src/assets/titles/${name}.woff2`
        await save(path, family, characters[name], headers)
    }
    // Accents take up a lot of room, so they only load on a page that has some.
    const archivo = "Archivo:wdth,wght@62..125,400..900"
    const { plain, accented } = await pageCharacters()
    await save("src/assets/archivo.woff2", archivo, plain, headers)
    await save("src/assets/archivo-accents.woff2", archivo, accented, headers)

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
