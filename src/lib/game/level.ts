// The Blackout Run level: a row of Manchester rooftops, measured in world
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
    // The opening shot: his name in the sky, and room to learn the controls
    { art: "mill", y: 640, gap: 0 },
    { art: "mill", y: 600, gap: 150 },
    { art: "narrow", y: 550, gap: 170 },
    { art: "warehouse", y: 640, gap: 180 },
    { art: "narrow", y: 540, gap: 190 },
    { art: "mill", y: 610, gap: 170 },
    { art: "warehouse", y: 510, gap: 200 },
    { art: "narrow", y: 600, gap: 220 },
    { art: "mill", y: 560, gap: 200 },
    // Past the phone box, the way on to the next world
    { art: "narrow", y: 600, gap: 170 },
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
const cinemaRoofs = [1, 3, 5, 8]
export const cinemas = reels.map((reel, i) => {
    const b = buildings[cinemaRoofs[i]]
    const offset = b.w > 1200 ? 420 : 190
    return { reel, roof: b, y: b.y, projectorX: b.x + offset, screenX: b.x + offset + 210 }
})

/** Skill reels to pick up. `up` is the height above the roof (or the lower roof, over a gap). */
const pickups: { name: string; roof: number; at: number; up: number }[] = [
    { name: "React", roof: 0, at: 1150, up: 90 },
    { name: "Next.js", roof: 1, at: 1610, up: 210 },
    { name: "TypeScript", roof: 2, at: 420, up: 90 },
    { name: "Angular", roof: 2, at: 935, up: 200 },
    { name: "Node.js", roof: 3, at: 1040, up: 200 },
    { name: "Supabase", roof: 4, at: 300, up: 210 },
    { name: "Shopify", roof: 4, at: 620, up: 90 },
    { name: "WordPress", roof: 5, at: 1500, up: 210 },
    { name: "AWS", roof: 6, at: 340, up: 90 },
    { name: "TensorFlow.js", roof: 6, at: 820, up: 220 },
    { name: "OpenAI", roof: 7, at: 420, up: 210 },
    { name: "Framer Motion", roof: 8, at: 1320, up: 200 },
]
export const skills = pickups.map(({ name, roof, at, up }) => ({ name, x: buildings[roof].x + at, y: buildings[roof].y - up }))

export const START_X = 230

/** The phone box on the last roof, which leads to the contact form */
export const PHONE_H = 250
export const phone = { x: buildings[8].x + 1530, y: buildings[8].y }

/** The departures board on the roof after it */
export const exit = { x: buildings[9].x + 430, y: buildings[9].y }

/** Bugs guard each cinema. `at` is how far along the roof they keep watch. */
export type BugKind = "crawler" | "flyer"
export const guards: { cinema: number; kind: BugKind; at: number; name: string }[] = [
    { cinema: 0, kind: "crawler", at: 760, name: "undefined" },
    { cinema: 0, kind: "flyer", at: 1080, name: "404" },
    { cinema: 1, kind: "crawler", at: 620, name: "off by one" },
    { cinema: 1, kind: "flyer", at: 860, name: "CORS error" },
    { cinema: 2, kind: "crawler", at: 760, name: "memory leak" },
    { cinema: 2, kind: "flyer", at: 1020, name: "race condition" },
    { cinema: 2, kind: "crawler", at: 1300, name: "merge conflict" },
    { cinema: 3, kind: "flyer", at: 640, name: "flaky test" },
    { cinema: 3, kind: "crawler", at: 920, name: "infinite loop" },
    { cinema: 3, kind: "flyer", at: 1220, name: "works on my machine" },
]

/** The last cinema's guard. It calls that roof's other bugs in as it weakens. */
export const BOSS = { cinema: 3, name: "Legacy Code", at: 1200 }

/** Moths only come out at night, over the roofs between the cinemas */
export const moths = [
    { name: "3am deploy", roof: 2, at: 620 },
    { name: "timezone bug", roof: 4, at: 640 },
    { name: "cron job", roof: 6, at: 780 },
    { name: "on-call alert", roof: 7, at: 520 },
].map(({ name, roof, at }) => ({ name, x: buildings[roof].x + at, y: buildings[roof].y }))

/** Tools to pick up. Each comes back a while after it is used. */
export type Tool = "TypeScript" | "AWS" | "React"
export const TOOLS: Record<Tool, { power: "shield" | "air" | "beam"; does: string }> = {
    TypeScript: { power: "shield", does: "stops the next hit" },
    AWS: { power: "air", does: "elastic double jump" },
    React: { power: "beam", does: "three beams at once" },
}
export const toolSpots: { tool: Tool; x: number; y: number }[] = (
    [
        ["TypeScript", 1, 170],
        ["AWS", 2, 200],
        ["React", 4, 780],
        ["TypeScript", 5, 180],
        ["AWS", 6, 190],
        ["React", 7, 190],
        ["TypeScript", 8, 260],
    ] as const
).map(([tool, roof, at]) => ({ tool, x: buildings[roof].x + at, y: buildings[roof].y - 80 }))

/** Rooftop doors to the site's pages, and the way back up from each of them. */
export const DOOR_W = 330
export const doors = [
    { href: "/about", label: "About", roof: 2, at: 640 },
    { href: "/projects", label: "Projects", roof: 4, at: 455 },
    { href: "/travel", label: "Travel", roof: 6, at: 580 },
    { href: "/blog", label: "Blog", roof: 7, at: 650 },
].map(({ href, label, roof, at }) => ({ href, label, x: buildings[roof].x + at, y: buildings[roof].y }))

/** The door for a page, including the pages beneath it such as a single project. */
export const doorFor = (path: string) => doors.find((d) => path === d.href || path.startsWith(`${d.href}/`))
