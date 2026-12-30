// "The Projectionist" level: a row of Manchester rooftops, measured in world
// units (the character is about 150 tall, y grows downwards).

import { reels } from "@/lib/reels"

export type BuildingArt = "mill" | "warehouse" | "narrow"

export interface Building {
    art: BuildingArt
    x: number
    /** Roof height */
    y: number
    w: number
}

/** Width of each facade in world units, and its height as a share of that width. */
const WIDTH: Record<BuildingArt, number> = { mill: 1700, warehouse: 1150, narrow: 850 }
export const FACADE_RATIO: Record<BuildingArt, number> = { mill: 925 / 2000, warehouse: 1248 / 1500, narrow: 1228 / 1100 }

const row: { art: BuildingArt; y: number; gap: number }[] = [
    { art: "mill", y: 620, gap: 0 },
    { art: "narrow", y: 550, gap: 170 },
    { art: "warehouse", y: 640, gap: 180 },
    { art: "narrow", y: 540, gap: 190 },
    { art: "mill", y: 610, gap: 170 },
    { art: "warehouse", y: 510, gap: 200 },
    { art: "narrow", y: 600, gap: 220 },
    { art: "mill", y: 560, gap: 200 },
]

export const buildings: Building[] = []
for (const { art, y, gap } of row) {
    const prev = buildings[buildings.length - 1]
    buildings.push({ art, y, w: WIDTH[art], x: prev ? prev.x + prev.w + gap : 0 })
}

const last = buildings[buildings.length - 1]
export const WORLD_END = last.x + last.w

/** One rooftop cinema per reel on the home page: a projector and the screen it lights. */
export const SCREEN_W = 560
export const PROJECTOR_H = 150
const cinemaRoofs = [0, 2, 4, 7]
export const cinemas = reels.map((reel, i) => {
    const b = buildings[cinemaRoofs[i]]
    const offset = i === 0 ? 700 : b.w > 1200 ? 420 : 190
    return { reel, y: b.y, projectorX: b.x + offset, screenX: b.x + offset + 210 }
})

/** Skill reels to pick up. `up` is the height above the roof (or the lower roof, over a gap). */
const pickups: { name: string; roof: number; at: number; up: number }[] = [
    { name: "React", roof: 0, at: 460, up: 90 },
    { name: "Next.js", roof: 0, at: 1610, up: 210 },
    { name: "TypeScript", roof: 1, at: 420, up: 90 },
    { name: "Angular", roof: 1, at: 935, up: 200 },
    { name: "Node.js", roof: 2, at: 1040, up: 200 },
    { name: "Supabase", roof: 3, at: 300, up: 210 },
    { name: "Shopify", roof: 3, at: 620, up: 90 },
    { name: "WordPress", roof: 4, at: 1500, up: 210 },
    { name: "AWS", roof: 5, at: 340, up: 90 },
    { name: "TensorFlow.js", roof: 5, at: 820, up: 220 },
    { name: "OpenAI", roof: 6, at: 420, up: 210 },
    { name: "Framer Motion", roof: 7, at: 1320, up: 200 },
]
export const skills = pickups.map(({ name, roof, at, up }) => ({ name, x: buildings[roof].x + at, y: buildings[roof].y - up }))

export const START_X = 180

/** Rooftop doors to the site's pages, and the way back up from each of them. */
export const DOOR_W = 330
export const doors = [
    { href: "/about", label: "About", roof: 1, at: 640 },
    { href: "/projects", label: "Projects", roof: 3, at: 455 },
    { href: "/travel", label: "Travel", roof: 5, at: 580 },
    { href: "/blog", label: "Blog", roof: 6, at: 650 },
].map(({ href, label, roof, at }) => ({ href, label, x: buildings[roof].x + at, y: buildings[roof].y }))

/** The door for a page, including the pages beneath it such as a single project. */
export const doorFor = (path: string) => doors.find((d) => path === d.href || path.startsWith(`${d.href}/`))
