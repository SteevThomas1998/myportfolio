import { locations, type Location } from "./travel-data"

// The world map on the travel page: a painted map in Web Mercator, with a stage
// for each location in travel-data.ts and the routes between them.

/** The painted map's edges in degrees. It is 16 by 9, so its height follows from its width. */
const WEST = -25
const EAST = 110
const mercator = (lat: number) => (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI
const TALL = ((EAST - WEST) * 9) / 16

export interface Stage {
    loc: Location
    /** Stage number, west to east as you'd travel them */
    n: number
    /** Position across and down the map, 0 to 1 */
    x: number
    y: number
    /** Which picture in public/cinema/travel/landmarks.webp */
    art: number
    /** Nudges the picture aside where two stages are close, in shares of its own width */
    shift: number
    open: boolean
    /** Where to play the game's world for this place, if it has one */
    play?: string
}

const SETUP: { name: string; art: number; shift?: number; play?: string }[] = [
    { name: "Ireland", art: 2, shift: -0.42, play: "/?world=dublin" },
    { name: "United Kingdom", art: 0, shift: 0.42, play: "/" },
    { name: "Turkey", art: 4, play: "/?world=istanbul" },
    { name: "India", art: 1, play: "/?world=kerala" },
    { name: "Thailand", art: 3 },
    { name: "Spain", art: 6 },
    { name: "Morocco", art: 7 },
    { name: "United Arab Emirates", art: 5 },
]

export const stages: Stage[] = SETUP.flatMap(({ name, art, shift = 0, play }, i) => {
    const loc = locations.find((l) => l.name === name)
    if (!loc) return []
    const [lon, lat] = loc.pins[0].coords
    return [{ loc, n: i + 1, x: (lon - WEST) / (EAST - WEST), y: 1 - mercator(lat) / TALL, art, shift, open: loc.status === "visited", play }]
})

export const at = (name: string) => stages.findIndex((s) => s.loc.name === name)
/** Where he starts: home base */
export const BASE = Math.max(0, stages.findIndex((s) => s.loc.tag === "Based here"))

export const routes: [number, number][] = [
    [at("Ireland"), at("United Kingdom")],
    [at("United Kingdom"), at("Turkey")],
    [at("Turkey"), at("India")],
    [at("India"), at("Thailand")],
    [at("United Kingdom"), at("Spain")],
    [at("Spain"), at("Morocco")],
    [at("Turkey"), at("United Arab Emirates")],
].filter((r): r is [number, number] => r.every((i) => i >= 0))

export const neighbours = (i: number) => routes.flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : []))

/** The stages to fly through to get from one to another */
export function way(from: number, to: number): number[] {
    const queue = [[from]]
    const seen = new Set([from])
    for (const path of queue) {
        const last = path[path.length - 1]
        if (last === to) return path.slice(1)
        for (const next of neighbours(last)) {
            if (seen.has(next)) continue
            seen.add(next)
            queue.push([...path, next])
        }
    }
    return [to]
}

/** The stage an arrow key leads to, or null when no route goes that way */
export function towards(from: number, dx: number, dy: number): number | null {
    let best: number | null = null
    let score = 0.3
    for (const i of neighbours(from)) {
        const x = (stages[i].x - stages[from].x) * 16
        const y = (stages[i].y - stages[from].y) * 9
        const along = (x * dx + y * dy) / Math.hypot(x, y)
        if (along > score) [best, score] = [i, along]
    }
    return best
}

/** The bend in a route, so it arcs like a flight path. In map units, 1600 by 900. */
export function bend(a: Stage, b: Stage) {
    const [x1, y1, x2, y2] = [a.x * 1600, a.y * 900, b.x * 1600, b.y * 900]
    const d = Math.hypot(x2 - x1, y2 - y1)
    // India's route swings wide of the one to Dubai
    const up = (x2 >= x1 ? 1 : -1) * ([a, b].includes(stages[at("India")]) && [a, b].includes(stages[at("Turkey")]) ? 0.34 : 0.16)
    return { x1, y1, x2, y2, d, cx: (x1 + x2) / 2 + (y2 - y1) * up, cy: (y1 + y2) / 2 - (x2 - x1) * up }
}
