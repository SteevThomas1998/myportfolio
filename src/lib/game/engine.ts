import { createCombat, LANE_Y, POWER_TIME, type Bug, type CombatEvent, type Level, type Power } from "./combat"
import { crossing, daylight, later, START_HOUR, sweep, untilNext, type Sky } from "./daylight"
import { STAGES, type Head } from "./hydra"
import { ROOFS } from "./istanbul"
import { DECKS } from "./kerala"
import { chapters, loosePages } from "./cv"
import { cinemas, DOOR_W, doors as manchesterDoors, FACADE_RATIO, PHONE_H, phone as manchesterPhone, PROJECTOR_H, SCREEN_W, TOOLS, type BuildingArt, type Tool } from "./level"
import { along, endOf, HANG, respawn, spawn, step, STEP, swayRopes, type Input } from "./physics"
import { loadPack, packOf, type Plates } from "./pack"
import { PLACES } from "./places"
import { FACE_STAGES, open } from "./twoface"
import { makeWorld } from "./worlds"
import { CRUMBLES, fallen, moveWorld, waterAt, type Platform, type World, type WorldId } from "./world"

const HERO: Plates = { hero: ["/cinema/game/projectionist.webp"] }
/** The bugs and his extra moves turn up everywhere */
const CAST: Plates = {
    crawler: ["/cinema/game/crawler.webp"],
    flyer: ["/cinema/game/flyer.webp"],
    moves: ["/cinema/game/moves.webp"],
    moth: ["/cinema/game/moth.webp"],
    board: ["/cinema/game/board.webp"],
}
const ART: Partial<Record<WorldId, { first: Plates; later: Plates }>> = {
    manchester: {
        first: {
            ...HERO,
            blackout: ["/cinema/game/blackout.webp", 1920, 1080],
            mid: ["/cinema/game/mid.webp", 1920, 1080],
            mill: ["/cinema/game/mill.webp", 1920, 1080],
            reel: ["/cinema/game/reel.webp"],
        },
        later: {
            ...CAST,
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
            boss: ["/cinema/game/boss.webp"],
        },
    },
    kerala: {
        first: {
            ...HERO,
            blackout: ["/cinema/kerala/dusk.webp", 1920, 1080],
            mid: ["/cinema/kerala/palms.webp", 1920, 1080],
            bank: ["/cinema/kerala/bank.webp", 1920, 1080],
            props: ["/cinema/kerala/props.webp"],
        },
        later: {
            ...CAST,
            boat: ["/cinema/kerala/boat.webp"],
            swing: ["/cinema/game/swing.webp"],
            night: ["/cinema/kerala/night.webp", 1920, 1080],
            dawn: ["/cinema/kerala/dawn.webp", 1920, 1080],
            day: ["/cinema/kerala/day.webp", 1920, 1080],
        },
    },
    istanbul: {
        first: {
            ...HERO,
            blackout: ["/cinema/istanbul/dusk.webp", 1920, 1080],
            mid: ["/cinema/istanbul/mid.webp", 1920, 1080],
            block: ["/cinema/istanbul/block.webp", 1920, 1080],
            props: ["/cinema/istanbul/props.webp"],
        },
        later: {
            ...CAST,
            faces: ["/cinema/istanbul/faces.webp"],
            swing: ["/cinema/game/swing.webp"],
            night: ["/cinema/istanbul/night.webp", 1920, 1080],
            dawn: ["/cinema/istanbul/dawn.webp", 1920, 1080],
            day: ["/cinema/istanbul/day.webp", 1920, 1080],
        },
    },
}
export type Art = Partial<Record<string, HTMLImageElement>> & { world: WorldId; shots: Map<number, HTMLImageElement>; posters: Map<number, HTMLImageElement> }

/** Where each picture is in kerala/props.webp: x, y, width, height */
const PROPS = {
    palm: [0, 0, 520, 779], house: [528, 0, 440, 461], lamp: [976, 0, 130, 409], head: [0, 787, 400, 401],
    fish: [716, 787, 230, 263], jetty: [0, 1196, 420, 213], canoe: [428, 1196, 620, 133], neck: [1056, 1196, 170, 96],
} as const
/** And in istanbul/props.webp */
const ROOFTOP = {
    mast: [488, 0, 190, 402], turret: [994, 0, 300, 385], lanterns: [0, 412, 190, 297],
    cart: [198, 412, 240, 278], awning: [446, 412, 420, 242], tiles: [874, 412, 420, 156], cat: [0, 717, 130, 152],
} as const
const isProp = (v: string): v is keyof typeof PROPS => v in PROPS
/** The writing space on each world's signboard, as shares of the picture: left, top, right, bottom */
const SIGN: Partial<Record<WorldId, readonly [number, number, number, number]>> = {
    kerala: [0.131, 0.22, 0.871, 0.717], istanbul: [0.098, 0.224, 0.902, 0.686], dublin: [0.156, 0.259, 0.845, 0.688],
}
/** The faces, side by side in istanbul/faces.webp: calm, then angry */
const FACE = { w: 620, h: 560, wide: [449, 456] }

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
export async function loadArt(small: boolean, world: WorldId): Promise<Art> {
    const pictures: Partial<Record<string, HTMLImageElement>> = {}
    const art = Object.assign(pictures, { world, shots: new Map<number, HTMLImageElement>(), posters: new Map<number, HTMLImageElement>() }) as Art
    const fetchAll = (set: Plates) =>
        Promise.all(
            Object.entries(set).map(async ([key, [path, wide, narrow]]) => {
                pictures[key] = await image(sized(path, small ? narrow : wide))
            })
        )
    // A world in a pack brings its own list, and shares the cast
    const pack = await loadPack(world)
    const plates = ART[world] ?? { first: { ...HERO, ...pack!.plates.first }, later: { ...CAST, ...pack!.plates.later } }
    await fetchAll(plates.first)
    const later = async () => {
        await fetchAll({ ...plates.later, person: [`/cinema/people/${world}.webp`], ...(world !== "manchester" && { sign: [`/cinema/${world}/sign.webp`] as const }) })
        await Promise.all((makeWorld(world).posters ?? []).map(async (p, i) => { art.posters.set(i, await image(sized(p.image, 640))) }))
        if (world === "manchester") await Promise.all(cinemas.map(async (c, i) => { art.shots.set(i, await image(sized(c.reel.image, small ? 828 : 1200))) }))
    }
    // One more try covers a dropped connection
    void later().catch(() => later().catch(() => {}))
    return art
}

export type GameEvent =
    | { type: "jump" | "land" | "fall" | "slide" | "catch" | "bounce" | "finale" }
    | { type: "skill"; name: string }
    | { type: "lit"; index: number }
    /** What the player is standing at, if anything */
    | { type: "near"; at: Spot | null }
    | { type: "door"; index: number }
    | { type: "phone" }
    /** The departures board: on to the next world */
    | { type: "exit" }
    /** Someone wants a word */
    | { type: "person" }
    | { type: "tool"; name: Tool }
    /** A signboard to read in full, or a client site's poster */
    | { type: "chapter" | "poster"; index: number }
    | CombatEvent

export interface Spot {
    kind: "cinema" | "chapter" | "poster" | "door" | "phone" | "exit" | "person"
    index: number
}

