import { createCombat, LANE_Y, POWER_TIME, type Bug, type CombatEvent, type Level, type Power } from "./combat"
import { crossing, daylight, later, START_HOUR, sweep, untilNext, type Sky } from "./daylight"
import { buildings, cinemas, DOOR_W, doors, FACADE_RATIO, PHONE_H, phone, PROJECTOR_H, SCREEN_W, skills, START_X, TOOLS, toolSpots, WORLD_END, type Tool } from "./level"
import { respawn, spawn, step, STEP, type Input } from "./physics"

/** Artwork and the width it is drawn from: [path, desktop, phone]. No width means the file as it is. */
const FIRST = {
    blackout: ["/cinema/game/blackout.webp", 1920, 1080],
    mid: ["/cinema/game/mid.webp", 1920, 1080],
    mill: ["/cinema/game/mill.webp", 1920, 1080],
    hero: ["/cinema/game/projectionist.webp"],
    reel: ["/cinema/game/reel.webp"],
} as const
const LATER = {
    night: ["/cinema/game/night.webp", 1920, 1080],
    dawn: ["/cinema/dawn/hero-plate.webp", 1920, 1080],
    day: ["/cinema/game/day.webp", 1920, 1080],
    lights: ["/cinema/game/lights.webp", 1920, 1080],
    warehouse: ["/cinema/game/warehouse.webp", 1200, 828],
    narrow: ["/cinema/game/narrow.webp", 1080, 828],
    screen: ["/cinema/game/screen.webp", 1080, 828],
    projector: ["/cinema/game/projector.webp"],
    door: ["/cinema/game/door.webp"],
    phone: ["/cinema/game/phone.webp"],
    crawler: ["/cinema/game/crawler.webp"],
    flyer: ["/cinema/game/flyer.webp"],
    moves: ["/cinema/game/moves.webp"],
    moth: ["/cinema/game/moth.webp"],
    boss: ["/cinema/game/boss.webp"],
} as const
type Plate = keyof typeof FIRST | keyof typeof LATER
export type Art = Partial<Record<Plate, HTMLImageElement>> & { shots: (HTMLImageElement | undefined)[] }

/** The site's own image resizer: smaller files, and smaller still on phones */
const sized = (path: string, width?: number) => (width ? `/_next/image?url=${encodeURIComponent(path)}&w=${width}&q=75` : path)

const image = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image()
        img.onload = () => resolve(img)
        img.onerror = () => reject(new Error(`Could not load ${src}`))
        img.src = src
    })

/**
 * Loads what the opening roof needs, then everything further along in the
 * background. Anything still on its way is left undrawn until it arrives.
 */
export async function loadArt(small: boolean): Promise<Art> {
    const art: Art = { shots: [] }
    const fetchAll = (set: Partial<Record<Plate, readonly [string, number?, number?]>>) =>
        Promise.all(
            Object.entries(set).map(async ([key, [path, wide, narrow]]) => {
                art[key as Plate] = await image(sized(path, small ? narrow : wide))
            })
        )
    await fetchAll(FIRST)
    const later = async () => {
        await fetchAll(LATER)
        await Promise.all(cinemas.map(async (c, i) => { art.shots[i] = await image(sized(c.reel.image, small ? 828 : 1200)) }))
    }
    // One more try covers a dropped connection
    void later().catch(() => later().catch(() => {}))
    return art
}

export type GameEvent =
    | { type: "jump" | "land" | "fall" | "slide" | "finale" }
    | { type: "skill"; name: string }
    | { type: "lit"; index: number }
    /** What the player is standing at, if anything */
    | { type: "near"; at: Spot | null }
    | { type: "door"; index: number }
    | { type: "phone" }
    | { type: "tool"; name: Tool }
    | CombatEvent

export interface Spot {
    kind: "cinema" | "door" | "phone"
    index: number
}

interface Options {
    canvas: HTMLCanvasElement
    art: Art
    lit: string[]
    skills: string[]
    x: number | null
    hour: number | null
    calm: boolean
    /** How tough the bugs are, or null for none */
    level: Level | null
    /** Seconds already on the clock for this run */
    elapsed: number
    onEvent: (e: GameEvent) => void
    /** After each frame: how far the camera has moved, in screen pixels */
    onFrame?: (left: number, elapsed: number) => void
}

// Sprite sheet: 16 run frames, then the standing pose
const CELL = { w: 352, h: 384, cols: 6 }
const RUN_FRAMES = 16
const IDLE = 16
const AIR = 12
const HERO_H = 168
const PHONE_W = (PHONE_H * 260) / 672
const BUG = { crawler: { w: 150, h: 103 }, flyer: { w: 150, h: 137 }, moth: { w: 165, h: 151 }, boss: { w: 470, h: 315 } }
/** Seconds before a used tool comes back */
const TOOL_REST = 25
const POWER_COLOUR: Record<Power, string> = { shield: "#7cc4ff", air: "#ffc04d", beam: "#6ff0e0" }

const SCREEN_H = (SCREEN_W * 942) / 900
const DOOR_H = (DOOR_W * 555) / 620
/** Picture area inside the screen frame, as shares of its size */
const PANEL = { x: 0.03, y: 0.047, w: 0.94, h: 0.51 }
/** Countdown leader before the picture appears */
const LEADER = 1.5

