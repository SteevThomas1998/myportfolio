// What a world is made of. Each one is built fresh for every run, because its
// boats move, its signs light up and its ropes swing.

import type { BugKind, Tool } from "./level"
import type { MakeChase } from "./pack"

export type WorldId = "manchester" | "kerala" | "istanbul" | "dublin"

export interface Platform {
    art: string
    x: number
    /** Where he stands */
    y: number
    w: number
    /** Solid ground: a fall brings him back to the last of these */
    safe: boolean
    /** Can be jumped up through, like a boat's roof */
    thin: boolean
    /** Drifts this far each way, once every so many seconds */
    drift?: { x: number; y: number; every: number; from: number }
    /** Floats, with its deck this far above the water, so it rises and falls with the tide */
    afloat?: number
    /** An awning: throws him back up, higher if he's holding jump */
    bounce: boolean
    /** Old tiles: seconds since he stepped on them, or null while they're whole */
    crumble?: number | null
    homeX: number
    homeY: number
    vx: number
    vy: number
}

/** A cinema's projector to switch on, or a signboard that lights as he reaches it */
export interface Goal {
    id: string
    x: number
    y: number
    done: boolean
    /** Stays dark until every crate has been carried to it */
    crates?: boolean
}

/** Something to carry over the river */
export interface Crate {
    name: string
    /** What it was left on, and how far along that */
    on: Platform
    along: number
    x: number
    y: number
    state: "waiting" | "carried" | "delivered"
}

export interface Rope {
    x: number
    y: number
    length: number
    angle: number
    speed: number
}

/** A cable to slide down, from high to low */
export interface Zip {
    x1: number
    y1: number
    x2: number
    y2: number
}

export interface World {
    id: WorldId
    name: string
    /** The departures board that leads on to the next world */
    exit: { x: number; y: number }
    /** Someone with questions about his CV (talks.ts) */
    person: { x: number; y: number }
    /** Framed pictures of client sites, by the project's slug */
    posters?: { slug: string; name: string; image: string; x: number; y: number }[]
    start: number
    end: number
    platforms: Platform[]
    goals: Goal[]
    /** Bugs that keep a goal from being switched on */
    guards: { goal: number; kind: BugKind; name: string; x: number; y: number }[]
    moths: { name: string; x: number; y: number }[]
    fish: { x: number; every: number; from: number }[]
    ropes: Rope[]
    zips: Zip[]
    /** Bars across the way, low enough that only a slide gets under */
    bars?: { x: number; y: number }[]
    crates?: Crate[]
    /** Street cats and gulls, who know a thing or two */
    cats: { x: number; y: number; says: string }[]
    /** `goal` is the one it guards, or -1 when it guards the way out */
    boss: { kind: "legacy" | "hydra" | "twoface" | "chase"; name: string; goal: number; x: number; y: number; make?: MakeChase }
    /** Film reels in Manchester, CV pages elsewhere */
    pickups: { name: string; x: number; y: number }[]
    tools: { tool: Tool; x: number; y: number }[]
    /** With the bugs off there is no boss, so getting this far finishes the world */
    finish: number | null
    /** The tide: its surface at low and high water, and how long it takes */
    water: { low: number; high: number; every: number } | null
    time: number
}

export const platform = (art: string, x: number, y: number, w: number, more: Partial<Pick<Platform, "safe" | "thin" | "drift" | "bounce" | "crumble" | "afloat">> = {}): Platform => ({
    art, x, y, w, safe: true, thin: false, bounce: false, homeX: x, homeY: y, vx: 0, vy: 0, ...more,
})

/** Height of the water now. It lingers at low and high tide. */
export function waterAt(world: World, time = world.time) {
    if (!world.water) return Infinity
    const { low, high, every } = world.water
    const wave = Math.sin((time / every) * Math.PI * 2)
    return low + (high - low) * (0.5 + Math.max(-0.5, Math.min(0.5, wave * 0.72)))
}

/** Loose tiles hold for this long, then drop, and are back a while later */
export const CRUMBLES = 1.1
const MENDED = 3.6
export const fallen = (p: Platform) => (p.crumble ?? 0) > CRUMBLES

export function moveWorld(world: World, dt: number) {
    world.time += dt
    for (const p of world.platforms) {
        if (p.crumble != null) {
            p.crumble += dt
            if (p.crumble > MENDED) p.crumble = null
        }
        if (!p.drift && p.afloat === undefined) continue
        const turn = p.drift ? (world.time / p.drift.every) * Math.PI * 2 + p.drift.from : 0
        const x = p.homeX + Math.sin(turn) * (p.drift?.x ?? 0)
        const y = (p.afloat === undefined ? p.homeY : waterAt(world) - p.afloat) + Math.sin(turn * 1.3) * (p.drift?.y ?? 0)
        p.vx = (x - p.x) / dt
        p.vy = (y - p.y) / dt
        p.x = x
        p.y = y
    }
}
