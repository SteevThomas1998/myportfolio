import { pagesOf } from "../cv"
import { platform, type World } from "../world"
import { createChase } from "./chase"

// Dublin: the quays. Buses and barges to ride, three boxes of the old shop to
// carry over the Liffey, then a run for the switch with The Migration behind.

const bus = (x: number, every: number, from = 0) => ({ thin: true, drift: { x, y: 0, every, from } })
const barge = (x: number, every: number, from = 0) => ({ thin: true, afloat: 73, drift: { x, y: 4, every, from } })
const girder = (y: number, every: number, from = 0) => ({ thin: true, drift: { x: 0, y, every, from } })
const slates = { safe: false, thin: true, crumble: null }

/** Where he stands on each picture, as shares of it: how far down, and how far in from each side */
export const DECKS: Record<string, { top: number; side: number }> = {
    block: { top: 0.01, side: 0 },
    bus: { top: 0.012, side: 0.02 },
    barge: { top: 0.385, side: 0.06 },
    girder: { top: 0.79, side: 0.01 },
    slates: { top: 0.02, side: 0.02 },
}

export function makeDublin(): World {
    const platforms: World["platforms"] = []
    let x = 0
    const add = (art: string, gap: number, y: number, w: number, more?: Parameters<typeof platform>[4]) => {
        platforms.push(platform(art, x + gap, y, w, more))
        x += gap + w
        return platforms.length - 1
    }
    // The first quay, and the buses to Griffith College
    add("block", 0, 600, 1150)
    const firstBus = add("bus", 250, 540, 370, bus(80, 7))
    add("bus", 300, 540, 370, bus(80, 7, Math.PI))
    const college = add("block", 250, 600, 1300)
    // The Liffey, with the old shop's boxes left out on it
    const bargeOne = add("barge", 210, 712, 440, barge(60, 7))
    const liftOne = add("girder", 180, 590, 270, girder(70, 5.6))
    const bargeTwo = add("barge", 210, 712, 440, barge(60, 7, 2))
    const liftTwo = add("girder", 180, 580, 260, girder(70, 5.4))
    const liftThree = add("girder", 190, 510, 260, girder(70, 5.4, Math.PI))
    const shop = add("block", 230, 600, 1450)
    add("slates", 220, 560, 200, slates)
    const slate = add("slates", 250, 500, 200, slates)
    // The run for the switch
    const start = add("block", 210, 600, 950)
    const bars: NonNullable<World["bars"]> = []
    const bar = (i: number, ...at: number[]) => bars.push(...at.map((along) => ({ x: platforms[i].x + along, y: platforms[i].y })))
    bar(add("block", 190, 570, 900), 480)
    add("slates", 220, 530, 210, slates)
    add("slates", 230, 480, 210, slates)
    bar(add("block", 200, 590, 1050), 360, 780)
    add("bus", 230, 540, 370, bus(70, 5))
    const rest = add("block", 240, 600, 720)
    add("girder", 220, 530, 240, girder(70, 4))
    add("girder", 230, 490, 240, girder(70, 4, 2))
    const long = add("block", 220, 590, 1200)
    bar(long, 420, 860)
    add("slates", 230, 550, 200, slates)
    add("slates", 250, 490, 200, slates)
    add("slates", 250, 550, 200, slates)
    bar(add("block", 220, 600, 850), 430)
    add("bus", 240, 540, 370, bus(70, 4.6, 1))
    const last = add("block", 240, 600, 1700)

    const at = (i: number, along: number) => ({ x: platforms[i].x + along, y: platforms[i].y })
    const over = (i: number, along: number, up: number) => ({ x: platforms[i].x + along, y: platforms[i].y - up })
    const goal = (id: string, i: number, along: number) => ({ id, ...at(i, along), done: false })
    const crate = (name: string, i: number, along: number) => ({ name, on: platforms[i], along, ...at(i, along), state: "waiting" as const })
    const spots = [over(firstBus, 185, 210), over(liftOne, 125, 330), over(liftThree, 115, 330), over(slate, 100, 200)]
    const from = platforms[start].x + 420
    const to = platforms[last].x + 860
    return {
        id: "dublin",
        name: "Dublin",
        start: 220,
        end: x,
        exit: at(last, 1350),
        person: at(0, 600),
        posters: [{ slug: "rehoboth-church", name: "Rehoboth, Dublin", image: "/images/projects/rehoboth.png", ...at(shop, 480) }],
        platforms,
        goals: [goal("msc", college, 1020), { ...goal("ledivano", shop, 1170), crates: true }],
        guards: [
            { goal: 0, kind: "crawler", name: "null result", ...at(college, 470) },
            { goal: 0, kind: "flyer", name: "deadline", ...at(college, 740) },
            { goal: 1, kind: "crawler", name: "broken link", ...at(shop, 480) },
            { goal: 1, kind: "flyer", name: "duplicate SKU", ...at(shop, 720) },
            { goal: 1, kind: "crawler", name: "missing image", ...at(shop, 960) },
        ],
        moths: [
            { name: "late essay", ...at(college, 260) },
            { name: "failed import", ...at(shop, 300) },
        ],
        fish: [
            { x: platforms[bargeOne].x - 115, every: 3, from: 0 },
            { x: platforms[bargeTwo].x + 545, every: 2.8, from: 1.2 },
        ],
        ropes: [],
        zips: [],
        bars,
        crates: [
            crate("Products", bargeOne, 220),
            crate("Pages", bargeTwo, 220),
            crate("Orders", liftTwo, 115),
        ],
        cats: [
            { ...at(0, 880), says: "Buses come in pairs. Wait for a good one." },
            { ...at(college, 170), says: "Three boxes out on the river. The new shop needs them all." },
            { ...at(shop, 170), says: "Missed a box? You can go back for it." },
            { ...at(start, 210), says: "Something's coming. Run. Slide under the bars." },
            { ...at(rest, 330), says: "Turn and fire at its eye if it gets close." },
        ],
        boss: { kind: "chase", name: "The Migration", goal: -1, x: from - 1400, y: platforms[start].y, make: (bug) => createChase(bug, from, to) },
        pickups: pagesOf("dublin").map(([name], i) => ({ name, ...spots[i] })),
        tools: [
            { tool: "TypeScript", ...over(college, 300, 80) },
            { tool: "AWS", ...over(shop, 260, 80) },
            { tool: "React", ...over(shop, 390, 80) },
            { tool: "TypeScript", ...over(start, 330, 80) },
            { tool: "AWS", ...over(rest, 200, 80) },
            { tool: "TypeScript", ...over(long, 180, 80) },
        ],
        finish: to,
        water: { low: 794, high: 774, every: 8 },
        time: 0,
    }
}
/** The switch that sets the new shop live */
export const switchAt = (world: World) => ({ x: world.finish!, y: world.platforms[world.platforms.length - 1].y })
