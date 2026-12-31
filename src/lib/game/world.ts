// What a world is made of. Each one is built fresh for every run, because its
// boats move, its gates open and its ropes swing.

import type { BugKind, Tool } from "./level"

export type WorldId = "manchester" | "kerala"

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
    homeX: number
    homeY: number
    vx: number
    vy: number
}

/** Something to switch on: a cinema's projector, or a terminal with a bug to fix */
export interface Goal {
    id: string
    x: number
    y: number
    /** A barrier that stays shut until this is done */
    gate?: number
    done: boolean
}

export interface Rope {
    x: number
    y: number
    length: number
    angle: number
    speed: number
}

export interface World {
    id: WorldId
    name: string
    start: number
    end: number
    platforms: Platform[]
    goals: Goal[]
    /** Bugs that keep a goal from being switched on */
    guards: { goal: number; kind: BugKind; name: string; x: number; y: number }[]
    moths: { name: string; x: number; y: number }[]
    fish: { x: number; every: number; from: number }[]
    ropes: Rope[]
    /** `goal` is the one it guards, or -1 when it guards the way out */
    boss: { kind: "legacy" | "hydra"; name: string; goal: number; x: number; y: number }
    /** Film reels in Manchester, CV pages elsewhere */
    pickups: { name: string; x: number; y: number }[]
    tools: { tool: Tool; x: number; y: number }[]
    /** With the bugs off there is no boss, so getting this far finishes the world */
    finish: number | null
    /** The tide: its surface at low and high water, and how long it takes */
    water: { low: number; high: number; every: number } | null
    time: number
}

export const platform = (art: string, x: number, y: number, w: number, more: Partial<Pick<Platform, "safe" | "thin" | "drift">> = {}): Platform => ({
    art, x, y, w, safe: true, thin: false, homeX: x, homeY: y, vx: 0, vy: 0, ...more,
})

/** Height of the water now. It lingers at low and high tide. */
export function waterAt(world: World, time = world.time) {
    if (!world.water) return Infinity
    const { low, high, every } = world.water
    const wave = Math.sin((time / every) * Math.PI * 2)
    return low + (high - low) * (0.5 + Math.max(-0.5, Math.min(0.5, wave * 0.72)))
}

export function moveWorld(world: World, dt: number) {
    world.time += dt
    for (const p of world.platforms) {
        if (!p.drift) continue
        const turn = (world.time / p.drift.every) * Math.PI * 2 + p.drift.from
        const x = p.homeX + Math.sin(turn) * p.drift.x
        const y = p.homeY + Math.sin(turn * 1.3) * p.drift.y
        p.vx = (x - p.x) / dt
        p.vy = (y - p.y) / dt
        p.x = x
        p.y = y
    }
}
