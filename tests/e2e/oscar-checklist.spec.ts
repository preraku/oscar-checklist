import { test, expect, type Page } from "@playwright/test"
import titleSizes from "../../src/titleSizes.json" with { type: "json" }

const YEAR = "2026"
const pathFor = (year: string) => `/oscar-checklist/#/years/${year}`
const BASE_PATH = pathFor(YEAR)
const TOTALS = { 2024: 120, 2025: 120, 2026: 125 }

// Nothing here may reach the real server.
test.beforeEach(async ({ page }) => {
    await page.route("**/*.workers.dev/**", route => route.abort())
})

const box = (page: Page, title: string | RegExp) =>
    page.getByRole("checkbox", { name: title }).first()

const getStored = async (page: Page, year = YEAR): Promise<number[]> =>
    page.evaluate(
        key => JSON.parse(localStorage.getItem(key) || "[]"),
        `watchedMovies-${year}`,
    )

test("marking a film updates every category and the totals", async ({
    page,
}) => {
    await page.goto(BASE_PATH)
    await expect(page.getByRole("heading", { name: /Oscars/ })).toBeVisible()
    await expect(page.getByText(/You’ve seen 0 of 50 films/)).toBeVisible()

    const directing = page.locator("#award-directing")
    const sound = page.locator("#award-sound")
    await directing.getByRole("checkbox", { name: "Sinners" }).click()

    await expect(sound.getByRole("checkbox", { name: "Sinners" })).toBeChecked()
    await expect(directing.getByText("1 of 5")).toBeVisible()
    await expect(
        page.getByText(/1 of 50 films.*16 of 125 nominations.*1 of 14 winners/),
    ).toBeVisible()
    const message = page.getByRole("status")
    await expect(message).toContainText("16 nominations down!")
    expect(await getStored(page)).toEqual([3])

    await sound.getByRole("checkbox", { name: "Sinners" }).click()
    await expect(
        directing.getByRole("checkbox", { name: "Sinners" }),
    ).not.toBeChecked()
    // Sooner than it would go by itself, so unticking has no message of its own.
    await expect(message).toBeHidden({ timeout: 1500 })
    expect(await getStored(page)).toEqual([])
})

for (const [year, total] of Object.entries(TOTALS)) {
    test(`${year} counts every nomination, doubles included`, async ({
        page,
    }) => {
        await page.goto(pathFor(year))
        await expect(
            page.getByText(new RegExp(`0 of ${total} nominations`)),
        ).toBeVisible()
    })
}

test("a film nominated twice in one category counts twice", async ({
    page,
}) => {
    await page.goto(BASE_PATH)
    const category = page.locator("#award-actor-in-a-supporting-role")
    await category
        .getByRole("checkbox", { name: /One Battle after Another/ })
        .click()
    await expect(category.getByText("2 of 5")).toBeVisible()
    await expect(
        category.getByRole("checkbox", { name: /Winner, Sean Penn/ }),
    ).toBeChecked()
})

test("reset clears the list and undo restores it", async ({ page }) => {
    await page.goto(BASE_PATH)
    await box(page, /^Sinners/).click()
    await box(page, /^Weapons/).click()
    expect(await getStored(page)).toHaveLength(2)

    await page.getByRole("button", { name: "Reset" }).first().click()
    await expect(box(page, /^Sinners/)).not.toBeChecked()
    expect(await getStored(page)).toEqual([])

    await page.getByRole("button", { name: "Undo" }).click()
    await expect(box(page, /^Sinners/)).toBeChecked()
    await expect(box(page, /^Weapons/)).toBeChecked()
    expect(await getStored(page)).toHaveLength(2)
})

test("jumping to a category updates the url and scrolls", async ({ page }) => {
    await page.goto(BASE_PATH)
    await page.getByLabel("Jump to").selectOption({ label: "Directing" })
    await expect(page).toHaveURL(/award=award-directing/)
    await expect(
        page.getByRole("heading", { name: "Directing" }),
    ).toBeInViewport()
})

