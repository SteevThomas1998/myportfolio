// Bugs and light. The bugs fire first, but slowly and with a tell, and never
// two at once from the same roof. His beam finds the nearest bug in front.

import { cinemas, guards, type BugKind } from "./level"
import { heightOf, type Player } from "./physics"

export const MAX_HITS = 3
/** They see further than his beam reaches, so they get the first shot */
const SIGHT = 800
const CHARGE = 0.55
const FIRE_GAP = 0.26
const BEAM = 1100
const REACH = 700
/** Seconds he can't be hit again after a hit or a retake */
const GRACE = 1.5

export interface Bug {
    kind: BugKind
    name: string
    cinema: number
    home: number
    roofY: number
    x: number
    y: number
    dir: 1 | -1
    hp: number
    /** Counts up while it glows before firing; 0 when not charging */
    charge: number
    cool: number
    hurt: number
    age: number
    awake: boolean
}

export interface Shot {
    x: number
    y: number
    vx: number
    vy: number
    life: number
    from: "bug" | "hero"
}

export type CombatEvent =
    | { type: "beam" | "static" | "hit" | "down" }
    | { type: "fixed"; bug: Bug }
    | { type: "cleared"; index: number }

const hatch = (g: (typeof guards)[number]): Bug => {
    const { roof } = cinemas[g.cinema]
    const home = roof.x + g.at
    return {
        kind: g.kind, name: g.name, cinema: g.cinema, home, roofY: roof.y,
        x: home, y: roof.y - (g.kind === "flyer" ? 215 : 0),
        dir: -1, hp: 3, charge: 0, cool: 0.05, hurt: 0, age: g.at, awake: false,
    }
}

export function createCombat(on: boolean, lit: (index: number) => boolean) {
    const fight = {
        bugs: [] as Bug[],
        shots: [] as Shot[],
        hits: MAX_HITS,
        grace: GRACE,
        cool: 0,
        /** How far bugs see. Less on narrow screens, so nothing fires from out of view */
        sight: SIGHT,

        /** Turn the bugs on or off. Lit cinemas are already clear. */
        set(enabled: boolean) {
            fight.bugs = enabled ? guards.filter((g) => !lit(g.cinema)).map(hatch) : []
            fight.shots = []
            fight.hits = MAX_HITS
        },
        guarding: (index: number) => fight.bugs.filter((b) => b.cinema === index).length,
        /** After a retake: full light, a moment's peace */
        reset() {
            fight.hits = MAX_HITS
            fight.grace = GRACE
            fight.shots = []
            for (const b of fight.bugs) Object.assign(b, { charge: 0, cool: 1.1 })
        },

        step(dt: number, p: Player, firing: boolean, emit: (e: CombatEvent) => void) {
            fight.grace = Math.max(0, fight.grace - dt)
            fight.cool = Math.max(0, fight.cool - dt)

            for (const b of fight.bugs) {
                b.age += dt
                b.hurt = Math.max(0, b.hurt - dt)
                const dx = p.x - b.x
                b.awake = Math.abs(dx) < fight.sight && Math.abs(p.y - b.roofY) < 340
                if (b.kind === "flyer") {
                    b.x = b.home + Math.sin(b.age * 0.8) * 70
                    b.y = b.roofY - 215 + Math.sin(b.age * 1.7) * 20
                }
                if (b.charge > 0) {
                    b.charge += dt
                    if (b.charge < CHARGE) continue
                    b.charge = 0
                    b.cool = 1.3 + ((b.age * 7) % 0.7)
                    const from = { x: b.x + b.dir * 46, y: b.y - (b.kind === "flyer" ? 0 : 52) }
                    // Crawlers fire along the roof, to be jumped. Flyers aim at his middle, to be ducked once
                    // fired. A slide goes under both.
                    const aim = b.kind === "flyer" ? Math.atan2(p.y - (heightOf(p) < 150 ? 32 : 80) - from.y, p.x - from.x) : b.dir === 1 ? 0 : Math.PI
                    const speed = b.kind === "flyer" ? 330 : 400
                    fight.shots.push({ ...from, vx: Math.cos(aim) * speed, vy: Math.sin(aim) * speed, life: 2.6, from: "bug" })
                    emit({ type: "static" })
                } else if (b.awake) {
                    b.dir = dx < 0 ? -1 : 1
                    b.cool -= dt
                    const busy = fight.bugs.some((o) => o !== b && o.cinema === b.cinema && o.charge > 0)
                    if (b.cool <= 0 && !busy) b.charge = dt
                } else if (b.kind === "crawler") {
                    b.x += b.dir * 55 * dt
                    if (Math.abs(b.x - b.home) > 120) b.dir = b.x > b.home ? -1 : 1
                }
            }

            if (firing && fight.cool === 0) {
                const reach = Math.min(REACH, fight.sight - 70)
                fight.cool = FIRE_GAP
                const from = { x: p.x + p.facing * 40, y: p.y - (heightOf(p) < 150 ? 48 : 100) }
                let target: Bug | null = null
                for (const b of fight.bugs) {
                    const ahead = (b.x - p.x) * p.facing
                    if (ahead < -10 || ahead > reach || Math.abs(b.y - p.y) > 380) continue
                    if (!target || ahead < (target.x - p.x) * p.facing) target = b
                }
                const to = target && { x: target.x, y: target.y - (target.kind === "flyer" ? 0 : 42) }
                const aim = to ? Math.atan2(to.y - from.y, to.x - from.x) : p.facing === 1 ? 0 : Math.PI
                fight.shots.push({ ...from, vx: Math.cos(aim) * BEAM, vy: Math.sin(aim) * BEAM, life: reach / BEAM, from: "hero" })
                emit({ type: "beam" })
            }

            const near = (s: Shot, x: number, y: number, r: number) => Math.hypot(s.x - x, s.y - y) < r
            for (const s of fight.shots) {
                s.x += s.vx * dt
                s.y += s.vy * dt
                s.life -= dt
                if (s.from === "hero") {
                    // Light burns static out of the air
                    const static_ = fight.shots.find((o) => o.from === "bug" && o.life > 0 && near(s, o.x, o.y, 46))
                    if (static_) static_.life = 0
                    const b = fight.bugs.find((o) => near(s, o.x, o.y - (o.kind === "flyer" ? 0 : 42), 58))
                    if (!b) continue
                    s.life = 0
                    b.hurt = 0.2
                    b.awake = true
                    if (--b.hp > 0) continue
                    fight.bugs = fight.bugs.filter((o) => o !== b)
                    emit({ type: "fixed", bug: b })
                    if (!fight.guarding(b.cinema)) emit({ type: "cleared", index: b.cinema })
                } else if (Math.abs(s.x - p.x) < 30 && s.y > p.y - heightOf(p) && s.y < p.y && fight.grace === 0) {
                    s.life = 0
                    hurt(p, Math.sign(s.vx) || 1, emit)
                }
            }
            fight.shots = fight.shots.filter((s) => s.life > 0)

            const bump = fight.bugs.find((b) => b.kind === "crawler" && Math.abs(b.x - p.x) < 62 && p.y > b.roofY - 70)
            if (bump && fight.grace === 0) hurt(p, p.x < bump.x ? -1 : 1, emit)
        },
    }

    function hurt(p: Player, push: number, emit: (e: CombatEvent) => void) {
        fight.hits--
        fight.grace = GRACE
        p.vx = push * 380
        p.vy = -420
        p.grounded = false
        emit({ type: fight.hits > 0 ? "hit" : "down" })
    }

    fight.set(on)
    return fight
}

export type Combat = ReturnType<typeof createCombat>
