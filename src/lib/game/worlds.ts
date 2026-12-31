import { istanbul } from "./istanbul"
import { kerala } from "./kerala"
import { manchester } from "./manchester"
import { packOf } from "./pack"
import type { World, WorldId } from "./world"

const MAKERS: Partial<Record<WorldId, () => World>> = { manchester, kerala, istanbul }
const ALL: WorldId[] = ["manchester", "kerala", "istanbul", "dublin"]

/** A fresh copy of a world. One that comes in a pack must have been loaded first. */
export function makeWorld(id: WorldId) {
    const make = MAKERS[id] ?? packOf(id)?.make
    if (!make) throw new Error(`${id} hasn't loaded yet`)
    return make()
}
export const isWorld = (v: unknown): v is WorldId => ALL.includes(v as WorldId)