interface Options {
    canvas: HTMLCanvasElement
    art: Art
    world: World
    lit: string[]
    skills: string[]
    x: number | null
    hour: number | null
    calm: boolean
    /** He has beaten this world before, so its way out is open */
    done: boolean
    /** He has already talked to the person in this world */
    met: boolean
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
const BUG: Record<Bug["kind"], { w: number; h: number }> = {
    crawler: { w: 150, h: 103 }, flyer: { w: 150, h: 137 }, moth: { w: 165, h: 151 }, boss: { w: 470, h: 315 },
    fish: { w: 118, h: 135 }, head: { w: 236, h: 237 }, face: { w: 300, h: 300 }, chase: { w: 0, h: 0 },
}
/** Hanging poses in swing.webp: legs trailing, dropping, tucked, kicked out, then on a zip line. His grip is at the same spot in each. */
const SWING = { w: 236, h: 216, gripX: 116, gripY: 10, zip: 4 }
/** Seconds before a used tool comes back */
const TOOL_REST = 25
const POWER_COLOUR: Record<Power, string> = { shield: "#7cc4ff", air: "#ffc04d", beam: "#6ff0e0" }

const SCREEN_H = (SCREEN_W * 942) / 900
const DOOR_H = (DOOR_W * 555) / 620
/** Picture area inside the screen frame, as shares of its size */
const PANEL = { x: 0.03, y: 0.047, w: 0.94, h: 0.51 }
/** Countdown leader before the picture appears */
const LEADER = 1.5

export function createGame({ canvas, art, world, calm, level, onEvent, onFrame, ...save }: Options) {
    const ctx = canvas.getContext("2d")!
    // The site's own faces, under the names the page gave them
    const face = (name: string) => getComputedStyle(document.body).getPropertyValue(name) || "monospace"
    const sign = face("--font-display")
    const pixel = face("--font-pixel")
    const input: Input & { fire: boolean } = { left: false, right: false, jump: false, down: false, fire: false }
    const got = new Set(save.skills)
    // Seconds since each screen was lit; saved ones start fully on
    const kerala = world.id === "kerala"
    const istanbul = world.id === "istanbul"
    /** Anywhere but Manchester: signboards and CV pages, with a boss at the way out */
    const abroad = world.id !== "manchester"
    const pack = packOf(world.id)
    const crates = world.crates ?? []
    const sheet: Partial<Record<string, readonly [number, number, number, number]>> = pack?.sheet ?? (istanbul ? ROOFTOP : PROPS)
    const goals = world.goals
    for (const g of goals) g.done = save.lit.includes(g.id)
    const litFor: (number | null)[] = goals.map((g) => (g.done ? 99 : null))
    const player = spawn(world, save.x ?? world.start)
    const doors = abroad ? [] : manchesterDoors
    const phone = abroad ? null : manchesterPhone
    const pops: { x: number; y: number; text: string; age: number }[] = []
    const sparks: { x: number; y: number; vx: number; vy: number; age: number; size: number }[] = []
    const fight = createCombat(level, world)
    const rain = Array.from({ length: calm ? 0 : 130 }, () => ({ x: Math.random(), y: Math.random(), z: 0.4 + Math.random() * 0.6 }))

    // Tools to pick up, and how long until each is back
    const tools = world.tools.map((t) => ({ ...t, rest: 0 }))
    let elapsed = save.elapsed
    let near: Spot | null = null
    const allLit = () => litFor.every((t) => t !== null)
    /** Whether the boss at the way out has been beaten in this run */
    let beaten = false
    /** The way out opens once the boss is gone. In Manchester it always is, for anyone just passing through. */
    const canLeave = () => !abroad || save.done || beaten || !fight.level
    let finale = allLit() && !abroad ? -1 : 0
    let power = litFor.filter((t) => t !== null).length / goals.length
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
    /** Height the camera falls no lower than while he is in the air */
    let ledge = player.y
    const cam = { x: player.x, y: player.y, zoom: 1 }
    // Portrait phones see a taller slice so there is room to look ahead
    const portrait = () => canvas.width < canvas.height
    const baseView = () => (portrait() ? 1080 : 900)

    function interact() {
        if (!near) return
        if (near.kind === "door") return onEvent({ type: "door", index: near.index })
        if (near.kind === "phone") return onEvent({ type: "phone" })
        if (near.kind === "exit") return onEvent({ type: "exit" })
        if (near.kind === "person") return onEvent({ type: "person" })
        if (near.kind === "poster") return onEvent({ type: "poster", index: near.index })
        if (near.kind === "chapter") return litFor[near.index] === null ? undefined : onEvent({ type: "chapter", index: near.index })
        if (fight.guarding(near.index)) return
        if (litFor[near.index] === null) light(near.index)
    }

    /** Crates still to be brought to this one */
    const missing = (index: number) => (goals[index]?.crates && litFor[index] === null ? crates.filter((c) => c.state !== "delivered").length : 0)

    /** Boxes are picked up by walking into them, and are safe once he's back on solid ground beside the shop */
    function carry() {
        const over: string[] = []
        for (const c of crates) {
            if (c.state === "waiting") {
                c.x = c.on.x + c.along
                c.y = c.on.y
                if (Math.abs(c.x - player.x) > 60 || Math.abs(c.y - player.y) > 120) continue
                c.state = "carried"
                pops.push({ x: player.x, y: player.y - 80, text: `${c.name}: picked up`, age: 0 })
                onEvent({ type: "tool", name: "AWS" })
            } else if (c.state === "carried" && player.grounded) {
                const shop = goals.find((g) => g.crates)!
                if (!player.roof.safe || shop.x < player.roof.x || shop.x > player.roof.x + player.roof.w) continue
                c.state = "delivered"
                over.push(c.name)
            }
        }
        if (!over.length) return
        pops.push({ x: player.x, y: player.y - 80, text: over.length > 2 ? "All three boxes: over the river" : `${over.join(" and ")}: over the river`, age: 0 })
        onEvent({ type: "tool", name: "AWS" })
        // He may be standing at the shop already, so say again what it needs
        near = null
    }
    /** Signboards light as he reaches them. The shop's waits for its boxes. */
    function readSigns() {
        goals.forEach((g, i) => {
            if (litFor[i] !== null || (g.crates ? missing(i) > 0 || Math.abs(player.x - g.x) > 260 : player.x < g.x - 170)) return
            light(i)
            pops.push({ x: g.x, y: g.y - 250, text: "Added to the CV", age: 0 })
        })
    }

    function light(index: number) {
        litFor[index] = 0
        goals[index].done = true
        fight.hits = fight.maxHits
        onEvent({ type: "lit", index })
    }

    function onFight(e: CombatEvent) {
        if (e.type === "fixed") {
            const big = e.bug.kind === "boss"
            const y = e.bug.y - (big ? 150 : e.bug.kind === "crawler" ? 40 : 0)
            pops.push({ x: e.bug.x, y: y + 40, text: big ? { legacy: "Legacy Code: refactored", hydra: "Plugin conflict: resolved", twoface: "One answer at last", chase: "New shop live. Nobody noticed." }[world.boss.kind] : `${e.bug.name}: fixed`, age: 0 })
            if (big) shake = calm ? 0 : 0.7
            if (big && abroad) beaten = true
            for (let i = 0; i < (calm ? 6 : big ? 70 : 18); i++) {
                const a = Math.random() * Math.PI * 2
                const v = (120 + Math.random() * 320) * (big ? 2 : 1)
                sparks.push({ x: e.bug.x + (big ? (Math.random() - 0.5) * 300 : 0), y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, age: 0, size: 5 + Math.random() * 10 })
            }
        } else if (e.type === "hit" || e.type === "down") shake = calm ? 0 : 0.3
        else if (e.type === "roar") shake = calm ? 0 : 0.6
        else if (e.type === "slam") shake = calm ? 0 : 0.35
        else if (e.type === "stagger") {
            shake = calm ? 0 : 0.35
            pops.push({ x: player.x, y: player.y - 60, text: "Knocked it back!", age: 0 })
        } else if (e.type === "parry") pops.push({ x: player.x, y: player.y - 60, text: "Sent back!", age: 0 })
        else if (e.type === "grew") pops.push({ x: e.bug.x, y: e.bug.y + 60, text: "Not the conflict. Two more!", age: 0 })
        else if (e.type === "stage") {
            shake = calm ? 0 : 0.5
            pops.push({ x: e.bug.x, y: e.bug.y + 60, text: istanbul ? "Cracked!" : "Conflict found!", age: 0 })
        }
        else if (e.type === "bounced") pops.push({ x: player.x, y: player.y - 60, text: "200 OK: returned to you", age: 0 })
        else if (e.type === "shielded") pops.push({ x: player.x, y: player.y - 60, text: "TypeScript caught that", age: 0 })
        if (e.type === "down") {
            // A retake starts from the near end of the roof
            Object.assign(player, spawn(world, player.safe.x + 120))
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
            moveWorld(world, STEP)
            const e = step(player, input, world)
            swayRopes(world, player, STEP)
            fight.step(STEP, player, input.fire, sky.dark, onFight)
            if (!e) continue
            if (e === "fall") {
                respawn(player, world)
                fight.reset()
                shake = calm ? 0 : 0.35
            }
            onEvent({ type: e })
        }

        if (crates.length) carry()
        if (abroad) readSigns()
        for (const s of world.pickups) {
            if (got.has(s.name) || Math.abs(s.x - player.x) > 62 || Math.abs(s.y - (player.y - 80)) > 105) continue
            got.add(s.name)
            pops.push({ x: s.x, y: s.y, text: abroad ? `${kerala ? "CV page" : "Toolkit"}: ${loosePages[s.name].short}` : s.name, age: 0 })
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
        if (running && (abroad ? !beaten && finale === 0 : !allLit())) elapsed += dt
        for (const p of pops) p.age += dt
        for (const p of sparks) {
            p.age += dt
            p.x += p.vx * dt
            p.y += p.vy * dt
            p.vy += 900 * dt
        }
        while (sparks.length && sparks[0].age > 0.7) sparks.shift()
        if (pops.length && pops[0].age > 1.6) pops.shift()

        const poster = (world.posters ?? []).findIndex((p) => Math.abs(player.x - p.x) < 110 && Math.abs(player.y - p.y) < 160)
        const goal = goals.findIndex((g) => Math.abs(player.x - g.x) < (abroad ? 200 : 130) && Math.abs(player.y - g.y) < 160)
        const door = doors.findIndex((d) => Math.abs(player.x - d.x) < 95 && Math.abs(player.y - d.y) < 160)
        const ringing = !!phone && Math.abs(player.x - phone.x) < 90 && Math.abs(player.y - phone.y) < 160
        const leaving = canLeave() && Math.abs(player.x - world.exit.x) < 125 && Math.abs(player.y - world.exit.y) < 160
        const talking = Math.abs(player.x - world.person.x) < 120 && Math.abs(player.y - world.person.y) < 160
        const kind = goal !== -1 ? (abroad ? "chapter" : "cinema") : door !== -1 ? "door" : ringing ? "phone" : leaving ? "exit" : talking ? "person" : poster !== -1 ? "poster" : null
        const index = goal !== -1 ? goal : kind === "door" ? door : kind === "poster" ? poster : 0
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
            const ahead = allLit() && !abroad ? (START_HOUR - hour + 24) % 24 : untilNext(hour)
            run = { ...sweep(hour, ahead), time: 0 }
        })
        const on = litFor.filter((t) => t !== null && t > LEADER).length
        power += (on / goals.length - power) * Math.min(1, dt * 1.4)
        if (finale >= 0 && (abroad ? beaten || (!fight.level && player.x > (world.finish ?? 0)) : on === goals.length)) {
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
        const boss = fight.boss?.bug.awake ? fight.boss.bug : fight.hydra?.awake ? { x: fight.hydra.x - 170 } : fight.twoface?.awake ? { x: fight.twoface.mode === "blink" ? player.x : fight.twoface.bug.x } : null
        const chase = fight.chase?.awake ? fight.chase : null
        const room = chase ? 1300 : boss ? (abroad ? 1240 : 1120) : 900
        const fighting = across < room && (!!chase || fight.bugs.some((b) => b.awake))
        fight.sight = Math.min(800, Math.max(across, room) / 2 + 190)
        // ...and at a lit screen, to frame the whole picture
        const framed = near?.kind === "cinema" && litFor[near.index] !== null ? cinemas[near.index] : null
        const span = SCREEN_W + 330
        const wide = framed ? Math.max(1, span / across) : fighting ? room / across : 1
        cam.zoom += (wide - cam.zoom) * Math.min(1, dt * 3)
        const lead = framed && wide > 1 ? framed.screenX + SCREEN_W + 24 - span / 2 : chase ? player.x - 10 : boss ? Math.max(player.x - 400, Math.min(player.x + 400, (player.x + boss.x) / 2)) : fighting ? player.x + player.facing * 190 : player.x + player.vx * 0.28
        cam.x += (lead - cam.x) * Math.min(1, dt * (framed && wide > 1 ? 3 : 5))
        // On a zip line, look down to where it goes
        if (player.grounded) ledge = player.y
        else if (player.zip) ledge = player.y + 190
        const floor = player.grounded ? player.y : player.zip ? ledge : Math.min(player.y + 120, ledge)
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
        if (!art.mid || (strength < 0.005 && !kerala)) return art.mid
        if (tint !== hazed) {
            hazed = tint
            haze.width = Math.min(1600, art.mid.naturalWidth)
            haze.height = Math.round((haze.width * art.mid.naturalHeight) / art.mid.naturalWidth)
            const h = haze.getContext("2d")!
            h.drawImage(art.mid, 0, 0, haze.width, haze.height)
            h.globalCompositeOperation = "source-atop"
            h.fillStyle = tint
            h.fillRect(0, 0, haze.width, haze.height)
            if (kerala) {
                // The far bank fades into the lagoon rather than ending in a line
                const fade = h.createLinearGradient(0, haze.height * 0.5, 0, haze.height * 0.68)
                fade.addColorStop(0, "rgba(0,0,0,0)")
                fade.addColorStop(1, "#000")
                h.globalCompositeOperation = "destination-out"
                h.fillStyle = fade
                h.fillRect(0, haze.height * 0.5, haze.width, haze.height)
            }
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
                const shot = art.shots.get(i)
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

    const shades = new Map<string, { at: number; canvas: HTMLCanvasElement }>()
    /** A picture darkened for the time of day, redrawn only when the light has moved on */
    function shaded(key: string, strength = 0.6) {
        const img = art[key]
        if (!img) return undefined
        const at = Math.round(sky.shade * strength * 16)
        const was = shades.get(key)
        if (was?.at === at) return was.canvas
        const canvas = was?.canvas ?? document.createElement("canvas")
        canvas.width = img.naturalWidth
        canvas.height = img.naturalHeight
        const c = canvas.getContext("2d")!
        c.drawImage(img, 0, 0)
        c.globalCompositeOperation = "source-atop"
        c.fillStyle = `rgba(5,10,20,${at / 16})`
        c.fillRect(0, 0, canvas.width, canvas.height)
        shades.set(key, { at, canvas })
        return canvas
    }
    const prop = (name: string, x: number, y: number, w: number, picture: CanvasImageSource | undefined = shaded("props", 0.45)) => {
        const [sx, sy, sw, sh] = sheet[name]!
        if (picture) ctx.drawImage(picture, sx, sy, sw, sh, x, y, w, (w * sh) / sw)
        return (w * sh) / sw
    }
    const glow = (x: number, y: number, size: number, rgb: string, alpha: number) => {
        const light = ctx.createRadialGradient(x, y, 2, x, y, size)
        light.addColorStop(0, `rgba(${rgb},${alpha})`)
        light.addColorStop(1, `rgba(${rgb},0)`)
        ctx.globalCompositeOperation = "lighter"
        ctx.fillStyle = light
        ctx.fillRect(x - size, y - size, size * 2, size * 2)
        ctx.globalCompositeOperation = "source-over"
    }

    function drawBackwaters(seen: (x: number, w: number, pad?: number) => boolean) {
        // The palms the ropes hang from stand behind everything
        for (const rope of world.ropes) {
            if (!seen(rope.x, 0, 600)) continue
            const w = 660
            prop("palm", rope.x - w * 0.49, rope.y - w * 0.46, w)
        }
        for (const p of world.platforms) if (seen(p.x, p.w, 120)) drawPlatform(p)
        for (const rope of world.ropes) {
            if (!seen(rope.x, 0, 600)) continue
            const end = endOf(rope)
            ctx.lineCap = "round"
            for (const [width, colour] of [[9, "rgba(20,14,8,0.8)"], [5, "#c99a5b"]] as const) {
                ctx.strokeStyle = colour
                ctx.lineWidth = width
                ctx.beginPath()
                ctx.moveTo(rope.x, rope.y)
                ctx.quadraticCurveTo((rope.x + end.x) / 2 - rope.speed * 16, (rope.y + end.y) / 2, end.x, end.y)
                ctx.stroke()
            }
            ctx.fillStyle = "#e0b272"
            ctx.beginPath()
            ctx.ellipse(end.x, end.y, 11, 15, -rope.angle, 0, Math.PI * 2)
            ctx.fill()
            if (player.rope !== rope) glow(end.x, end.y, 60, "255,190,110", calm ? 0.4 : 0.35 + Math.sin(time * 4) * 0.15)
        }
        goals.forEach((g, i) => {
            if (seen(g.x, 0, 500)) drawSign(i)
        })
    }

    /** Where a cable starts or ends. Its post runs down out of sight when there's no roof under it. */
    function drawMast(x: number, y: number, side: 1 | -1) {
        const w = 130
        const h = (w * 402) / 190
        const foot = { x: x - side * w * 0.52, y: y - h * 0.12 + h }
        if (!world.platforms.some((p) => p.art === "block" && foot.x > p.x - 6 && foot.x < p.x + p.w + 6 && Math.abs(p.y - foot.y) < 60)) {
            const post = ctx.createLinearGradient(0, foot.y, 0, foot.y + 620)
            post.addColorStop(0, "#1d1c22")
            post.addColorStop(1, "rgba(12,12,18,0)")
            ctx.fillStyle = post
            ctx.fillRect(foot.x - 7, foot.y - 8, 14, 640)
        }
        ctx.save()
        ctx.translate(x, y)
        ctx.scale(side, 1)
        prop("mast", -w * 0.74, -h * 0.12, w)
        glow(w * 0.09, h * 0.3, 80, "255,190,110", 0.15 + (1 - sky.sun) * 0.3)
        ctx.restore()
    }

    function drawRooftops(seen: (x: number, w: number, pad?: number) => boolean) {
        for (const p of world.platforms) if (seen(p.x, p.w, 120)) drawRoof(p)
        for (const p of world.platforms) if (p.w > 1100 && p.w < 1600 && seen(p.x, 800, 200)) prop("cart", p.x + 600, p.y - 172, 150)
        for (const z of world.zips) {
            if (!seen(z.x1, z.x2 - z.x1, 200)) continue
            drawMast(z.x1, z.y1, 1)
            drawMast(z.x2, z.y2, -1)
            const long = Math.hypot(z.x2 - z.x1, z.y2 - z.y1)
            const riding = player.zip?.line === z
            for (const [width, colour] of [[7, "rgba(8,8,14,0.75)"], [2.5, sky.sun > 0.5 ? "#4b4f5c" : "#a9b4cc"]] as const) {
                ctx.strokeStyle = colour
                ctx.lineWidth = width
                ctx.beginPath()
                for (let at = 0; at <= long; at += long / 24) {
                    const o = along(z, at)
                    // The cable dips under his weight
                    const dip = riding ? Math.max(0, 1 - Math.abs(at - player.zip!.at) / 260) * 9 : 0
                    ctx[at ? "lineTo" : "moveTo"](o.x, o.y + dip)
                }
                ctx.stroke()
            }
            if (!riding) glow(z.x1, z.y1, 80, "255,200,120", calm ? 0.4 : 0.35 + Math.sin(time * 4) * 0.15)
        }
        goals.forEach((g, i) => {
            if (seen(g.x, 0, 500)) drawSign(i)
        })
        for (const c of world.cats) if (seen(c.x, 0, 400)) drawCat(c)
    }

    function drawRoof(p: Platform) {
        if (p.art === "block") {
            const block = shaded("block", 0.6)
            const across = 1500
            const h = (across * 937) / 2000
            ctx.save()
            ctx.beginPath()
            ctx.rect(p.x, p.y - 20, p.w, h + 420)
            ctx.clip()
            ctx.fillStyle = "#120f12"
            ctx.fillRect(p.x, p.y + 6, p.w, h + 420)
            for (let i = 0; block && i * across < p.w; i++) {
                ctx.save()
                ctx.translate(p.x + i * across + (i % 2 ? across : 0), p.y - h * ROOFS.block.top)
                ctx.scale(i % 2 ? -1 : 1, 1)
                ctx.drawImage(block, 0, 0, across + 1, h)
                ctx.restore()
            }
            const deep = ctx.createLinearGradient(0, p.y + 120, 0, p.y + h)
            deep.addColorStop(0, "rgba(10,8,14,0)")
            deep.addColorStop(1, "rgba(18,15,18,1)")
            ctx.fillStyle = deep
            ctx.fillRect(p.x, p.y + 120, p.w, h)
            ctx.restore()
            ctx.fillStyle = `rgba(${sky.edge.map(Math.round).join(",")},0.5)`
            ctx.fillRect(p.x, p.y, p.w, 2.5)
            return
        }
        const art = p.art as "awning" | "tiles" | "turret"
        const { top, side } = ROOFS[art]
        const [, , pw, ph] = ROOFTOP[art]
        const w = p.w / (1 - side * 2)
        const h = (w * ph) / pw
        const x = p.x - w * side
        const legs = (at: number[], from: number) => {
            const post = ctx.createLinearGradient(0, from, 0, from + 520)
            post.addColorStop(0, "#2c1d16")
            post.addColorStop(1, "rgba(20,14,14,0)")
            ctx.fillStyle = post
            for (const share of at) ctx.fillRect(x + w * share - w * 0.022, from, w * 0.044, 520)
        }
        if (art === "turret") {
            // More of the same stone below, down into the dark
            const stone = shaded("props", 0.45)
            const [sx, sy] = ROOFTOP.turret
            const y = p.y - h * top
            for (let i = 0; stone && i < 9; i++) ctx.drawImage(stone, sx + 38, sy + 286, 224, 84, x + w * 0.127, y + h * 0.74 + i * w * 0.27, w * 0.746, w * 0.28)
            const dark = ctx.createLinearGradient(0, y + h * 0.7, 0, y + h * 0.74 + w * 2.2)
            dark.addColorStop(0, "rgba(14,12,20,0)")
            dark.addColorStop(1, "rgba(14,12,20,1)")
            prop("turret", x, y, w)
            ctx.fillStyle = dark
            ctx.fillRect(x + w * 0.127, y + h * 0.7, w * 0.746, w * 2.4 + 500)
            glow(x + w / 2, y + h * 0.5, 80, "255,180,90", 0.1 + (1 - sky.sun) * 0.25)
            return
        }
        if (art === "awning") {
            // It sags as he lands on it
            const sag = player.roof === p && player.sprung ? Math.max(0, 1 - Math.abs(player.y - p.y) / 160) * 0.12 : 0
            legs([0.14, 0.84], p.y - h * top + h * 0.95)
            ctx.save()
            ctx.translate(0, p.y)
            ctx.scale(1, 1 - sag)
            prop("awning", x, -h * top, w)
            ctx.restore()
            return
        }
        // Loose tiles shiver, drop, and grow back
        const t = p.crumble ?? 0
        legs([0.2, 0.79], p.y - h * top + h * 0.9)
        ctx.save()
        if (fallen(p)) {
            const since = t - CRUMBLES
            const back = Math.max(0, (t - 3) / 0.6)
            ctx.globalAlpha = back > 0 ? back : Math.max(0, 1 - since * 1.4)
            if (!back) ctx.translate(0, since * since * 900)
        } else if (t && !calm) ctx.translate(Math.sin(time * 70) * 3, Math.sin(time * 53) * 2)
        prop("tiles", x, p.y - h * top, w)
        ctx.restore()
    }

    /** Words over something, wrapped to a few short lines */
    function bubble(text: string, x: number, y: number) {
        ctx.font = `17px ${pixel}`
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        const lines: string[] = []
        for (const word of text.split(" ")) {
            const last = lines[lines.length - 1]
            if (last && ctx.measureText(`${last} ${word}`).width < 270) lines[lines.length - 1] = `${last} ${word}`
            else lines.push(word)
        }
        const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 32
        const h = lines.length * 25 + 18
        ctx.fillStyle = "#07080c"
        ctx.fillRect(x - w / 2 - 4, y - h - 4, w + 8, h + 8)
        ctx.fillStyle = "#f3e8d2"
        ctx.fillRect(x - w / 2, y - h, w, h)
        ctx.fillRect(x - 6, y, 12, 6)
        ctx.fillRect(x - 3, y + 6, 6, 6)
        ctx.fillStyle = "#2a1c12"
        lines.forEach((l, i) => ctx.fillText(l, x, y - h + 21 + i * 25))
    }

    function drawCat(c: World["cats"][number]) {
        const facing = player.x < c.x ? 1 : -1
        ctx.save()
        ctx.translate(c.x, c.y)
        ctx.scale(facing, calm ? 1 : 1 + Math.sin(time * 2 + c.x) * 0.012)
        prop("cat", -29, -65, 58)
        ctx.restore()
        if (Math.abs(player.x - c.x) < 210 && Math.abs(player.y - c.y) < 230) bubble(c.says, c.x, c.y - 200)
    }

    let met = save.met
    /** Whoever wants a word, turned to face him */
    function drawPerson() {
        const img = shaded("person", 0.35)
        if (!img) return
        const { x, y } = world.person
        // The boatman's pole stands taller than he does
        const h = kerala ? 184 : 172
        const w = (h * img.width) / img.height
        ctx.fillStyle = "rgba(0,0,0,0.4)"
        ctx.beginPath()
        ctx.ellipse(x, y + 2, 42, 6, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.save()
        ctx.translate(x, y + 3)
        ctx.scale(player.x > x + 20 ? -1 : 1, calm ? 1 : 1 + Math.sin(time * 1.9) * 0.006)
        ctx.drawImage(img, -w / 2, -h, w, h)
        ctx.restore()
        if (met) return
        // A speech mark over anyone he hasn't talked to yet
        const top = y - h - 40 + (calm ? 0 : Math.sin(time * 3) * 5)
        glow(x, top, 70, "255,190,110", 0.4)
        ctx.fillStyle = "#07080c"
        ctx.fillRect(x - 25, top - 21, 50, 40)
        ctx.fillStyle = "#ffb347"
        ctx.fillRect(x - 21, top - 17, 42, 32)
        ctx.fillRect(x - 6, top + 15, 12, 7)
        ctx.fillStyle = "#07080c"
        for (const dot of [-12, 0, 12]) ctx.fillRect(x + dot - 3, top - 4, 6, 6)
    }

    /** The board that leads on to the next world */
    function drawExit() {
        if (!art.board) return
        const { x, y } = world.exit
        const w = 250
        const h = (w * 422) / 520
        const here = near?.kind === "exit"
        ctx.drawImage(shaded("board", 0.3) ?? art.board, x - w / 2, y - h + 3, w, h)
        glow(x, y - h * 0.94, here ? 150 : 110, "255,190,90", calm ? 0.5 : 0.45 + Math.sin(time * 3) * 0.12)
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.fillStyle = "rgba(10,10,14,0.8)"
        ctx.fillRect(x - w * 0.425, y - h * 0.79, w * 0.85, h * 0.52)
        ctx.font = `17px ${pixel}`
        ctx.fillStyle = "#efe7da"
        ctx.fillText("NEXT STOP", x, y - h * 0.66)
        ctx.font = `26px ${sign}`
        ctx.fillStyle = here ? "#ffd9a8" : "#ffb347"
        ctx.fillText(PLACES[PLACES[world.id].next].short.toUpperCase(), x, y - h * 0.44, w * 0.8)
    }

    function drawTwoFace() {
        const { twoface: f } = fight
        if (!f) return
        const { bug } = f
        // Where the next ones will fall
        for (const d of f.drops) {
            const near = 1 - Math.max(0, Math.min(1, d.t))
            ctx.fillStyle = `rgba(255,90,50,${0.06 + near * 0.12})`
            ctx.fillRect(d.x - 26, f.roofY - 620, 52, 620)
            ctx.fillStyle = `rgba(255,90,50,${0.35 + near * 0.45})`
            ctx.beginPath()
            ctx.ellipse(d.x, f.roofY + 2, 40, 8, 0, 0, Math.PI * 2)
            ctx.fill()
        }
        const faces = art.faces
        if (!faces) return
        const gone = f.mode === "blink" ? Math.max(0, (f.t - 0.4) / 0.4) : 1
        const h = 330
        const s = h / FACE.h
        // Turning: it narrows to an edge, then opens out on the other face
        const turn = f.turning / 0.55
        const angry = turn > 0.5 ? !f.angry : f.angry
        const wide = f.turning > 0 && !calm ? Math.max(0.06, Math.abs(1 - 2 * turn)) : 1
        const jolt = bug.hurt > 0 && !calm ? Math.sin(time * 60) * 7 : 0
        const w = FACE.wide[angry ? 1 : 0] * s
        ctx.save()
        ctx.globalAlpha = gone
        ctx.translate(bug.x + jolt, bug.y)
        ctx.scale(bug.dir === 1 ? -wide : wide, 1)
        ctx.drawImage(faces, (angry ? FACE.w : 0) + 10, 0, FACE.wide[angry ? 1 : 0], FACE.h, -w / 2, -h * 0.46, w, h)
        const eye = angry ? { x: -w * 0.33, y: -h * 0.46 + h * 0.375 } : { x: -w * 0.32, y: -h * 0.46 + h * 0.393 }
        const beat = calm ? 0 : Math.sin(time * 6) * 8
        glow(eye.x, eye.y, (angry ? 92 : 70) + beat, angry ? "255,130,40" : "90,225,255", 0.85)
        if (f.mode === "tell" && f.lanes[0]) glow(-w * 0.5, f.roofY - LANE_Y[f.lanes[0]] - bug.y, 95, "255,70,60", 0.9)
        ctx.restore()
        if (!f.awake || f.mode === "blink") return
        const sx = bug.x
        const sy = bug.y - h * 0.46 - 52
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.font = `22px ${sign}`
        const label = world.boss.name
        const across = Math.max(ctx.measureText(label).width + 36, 250)
        ctx.fillStyle = "rgba(7,8,12,0.86)"
        ctx.fillRect(sx - across / 2, sy - 46, across, 88)
        ctx.fillStyle = "#ffd9d2"
        ctx.fillText(label, sx, sy - 28)
        // What it says about itself, true or not
        ctx.font = `18px ${pixel}`
        ctx.fillStyle = f.stunned > 0 ? "#ffc27d" : f.says === "200 OK" ? "#7ce7f7" : "#ff9a52"
        ctx.fillText(f.stunned > 0 ? "RETRYING..." : `SAYS ${f.says}`, sx, sy - 1)
        for (let i = 0; i < FACE_STAGES; i++) {
            const left = FACE_STAGES - f.stage
            const full = i < left - 1 ? 1 : i === left - 1 ? Math.max(0, bug.hp / bug.maxHp) : 0
            ctx.fillStyle = "rgba(255,255,255,0.18)"
            ctx.fillRect(sx - 111 + i * 76, sy + 20, 70, 9)
            ctx.fillStyle = open(f) ? "#ff8a3d" : "#5fb9c9"
            ctx.fillRect(sx - 111 + i * 76, sy + 20, 70 * full, 9)
        }
    }

    function drawPlatform(p: Platform) {
        if (p.art === "bank") {
            const bank = shaded("bank", 0.55)
            const across = 1300
            const h = (across * 875) / 2000
            ctx.save()
            ctx.beginPath()
            ctx.rect(p.x, p.y - 30, p.w, h + 30)
            ctx.clip()
            for (let i = 0; i * across < p.w; i++) {
                ctx.save()
                // Mirrored turn by turn, so the joins meet
                ctx.translate(p.x + i * across + (i % 2 ? across : 0), p.y - h * DECKS.bank.top)
                ctx.scale(i % 2 ? -1 : 1, 1)
                if (bank) ctx.drawImage(bank, 0, 0, across + 1, h)
                else {
                    ctx.fillStyle = "#2a1712"
                    ctx.fillRect(0, h * DECKS.bank.top, across, h)
                }
                ctx.restore()
            }
            ctx.restore()
            return
        }
        const deck = DECKS[p.art]
        const w = p.w / (1 - deck.side * 2)
        const x = p.x - w * deck.side
        if (isProp(p.art)) {
            const [, , pw, ph] = PROPS[p.art]
            prop(p.art, x, p.y - ((w * ph) / pw) * deck.top, w)
        } else {
            const boat = shaded("boat", 0.5)
            if (!boat) {
                ctx.fillStyle = "#1c1410"
                ctx.fillRect(p.x, p.y, p.w, 60)
                return
            }
            const h = (w * boat.height) / boat.width
            ctx.drawImage(boat, x, p.y - h * deck.top, w, h)
            // Lamps in the cabin, brighter after dark
            for (const at of [0.39, 0.5, 0.612]) glow(x + w * at, p.y + h * 0.47, 70, "255,180,90", 0.12 + (1 - sky.sun) * 0.3)
        }
    }

    /** A signboard: a chapter of his CV, dark until he gets there */
    function drawSign(i: number) {
        const g = goals[i]
        const t = litFor[i]
        const chapter = chapters[g.id]
        const w = 380
        const h = art.sign ? (w * art.sign.naturalHeight) / art.sign.naturalWidth : 330
        const top = g.y - h + 4
        const on = t === null ? 0 : Math.min(1, t * 1.6)
        const board = shaded("sign", 0.4)
        if (board) ctx.drawImage(board, g.x - w / 2, top, w, h)
        const [x1, y1, x2, y2] = SIGN[world.id] ?? SIGN.dublin!
        const panel = { x: g.x - w / 2 + w * x1, y: top + h * y1, w: w * (x2 - x1), h: h * (y2 - y1) }
        const middle = panel.x + panel.w / 2
        // The lamp over it comes on, and the light falls down the board
        if (on) {
            const light = ctx.createRadialGradient(middle, panel.y, 10, middle, panel.y, panel.w * 0.75)
            light.addColorStop(0, `rgba(255,196,110,${0.34 * on})`)
            light.addColorStop(1, "rgba(255,170,80,0)")
            ctx.fillStyle = light
            ctx.fillRect(panel.x, panel.y, panel.w, panel.h)
        }
        glow(middle, panel.y - 26, 100 + (calm ? 0 : Math.sin(time * 6 + i) * 5), "255,190,90", 0.1 + on * 0.42)
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.globalAlpha = 0.28 + on * 0.72
        const room = panel.w - 26
        ctx.font = `22px ${sign}`
        const lines: string[] = []
        for (const word of chapter.title.split(" ")) {
            const last = lines[lines.length - 1]
            if (last && ctx.measureText(`${last} ${word}`).width < room) lines[lines.length - 1] = `${last} ${word}`
            else lines.push(word)
        }
        const tall = lines.length * 25 + 48
        let y = panel.y + (panel.h - tall) / 2 + 22
        ctx.font = `14px ${pixel}`
        ctx.fillStyle = "#ffb347"
        ctx.fillText(chapter.years.toUpperCase(), middle, y, room)
        y += 26
        ctx.font = `22px ${sign}`
        ctx.fillStyle = "#f6ead6"
        for (const line of lines) {
            ctx.fillText(line, middle, y, room)
            y += 25
        }
        ctx.font = `13px ${pixel}`
        ctx.fillStyle = "#e3cfae"
        ctx.fillText(chapter.where.split(" · ")[0].toUpperCase(), middle, y + 2, room)
        ctx.globalAlpha = 1
    }

    /** Client sites, framed on the rooftops with a lamp over each */
    function drawPosters(seen: (x: number, w: number, pad?: number) => boolean) {
        world.posters?.forEach((p, i) => {
            if (!seen(p.x, 0, 200)) return
            const w = 232
            const h = 158
            const top = p.y - h - 66
            const here = near?.kind === "poster" && near.index === i
            ctx.fillStyle = "#1a1c22"
            for (const leg of [-78, 70]) ctx.fillRect(p.x + leg, top + h, 8, 68)
            ctx.fillStyle = here ? "#ff8a3d" : "#3a3230"
            ctx.fillRect(p.x - w / 2 - 7, top - 7, w + 14, h + 14)
            ctx.fillStyle = "#0c0d12"
            ctx.fillRect(p.x - w / 2, top, w, h)
            const shot = art.posters.get(i)
            const high = h - 34
            if (shot) {
                const cut = Math.min(shot.naturalHeight, (shot.naturalWidth * high) / w)
                ctx.drawImage(shot, 0, 0, shot.naturalWidth, cut, p.x - w / 2, top, w, high)
                ctx.fillStyle = `rgba(6,9,16,${sky.shade * 0.35})`
                ctx.fillRect(p.x - w / 2, top, w, high)
            }
            ctx.font = `15px ${pixel}`
            ctx.textAlign = "center"
            ctx.textBaseline = "middle"
            ctx.fillStyle = "#ffd9a8"
            ctx.fillText(p.name.toUpperCase(), p.x, top + h - 16, w - 16)
            ctx.fillStyle = "#1a1c22"
            ctx.fillRect(p.x - 3, top - 34, 6, 28)
            ctx.fillRect(p.x - 26, top - 36, 52, 9)
            glow(p.x, top - 20, here ? 170 : 130, "255,200,120", 0.22 + (1 - sky.sun) * 0.3)
        })
    }

    // Birds by day, and fireflies over the water after dark
    const flock = Array.from({ length: calm ? 0 : 9 }, (_, i) => ({ at: Math.random(), y: 0.12 + Math.random() * 0.24, size: 7 + Math.random() * 7, beat: Math.random() * 6, speed: 0.012 + (i % 3) * 0.004 }))
    const flies = Array.from({ length: calm ? 0 : 26 }, () => ({ x: Math.random(), y: Math.random(), beat: Math.random() * 6 }))
    function drawBirds(vw: number, view: number, left: number) {
        const light = 1 - sky.dark
        if (light < 0.05) return
        ctx.strokeStyle = `rgba(${sky.sun > 0.5 ? "38,50,70" : "20,22,34"},${light * 0.75})`
        ctx.lineCap = "round"
        ctx.lineWidth = 2.4
        for (const b of flock) {
            const x = ((((b.at + time * b.speed) * (vw + 300) - left * 0.12) % (vw + 300)) + vw + 300) % (vw + 300) - 150
            const y = view * b.y + Math.sin(time * 0.7 + b.beat) * 12
            const wing = Math.sin(time * 7 + b.beat) * b.size * 0.7
            ctx.beginPath()
            ctx.moveTo(x - b.size * 1.5, y - wing)
            ctx.quadraticCurveTo(x - b.size * 0.5, y - b.size * 0.3, x, y)
            ctx.quadraticCurveTo(x + b.size * 0.5, y - b.size * 0.3, x + b.size * 1.5, y - wing)
            ctx.stroke()
        }
    }
    function drawFireflies(left: number, vw: number) {
        if (!kerala || sky.dark < 0.4) return
        for (const f of flies) {
            const wide = vw + 200
            const x = left - 100 + ((((f.x * wide - left * 0.9 + Math.sin(time * 0.5 + f.beat) * 40) % wide) + wide) % wide)
            const y = 420 + f.y * 230 + Math.sin(time * 0.9 + f.beat * 2) * 22
            const lit = Math.max(0, Math.sin(time * 1.6 + f.beat * 3))
            glow(x, y, 13, "210,255,120", lit * sky.dark * 0.9)
        }
    }

    /** Loose pages of his CV */
    function drawPages(seen: (x: number, w: number, pad?: number) => boolean) {
        for (const k of world.pickups) {
            if (got.has(k.name) || !seen(k.x, 0, 80)) continue
            const y = k.y + (calm ? 0 : Math.sin(time * 2.2 + k.x) * 8)
            glow(k.x, y, 82, "255,214,150", 0.4)
            ctx.save()
            ctx.translate(k.x, y)
            ctx.rotate(calm ? -0.08 : Math.sin(time * 1.6 + k.x) * 0.16)
            ctx.fillStyle = "#07080c"
            ctx.fillRect(-23, -30, 46, 60)
            ctx.fillStyle = "#f3e8d2"
            ctx.fillRect(-20, -27, 40, 54)
            ctx.fillStyle = "#c4622a"
            ctx.font = `15px ${sign}`
            ctx.textAlign = "center"
            ctx.textBaseline = "middle"
            ctx.fillText("CV", 0, -14)
            ctx.fillStyle = "rgba(40,30,20,0.55)"
            for (const [at, wide] of [[-2, 28], [6, 24], [14, 28], [21, 16]]) ctx.fillRect(-14, at, wide, 3)
            ctx.restore()
        }
    }

    function drawFish(b: Bug) {
        if (!b.awake || !art.props) return
        const [sx, sy, sw, sh] = PROPS.fish
        const { w, h } = BUG.fish
        const t = (b.age % b.cool) / 1.25
        ctx.save()
        ctx.translate(b.x, b.y)
        // Nose up on the way out of the water, down on the way back
        ctx.rotate((t - 0.5) * -2.6 + 0.5)
        ctx.drawImage(art.props, sx, sy, sw, sh, -w / 2, -h / 2, w, h)
        ctx.restore()
        glow(b.x, b.y, 60, "120,220,255", 0.35)
    }

    function drawHydra() {
        const { hydra } = fight
        if (!hydra || !art.props) return
        const water = waterAt(world)
        const neck = PROPS.neck
        const order = [...hydra.heads].sort((a, b) => b.perch - a.perch)
        for (const head of order) drawHead(head, hydra.x + 40 + head.perch * 26, water + 40, neck, head.perch === hydra.real)
        if (!hydra.awake) return
        // Its name, and a light for each stage still to go
        const x = hydra.x - 640
        const y = hydra.roofY - 440
        ctx.font = `28px ${sign}`
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        const label = hydra.stunned > 0 ? "Regrouping" : world.boss.name
        const wide = ctx.measureText(label).width + 44
        ctx.fillStyle = "rgba(7,8,12,0.82)"
        ctx.fillRect(x - wide / 2, y - 24, wide, 66)
        ctx.fillStyle = "#ffd9d2"
        ctx.fillText(label, x, y - 2)
        for (let i = 0; i < STAGES; i++) {
            ctx.fillStyle = i < STAGES - hydra.stage ? "#ff5a46" : "rgba(255,255,255,0.18)"
            ctx.fillRect(x - 66 + i * 46, y + 20, 40, 10)
        }
    }

    function drawHead(head: Head, rootX: number, rootY: number, neck: readonly number[], real: boolean) {
        const { bug, mode } = head
        const { w, h } = BUG.head
        const props = art.props!
        const at = { x: bug.x + w * 0.2, y: bug.y + h * 0.42 }
        // The neck: links along a curve from the water to the back of the head
        const bend = { x: rootX - 30 + Math.sin(time * 1.3 + head.perch) * 26, y: Math.min(at.y, rootY) - 90 }
        const links = 11
        for (let i = 0; i < links; i++) {
            const t = i / (links - 1)
            const u = 1 - t
            const x = u * u * rootX + 2 * u * t * bend.x + t * t * at.x
            const y = u * u * rootY + 2 * u * t * bend.y + t * t * at.y
            const dx = 2 * u * (bend.x - rootX) + 2 * t * (at.x - bend.x)
            const dy = 2 * u * (bend.y - rootY) + 2 * t * (at.y - bend.y)
            ctx.save()
            ctx.translate(x, y)
            ctx.rotate(Math.atan2(dy, dx))
            const size = 104 - t * 22
            ctx.drawImage(props, neck[0], neck[1], neck[2], neck[3], -size / 2, -size * 0.3, size, size * 0.6)
            ctx.restore()
        }
        // Where a bite will land
        if (mode === "rear") {
            const near = 1 - Math.max(0, head.t) / 1
            ctx.fillStyle = `rgba(255,70,50,${0.25 + near * 0.4})`
            ctx.beginPath()
            ctx.ellipse(head.mark, fight.hydra!.roofY + 3, 96, 14, 0, 0, Math.PI * 2)
            ctx.fill()
        }
        ctx.save()
        ctx.translate(bug.x, bug.y)
        ctx.rotate(mode === "rear" ? -0.5 : mode === "bite" ? 0.35 : Math.sin(time * 1.5 + head.perch) * 0.06)
        const jolt = bug.hurt > 0 && !calm ? Math.sin(time * 60) * 6 : 0
        const [sx, sy, sw, sh] = PROPS.head
        ctx.drawImage(props, sx, sy, sw, sh, -w / 2 + jolt, -h / 2, w, h)
        const eye = { x: -w * 0.17 + jolt, y: -h * 0.3 }
        // The real conflict gives itself away: its eye flickers amber
        const tell = real && (calm ? time % 2 < 0.9 : time % 1.7 < 0.5)
        glow(eye.x, eye.y, mode === "wait" ? (tell ? 74 : 46) : 84, tell ? "255,170,60" : mode === "wait" ? "120,230,255" : "255,80,60", tell ? 1 : 0.7)
        if (tell) {
            ctx.fillStyle = "#ffb347"
            ctx.beginPath()
            ctx.arc(eye.x, eye.y, 11, 0, Math.PI * 2)
            ctx.fill()
        }
        ctx.restore()
        if (mode === "low" || mode === "high") glow(bug.x - 90, fight.hydra!.roofY - LANE_Y[mode], 90, "255,70,60", 0.8)
        const top = bug.y - h * 0.5 - 20
        ctx.font = `16px ${pixel}`
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        const tag = ctx.measureText(bug.name).width + 16
        ctx.fillStyle = "rgba(7,8,12,0.8)"
        ctx.fillRect(bug.x - tag / 2, top - 14, tag, 34)
        ctx.fillStyle = "#c9f4ff"
        ctx.fillText(bug.name, bug.x, top - 2)
        ctx.fillStyle = "rgba(255,255,255,0.2)"
        ctx.fillRect(bug.x - 40, top + 11, 80, 5)
        ctx.fillStyle = "#6ff0e0"
        ctx.fillRect(bug.x - 40, top + 11, 80 * Math.max(0, bug.hp / bug.maxHp), 5)
    }

    /** The lagoon, in front of everything that stands in it */
    function drawWater(left: number, vw: number, bottom: number) {
        const surface = waterAt(world)
        if (surface > bottom) return
        const night = [8, 26, 40]
        const noon = [26, 104, 104]
        const tone = night.map((v, i) => Math.round(v + (noon[i] - v) * sky.sun))
        const depth = ctx.createLinearGradient(0, surface, 0, surface + 260)
        depth.addColorStop(0, `rgba(${tone.join(",")},0.72)`)
        depth.addColorStop(1, `rgba(${tone.map((v) => Math.round(v * 0.6)).join(",")},0.97)`)
        const line = (y: number, high: number, long: number, speed: number) => {
            ctx.moveTo(left - 20, y)
            for (let x = left - 20; x <= left + vw + 20; x += 22) ctx.lineTo(x, y + (calm ? 0 : Math.sin(x / long + time * speed) * high))
        }
        ctx.fillStyle = depth
        ctx.beginPath()
        line(surface, 4, 58, 1.7)
        ctx.lineTo(left + vw + 20, bottom + 10)
        ctx.lineTo(left - 20, bottom + 10)
        ctx.fill()
        const edge = sky.edge.map(Math.round).join(",")
        for (const [down, high, long, speed, alpha, width] of [[0, 4, 58, 1.7, 0.6, 3], [26, 5, 90, -1.1, 0.2, 2], [62, 6, 130, 0.8, 0.13, 2]]) {
            ctx.strokeStyle = `rgba(${edge},${alpha})`
            ctx.lineWidth = width
            ctx.beginPath()
            line(surface + down, high, long, speed)
            ctx.stroke()
        }
        // Boats press ripples into it, and their lamps shake in the water after dark
        for (const p of world.platforms) {
            if (p.afloat === undefined || p.x > left + vw + 80 || p.x + p.w < left - 80) continue
            const swell = calm ? 0 : Math.sin(time * 1.8 + p.homeX) * 5
            for (const [down, out, alpha] of [[2, 26, 0.5], [11, 6, 0.28], [21, -22, 0.16]]) {
                ctx.strokeStyle = `rgba(${edge},${alpha})`
                ctx.lineWidth = 2.5
                ctx.beginPath()
                ctx.moveTo(p.x - out - swell, surface + down)
                ctx.quadraticCurveTo(p.x + p.w / 2, surface + down + 7, p.x + p.w + out + swell, surface + down)
                ctx.stroke()
            }
            if (sky.sun > 0.6) continue
            const lamp = ctx.createLinearGradient(0, surface + 6, 0, surface + 120)
            lamp.addColorStop(0, `rgba(255,184,96,${0.13 * (1 - sky.sun)})`)
            lamp.addColorStop(1, "rgba(255,184,96,0)")
            ctx.fillStyle = lamp
            const wide = p.w * 0.3
            for (let i = 0; i < 6; i++) ctx.fillRect(p.x + p.w / 2 - wide / 2 + (calm ? 0 : Math.sin(time * 2.4 + i * 1.7) * 9), surface + 8 + i * 17, wide * (1 - i * 0.11), 7)
        }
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
        if (!art.phone || !phone) return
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

    /** Hanging on: his hands stay put, his legs trail behind and then kick out with the swing */
    function drawHanging(alpha: number) {
        if (!art.swing || !(player.rope || player.zip)) return false
        const { rope, zip } = player
        const cell = art.swing.naturalWidth / 5
        ctx.save()
        ctx.globalAlpha = alpha
        ctx.translate(player.x, player.y - HANG)
        ctx.scale(player.facing, 1)
        const pose = (i: number, a = alpha) => {
            ctx.globalAlpha = a
            ctx.drawImage(art.swing!, i * cell, 0, cell, art.swing!.naturalHeight, -SWING.gripX, -SWING.gripY, SWING.w, SWING.h)
        }
        if (zip) {
            // Leaning back with the speed, and shaking a little on the cable
            ctx.rotate(0.02 + (zip.speed - 300) / 2600 + (calm ? 0 : Math.sin(time * 17) * 0.012))
            pose(SWING.zip)
        } else if (rope) {
            const lean = rope.angle * player.facing
            ctx.rotate(-lean * 0.45)
            // His legs lead a little when he's moving fast
            const at = Math.max(0, Math.min(2.999, ((lean + rope.speed * player.facing * 0.1) / 0.8 + 1) * 1.5))
            const i = Math.floor(at)
            // Each pose eases into the next over the last quarter of its turn
            const ease = Math.max(0, (at - i - 0.75) / 0.25)
            pose(i)
            if (ease > 0) pose(i + 1, alpha * ease)
        }
        ctx.restore()
        return true
    }

    function drawHero() {
        // The grace at the start of a roof is quiet; only a hit makes him flicker
        const hurtFor = fight.hits < fight.maxHits ? fight.grace : 0
        const moving = Math.abs(player.vx) > 40
        const frame = !player.grounded && !player.rope && !player.zip ? AIR : player.rope || player.zip ? 9 : moving ? Math.floor(player.distance / 18) % RUN_FRAMES : IDLE
        if (drawHanging(hurtFor > 0 ? (calm ? 0.65 : Math.sin(time * 34) > 0 ? 0.9 : 0.35) : 1)) return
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
        if (player.rope) {
            // Hanging from his hands, leaning with the swing
            ctx.translate(0, -HANG)
            ctx.rotate(-player.rope.angle * player.facing * 0.7)
            ctx.translate(0, HANG)
        } else if (player.zip) {
            // Trailing back from his hands, more the faster he goes
            ctx.translate(0, -HANG)
            ctx.rotate(0.1 + player.zip.speed / 2600)
            ctx.translate(0, HANG)
        } else if (!player.grounded) ctx.rotate(Math.max(-0.12, Math.min(0.14, player.vy / 7000)))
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

    /** The part of the picture a pack draws itself */
    const scenery = pack?.paint({
        ctx, world, player, fight, calm, art, sign, pixel, shaded, prop, glow, bubble,
        now: () => ({ time, sun: sky.sun, edge: sky.edge.map(Math.round).join(",") }),
        signs: (seen) => goals.forEach((g, i) => {
            if (seen(g.x, 0, 500)) drawSign(i)
        }),
    })

    function render() {
        const W = canvas.width
        const H = canvas.height
        const view = baseView() * cam.zoom
        const s = H / view
        const vw = W / s
        const jolt = shake > 0 ? Math.sin(shake * 70) * shake * 22 : 0
        const left = Math.max(0, Math.min(world.end - vw, cam.x - vw / 2))
        const topY = cam.y - view * (portrait() ? 0.6 : 0.7) + jolt

        ctx.setTransform(s, 0, 0, s, 0, 0)
        const pan = left / world.end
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
        drawBirds(vw, view, left)

        // Middle distance: one plate, mirrored tile by tile so the seams meet
        const mw = 1700
        const mh = (mw * (kerala ? 559 : istanbul ? 634 : pack?.mid ?? 521)) / 2000
        const my = kerala ? view * 0.44 - topY * 0.1 : view * 0.5 - topY * 0.12
        const off = left * 0.3
        const mid = middle()
        for (let i = Math.floor(off / mw); mid && i * mw - off < vw; i++) {
            ctx.save()
            ctx.translate(i * mw - off + (i % 2 ? mw : 0), my)
            ctx.scale(i % 2 ? -1 : 1, 1)
            // In Kerala only the trees and their bank, with the lagoon showing below
            const keep = kerala ? 0.72 : 1
            ctx.drawImage(mid, 0, 0, mid.width, mid.height * keep, 0, 0, mw + 1, mh * keep)
            ctx.restore()
        }
        const base = ctx.createLinearGradient(0, my + mh * 0.45, 0, my + mh * 0.95)
        const ground = sky.ground.map(Math.round).join(",")
        base.addColorStop(0, `rgba(${ground},0)`)
        base.addColorStop(1, `rgb(${ground})`)
        if (!kerala) {
            ctx.fillStyle = base
            ctx.fillRect(0, my + mh * 0.45, vw, view)
        }
        const fog = ctx.createLinearGradient(0, view * 0.5, 0, view)
        fog.addColorStop(0, "rgba(10,18,32,0)")
        fog.addColorStop(1, `rgba(${20 + power * 60},${26 + power * 22},${40},${0.6 * (1 - sky.sun)})`)
        ctx.fillStyle = fog
        ctx.fillRect(0, view * 0.5, vw, view * 0.5)

        ctx.translate(-left, -topY)
        const seen = (x: number, w: number, pad = 0) => x + w > left - pad && x < left + vw + pad

        if (scenery) scenery.scene(seen)
        else if (istanbul) drawRooftops(seen)
        else if (kerala) drawBackwaters(seen)
        else for (const b of world.platforms) {
            if (!seen(b.x, b.w)) continue
            const h = b.w * FACADE_RATIO[b.art as BuildingArt]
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

        if (!abroad) cinemas.forEach((c, i) => {
            if (seen(c.projectorX, SCREEN_W + 220, 600)) drawScreen(i)
        })

        doors.forEach((d, i) => {
            if (seen(d.x, 0, DOOR_W)) drawDoor(i)
        })

        if (phone && seen(phone.x, 0, 300)) drawPhone()

        drawPosters(seen)
        if (seen(world.person.x, 0, 200)) drawPerson()
        if (abroad) drawPages(seen)
        else for (const k of world.pickups) {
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

        if (canLeave() && seen(world.exit.x, 0, 300)) drawExit()
        drawTools()
        if (fight.hydra) drawHydra()
        if (fight.twoface) drawTwoFace()
        scenery?.boss()
        for (const b of fight.bugs) {
            if (!seen(b.x, 0, 300) || b.kind === "head" || b.kind === "face" || b.kind === "chase") continue
            if (b.kind === "fish") drawFish(b)
            else drawBug(b)
        }
        drawHero()
        scenery?.front()
        drawPowers()
        if (world.water) drawWater(left, vw, topY + view)
        drawFireflies(left, vw)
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
        const dt = Math.max(0, Math.min(0.1, (now - last) / 1000))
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
        missing,
        get hits() {
            return fight.hits
        },
        get maxHits() {
            return fight.maxHits
        },
        /** Whether the boss still stands */
        get boss() {
            return !!fight.boss || !!fight.hydra || !!fight.twoface || !!fight.chase
        },
        /** The talk is over: something for the road, more if he answered well */
        thank(clean: boolean) {
            met = true
            if (!fight.level) return
            fight.give("shield")
            if (clean) fight.give("beam")
        },
        setLevel: fight.set,
        get elapsed() {
            return elapsed
        },
        player,
        /** Position to save: the last safe footing */
        get checkpoint() {
            return Math.round(player.grounded && player.roof.safe ? player.x : player.safe.x + 120)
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
