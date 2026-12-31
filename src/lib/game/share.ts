import type { Mode } from "./combat"
import { GAME_NAME } from "./controls"
import type { WorldId } from "./world"

export interface Run {
    world: WorldId
    /** Seconds, or null for a run that began before runs were timed */
    time: number | null
    mode: Mode
    takes: number
    skills: number
    allSkills: number
    best: boolean
}

export const MODE_NAMES: Record<Mode, string> = { off: "Explore", easy: "Easy", normal: "Normal", hard: "Hard" }
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds) % 60).padStart(2, "0")}`

const DID: Record<WorldId, string> = { manchester: "I lit up Manchester", kerala: "I beat the Plugin Hydra in Kerala" }
const SITE = "https://steevthomas.com"
export const caption = (run: Run) =>
    `${DID[run.world]}${run.time === null ? "" : ` in ${clock(run.time)}`}${run.mode === "off" ? "" : ` on ${MODE_NAMES[run.mode]}`} in ${GAME_NAME}, the portfolio you can play by Steev Thomas. Can you beat it? ${SITE}`
export const linkedIn = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(SITE)}`

const picture = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image()
        img.onload = () => resolve(img)
        img.onerror = reject
        img.src = src
    })

/** The finished run as a 1200 by 630 picture, the size link previews use */
export async function drawCard(run: Run): Promise<Blob> {
    const face = (name: string) => getComputedStyle(document.body).getPropertyValue(name) || "sans-serif"
    const sign = face("--font-display")
    const kerala = run.world === "kerala"
    const pixel = face("--font-pixel")
    const [city, roof, hero] = await Promise.all([...(kerala ? ["/cinema/kerala/dusk.webp", "/cinema/kerala/bank.webp"] : ["/cinema/hero-plate.webp", "/cinema/game/mill.webp"]), "/cinema/game/projectionist.webp"].map(picture))
    const canvas = document.createElement("canvas")
    canvas.width = 1200
    canvas.height = 630
    const c = canvas.getContext("2d")!
    c.drawImage(city, 0, -60, 1200, 672)
    const shade = c.createLinearGradient(0, 0, 1000, 0)
    shade.addColorStop(0, "rgba(7,8,12,0.78)")
    shade.addColorStop(1, "rgba(7,8,12,0)")
    c.fillStyle = shade
    c.fillRect(0, 0, 1200, 630)
    c.drawImage(roof, 0, kerala ? 524 : 540, 1200, kerala ? 525 : 555)
    c.fillStyle = "rgba(5,8,16,0.35)"
    c.fillRect(0, 540, 1200, 90)
    // Mid-run, from the sprite sheet
    c.drawImage(hero, 352 * 4, 0, 352, 384, 800, 160, 352, 384)

    /** Lettering with the brick-red sides the game's titles have */
    const title = (text: string, x: number, y: number, size: number, colour: string) => {
        c.font = `${size}px ${sign}`
        for (const [drop, side] of [[0.075, "#7d3817"], [0.05, "#a94f20"], [0.025, "#c4622a"], [0, colour]] as const) {
            c.fillStyle = side
            c.fillText(text, x, y + size * drop)
        }
    }
    const label = (text: string, x: number, y: number, size: number, colour = "#efe7da") => {
        c.font = `${size}px ${pixel}`
        c.fillStyle = colour
        c.fillText(text.toUpperCase(), x, y)
    }
    c.textBaseline = "alphabetic"
    title(GAME_NAME.toUpperCase(), 64, 130, 74, "#efe7da")
    label(DID[run.world], 68, 196, kerala ? 24 : 28)
    title(run.time === null ? kerala ? "BEATEN" : "ALL LIT" : clock(run.time), 60, 350, 168, "#ffb070")
    const facts = [MODE_NAMES[run.mode], `Take ${run.takes}`, `${run.skills}/${run.allSkills} ${kerala ? "CV pages" : "skills"}`]
    c.font = `24px ${pixel}`
    let x = 68
    for (const fact of facts) {
        const w = c.measureText(fact.toUpperCase()).width + 32
        c.fillStyle = "rgba(7,8,12,0.85)"
        c.fillRect(x, 404, w, 48)
        c.fillStyle = "#ff8a3d"
        c.fillRect(x, 400, w, 4); c.fillRect(x, 452, w, 4); c.fillRect(x - 4, 404, 4, 48); c.fillRect(x + w, 404, 4, 48)
        label(fact, x + 16, 437, 24)
        x += w + 24
    }
    label("Play at steevthomas.com", 68, 510, 24, "#ffb070")
    return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No picture"))), "image/png"))
}