test("a link to a category opens there", async ({ page }) => {
    await page.goto(`/oscar-checklist/?award=award-sound#/years/${YEAR}`)
    await expect(page.getByRole("heading", { name: "Sound" })).toBeInViewport()
})

test("changing year doesn't go back to a linked category", async ({ page }) => {
    const top = () => page.evaluate(() => window.scrollY)
    const sound = page.getByRole("heading", { name: "Sound" })
    const yearMenu = page.getByLabel("Select awards year")
    await page.goto(`/oscar-checklist/?award=award-sound#/years/${YEAR}`)
    await expect(sound).toBeInViewport()

    // Let the glide to Sound finish, or its last few pixels land on top of this.
    let last = -1
    await expect
        .poll(async () => {
            const before = last
            last = await top()
            return last > 0 && last === before
        })
        .toBe(true)
    await page.evaluate(() => window.scrollTo(0, 0))
    await yearMenu.selectOption("2025")
    await expect(page).toHaveURL(/oscar-checklist\/#\/years\/2025/)
    await page.waitForTimeout(700) // Long enough for a jump to show up
    expect(await top()).toBe(0)

    // Nor by way of the page with every year, or the back button.
    await page.getByLabel("Jump to").selectOption({ label: "Sound" })
    await expect(sound).toBeInViewport()
    await yearMenu.selectOption("Every year")
    await page.getByRole("link", { name: /2024/ }).click()
    await expect(page).toHaveURL(/oscar-checklist\/#\/years\/2024/)
    await page.waitForTimeout(700)
    expect(await top()).toBe(0)
    await page.goBack()
    await expect(page).toHaveURL(/oscar-checklist\/#\/years$/)
})

test("every kind of address opens the right page", async ({ page }) => {
    const visit = async (hash: string) => {
        await page.goto("about:blank")
        await page.goto(`/oscar-checklist/${hash}`)
    }
    for (const hash of ["#/years", "#/years/"]) {
        await visit(hash)
        await expect(
            page.getByRole("heading", { name: "Every year" }),
        ).toBeVisible()
    }
    for (const [hash, year] of [
        ["#/years/2024", "2024"],
        ["#/years/2024/", "2024"],
        ["", YEAR],
        ["#/", YEAR],
        ["#/years/1900", YEAR],
    ]) {
        await visit(hash)
        await expect(page.locator("h1 select")).toHaveValue(year)
    }
})

test("boxes don't wait for the typefaces, or move when they arrive", async ({
    page,
}) => {
    let arrive = () => {}
    const arrival = new Promise<void>(resolve => (arrive = resolve))
    await page.route(/\.woff2/, async route => {
        await arrival
        await route.continue()
    })
    await page.goto(BASE_PATH, { waitUntil: "commit" })
    await expect(box(page, /^Sinners/)).toBeVisible()
    const title = page.locator(".tape .title").first()
    await expect(title).toHaveCSS("opacity", "0")

    // A name that only just fits can still wrap differently further down.
    const places = () =>
        page.locator(".tape, .spine, .bay").evaluateAll(elements =>
            elements
                .map(element => element.getBoundingClientRect())
                .filter(({ y }) => y < window.innerHeight)
                .map(({ x, y, width, height }) =>
                    [x, y, width, height].map(Math.round).join(),
                ),
        )
    const before = await places()
    arrive()
    await expect(title).toHaveCSS("opacity", "1")
    expect(await places()).toEqual(before)
})

test("text shows up even if the typefaces never do", async ({ page }) => {
    await page.route(/\.woff2/, route => route.abort())
    await page.goto(BASE_PATH)
    await expect(page.locator(".tape .title").first()).toHaveCSS("opacity", "1")
})

test("every title has been measured", async ({ page }) => {
    await page.goto(BASE_PATH)
    const now: typeof titleSizes = await page.evaluate(
        'import("/scripts/measureTitles.ts").then(m => m.measureTitles())',
    )
    const hint = "Run `npm run titles` and commit what it changes"
    expect(titleSizes.spines, hint).toEqual(now.spines)
    for (const year of Object.keys(now.widths) as (keyof typeof now.widths)[]) {
        expect(titleSizes.widths[year]?.length, hint).toBe(
            now.widths[year].length,
        )
        now.widths[year].forEach((width, id) =>
            expect(
                Math.abs(titleSizes.widths[year][id] - width),
                `${year} film ${id}. ${hint}`,
            ).toBeLessThan(0.05),
        )
    }
})

test("year menu switches the route and the list", async ({ page }) => {
    await page.goto(BASE_PATH)
    await box(page, /^Sinners/).click()
    await page.getByLabel("Select awards year").selectOption("2024")
    await expect(page).toHaveURL(/#\/years\/2024/)
    await expect(page.getByText(/You’ve seen 0 of 53 films/)).toBeVisible()
    await expect(box(page, /^Oppenheimer/)).toBeVisible()
    expect(await getStored(page, "2024")).toEqual([])
})

test("year menu opens the page with every year", async ({ page }) => {
    await page.goto(BASE_PATH)
    await page
        .getByLabel("Select awards year")
        .selectOption({ label: "Every year" })
    await expect(page).toHaveURL(/#\/years$/)
    await expect(
        page.getByRole("heading", { name: "Every year" }),
    ).toBeVisible()
    await page.goBack()
    await expect(page.getByLabel("Select awards year")).toHaveValue(YEAR)
})

test("the shelf opens on a first visit, then remembers your choice", async ({
    page,
}) => {
    const hide = page.getByRole("button", { name: "Hide titles" })
    const show = page.getByRole("button", { name: "Show titles" })

    await page.goto(BASE_PATH)
    await expect(hide).toBeVisible()

    // Marking a film doesn't close it under you, but the next visit is short.
    await box(page, /^Sinners/).click()
    await expect(hide).toBeVisible()
    await page.reload()
    await expect(show).toBeVisible()

    await show.click()
    await page.reload()
    await expect(hide).toBeVisible()
})

test("share copies progress to clipboard", async ({ page }) => {
    await page.goto(BASE_PATH)
    await page.getByRole("button", { name: "Share" }).click()
    await expect(page.getByRole("button", { name: "Copied!" })).toBeVisible()

    const text = await page.evaluate(() => navigator.clipboard.readText())
    expect(text).toContain("I've watched")
    expect(text).toContain(`#/years/${YEAR}`)
})

test("filters and sorts films", async ({ page }) => {
    await page.goto(BASE_PATH)
    await box(page, /^Sinners/).click()

    const shelf = page.getByRole("group", { name: /Wider means/ })
    const nav = page.getByRole("navigation")
    await page.evaluate(() => window.scrollTo(0, 0))
    const navTop = (await nav.boundingBox())?.y
    await expect(shelf.getByRole("button")).toHaveCount(50)

    await page.getByRole("button", { name: "Winners", exact: true }).click()
    await expect(shelf.getByRole("button")).toHaveCount(14)
    expect((await nav.boundingBox())?.y).toBe(navTop)
    const directing = page.locator("#award-directing")
    await expect(directing.getByRole("checkbox")).toHaveCount(1)
    await expect(directing.getByText("1 of 5")).toBeVisible()

    await page.getByRole("button", { name: "Seen", exact: true }).click()
    await expect(shelf.getByRole("button")).toHaveCount(1)
    expect((await nav.boundingBox())?.y).toBe(navTop)
    await expect(directing.getByRole("checkbox")).toHaveCount(1)
    await expect(page.locator("#award-casting")).toBeVisible()
    await expect(page.locator("#award-documentary-short-film")).toHaveCount(0)

    await page.getByRole("button", { name: "All", exact: true }).click()
    await page.getByRole("button", { name: "By film" }).click()
    await expect(
        page.getByRole("heading", { name: "Five or more nominations" }),
    ).toBeVisible()
    await page.getByLabel("Sort films").selectOption("wins")
    await expect(
        page.getByRole("heading", { name: "Won an Oscar" }),
    ).toBeVisible()
})

test("every film has a poster stored with the site", async ({ page }) => {
    const films = { 2024: 53, 2025: 50, 2026: 50 }
    for (const [year, count] of Object.entries(films)) {
        await page.goto(pathFor(year))
        // Posters load once a film is marked, so mark them all.
        await page.evaluate(
            ([year, count]) => {
                const ids = Array.from({ length: count }, (_, id) => id)
                localStorage.setItem(
                    `watchedMovies-${year}`,
                    JSON.stringify(ids),
                )
            },
            [year, count] as const,
        )
        await page.reload()
        const posters = page.locator("main .art img")
        await expect(posters).not.toHaveCount(0)
        const problems = () =>
            posters.evaluateAll(images =>
                (images as HTMLImageElement[])
                    // They'd wait to be scrolled to.
                    .map(image => {
                        image.loading = "eager"
                        return image
                    })
                    .filter(
                        image =>
                            !image.naturalWidth ||
                            new URL(image.src).origin !== location.origin,
                    )
                    .map(image => image.src),
            )
        await expect.poll(problems).toEqual([])
        // A poster that fails to load is taken away, so count them too.
        const without = page
            .locator("main .tape")
            .filter({ hasNot: page.locator(".art img") })
        await expect(without).toHaveCount(0)
    }
})

test("posters further down the page wait to be scrolled to", async ({
    page,
}) => {
    await page.addInitScript(() => {
        const ids = Array.from({ length: 50 }, (_, id) => id)
        localStorage.setItem("watchedMovies-2026", JSON.stringify(ids))
    })
    await page.goto(BASE_PATH)
    const poster = (title: RegExp) => box(page, title).locator(".art img")
    await expect(poster(/^Sinners/)).toHaveClass("in")
    // Only up for one award, near the bottom.
    const last = poster(/^The Devil Is Busy/)
    await expect(last).toHaveClass("waiting")
    await last.scrollIntoViewIfNeeded()
    await expect(last).toHaveClass("in")
})

test("more nominations make a wider box on the shelf", async ({ page }) => {
    // One film with many nominations, one with a few, one with a single one.
    const films = {
        2024: ["Oppenheimer", "Napoleon", "Elemental"],
        2025: ["Emilia Pérez", "Nosferatu", "Yuck!"],
        2026: ["Sinners", "Bugonia", "Elio"],
    }
    for (const [year, titles] of Object.entries(films)) {
        await page.goto(pathFor(year))
        const shelf = page.getByRole("group", { name: /Wider means/ })
        for (const filter of ["All", "Not seen"]) {
            await page
                .getByRole("button", { name: filter, exact: true })
                .click()
            const widths = []
            for (const title of titles) {
                const spine = shelf.getByRole("button", { name: title })
                widths.push((await spine.boundingBox())?.width ?? 0)
            }
            const [many, few, one] = widths
            expect(many).toBeGreaterThan(few)
            expect(few).toBeGreaterThan(one)
        }
    }
})

test("filtering keeps your place in the list", async ({ page }) => {
    await page.goto(BASE_PATH)
    await box(page, /^Sinners/).click()
    await page.getByLabel("Jump to").selectOption({ label: "Cinematography" })
    const heading = page.getByRole("heading", { name: "Cinematography" })
    // Wait for the page to finish gliding there.
    const top = async () => Math.round((await heading.boundingBox())?.y ?? 0)
    await expect.poll(top).toBe(80)

    for (const name of ["Winners", "Seen", "Not seen", "All"]) {
        await page.getByRole("button", { name, exact: true }).click()
        await expect.poll(top).toBe(80)
    }
})

test("moving back with the keyboard never hides the box you're on", async ({
    page,
}) => {
    await page.goto(BASE_PATH)
    await page.locator("#award-directing").getByRole("checkbox").last().focus()
    for (let i = 0; i < 20; i++) {
        await page.keyboard.press("Shift+Tab")
        const hidden = await page.evaluate(() => {
            const box = document.activeElement
            const heading = box?.closest(".bay")?.querySelector(".hd")
            if (!box || !heading) return 0
            return (
                heading.getBoundingClientRect().bottom -
                box.getBoundingClientRect().top
            )
        })
        expect(hidden).toBeLessThanOrEqual(1)
    }
})

test("a film's category link opens that category", async ({ page }) => {
    await page.goto(BASE_PATH)
    await page.getByRole("button", { name: "By film" }).click()
    await page
        .getByRole("listitem")
        .filter({ has: page.getByRole("checkbox", { name: /^F1/ }) })
        .getByRole("link", { name: "Film Editing" })
        .click()
    const editing = page.locator("#award-film-editing")
    await expect(editing.getByRole("checkbox", { name: /^F1/ })).toBeFocused()
    await expect(page).toHaveURL(/award=award-film-editing#\/years\/2026/)
})

test.describe("signed in", () => {
    const API = "**/api/v1/movies**"

    test("an early tap is added to the saved list, not written over it", async ({
        page,
    }) => {
        const pushed: number[][] = []
        let release = () => {}
        const held = new Promise<void>(resolve => (release = resolve))
        await page.addInitScript(() => localStorage.setItem("token", "test"))
        await page.route(API, async route => {
            if (route.request().method() === "POST") {
                pushed.push(route.request().postDataJSON().movies)
                return route.fulfill({ json: {} })
            }
            await held
            return route.fulfill({ json: [1, 6] })
        })

        await page.goto(BASE_PATH)
        await box(page, /^Sinners/).click()
        expect(pushed).toEqual([])
        release()

        await expect(page.getByText(/You’ve seen 3 of 50 films/)).toBeVisible()
        expect(pushed.length).toBeGreaterThan(0)
        for (const movies of pushed)
            expect([...movies].sort((a, b) => a - b)).toEqual([1, 3, 6])
    })

    test("signing in loads the saved list and signing out clears it", async ({
        page,
    }) => {
        await page.route("**/auth/login", route =>
            route.request().postDataJSON().password === "right"
                ? route.fulfill({ json: { token: "test" } })
                : route.fulfill({
                      status: 401,
                      json: { message: "Invalid credentials" },
                  }),
        )
        await page.route(API, route => route.fulfill({ json: [1, 6] }))

        await page.goto(BASE_PATH)
        await page.getByRole("button", { name: "Sign in" }).click()
        const dialog = page.getByRole("dialog", { name: "Sign in" })
        await dialog.getByLabel("Username").fill("someone")
        await dialog.getByLabel("Password").fill("wrong")
        await dialog.getByRole("button", { name: "Sign in" }).click()
        await expect(dialog.getByRole("alert")).toHaveText(
            "Invalid credentials",
        )

        await dialog.getByLabel("Password").fill("right")
        await dialog.getByRole("button", { name: "Sign in" }).click()
        await expect(dialog).toBeHidden()
        await expect(page.getByText(/You’ve seen 2 of 50 films/)).toBeVisible()

        await page.getByRole("button", { name: "someone" }).click()
        // Phones have no room for your name outside the menu
        await expect(
            page.locator("#account-menu").getByText("someone"),
        ).toBeVisible()
        await page.getByRole("button", { name: "Sign out" }).click()
        await expect(page.getByText(/You’ve seen 0 of 50 films/)).toBeVisible()
        await expect(
            page.getByRole("button", { name: "Sign in" }),
        ).toBeVisible()
    })
})

test.describe("pulling from Letterboxd", () => {
    type Check = { username: string; year: string; movies: number[] }

    /** A signed-in page whose server has these films logged on Letterboxd. */
    const start = async (
        page: Page,
        {
            logged = {},
            saved = {},
            name = "filmfan",
            check,
            save = () => 200,
        }: {
            logged?: Record<string, number[]>
            saved?: Record<string, number[]>
            /** The Letterboxd name on the account. */
            name?: string | null
            /** Runs before each check. Return true to have it refused. */
            check?: (asked: Check, count: number) => Promise<boolean> | boolean
            /** The status of each attempt to save. */
            save?: (count: number) => number
        },
    ) => {
        const checks: Check[] = []
        const edits: unknown[] = []
        await page.addInitScript(() => {
            localStorage.setItem("token", "test")
            localStorage.setItem("username", "someone")
        })
        await page.route("**/api/v1/**", async route => {
            const request = route.request()
            const url = new URL(request.url())
            const body = request.postDataJSON()
            if (url.pathname.endsWith("/check")) {
                checks.push(body)
                const stopped = (await check?.(body, checks.length)) ?? false
                const films = stopped ? [] : (logged[body.year] ?? [])
                return route.fulfill({
                    json: {
                        logged: films.filter(id => body.movies.includes(id)),
                        stopped,
                    },
                })
            }
            if (url.pathname.endsWith("/letterboxd")) {
                if (request.method() === "GET")
                    return route.fulfill({ json: { username: name } })
                return body.username === "nobody"
                    ? route.fulfill({
                          status: 404,
                          json: { ok: false, message: "There’s no “nobody”" },
                      })
                    : route.fulfill({
                          json: { ok: true, username: body.username },
                      })
            }
            if (request.method() === "PATCH") {
                edits.push(body)
                return route.fulfill({ status: save(edits.length), json: {} })
            }
            const year = url.searchParams.get("year") ?? ""
            return route.fulfill({ json: saved[year] ?? [] })
        })
        await page.goto(BASE_PATH)
        return { checks, edits }
    }

    const opener = (page: Page) =>
        page.getByRole("button", { name: /^someone/ })
    const pull = async (page: Page) => {
        await opener(page).click()
        await expect(page.getByLabel("Letterboxd username")).toHaveValue(
            "filmfan",
        )
        await page.getByRole("button", { name: "Pull", exact: true }).click()
    }
    const toast = (page: Page) => page.getByRole("status")

    test("ticks logged films in every year, and undo takes them back", async ({
        page,
    }) => {
        const { checks, edits } = await start(page, {
            logged: { 2026: [1, 3], 2025: [5], 2024: [0, 52] },
            saved: { 2026: [6], 2025: [5] },
        })
        await expect(page.getByText(/You’ve seen 1 of 50 films/)).toBeVisible()
        await pull(page)

        await expect(toast(page)).toContainText(
            "Added 4 films from filmfan, 2 of them from other years",
        )
        await expect(page.getByLabel("Letterboxd username")).toBeHidden()
        await expect(page.getByText(/You’ve seen 3 of 50 films/)).toBeVisible()
        expect(await getStored(page, "2024")).toEqual([0, 52])

        // The year on screen first, never more than the server takes at once,
        // and nothing already ticked.
        expect(checks.map(({ year }) => year)).toEqual([
            "2026",
            "2026",
            "2025",
            "2025",
            "2024",
            "2024",
        ])
        for (const { movies } of checks)
            expect(movies.length).toBeLessThanOrEqual(40)
        const asked = (year: string) =>
            checks.filter(each => each.year === year).flatMap(c => c.movies)
        expect(asked("2026")).toHaveLength(49)
        expect(asked("2026")).not.toContain(6)
        expect(asked("2025")).not.toContain(5)
        const added = { 2026: [1, 3], 2024: [0, 52] }
        expect(edits).toEqual([{ add: added }])

        await opener(page).click()
        await expect(
            page.getByRole("button", { name: "Pulled", exact: true }),
        ).toBeVisible()
        await page.keyboard.press("Escape")

        await page.getByRole("button", { name: "Undo" }).click()
        await expect(page.getByText(/You’ve seen 1 of 50 films/)).toBeVisible()
        expect(await getStored(page, "2024")).toEqual([])
        expect(edits).toEqual([{ add: added }, { remove: added }])
    })

    test("leaves films you change during a pull alone", async ({ page }) => {
        let release = () => {}
        const held = new Promise<void>(resolve => (release = resolve))
        const { edits } = await start(page, {
            logged: { 2026: [1, 3] },
            check: async (_, count) => {
                if (count === 1) await held
                return false
            },
        })
        await pull(page)
        await expect(page.locator(".dots")).toBeVisible()
        await box(page, /^Sinners/).click()
        await box(page, /^Sinners/).click()
        release()

        await expect(toast(page)).toContainText("Added 1 film from filmfan")
        await expect(box(page, /^Sinners/)).not.toBeChecked()
        expect(edits).toEqual([{ add: { 2026: [1] } }])
    })

    test("keeps what it found when Letterboxd stops responding", async ({
        page,
    }) => {
        const { checks, edits } = await start(page, {
            logged: { 2026: [1, 3] },
            check: (_, count) => count === 2,
        })
        await pull(page)
        await expect(toast(page)).toContainText(
            "Added 2 films, then Letterboxd stopped responding.",
        )
        expect(checks).toHaveLength(2)
        expect(edits).toEqual([{ add: { 2026: [1, 3] } }])
    })

    test("never claims a film the account already had", async ({ page }) => {
        const saved: Record<string, number[]> = { 2026: [] }
        const { edits } = await start(page, { logged: { 2026: [1, 3] }, saved })
        await expect(page.getByText(/You’ve seen 0 of 50 films/)).toBeVisible()
        saved[2026] = [3] // Ticked on another device since this page loaded
        await pull(page)
        await expect(toast(page)).toContainText("Added 1 film from filmfan")
        await page.getByRole("button", { name: "Undo" }).click()
        await expect
            .poll(() => edits)
            .toEqual([{ add: { 2026: [1] } }, { remove: { 2026: [1] } }])
    })

    test("tries again if saving is refused, and is honest if it can’t", async ({
        page,
    }) => {
        const { edits } = await start(page, {
            logged: { 2026: [1] },
            save: count => (count === 2 ? 200 : 500),
        })
        await pull(page)
        await expect(toast(page)).toContainText("Added 1 film from filmfan")
        expect(edits).toHaveLength(2)

        await page.reload()
        await pull(page)
        await expect(toast(page)).toContainText("Couldn’t save the films")
        expect(edits).toHaveLength(4)
        await expect(page.getByText(/You’ve seen 0 of 50 films/)).toBeVisible()
    })

    test("explains itself when there’s nothing new", async ({ page }) => {
        const { edits } = await start(page, {})
        await pull(page)
        await expect(toast(page)).toContainText("No new logged films found")
        await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(0)
        expect(edits).toEqual([])
    })

    test("a name that isn’t on Letterboxd can be fixed on the spot", async ({
        page,
    }) => {
        const { checks } = await start(page, { logged: { 2026: [1] } })
        await opener(page).click()
        const name = page.getByLabel("Letterboxd username")
        await expect(name).toHaveValue("filmfan")
        await name.fill("nobody")
        await name.press("Enter")
        await expect(page.getByRole("alert")).toHaveText("There’s no “nobody”")
        expect(checks).toEqual([])

        await name.fill("somebody")
        await expect(page.getByRole("alert")).toBeHidden()
        await name.press("Enter")
        await expect(toast(page)).toContainText("Added 1 film from somebody")
    })

    for (const width of [1280, 390])
        test(`a link leads to your first pull, then goes away (${width}px)`, async ({
            page,
        }) => {
            await page.setViewportSize({ width, height: 800 })
            await start(page, { logged: { 2026: [1] }, name: null })
            const link = page.getByRole("button", {
                name: "Pull from Letterboxd",
            })
            await link.click()
            const name = page.getByLabel("Letterboxd username")
            await expect(name).toBeFocused()
            await name.fill("nobody")
            await name.press("Enter")
            await expect(page.getByRole("alert")).toBeVisible()
            await expect(link).toBeVisible()

            await name.fill("somebody")
            await name.press("Enter")
            await expect(toast(page)).toContainText("Added 1 film")
            await expect(link).toBeHidden()
            await page.reload()
            await expect(page.getByText(/You’ve seen/)).toBeVisible()
            await expect(link).toBeHidden()
        })

    test("the link stays away once an account has pulled", async ({ page }) => {
        await start(page, {})
        await expect
            .poll(() => page.evaluate(() => localStorage.getItem("letterboxd")))
            .toBe("filmfan")
        await expect(
            page.getByRole("button", { name: "Pull from Letterboxd" }),
        ).toBeHidden()
    })

    test("signing out during a pull drops it", async ({ page }) => {
        let release = () => {}
        const held = new Promise<void>(resolve => (release = resolve))
        const { edits } = await start(page, {
            logged: { 2026: [1, 3] },
            check: async () => {
                await held
                return false
            },
        })
        await pull(page)
        await expect(page.locator(".dots")).toBeVisible()
        await opener(page).click()
        await page.getByRole("button", { name: "Sign out" }).click()
        release()

        await page.waitForTimeout(500) // Long enough for films to turn up
        await expect(page.getByText(/You’ve seen 0 of 50 films/)).toBeVisible()
        expect(edits).toEqual([])
        expect(
            await page.evaluate(() => localStorage.getItem("letterboxd")),
        ).toBeNull()
    })
})

test("the years page lists every year with its progress", async ({ page }) => {
    await page.goto(BASE_PATH)
    await box(page, /^Sinners/).click()
    await page.getByRole("link", { name: "Every year" }).click()
    await expect(page.getByText(/You’ve seen 1 of 50 films/)).toBeVisible()
    await page.getByRole("link", { name: /^2025/ }).click()
    await expect(page).toHaveURL(/#\/years\/2025/)
})

test.describe("phone", () => {
    test.use({ viewport: { width: 375, height: 812 } })

    test("the shelf swipes, and pressing a film marks it", async ({ page }) => {
        await page.goto(BASE_PATH)
        const shelf = page.getByRole("group", { name: /Every film/ })
        const last = shelf.getByRole("button").last()
        await expect(last).not.toBeInViewport()

        await shelf.hover()
        await page.mouse.wheel(5000, 0)
        await expect(last).toBeInViewport()
        await last.click()
        await expect(last).toHaveAttribute("aria-pressed", "true")
        await expect(page.getByText(/You’ve seen 1 of 50 films/)).toBeVisible()
    })

    test("views and filters fold into menus on one line", async ({ page }) => {
        await page.goto(BASE_PATH)
        await box(page, /^Sinners/).click()
        await expect(page.getByRole("button", { name: "By film" })).toBeHidden()

        const menu = (name: string) => page.getByRole("combobox", { name })
        await menu("Show").selectOption("Seen")
        await expect(
            page.locator("#award-directing").getByRole("checkbox"),
        ).toHaveCount(1)
        await menu("Group by").selectOption("By film")
        await menu("Sort films").selectOption("Most wins")
        await expect(
            page.getByRole("heading", { name: "Won an Oscar" }),
        ).toBeVisible()
        expect((await page.getByRole("navigation").boundingBox())?.height).toBe(
            58,
        )
    })

    test("opening a menu leaves the page where it is", async ({ page }) => {
        await page.goto(BASE_PATH)
        await expect(box(page, /^Sinners/)).toBeVisible()
        for (const y of [1500, 2600, 4100]) {
            await page.evaluate(y => window.scrollTo(0, y), y)
            for (const name of ["Group by", "Show", "Jump to"]) {
                const menu = page.getByRole("combobox", { name })
                const at = await menu.boundingBox()
                await page.mouse.click(at!.x + 10, at!.y + 10)
                await page.waitForTimeout(150)
                expect(await page.evaluate(() => window.scrollY)).toBe(y)
                await page.keyboard.press("Escape")
            }
        }
    })

    test("jumps to a category without sideways scrolling", async ({ page }) => {
        await page.goto(BASE_PATH)
        await page.getByLabel("Jump to").selectOption({ label: "Directing" })
        await expect(
            page.getByRole("heading", { name: "Directing" }),
        ).toBeInViewport()
        const overflow = await page.evaluate(
            () =>
                document.documentElement.scrollWidth -
                document.documentElement.clientWidth,
        )
        expect(overflow).toBe(0)
    })
})
