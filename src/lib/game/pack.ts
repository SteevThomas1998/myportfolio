// A world that travels in its own file, loaded along with its art only when
// someone goes there. The rest of the game knows it by these types alone.

import type { Bug, Combat } from "./combat"
import type { Player } from "./physics"
import type { World, WorldId } from "./world"

/** Something that hunts him along the level. It is outrun, not shot down. */
export interface Chase {
    bug: Bug
    /** Its front edge */
    x: number
    awake: boolean
    done: boolean
    stunned: number
    /** Lined up to throw something, low or high */
    aim: "low" | "high" | null
    /** How far along the run he is, 0 to 1 */
    along: number
    step: (dt: number, p: Player, hooks: ChaseHooks) => void
    touches: (p: Player) => boolean
    stagger: () => void
    /** It has got him: it rears back, which gives him room to run */
    caught: () => void
    reset: () => void
}
export interface ChaseHooks {
    speed: number
    rest: number
    charge: number
    random: () => number
    shoot: (x: number, y: number, vx: number, vy: number, life: number) => void
    emit: (e: { type: "roar" | "static" }) => void
}
export type MakeChase = (bug: Bug) => Chase

/** Artwork and the width it is drawn from: [path, desktop, phone]. No width means the file as it is. */
export type Plates = Record<string, readonly [string, number?, number?]>
type Box = readonly [x: number, y: number, w: number, h: number]

/** What the engine lends a pack to draw with */
export interface Kit {
    ctx: CanvasRenderingContext2D
    world: World
    player: Player
    fight: Combat
    calm: boolean
    art: Partial<Record<string, HTMLImageElement>>
    /** The game's lettering */
    sign: string
    pixel: string
    now: () => { time: number; sun: number; edge: string }
    shaded: (key: string, strength?: number) => HTMLCanvasElement | undefined
    prop: (name: string, x: number, y: number, w: number) => number
    glow: (x: number, y: number, size: number, rgb: string, alpha: number) => void
    bubble: (text: string, x: number, y: number) => void
    terminals: (seen: Seen) => void
}
export type Seen = (x: number, w: number, pad?: number) => boolean

export interface Pack {
    id: WorldId
    make: () => World
    plates: { first: Plates; later: Plates }
    /** Where each picture is in its props sheet */
    sheet: Record<string, Box>
    /** Height of its middle distance, for a width of 2000 */
    mid: number
    paint: (kit: Kit) => {
        /** Behind him: the ground and everything on it */
        scene: (seen: Seen) => void
        boss: () => void
        /** In front of him */
        front: () => void
    }
}

const PACKS: Partial<Record<WorldId, () => Promise<Pack>>> = {
    dublin: () => import("./dublin").then((m) => m.dublin),
}
const loaded = new Map<WorldId, Pack>()
/** Fetch a world's pack, if it has one */
export async function loadPack(id: WorldId) {
    const pack = loaded.get(id) ?? (await PACKS[id]?.())
    if (pack) loaded.set(id, pack)
    return pack
}
export const packOf = (id: WorldId) => loaded.get(id)