export function createGame({ canvas, art, calm, level, onEvent, onFrame, ...save }: Options) {
    const ctx = canvas.getContext("2d")!
    // The site's own faces, under the names the page gave them
    const face = (name: string) => getComputedStyle(document.body).getPropertyValue(name) || "monospace"
    const sign = face("--font-display")
    const pixel = face("--font-pixel")
    const input: Input & { fire: boolean } = { left: false, right: false, jump: false, down: false, fire: false }
    const got = new Set(save.skills)
    // Seconds since each screen was lit; saved ones start fully on
    const litFor: (number | null)[] = cinemas.map((c) => (save.lit.includes(c.reel.slug) ? 99 : null))
    const player = spawn(save.x ?? START_X)
    const pops: { x: number; y: number; text: string; age: number }[] = []
    const sparks: { x: number; y: number; vx: number; vy: number; age: number; size: number }[] = []
    const fight = createCombat(level, (i) => litFor[i] !== null)
    const rain = Array.from({ length: calm ? 0 : 130 }, () => ({ x: Math.random(), y: Math.random(), z: 0.4 + Math.random() * 0.6 }))

    // Tools to pick up, and how long until each is back
    const tools = toolSpots.map((t) => ({ ...t, rest: 0 }))
    let elapsed = save.elapsed
    let near: Spot | null = null
    let finale = litFor.every((t) => t !== null) ? -1 : 0
    let power = litFor.filter((t) => t !== null).length / cinemas.length
    let time = 0
    let shake = 0
    let raf = 0
    let last = 0
    let hour = START_HOUR
    let running = false
    /** A quick run to another time: a saved one, or when the site's day and night switch is used */
    let run: (ReturnType<typeof sweep> & { time: number }) | null = null
    if (save.hour !== null) {
        // Back or forward to it, whichever is nearer
        const ahead = (save.hour - START_HOUR + 24) % 24
        run = { ...sweep(START_HOUR, ahead > 12 ? ahead - 24 : ahead), time: 0 }
    }
    let sky = daylight(hour)
    /** The middle distance under the current haze, redrawn only as the haze changes */
    const haze = document.createElement("canvas")
    let hazed = ""
    let acc = 0
    const cam = { x: player.x, y: player.y, zoom: 1 }
    // Portrait phones see a taller slice so there is room to look ahead
    const portrait = () => canvas.width < canvas.height
    const baseView = () => (portrait() ? 1080 : 900)

    function interact() {
        if (!near) return
        if (near.kind === "door") return onEvent({ type: "door", index: near.index })
        if (near.kind === "phone") return onEvent({ type: "phone" })
        if (litFor[near.index] !== null || fight.guarding(near.index)) return
        litFor[near.index] = 0
        fight.hits = fight.maxHits
        onEvent({ type: "lit", index: near.index })
    }

    function onFight(e: CombatEvent) {
        if (e.type === "fixed") {
            const big = e.bug.kind === "boss"
            const y = e.bug.y - (big ? 150 : e.bug.kind === "crawler" ? 40 : 0)
            pops.push({ x: e.bug.x, y: y + 40, text: big ? "Legacy Code: refactored" : `${e.bug.name}: fixed`, age: 0 })
            if (big) shake = calm ? 0 : 0.7
            for (let i = 0; i < (calm ? 6 : big ? 70 : 18); i++) {
                const a = Math.random() * Math.PI * 2
                const v = (120 + Math.random() * 320) * (big ? 2 : 1)
                sparks.push({ x: e.bug.x + (big ? (Math.random() - 0.5) * 300 : 0), y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, age: 0, size: 5 + Math.random() * 10 })
            }
        } else if (e.type === "hit" || e.type === "down") shake = calm ? 0 : 0.3
        else if (e.type === "roar") shake = calm ? 0 : 0.6
        else if (e.type === "shielded") pops.push({ x: player.x, y: player.y - 60, text: "TypeScript caught that", age: 0 })
        if (e.type === "down") {
            // A retake starts from the near end of the roof
            Object.assign(player, spawn(player.roof.x + 120))
            fight.reset()
        }
        onEvent(e)
    }

    function tick(dt: number) {
        time += dt
        // It stays dusk until the other skies have arrived
        const skies = art.night && art.dawn && art.day
        if (skies && running && !run) hour = later(hour, dt)
        if (skies && run) {
            run.time += calm ? run.length : dt
            hour = run.at(run.time / run.length)
            if (run.time >= run.length) run = null
        }
        sky = daylight(hour)
        acc = Math.min(acc + dt, 0.1)
        while (acc >= STEP) {
            acc -= STEP
            const e = step(player, input)
            fight.step(STEP, player, input.fire, sky.dark, onFight)
            if (!e) continue
            if (e === "fall") {
                respawn(player)
                fight.reset()
                shake = calm ? 0 : 0.35
            }
            onEvent({ type: e })
        }

        for (const s of skills) {
            if (got.has(s.name) || Math.abs(s.x - player.x) > 62 || Math.abs(s.y - (player.y - 80)) > 105) continue
            got.add(s.name)
            pops.push({ x: s.x, y: s.y, text: s.name, age: 0 })
            onEvent({ type: "skill", name: s.name })
        }
        for (const t of tools) {
            t.rest = Math.max(0, t.rest - dt)
            if (t.rest || !fight.level || Math.abs(t.x - player.x) > 58 || Math.abs(t.y - (player.y - 80)) > 105) continue
            const { power, does } = TOOLS[t.tool]
            t.rest = TOOL_REST
            fight.give(power)
            pops.push({ x: t.x, y: t.y, text: `${t.tool}: ${does}`, age: 0 })
            onEvent({ type: "tool", name: t.tool })
        }
        // The clock runs until the last screen is lit
        if (running && litFor.some((l) => l === null)) elapsed += dt
        for (const p of pops) p.age += dt
        for (const p of sparks) {
            p.age += dt
            p.x += p.vx * dt
            p.y += p.vy * dt
            p.vy += 900 * dt
        }
        while (sparks.length && sparks[0].age > 0.7) sparks.shift()
        if (pops.length && pops[0].age > 1.6) pops.shift()

        const cinema = cinemas.findIndex((c) => Math.abs(player.x - c.projectorX - 40) < 130 && Math.abs(player.y - c.y) < 160)
        const door = doors.findIndex((d) => Math.abs(player.x - d.x) < 95 && Math.abs(player.y - d.y) < 160)
        const ringing = Math.abs(player.x - phone.x) < 90 && Math.abs(player.y - phone.y) < 160
        const kind = cinema !== -1 ? "cinema" : door !== -1 ? "door" : ringing ? "phone" : null
        const index = kind === "cinema" ? cinema : kind === "door" ? door : 0
        if (kind !== (near?.kind ?? null) || (near && index !== near.index)) {
            near = kind && { kind, index }
            onEvent({ type: "near", at: near })
        }

        litFor.forEach((t, i) => {
            if (t === null) return
            litFor[i] = t + dt
            if (t > LEADER || t + dt <= LEADER) return
            // As the picture comes on, the day moves on with it. The last one
            // brings dusk, when the whole city's lights show best.
            const all = litFor.every((l) => l !== null)
            const ahead = all ? (START_HOUR - hour + 24) % 24 : untilNext(hour)
            run = { ...sweep(hour, ahead), time: 0 }
        })
        const on = litFor.filter((t) => t !== null && t > LEADER).length
        power += (on / cinemas.length - power) * Math.min(1, dt * 1.4)
        if (finale >= 0 && on === cinemas.length) {
            finale += dt
            // Time to watch the lights come up across the city
            if (finale > 5) {
                finale = -1
                onEvent({ type: "finale" })
            }
        }
        shake = Math.max(0, shake - dt)

        // On narrow views, pull back in a fight so every bug firing is in view...
        const across = (baseView() * canvas.width) / canvas.height
        const boss = fight.boss?.bug.awake ? fight.boss.bug : null
        const room = boss ? 1120 : 900
        const fighting = across < room && fight.bugs.some((b) => b.awake)
        fight.sight = Math.min(800, Math.max(across, room) / 2 + 190)
        // ...and at a lit screen, to frame the whole picture
        const framed = near?.kind === "cinema" && litFor[near.index] !== null ? cinemas[near.index] : null
        const span = SCREEN_W + 330
        const wide = framed ? Math.max(1, span / across) : fighting ? room / across : 1
        cam.zoom += (wide - cam.zoom) * Math.min(1, dt * 3)
        const lead = framed && wide > 1 ? framed.screenX + SCREEN_W + 24 - span / 2 : boss ? Math.min(player.x + 400, (player.x + boss.x) / 2) : fighting ? player.x + player.facing * 190 : player.x + player.vx * 0.28
        cam.x += (lead - cam.x) * Math.min(1, dt * (framed && wide > 1 ? 3 : 5))
        const floor = player.grounded ? player.y : Math.min(player.y + 120, player.roof.y)
        cam.y += (floor - cam.y) * Math.min(1, dt * 3.2)
    }

    function cover(img: HTMLImageElement | undefined, w: number, h: number, pan: number) {
        if (!img) return
        const s = Math.max((w * 1.06) / img.naturalWidth, h / img.naturalHeight)
        const iw = img.naturalWidth * s
        const ih = img.naturalHeight * s
        ctx.drawImage(img, -(iw - w) * pan, (h - ih) * 0.4, iw, ih)
    }

    /** The sun by day, the moon by night, crossing high above the skyline */
    function drawSunAndMoon(w: number, h: number) {
        for (const [body, at] of [["sun", crossing(hour, 6.5, 17.5)], ["moon", crossing(hour, 19.5, 5)]] as const) {
            if (at === null) continue
            const height = Math.sin(at * Math.PI)
            const alpha = Math.max(0, Math.min(1, (height - 0.4) / 0.25))
            if (!alpha) continue
            const x = w * (0.12 + at * 0.6)
            const y = h * (portrait() ? 0.5 - height * 0.2 : 0.44 - height * 0.26)
            const r = body === "sun" ? 30 : 25
            const wide = r * (body === "sun" ? 9 : 6)
            const glow = ctx.createRadialGradient(x, y, r * 0.8, x, y, wide)
            glow.addColorStop(0, body === "sun" ? "rgba(255,244,214,0.75)" : "rgba(170,195,255,0.3)")
            glow.addColorStop(0.3, body === "sun" ? "rgba(255,236,190,0.24)" : "rgba(150,180,255,0.1)")
            glow.addColorStop(1, "rgba(255,255,255,0)")
            ctx.save()
            ctx.globalAlpha = alpha
            ctx.fillStyle = glow
            ctx.fillRect(x - wide, y - wide, wide * 2, wide * 2)
            ctx.fillStyle = body === "sun" ? "#fffaea" : "#e9eefb"
            ctx.beginPath()
            ctx.arc(x, y, r, 0, Math.PI * 2)
            ctx.fill()
            if (body === "moon") {
                ctx.fillStyle = "rgba(140,155,190,0.32)"
                for (const [dx, dy, size] of [[-8, -6, 6], [7, 3, 8], [-4, 11, 4], [9, -12, 3]]) {
                    ctx.beginPath()
                    ctx.arc(x + dx, y + dy, size, 0, Math.PI * 2)
                    ctx.fill()
                }
            }
            ctx.restore()
        }
    }

    function middle() {
        const [r, g, b, strength] = sky.haze
        const tint = `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${strength.toFixed(2)})`
        if (!art.mid || strength < 0.005) return art.mid
        if (tint !== hazed) {
            hazed = tint
            haze.width = Math.min(1600, art.mid.naturalWidth)
            haze.height = Math.round((haze.width * art.mid.naturalHeight) / art.mid.naturalWidth)
            const h = haze.getContext("2d")!
            h.drawImage(art.mid, 0, 0, haze.width, haze.height)
            h.globalCompositeOperation = "source-atop"
            h.fillStyle = tint
            h.fillRect(0, 0, haze.width, haze.height)
        }
        return haze
    }

    function drawScreen(i: number) {
        if (!art.screen || !art.projector) return
        const c = cinemas[i]
        const t = litFor[i]
        const top = c.y - SCREEN_H + 4
        const px = c.screenX + SCREEN_W * PANEL.x
        const py = top + SCREEN_H * PANEL.y
        const pw = SCREEN_W * PANEL.w
        const ph = SCREEN_H * PANEL.h
        const lens = { x: c.projectorX + 71, y: c.y - PROJECTOR_H * 0.5 }
        const showing = t !== null && t > LEADER

        if (showing) {
            const glow = ctx.createRadialGradient(px + pw / 2, py + ph / 2, 60, px + pw / 2, py + ph / 2, 760)
            glow.addColorStop(0, "rgba(255,170,95,0.34)")
            glow.addColorStop(1, "rgba(255,138,61,0)")
            ctx.globalCompositeOperation = "lighter"
            ctx.fillStyle = glow
            ctx.globalAlpha = 1 - sky.sun * 0.8
            ctx.fillRect(px - 600, py - 600, pw + 1200, ph + 1200)
            ctx.globalAlpha = 1
            ctx.globalCompositeOperation = "source-over"
        }
        ctx.drawImage(art.screen, c.screenX, top, SCREEN_W, SCREEN_H)

        if (t !== null) {
            ctx.save()
            ctx.beginPath()
            ctx.rect(px, py, pw, ph)
            ctx.clip()
            if (showing) {
                const shot = art.shots[i]
                const s = !shot ? 1 : Math.max(pw / shot.naturalWidth, ph / shot.naturalHeight)
                const flicker = calm ? 1 : 0.95 + Math.sin(time * 47) * 0.02 + Math.sin(time * 13) * 0.02
                ctx.fillStyle = "#fff"
                ctx.fillRect(px, py, pw, ph)
                if (shot) ctx.drawImage(shot, px + (pw - shot.naturalWidth * s) / 2, py, shot.naturalWidth * s, shot.naturalHeight * s)
                ctx.globalCompositeOperation = "multiply"
                ctx.fillStyle = "rgb(255,232,205)"
                ctx.fillRect(px, py, pw, ph)
                ctx.globalCompositeOperation = "source-over"
                ctx.fillStyle = `rgba(7,8,12,${1 - Math.min(1, (t - LEADER) * 2) * flicker})`
                ctx.fillRect(px, py, pw, ph)
            } else {
                // Academy leader: 3, 2, 1
                const beat = (t % 0.5) / 0.5
                const cx = px + pw / 2
                const cy = py + ph / 2
                ctx.fillStyle = "#d9cbb4"
                ctx.fillRect(px, py, pw, ph)
                ctx.fillStyle = "rgba(20,16,12,0.28)"
                ctx.beginPath()
                ctx.moveTo(cx, cy)
                ctx.arc(cx, cy, pw, -Math.PI / 2, -Math.PI / 2 + beat * Math.PI * 2)
                ctx.fill()
                ctx.strokeStyle = "rgba(20,16,12,0.75)"
                ctx.lineWidth = 3
                for (const r of [ph * 0.42, ph * 0.36]) {
                    ctx.beginPath()
                    ctx.arc(cx, cy, r, 0, Math.PI * 2)
                    ctx.stroke()
                }
                ctx.fillStyle = "#16120e"
                ctx.font = `${ph * 0.52}px ${sign}`
                ctx.textAlign = "center"
                ctx.textBaseline = "middle"
                ctx.fillText(String(3 - Math.floor(t / 0.5)), cx, cy + 8)
            }
            ctx.restore()

            const beam = ctx.createLinearGradient(lens.x, lens.y, px + pw, py)
            beam.addColorStop(0, "rgba(255,214,160,0.06)")
            beam.addColorStop(0.35, "rgba(255,190,120,0.02)")
            beam.addColorStop(1, "rgba(255,190,120,0.004)")
            ctx.globalCompositeOperation = "lighter"
            ctx.fillStyle = beam
            // Nested cones, so the beam's edges fall off softly. The picture
            // itself is masked out, or the cones would band across it.
            ctx.save()
            ctx.globalAlpha = 1 - sky.sun * 0.8
            ctx.beginPath()
            ctx.rect(lens.x - 10, py - 10, px + pw - lens.x + 20, lens.y - py + 20)
            ctx.rect(px, py, pw, ph)
            ctx.clip("evenodd")
            for (let k = 0; k < 14; k++) {
                const inset = (k * ph) / 29
                ctx.beginPath()
                ctx.moveTo(lens.x, lens.y)
                ctx.lineTo(px + inset * 0.25, py + inset)
                ctx.lineTo(px + pw, py + inset)
                ctx.lineTo(px + pw, py + ph - inset)
                ctx.fill()
            }
            ctx.restore()
            ctx.globalCompositeOperation = "source-over"
        }

        ctx.drawImage(art.projector, c.projectorX - 73, c.y - PROJECTOR_H + 3, 146, PROJECTOR_H)
        // A lamp that says "come here" until it has been switched on
        const pulse = t !== null ? 1 : fight.guarding(i) ? 0.12 : calm ? 0.6 : 0.45 + Math.sin(time * 4) * 0.25
        const spot = ctx.createRadialGradient(lens.x, lens.y, 2, lens.x, lens.y, t !== null ? 90 : 46)
        spot.addColorStop(0, `rgba(255,226,180,${pulse})`)
        spot.addColorStop(1, "rgba(255,138,61,0)")
        ctx.globalCompositeOperation = "lighter"
        ctx.fillStyle = spot
        ctx.fillRect(lens.x - 90, lens.y - 90, 180, 180)
        ctx.globalCompositeOperation = "source-over"
    }

    function drawDoor(i: number) {
        if (!art.door) return
        const d = doors[i]
        const left = d.x - DOOR_W / 2
        const top = d.y - DOOR_H + 3
        ctx.drawImage(art.door, left, top, DOOR_W, DOOR_H)
        ctx.fillStyle = `rgba(5,8,16,${sky.shade * 0.55 * (1 - power * 0.7)})`
        ctx.fillRect(left + 6, top, DOOR_W - 12, DOOR_H)
        // Light from the window and over the sign, brighter as you walk up
        const here = near?.kind === "door" && near.index === i
        const pulse = (here ? 0.38 : 0.26) + (calm ? 0 : Math.sin(time * 2.6 + i) * 0.05)
        ctx.globalCompositeOperation = "lighter"
        for (const [y, r] of [[top + DOOR_H * 0.55, 90], [top + DOOR_H * 0.18, 130]]) {
            const glow = ctx.createRadialGradient(d.x, y, 4, d.x, y, r)
            glow.addColorStop(0, `rgba(255,190,110,${pulse})`)
            glow.addColorStop(1, "rgba(255,138,61,0)")
            ctx.fillStyle = glow
            ctx.fillRect(d.x - r, y - r, r * 2, r * 2)
        }
        ctx.globalCompositeOperation = "source-over"
        ctx.fillStyle = here ? "#ffd9a8" : "#e9d9bf"
        ctx.font = `30px ${sign}`
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.fillText(d.label.toUpperCase(), d.x, top + DOOR_H * 0.272)
    }

    function drawPhone() {
        if (!art.phone) return
        const here = near?.kind === "phone"
        ctx.drawImage(art.phone, phone.x - PHONE_W / 2, phone.y - PHONE_H + 3, PHONE_W, PHONE_H)
        const y = phone.y - PHONE_H * 0.5
        const glow = ctx.createRadialGradient(phone.x, y, 10, phone.x, y, 190)
        glow.addColorStop(0, `rgba(255,190,110,${here ? 0.42 : 0.26})`)
        glow.addColorStop(1, "rgba(255,138,61,0)")
        ctx.globalCompositeOperation = "lighter"
        ctx.fillStyle = glow
        ctx.fillRect(phone.x - 190, y - 190, 380, 380)
        ctx.globalCompositeOperation = "source-over"
        ctx.fillStyle = "#3a1512"
        ctx.font = `11px ${pixel}`
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.fillText("CONTACT", phone.x, phone.y - PHONE_H * 0.822)
    }

    function drawBug(b: Bug) {
        const img = art[b.kind]
        if (!img) return
        const { w, h } = BUG[b.kind]
        const boss = b.kind === "boss" ? fight.boss : null
        const flies = b.kind === "flyer" || b.kind === "moth"
        const walk = calm ? 0 : b.kind === "crawler" && !b.awake ? Math.abs(Math.sin(b.age * 9)) * 3 : boss?.mode === "stalk" ? Math.abs(Math.sin(b.age * 8)) * 7 : 0
        // Worn out, Legacy Code slumps
        const slump = boss?.mode === "open" ? 14 : 0
        const top = flies ? b.y - h * 0.62 : b.roofY - h + 4 - walk + slump
        const charge = boss ? (boss.mode === "tell" ? 1 : 0) : b.charge / 0.55
        ctx.save()
        // Moths fade in as night falls; so do the bugs Legacy Code calls in
        ctx.globalAlpha = b.kind === "moth" ? Math.min(1, b.age / 1.2) * Math.min(1, Math.max(0, (sky.dark - 0.3) / 0.3)) : Math.min(1, b.age / 0.4)
        if (boss) {
            ctx.fillStyle = "rgba(0,0,0,0.45)"
            ctx.beginPath()
            ctx.ellipse(b.x, b.roofY + 3, w * 0.46, 11, 0, 0, Math.PI * 2)
            ctx.fill()
        }
        ctx.translate(b.x, 0)
        ctx.scale(b.dir === 1 ? -1 : 1, 1)
        // The picture tears like bad signal when hit, and a little as it charges
        const tear = calm ? 0 : b.hurt > 0 ? (boss ? 7 : 16) : boss?.mode === "roar" ? 10 : charge * 5 + (Math.sin(b.age * 23) > 0.96 ? 8 : 0)
        const strips = tear ? 7 : 1
        for (let i = 0; i < strips; i++) {
            const sy = (img.naturalHeight / strips) * i
            const shift = tear * Math.sin(i * 12.9 + Math.floor(time * 24) * 4.1)
            ctx.drawImage(img, 0, sy, img.naturalWidth, img.naturalHeight / strips, -w / 2 + shift, top + (h / strips) * i, w, h / strips + 0.5)
        }
        const eye = boss ? { x: -w * 0.385, y: top + h * 0.555 } : b.kind === "crawler" ? { x: -w * 0.35, y: top + h * 0.42 } : b.kind === "moth" ? { x: -w * 0.23, y: top + h * 0.62 } : { x: -w * 0.31, y: top + h * 0.66 }
        const lights = (x: number, y: number, size: number, rgb: string, alpha: number) => {
            const glow = ctx.createRadialGradient(x, y, 2, x, y, size)
            glow.addColorStop(0, `rgba(${rgb},${alpha})`)
            glow.addColorStop(1, `rgba(${rgb},0)`)
            ctx.fillStyle = glow
            ctx.fillRect(x - size, y - size, size * 2, size * 2)
        }
        ctx.globalCompositeOperation = "lighter"
        const rgb = boss ? (boss.mode === "open" ? "255,190,110" : "255,90,70") : b.kind === "moth" ? "205,120,255" : "190,245,255"
        lights(eye.x, eye.y, boss ? 70 + charge * 60 : 26 + charge * 60, rgb, 0.35 + charge * 0.6)
        // Before each shot it glows at the height the shot will come
        if (boss && (boss.mode === "tell" || boss.mode === "attack") && boss.lanes[0]) lights(-w * 0.42, b.roofY - LANE_Y[boss.lanes[0]], 90, "255,70,60", 0.85)
        ctx.restore()
        if (!b.awake) return
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        if (boss) {
            const label = boss.mode === "open" ? "Legacy Code: exposed" : b.name
            ctx.font = `26px ${sign}`
            const wide = Math.max(330, ctx.measureText(label).width + 30)
            ctx.fillStyle = "rgba(7,8,12,0.82)"
            ctx.fillRect(b.x - wide / 2, top - 78, wide, 62)
            ctx.fillStyle = boss.mode === "open" ? "#ffc27d" : "#ffd9d2"
            ctx.fillText(label, b.x, top - 58)
            ctx.fillStyle = "rgba(255,255,255,0.2)"
            ctx.fillRect(b.x - 150, top - 36, 300, 10)
            ctx.fillStyle = boss.mode === "open" ? "#ff8a3d" : "#ff5a46"
            ctx.fillRect(b.x - 150, top - 36, 300 * Math.max(0, b.hp / b.maxHp), 10)
            return
        }
        ctx.font = `18px ${pixel}`
        const tag = ctx.measureText(b.name).width + 18
        ctx.fillStyle = "rgba(7,8,12,0.78)"
        ctx.fillRect(b.x - tag / 2, top - 38, tag, 26)
        const colour = b.kind === "moth" ? "#e6c2ff" : "#c9f4ff"
        ctx.fillStyle = colour
        ctx.fillText(b.name, b.x, top - 24)
        const pips = Math.ceil(b.maxHp)
        for (let i = 0; i < pips; i++) {
            ctx.globalAlpha = i < b.hp ? 1 : 0.22
            ctx.fillRect(b.x - (pips * 14 - 3) / 2 + i * 14, top - 9, 11, 3)
        }
        ctx.globalAlpha = 1
    }

    /** What a tool does, as a small pixel sign */
    function drawToolSign(power: Power, x: number, y: number, size: number) {
        const colour = POWER_COLOUR[power]
        const u = size / 14
        const dot = (cx: number, cy: number, w = 1, h = 1) => ctx.fillRect(x + (cx - 7) * u, y + (cy - 7) * u, w * u + 0.3, h * u + 0.3)
        ctx.fillStyle = "rgba(7,8,12,0.88)"
        ctx.fillRect(x - size / 2, y - size / 2, size, size)
        ctx.fillStyle = colour
        dot(0, -1, 14, 1); dot(0, 14, 14, 1); dot(-1, 0, 1, 14); dot(14, 0, 1, 14)
        if (power === "shield") {
            dot(3, 3, 8, 5); dot(4, 8, 6, 2); dot(5, 10, 4, 1); dot(6, 11, 2, 1)
        } else if (power === "air") {
            dot(6, 2, 2, 1); dot(5, 3, 4, 1); dot(4, 4, 6, 1); dot(6, 7, 2, 1); dot(5, 8, 4, 1); dot(4, 9, 6, 1); dot(3, 11, 8, 1)
        } else {
            dot(3, 6, 8, 2); dot(3, 4, 2, 1); dot(5, 3, 3, 1); dot(8, 2, 3, 1); dot(3, 9, 2, 1); dot(5, 10, 3, 1); dot(8, 11, 3, 1)
        }
    }

    function drawTools() {
        if (!fight.level) return
        for (const t of tools) {
            if (t.rest) continue
            const { power } = TOOLS[t.tool]
            const y = t.y + (calm ? 0 : Math.sin(time * 2.6 + t.x) * 6)
            const halo = ctx.createRadialGradient(t.x, y, 8, t.x, y, 70)
            halo.addColorStop(0, POWER_COLOUR[power] + "66")
            halo.addColorStop(1, POWER_COLOUR[power] + "00")
            ctx.fillStyle = halo
            ctx.fillRect(t.x - 70, y - 70, 140, 140)
            drawToolSign(power, t.x, y, 44)
            ctx.font = `14px ${pixel}`
            ctx.textAlign = "center"
            ctx.textBaseline = "middle"
            const w = ctx.measureText(t.tool).width + 12
            ctx.fillStyle = "rgba(7,8,12,0.78)"
            ctx.fillRect(t.x - w / 2, y - 52, w, 20)
            ctx.fillStyle = POWER_COLOUR[power]
            ctx.fillText(t.tool, t.x, y - 41)
        }
    }

    /** A shield around him, and what time is left on the others over his head */
    function drawPowers() {
        const { shield, beam, air } = fight.power
        const tall = player.slide > 0 || player.ducking ? 78 : 168
        if (shield) {
            ctx.save()
            ctx.strokeStyle = POWER_COLOUR.shield
            ctx.fillStyle = POWER_COLOUR.shield + "1f"
            ctx.lineWidth = 4
            ctx.globalAlpha = calm ? 0.8 : 0.7 + Math.sin(time * 5) * 0.2
            ctx.beginPath()
            ctx.ellipse(player.x, player.y - tall / 2, tall < 100 ? 118 : 66, tall / 2 + 14, 0, 0, Math.PI * 2)
            ctx.fill()
            ctx.stroke()
            ctx.restore()
        }
        const on = ([["beam", beam], ["air", air]] as const).filter(([, left]) => left > 0)
        on.forEach(([power, left], i) => {
            const x = player.x + (i - (on.length - 1) / 2) * 46
            const y = player.y - tall - 40
            drawToolSign(power, x, y, 28)
            ctx.fillStyle = "rgba(7,8,12,0.7)"
            ctx.fillRect(x - 17, y + 20, 34, 6)
            ctx.fillStyle = POWER_COLOUR[power]
            ctx.fillRect(x - 16, y + 21, (32 * left) / POWER_TIME[power], 4)
        })
    }

    function drawShots() {
        ctx.save()
        // Light doesn't show against a bright sky, so by day each shot gets a darker body
        if (sky.sun > 0.05)
            for (const s of fight.shots) {
                const hero = s.from === "hero"
                const a = Math.atan2(s.vy, s.vx)
                ctx.globalAlpha = sky.sun * (hero ? 0.9 : 0.75)
                ctx.strokeStyle = hero ? "#ff7a1c" : s.heavy ? "#4a0f0a" : "#0b2a3a"
                ctx.lineCap = "round"
                ctx.lineWidth = hero ? 13 : 40
                ctx.beginPath()
                ctx.moveTo(s.x - (hero ? Math.cos(a) * 58 : 0), s.y - (hero ? Math.sin(a) * 58 : 0))
                ctx.lineTo(s.x, s.y)
                ctx.stroke()
            }
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = "lighter"
        for (const s of fight.shots) {
            if (s.from === "hero") {
                const a = Math.atan2(s.vy, s.vx)
                const tail = { x: s.x - Math.cos(a) * 78, y: s.y - Math.sin(a) * 78 }
                const light = ctx.createLinearGradient(tail.x, tail.y, s.x, s.y)
                light.addColorStop(0, "rgba(255,170,90,0)")
                light.addColorStop(1, "rgba(255,240,214,1)")
                ctx.lineCap = "round"
                for (const [width, alpha] of [[16, 0.3], [6, 1]]) {
                    ctx.globalAlpha = alpha
                    ctx.strokeStyle = light
                    ctx.lineWidth = width
                    ctx.beginPath()
                    ctx.moveTo(tail.x, tail.y)
                    ctx.lineTo(s.x, s.y)
                    ctx.stroke()
                }
                ctx.globalAlpha = 1
            } else {
                const halo = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, 34)
                // Red static is too strong to burn away
                halo.addColorStop(0, s.heavy ? "rgba(255,120,90,0.85)" : "rgba(170,240,255,0.75)")
                halo.addColorStop(1, s.heavy ? "rgba(255,60,40,0)" : "rgba(120,220,255,0)")
                ctx.fillStyle = halo
                ctx.fillRect(s.x - 34, s.y - 34, 68, 68)
                ctx.fillStyle = s.heavy ? "#ffe6de" : "#eafcff"
                for (let i = 0; i < 9; i++) {
                    const k = i * 7.3 + (calm ? 0 : Math.floor(time * 30))
                    ctx.fillRect(s.x + Math.sin(k * 3.1) * 15 - 3, s.y + Math.cos(k * 5.7) * 15 - 3, 6, 4)
                }
            }
        }
        for (const p of sparks) {
            ctx.fillStyle = `rgba(190,245,255,${1 - p.age / 0.7})`
            ctx.fillRect(p.x, p.y, p.size, p.size * 0.6)
        }
        ctx.restore()
    }

    function drawHero() {
        // The grace at the start of a roof is quiet; only a hit makes him flicker
        const hurtFor = fight.hits < fight.maxHits ? fight.grace : 0
        const moving = Math.abs(player.vx) > 40
        const frame = !player.grounded ? AIR : moving ? Math.floor(player.distance / 18) % RUN_FRAMES : IDLE
        if (!art.hero) return
        const h = HERO_H
        const w = (h * CELL.w) / CELL.h
        const height = Math.max(0, player.roof.y - player.y)
        ctx.fillStyle = `rgba(0,0,0,${Math.max(0, 0.45 - height / 500)})`
        if (player.x > player.roof.x && player.x < player.roof.x + player.roof.w) {
            ctx.beginPath()
            ctx.ellipse(player.x, player.roof.y + 2, 44, 6, 0, 0, Math.PI * 2)
            ctx.fill()
        }
        ctx.save()
        // Just been hit: he flickers while nothing can touch him
        if (hurtFor > 0) ctx.globalAlpha = calm ? 0.65 : Math.sin(time * 34) > 0 ? 0.9 : 0.35
        ctx.translate(player.x, player.y + 3)
        ctx.scale(player.facing, 1)
        if (!player.grounded) ctx.rotate(Math.max(-0.12, Math.min(0.14, player.vy / 7000)))
        else if (!moving && !calm) ctx.scale(1, 1 + Math.sin(time * 2.4) * 0.006)
        const low = player.slide > 0 ? 1 : player.ducking ? 0 : null
        if (low !== null && art.moves) {
            // Ducking, then sliding, side by side at the same scale as the rest
            const half = art.moves.naturalWidth / 2
            const mw = (half * h) / CELL.h
            const mh = (art.moves.naturalHeight * h) / CELL.h
            ctx.drawImage(art.moves, low * half, 0, half, art.moves.naturalHeight, -mw / 2, -mh + 2, mw, mh)
            ctx.restore()
            return
        }
        ctx.drawImage(
            art.hero,
            // Skips the top few pixels, where the row above can bleed in
            (frame % CELL.cols) * CELL.w, Math.floor(frame / CELL.cols) * CELL.h + 4, CELL.w, CELL.h - 4,
            -w / 2, -h + 2, w, h - 2
        )
        ctx.restore()
    }

    function render() {
        const W = canvas.width
        const H = canvas.height
        const view = baseView() * cam.zoom
        const s = H / view
        const vw = W / s
        const jolt = shake > 0 ? Math.sin(shake * 70) * shake * 22 : 0
        const left = Math.max(0, Math.min(WORLD_END - vw, cam.x - vw / 2))
        const topY = cam.y - view * (portrait() ? 0.6 : 0.7) + jolt

        ctx.setTransform(s, 0, 0, s, 0, 0)
        const pan = left / WORLD_END
        const plate = (key: Sky) => art[key] ?? art.blackout
        cover(plate(sky.from), vw, view, pan)
        if (sky.blend > 0.004) {
            ctx.globalAlpha = sky.blend
            cover(plate(sky.to), vw, view, pan)
        }
        // The city's lights, back on screen by screen, and lost in daylight
        if (power * (1 - sky.sun) > 0.004) {
            ctx.globalAlpha = Math.min(1, power) * (1 - sky.sun)
            ctx.globalCompositeOperation = "lighter"
            cover(art.lights, vw, view, pan)
            ctx.globalCompositeOperation = "source-over"
        }
        ctx.globalAlpha = 1
        // The menu is pale, so by day the very top of the sky deepens behind it
        if (sky.sun > 0.01) {
            const shade = ctx.createLinearGradient(0, 0, 0, view * 0.2)
            shade.addColorStop(0, `rgba(8,14,26,${sky.sun * 0.7})`)
            shade.addColorStop(0.4, `rgba(8,14,26,${sky.sun * 0.45})`)
            shade.addColorStop(1, "rgba(8,14,26,0)")
            ctx.fillStyle = shade
            ctx.fillRect(0, 0, vw, view * 0.2)
        }
        drawSunAndMoon(vw, view)

        // Middle distance: one plate, mirrored tile by tile so the seams meet
        const mw = 1700
        const mh = (mw * 521) / 2000
        const my = view * 0.5 - topY * 0.12
        const off = left * 0.3
        const mid = middle()
        for (let i = Math.floor(off / mw); mid && i * mw - off < vw; i++) {
            ctx.save()
            ctx.translate(i * mw - off + (i % 2 ? mw : 0), my)
            ctx.scale(i % 2 ? -1 : 1, 1)
            ctx.drawImage(mid, 0, 0, mw + 1, mh)
            ctx.restore()
        }
        const base = ctx.createLinearGradient(0, my + mh * 0.45, 0, my + mh * 0.95)
        const ground = sky.ground.map(Math.round).join(",")
        base.addColorStop(0, `rgba(${ground},0)`)
        base.addColorStop(1, `rgb(${ground})`)
        ctx.fillStyle = base
        ctx.fillRect(0, my + mh * 0.45, vw, view)
        const fog = ctx.createLinearGradient(0, view * 0.5, 0, view)
        fog.addColorStop(0, "rgba(10,18,32,0)")
        fog.addColorStop(1, `rgba(${20 + power * 60},${26 + power * 22},${40},${0.6 * (1 - sky.sun)})`)
        ctx.fillStyle = fog
        ctx.fillRect(0, view * 0.5, vw, view * 0.5)

        ctx.translate(-left, -topY)
        const seen = (x: number, w: number, pad = 0) => x + w > left - pad && x < left + vw + pad

        for (const b of buildings) {
            if (!seen(b.x, b.w)) continue
            const h = b.w * FACADE_RATIO[b.art]
            const facade = art[b.art]
            if (facade) ctx.drawImage(facade, b.x, b.y, b.w, h)
            else {
                ctx.fillStyle = "#1a1514"
                ctx.fillRect(b.x, b.y, b.w, h)
            }
            // Windows sit in the dark until the power comes back
            ctx.fillStyle = `rgba(5,8,16,${sky.shade * (1 - power * 0.8)})`
            ctx.fillRect(b.x, b.y, b.w, h)
            const deep = ctx.createLinearGradient(0, b.y + 120, 0, b.y + 480)
            deep.addColorStop(0, "rgba(4,6,12,0)")
            deep.addColorStop(1, `rgba(4,6,12,${sky.foot})`)
            ctx.fillStyle = deep
            ctx.fillRect(b.x, b.y + 120, b.w, h)
            ctx.fillStyle = `rgba(${sky.edge.map(Math.round).join(",")},0.55)`
            ctx.fillRect(b.x, b.y, b.w, 2.5)
        }

        cinemas.forEach((c, i) => {
            if (seen(c.projectorX, SCREEN_W + 220, 600)) drawScreen(i)
        })

        doors.forEach((d, i) => {
            if (seen(d.x, 0, DOOR_W)) drawDoor(i)
        })

        if (seen(phone.x, 0, 300)) drawPhone()

        for (const k of skills) {
            if (!art.reel || got.has(k.name) || !seen(k.x, 0, 80)) continue
            const bob = calm ? 0 : Math.sin(time * 2.2 + k.x) * 7
            const halo = ctx.createRadialGradient(k.x, k.y + bob, 6, k.x, k.y + bob, 72)
            halo.addColorStop(0, "rgba(255,170,90,0.45)")
            halo.addColorStop(1, "rgba(255,138,61,0)")
            ctx.fillStyle = halo
            ctx.fillRect(k.x - 72, k.y + bob - 72, 144, 144)
            ctx.save()
            ctx.translate(k.x, k.y + bob)
            if (!calm) ctx.rotate(time * 0.9)
            ctx.drawImage(art.reel, -27, -27, 54, 54)
            ctx.restore()
        }

        drawTools()
        for (const b of fight.bugs) if (seen(b.x, 0, 300)) drawBug(b)
        drawHero()
        drawPowers()
        drawShots()

        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.font = `24px ${pixel}`
        for (const p of pops) {
            const a = Math.min(1, (1.6 - p.age) * 2)
            ctx.fillStyle = `rgba(7,8,12,${a * 0.75})`
            const tw = ctx.measureText(p.text).width + 28
            ctx.fillRect(p.x - tw / 2, p.y - 118 - p.age * 34 - 20, tw, 40)
            ctx.fillStyle = `rgba(255,178,112,${a})`
            ctx.fillText(p.text, p.x, p.y - 118 - p.age * 34 + 1)
        }

        // Rain, in screen space with a little drag from the camera
        ctx.setTransform(s, 0, 0, s, 0, 0)
        ctx.lineWidth = 1.3
        for (const r of sky.rain > 0.02 ? rain : []) {
            const y = ((r.y + time * (0.9 + r.z)) % 1) * (view + 80) - 40
            const x = ((((r.x * vw * 1.3 - left * r.z * 0.9 - y * 0.12) % (vw + 40)) + vw + 40) % (vw + 40)) - 20
            ctx.strokeStyle = `rgba(170,200,240,${(0.1 + r.z * 0.16) * sky.rain})`
            ctx.beginPath()
            ctx.moveTo(x, y)
            ctx.lineTo(x - 4 * r.z, y + 34 * r.z)
            ctx.stroke()
        }
        onFrame?.((left * canvas.clientWidth) / vw, elapsed)
    }

    function resize() {
        const box = canvas.getBoundingClientRect()
        const dpr = Math.min(window.devicePixelRatio || 1, 2, 2400 / Math.max(box.width, box.height, 1))
        canvas.width = Math.max(1, Math.round(box.width * dpr))
        canvas.height = Math.max(1, Math.round(box.height * dpr))
        render()
    }

    const loop = (now: number) => {
        const dt = Math.min(0.1, (now - last) / 1000)
        last = now
        tick(dt)
        render()
        raf = requestAnimationFrame(loop)
    }

    resize()
    window.addEventListener("resize", resize)

    return {
        input,
        interact,
        /** The state of the bugs, for tests and the console */
        fight,
        guarding: fight.guarding,
        get hits() {
            return fight.hits
        },
        get maxHits() {
            return fight.maxHits
        },
        /** Whether Legacy Code still stands */
        get boss() {
            return !!fight.boss
        },
        setLevel: fight.set,
        get elapsed() {
            return elapsed
        },
        player,
        /** Position to save: the last safe footing */
        get checkpoint() {
            return Math.round(player.grounded ? player.x : player.roof.x + 120)
        },
        get hour() {
            return run ? run.at(1) : hour
        },
        /** Start or stop the clock. It waits at dusk until the first step. */
        set clock(on: boolean) {
            running = on
        },
        /** Skip forward to an hour, passing through the times between */
        skipTo(to: number) {
            run = { ...sweep(hour, (to - hour + 24) % 24), time: 0 }
        },
        play() {
            cancelAnimationFrame(raf)
            last = performance.now()
            raf = requestAnimationFrame(loop)
        },
        pause() {
            cancelAnimationFrame(raf)
            input.left = input.right = input.jump = input.down = input.fire = false
        },
        destroy() {
            cancelAnimationFrame(raf)
            window.removeEventListener("resize", resize)
        },
    }
}

export type Game = ReturnType<typeof createGame>
