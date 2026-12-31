import { chapters, loosePages } from "./cv"
import { cinemas, skills } from "./level"
import type { Progress } from "./progress"
import type { WorldId } from "./world"

// The whole CV across every world. What's been found stays found, even when a
// level is played again from the start.

/** Every piece, and the world it's found in. The current job comes from the hiring manager. */
export const NOW = "nutreelife"
/** Client sites on posters. Named here because Dublin's own list only loads with Dublin. */
export const posters: { slug: string; name: string; world: WorldId }[] = [
    { slug: "bethel-prayer-fellowship", name: "Bethel Prayer Fellowship, Stevenage", world: "manchester" },
    { slug: "morth-mariam-church", name: "Morth Mariam Knanaya Church, Philadelphia", world: "manchester" },
    { slug: "hadaeq-al-kharj", name: "Hadaeq Est. Al-Kharj, Saudi Arabia", world: "manchester" },
    { slug: "rehoboth-church", name: "Rehoboth Pentecostal Church, Dublin", world: "dublin" },
]
export const pieces: { id: string; world: WorldId }[] = [
    { id: NOW, world: "manchester" },
    ...cinemas.map((c) => ({ id: c.reel.slug, world: "manchester" as const })),
    ...skills.map((s) => ({ id: s.name, world: "manchester" as const })),
    ...posters.map((p) => ({ id: p.slug, world: p.world })),
    ...Object.entries(chapters).map(([id, c]) => ({ id, world: c.world })),
    ...Object.entries(loosePages).map(([id, p]) => ({ id, world: p.world })),
]
export const has = (p: Progress, id: string) => (id === NOW ? p.met.includes("manchester") : p.cv.includes(id))
export const foundOf = (p: Progress, world?: WorldId) => pieces.filter((x) => (!world || x.world === world) && has(p, x.id)).length
export const totalOf = (world?: WorldId) => pieces.filter((x) => !world || x.world === world).length
