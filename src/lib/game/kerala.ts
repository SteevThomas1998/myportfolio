import { loosePages } from "./cv"
import { platform, type Platform, type World } from "./world"

// Kerala and Kochi: the backwaters. Left to right it runs from the degree at
// Kanyakumari to the first job in Kochi and the remote years for Dallas, with
// the Plugin Hydra waiting at the end.

/** Where he can stand on each picture, as shares of it: how far down, and how far in from each side */
export const DECKS: Record<string, { top: number; side: number }> = {
    boat: { top: 0.075, side: 0.135 },
    canoe: { top: 0.34, side: 0.07 },
    jetty: { top: 0.2, side: 0 },
    house: { top: 0.17, side: 0.02 },
    bank: { top: 0.03, side: 0 },
}

const LAND = 600
/** The planks that go under at high tide */
const LOW = 706

/** Lays platforms end to end: each one starts `gap` after the last */
function lay(list: [art: string, gap: number, y: number, w: number, more?: Parameters<typeof platform>[4]][]) {
    let x = 0
    return list.map(([art, gap, y, w, more]): Platform => {
        const p = platform(art, x + gap, y, w, more)
        x += gap + w
        return p
    })
}
const boat = (x: number, every: number, from = 0) => ({ safe: false, thin: true, drift: { x, y: 9, every, from } })
const canoe = (from = 0) => ({ safe: false, thin: true, drift: { x: 26, y: 12, every: 4.2, from } })
const planks = { safe: false, thin: true }

export function kerala(): World {
    const platforms = lay([
        // Kanyakumari: a bank to start on, then planks the tide covers
        ["bank", 0, LAND, 1150],
        ["jetty", 130, LOW, 230, planks],
        ["jetty", 150, LOW, 230, planks],
        ["house", 170, 610, 330],
        ["jetty", 160, LOW, 230, planks],
        ["jetty", 150, LOW, 230, planks],
        ["bank", 150, LAND, 1250], // 6: the first terminal
        // Out on the water
        ["boat", 210, 560, 560, boat(110, 7)],
        ["canoe", 230, 660, 260, canoe()],
        ["boat", 230, 540, 560, boat(130, 6, 2)],
        ["bank", 220, LAND, 1350], // 10: Kochi
        // Palms to swing across
        ["house", 950, 600, 330],
        ["canoe", 190, 665, 260, canoe(1)],
        ["boat", 210, 550, 560, boat(150, 5.4, 1)],
        ["jetty", 230, LOW, 230, planks],
        ["bank", 160, LAND, 1450], // 15: remote for Dallas
        ["canoe", 180, 660, 260, canoe(2)],
        ["boat", 220, 530, 560, boat(80, 5, 3)],
        ["house", 900, 560, 330],
        ["bank", 200, LAND, 1700], // 19: the Hydra
    ])
    const at = (i: number, along: number) => ({ x: platforms[i].x + along, y: platforms[i].y })
    const over = (i: number, along: number, up: number) => ({ x: platforms[i].x + along, y: platforms[i].y - up })
    const goal = (id: string, i: number, along: number) => ({ id, ...at(i, along), gate: platforms[i].x + platforms[i].w - 90, done: false })
    const arena = platforms[19]

    const spots = [over(0, 760, 190), over(3, 165, 200), over(7, 280, 210), over(9, 280, 220), over(12, 130, 190), over(13, 280, 215), over(17, 280, 215)]
    return {
        id: "kerala",
        name: "Kerala and Kochi",
        start: 220,
        end: arena.x + arena.w + 900,
        platforms,
        goals: [goal("degree", 6, 980), goal("winsoft", 10, 1080), goal("stride", 15, 1180)],
        guards: [
            { goal: 0, kind: "crawler", name: "semicolon missing", ...at(6, 520) },
            { goal: 0, kind: "flyer", name: "null pointer", ...at(6, 780) },
            { goal: 1, kind: "crawler", name: "white screen of death", ...at(10, 460) },
            { goal: 1, kind: "flyer", name: "mixed content", ...at(10, 700) },
            { goal: 1, kind: "crawler", name: "jQuery conflict", ...at(10, 930) },
            { goal: 2, kind: "flyer", name: "stale cache", ...at(15, 480) },
            { goal: 2, kind: "crawler", name: "time zone bug", ...at(15, 760) },
            { goal: 2, kind: "flyer", name: "N+1 query", ...at(15, 1000) },
        ],
        moths: [
            { name: "exam season", ...at(3, 165) },
            { name: "late-night call", ...at(11, 165) },
            { name: "midnight release", ...at(18, 165) },
        ],
        fish: [
            { x: platforms[7].x - 105, every: 3.1, from: 0 },
            { x: platforms[8].x - 115, every: 2.7, from: 1.1 },
            { x: platforms[9].x - 115, every: 2.9, from: 0.5 },
            { x: platforms[13].x - 105, every: 2.6, from: 0.3 },
            { x: platforms[14].x - 115, every: 3, from: 1.6 },
            { x: platforms[17].x - 110, every: 2.4, from: 0.8 },
        ],
        exit: { x: arena.x + 1250, y: arena.y },
        zips: [],
        cats: [],
        ropes: [
            { x: platforms[10].x + platforms[10].w + 270, y: 90, length: 330, angle: 0, speed: 0 },
            { x: platforms[10].x + platforms[10].w + 660, y: 80, length: 330, angle: 0, speed: 0 },
            { x: platforms[17].x + platforms[17].w + 235, y: 40, length: 330, angle: 0, speed: 0 },
            { x: platforms[17].x + platforms[17].w + 625, y: 30, length: 330, angle: 0, speed: 0 },
        ],
        boss: { kind: "hydra", name: "Plugin Hydra", goal: -1, x: arena.x + arena.w + 130, y: arena.y },
        pickups: Object.entries(loosePages).filter(([, p]) => p.world === "kerala").map(([name], i) => ({ name, ...spots[i] })),
        tools: [
            { tool: "TypeScript", ...over(3, 80, 80) },
            { tool: "AWS", ...over(6, 140, 80) },
            { tool: "React", ...over(10, 170, 80) },
            { tool: "TypeScript", ...over(11, 165, 80) },
            { tool: "AWS", ...over(15, 180, 80) },
            { tool: "TypeScript", ...over(18, 165, 80) },
            { tool: "React", ...over(19, 220, 80) },
        ],
        finish: arena.x + 700,
        water: { low: 800, high: 668, every: 9 },
        time: 0,
    }
}
