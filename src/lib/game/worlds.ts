import { istanbul } from "./istanbul"
import { kerala } from "./kerala"
import { manchester } from "./manchester"
import type { World, WorldId } from "./world"

const MAKERS: Record<WorldId, () => World> = { manchester, kerala, istanbul }
export const makeWorld = (id: WorldId) => MAKERS[id]()
export const isWorld = (v: unknown): v is WorldId => typeof v === "string" && v in MAKERS
