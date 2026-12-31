import { loosePages } from "./cv"
import { platform, type Platform, type World, type Zip } from "./world"

// Istanbul: a bonus world over the old city's roofs. Striped awnings throw him
// up to them, loose tiles drop away under him, and zip lines run back down.
// His certificates are on the terminals, and his toolkit is scattered about.

/** Where he stands on each picture, as shares of it: how far down, and how far in from each side */
export const ROOFS: Record<string, { top: number; side: number }> = {
    awning: { top: 0.09, side: 0.03 },
    tiles: { top: 0.06, side: 0.02 },
    turret: { top: 0.012, side: 0 },
    block: { top: 0.008, side: 0 },
}

const awning = { safe: false, thin: true, bounce: true }
const tiles = { safe: false, thin: true, crumble: null }
const turret = { safe: false, thin: true }

export function istanbul(): World {
    const platforms: Platform[] = []
    const zips: Zip[] = []
    let x = 0
    const add = (art: string, gap: number, y: number, w: number, more?: Parameters<typeof platform>[4]) => {
        platforms.push(platform(art, x + gap, y, w, more))
        x += gap + w
        return platforms.length - 1
    }
    /** A cable starting `gap` past the last roof, `up` above it, running `long` across and `down` */
    const zip = (gap: number, up: number, long: number, down: number, from = platforms[platforms.length - 1].y - up) => {
        zips.push({ x1: x + gap, y1: from, x2: x + gap + long, y2: from + down })
        x += gap + long
        return from + down
    }

    // Up from the street to the first terminal
    add("block", 0, 620, 1150)
    add("awning", 150, 660, 230, awning)
    add("block", 160, 350, 760)
    add("tiles", 230, 320, 200, tiles)
    add("tiles", 250, 250, 190, tiles)
    add("tiles", 300, 330, 190, tiles)
    const first = add("block", 240, 350, 1300)
    // The first long slide down, then back up the turrets
    let low = zip(50, 250, 1500, 420)
    const landing = add("block", 60, low + 230, 720)
    add("awning", 150, low + 270, 220, awning)
    add("turret", 190, low - 20, 170, turret)
    add("turret", 250, low - 110, 160, turret)
    add("tiles", 290, low - 60, 200, tiles)
    const second = add("block", 250, low - 80, 1400)
    // Two cables with nothing under the gap between them
    low = zip(50, 250, 900, 230)
    low = zip(330, 0, 1000, 300, low + 40)
    const middle = add("block", 60, low + 230, 640)
    add("awning", 150, low + 270, 210, awning)
    add("awning", 270, low + 20, 210, awning)
    add("tiles", 240, low - 230, 190, tiles)
    add("tiles", 270, low - 290, 180, tiles)
    add("tiles", 320, low - 210, 180, tiles)
    const third = add("block", 250, low - 230, 1500)
    // The last and longest, down to the boss
    low = zip(50, 250, 1000, 260)
    low = zip(380, 0, 1100, 280, low + 70)
    const arena = add("block", 60, low + 230, 1900)

    const at = (i: number, along: number) => ({ x: platforms[i].x + along, y: platforms[i].y })
    const over = (i: number, along: number, up: number) => ({ x: platforms[i].x + along, y: platforms[i].y - up })
    const goal = (id: string, i: number, along: number) => ({ id, ...at(i, along), gate: platforms[i].x + platforms[i].w - 90, done: false })
    /** Hanging below a cable, where his chest passes */
    const under = (i: number, share: number) => {
        const z = zips[i]
        return { x: z.x1 + (z.x2 - z.x1) * share, y: z.y1 + (z.y2 - z.y1) * share + 26 + 75 }
    }
    const spots = [over(1, 115, 420), over(4, 95, 200), under(0, 0.55), over(landing + 3, 80, 200), over(middle + 2, 105, 420), under(4, 0.5)]
    const end = platforms[arena]
    return {
        id: "istanbul",
        name: "Istanbul",
        start: 220,
        end: end.x + end.w,
        exit: { x: end.x + 950, y: end.y },
        platforms,
        goals: [goal("ceh", first, 1020), goal("mean", second, 1120), goal("gcloud", third, 1220)],
        guards: [
            { goal: 0, kind: "crawler", name: "open port", ...at(first, 500) },
            { goal: 0, kind: "flyer", name: "weak password", ...at(first, 760) },
            { goal: 1, kind: "flyer", name: "callback hell", ...at(second, 430) },
            { goal: 1, kind: "crawler", name: "zone.js error", ...at(second, 700) },
            { goal: 1, kind: "crawler", name: "cannot read null", ...at(second, 960) },
            { goal: 2, kind: "crawler", name: "overfitting", ...at(third, 440) },
            { goal: 2, kind: "flyer", name: "hallucination", ...at(third, 660) },
            { goal: 2, kind: "crawler", name: "data leak", ...at(third, 880) },
            { goal: 2, kind: "flyer", name: "rate limited", ...at(third, 1080) },
        ],
        moths: [
            { name: "midnight deploy", ...at(2, 420) },
            { name: "pager at 4am", ...at(landing, 400) },
            { name: "expired token", ...at(middle, 340) },
        ],
        fish: [],
        ropes: [],
        zips,
        cats: [
            { ...at(0, 860), says: "Awnings bounce. Hold jump to go higher." },
            { ...at(2, 560), says: "Old tiles. Don't stand about." },
            { ...at(first, 180), says: "Jump at the cable past the gate. It'll hold." },
            { ...at(second, 190), says: "Two cables. Jump off one to reach the next." },
            { ...at(third, 190), says: "It says one thing and does another. Watch its eyes." },
            { ...at(arena, 150), says: "Blue eyes send your light back. Orange ones don't." },
        ],
        boss: { kind: "twoface", name: "Two-Faced API", goal: -1, x: end.x + end.w / 2, y: end.y },
        pickups: Object.entries(loosePages).filter(([, p]) => p.world === "istanbul").map(([name], i) => ({ name, ...spots[i] })),
        tools: [
            { tool: "TypeScript", ...over(2, 200, 80) },
            { tool: "React", ...over(first, 300, 80) },
            { tool: "AWS", ...over(landing, 260, 80) },
            { tool: "React", ...over(second, 300, 80) },
            { tool: "AWS", ...over(middle, 220, 80) },
            { tool: "TypeScript", ...over(third, 300, 80) },
            { tool: "React", ...over(arena, 330, 80) },
            { tool: "TypeScript", ...over(arena, 480, 80) },
        ],
        finish: end.x + 700,
        water: null,
        time: 0,
    }
}
