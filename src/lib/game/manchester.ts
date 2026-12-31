import { BOSS, buildings, cinemas, exit, guards, moths, skills, START_X, toolSpots, WORLD_END } from "./level"
import { platform, type World } from "./world"

/** The rooftops the site opens on */
export const manchester = (): World => ({
    id: "manchester",
    name: "Manchester",
    start: START_X,
    end: WORLD_END,
    exit,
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
