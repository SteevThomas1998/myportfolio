import { BOSS, buildings, cinemas, exit, guards, moths, skills, START_X, toolSpots, WORLD_END } from "./level"
import { platform, type World } from "./world"

/** The rooftops the site opens on */
export const manchester = (): World => ({
    id: "manchester",
    name: "Manchester",
    start: START_X,
    end: WORLD_END,
    exit,
    posters: [
        { slug: "bethel-prayer-fellowship", name: "Bethel, Stevenage", image: "/images/projects/bethel-pf.png", x: buildings[1].x + 1430, y: buildings[1].y },
        { slug: "morth-mariam-church", name: "Morth Mariam", image: "/images/projects/morth-mariam.png", x: buildings[5].x + 1450, y: buildings[5].y },
        { slug: "hadaeq-al-kharj", name: "Hadaeq Al-Kharj", image: "/images/projects/alhadaeq.png", x: buildings[6].x + 950, y: buildings[6].y },
    ],
    person: { x: 1400, y: buildings[0].y },
    platforms: buildings.map((b) => platform(b.art, b.x, b.y, b.w)),
    goals: cinemas.map((c) => ({ id: c.reel.slug, x: c.projectorX + 40, y: c.y, done: false })),
    guards: guards.map((g) => ({ goal: g.cinema, kind: g.kind, name: g.name, x: cinemas[g.cinema].roof.x + g.at, y: cinemas[g.cinema].roof.y })),
    moths,
    fish: [],
    ropes: [],
    zips: [],
    cats: [],
    boss: { kind: "legacy", name: BOSS.name, goal: BOSS.cinema, x: cinemas[BOSS.cinema].roof.x + BOSS.at, y: cinemas[BOSS.cinema].roof.y },
    pickups: skills,
    tools: toolSpots,
    finish: null,
    water: null,
    time: 0,
})
