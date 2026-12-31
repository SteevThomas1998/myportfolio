// Bugs and light. The bugs fire first, but with a tell, and never two at once
// from the same roof. His beam finds the nearest bug in front. The last cinema
// belongs to Legacy Code, and moths come out at night. Firing just as a shot
// arrives sends it back.

import { createHydra, cut, stepHydra, type Hydra } from "./hydra"
import type { BugKind } from "./level"
import type { Chase } from "./pack"
import { heightOf, type Player } from "./physics"
import { crack, createTwoFace, open, settle, stepTwoFace, type TwoFace } from "./twoface"
import { waterAt, type World } from "./world"

export type Level = "easy" | "normal" | "hard"
/** "off" leaves the bugs out altogether */
export type Mode = "off" | Level
export const MODES: Mode[] = ["off", "easy", "normal", "hard"]

interface Rules {
    /** Lights he starts with */
    hits: number
    hp: number
    bossHp: number
    /** For each of the Hydra's heads */
    headHp: number
    /** For each stage of the Two-Faced API */
    faceHp: number
    /** Seconds a bug glows before it fires */
    charge: number
    /** Shot speed, and the wait between shots */
    speed: number
    rest: number
    /** Whether his beam burns their shots out of the air */
    burns: boolean
}
export const RULES: Record<Level, Rules> = {
    easy: { hits: 6, hp: 2, bossHp: 42, headHp: 4, faceHp: 7, charge: 0.9, speed: 0.78, rest: 1.35, burns: true },
    normal: { hits: 4, hp: 4, bossHp: 95, headHp: 7, faceHp: 13, charge: 0.58, speed: 1.05, rest: 0.85, burns: false },
    hard: { hits: 3, hp: 7, bossHp: 150, headHp: 12, faceHp: 18, charge: 0.42, speed: 1.4, rest: 0.5, burns: false },
}

/** They see further than his beam reaches, so they get the first shot */
const SIGHT = 800
const FIRE_GAP = 0.26
const BEAM = 1100
const REACH = 700
/** Seconds he can't be hit again after a hit or a retake */
const GRACE = 1.5
/** Firing this soon before a shot lands parries it, from this close */
const PARRY = 0.17
const PARRY_REACH = 130
/** How long the timed power-ups last */
export const POWER_TIME = { beam: 12, air: 15 }
export type Power = "shield" | "beam" | "air"

export interface Bug {
    kind: BugKind | "moth" | "boss" | "fish" | "head" | "face" | "chase"
    name: string
    /** The goal it guards, or -1 */
    goal: number
    home: number
    roofY: number
    x: number
    y: number
    dir: 1 | -1
    hp: number
    maxHp: number
    /** Counts up while it glows before firing; 0 when not charging */
    charge: number
    cool: number
    hurt: number
    age: number
    awake: boolean
}

type Lane = "low" | "high"
interface Boss {
    bug: Bug
    mode: "asleep" | "roar" | "stalk" | "tell" | "attack" | "open"
    t: number
    /** Shots still to come in this attack */
    lanes: Lane[]
    round: number
    /** Bugs it has called for so far */
    waves: number
}
/** Jump the low ones, duck the high ones. It mixes them more as it weakens. */
const ATTACKS: Lane[][][] = [
    [["low", "low"], ["high", "high"]],
    [["low", "high"], ["high", "low", "low"], ["low", "low", "high"]],
    [["low", "high", "low"], ["high", "high", "low", "high"], ["low", "low", "high", "low"]],
]
export const LANE_Y = { low: 45, high: 108 }

export interface Shot {
    x: number
    y: number
    vx: number
    vy: number
    life: number
    from: "bug" | "hero"
    damage: number
    /** Too strong for his beam to burn away */
    heavy: boolean
}

export type CombatEvent =
    | { type: "beam" | "static" | "hit" | "down" | "roar" | "shielded" | "parry" | "slam" | "splash" | "turn" | "stagger" }
    /** A head was cut: the wrong one, or the one that ends a stage */
    | { type: "grew" | "stage"; bug: Bug }
    /** The calm face sent his light back */
    | { type: "bounced"; bug: Bug }
    | { type: "fixed"; bug: Bug }
    | { type: "cleared"; index: number }

const between = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

export function createCombat(start: Level | null, world: World, random: () => number = Math.random) {
    const legacy = world.boss.kind === "legacy" ? world.boss : null
    const lit = (index: number) => !!world.goals[index]?.done
    let rules = RULES[start ?? "normal"]
    const fixedMoths = new Set<string>()

    const hatch = (kind: Bug["kind"], name: string, goal: number, home: number, roofY: number): Bug => {
        const hp = kind === "boss" ? rules.bossHp : kind === "head" ? rules.headHp : kind === "face" ? rules.faceHp : kind === "chase" ? rules.headHp : kind === "fish" ? 1 : rules.hp
        return {
            kind, name, goal, home, roofY, x: home, y: roofY - (kind === "flyer" || kind === "moth" ? 215 : 0),
            dir: -1, hp, maxHp: hp, charge: 0, cool: 0.05, hurt: 0, age: (home % 7) * 1.3, awake: false,
        }
    }
    const guard = (g: World["guards"][number]) => hatch(g.kind, g.name, g.goal, g.x, g.y)

    const fight = {
        level: start,
        bugs: [] as Bug[],
        boss: null as Boss | null,
        hydra: null as Hydra | null,
        twoface: null as TwoFace | null,
        chase: null as Chase | null,
        /** Seconds before the calm face can send another shot back */
        echo: 0,
        shots: [] as Shot[],
        hits: rules.hits,
        maxHits: rules.hits,
        grace: GRACE,
        cool: 0,
        /** Seconds left in which a shot can be sent back */
        parry: 0,
        held: false,
        power: { shield: false, beam: 0, air: 0 },
        /** How far bugs see. Less on narrow screens, so nothing fires from out of view */
        sight: SIGHT,

        /** Set the difficulty, or null for no bugs. Lit cinemas are already clear. */
        set(level: Level | null) {
            fight.level = level
            rules = RULES[level ?? "normal"]
            fight.shots = []
            fight.hits = fight.maxHits = rules.hits
            fight.boss = null
            fight.hydra = null
            fight.twoface = null
            fight.chase = null
            fight.bugs = level ? world.guards.filter((g) => g.goal !== legacy?.goal && !lit(g.goal)).map(guard) : []
            if (!level) return
            for (const f of world.fish) fight.bugs.push({ ...hatch("fish", "memory leak", -1, f.x, 0), age: f.from, cool: f.every })
            if (world.boss.make) {
                const bug = hatch("chase", world.boss.name, -1, world.boss.x, world.boss.y)
                fight.chase = world.boss.make(bug)
                fight.bugs.push(bug)
                return
            }
            if (world.boss.kind === "twoface") {
                const roof = world.platforms.find((r) => r.safe && world.boss.x > r.x && world.boss.x < r.x + r.w)!
                const bug = hatch("face", world.boss.name, -1, world.boss.x, world.boss.y)
                fight.twoface = createTwoFace(bug, world.boss.x, roof.w)
                Object.assign(bug, { x: fight.twoface.perches.right, y: world.boss.y - 235 })
                fight.bugs.push(bug)
                return
            }
            if (!legacy) {
                fight.hydra = createHydra(world.boss.x, world.boss.y)
                return
            }
            if (lit(legacy.goal)) return
            const bug = hatch("boss", legacy.name, legacy.goal, legacy.x, legacy.y)
            fight.boss = { bug, mode: "asleep", t: 0, lanes: [], round: 0, waves: 0 }
            fight.bugs.push(bug)
        },
        guarding: (index: number) => fight.bugs.filter((b) => b.goal === index).length,
        give(power: Power) {
            if (power === "shield") fight.power.shield = true
            else fight.power[power] = POWER_TIME[power]
        },
        /** After a retake: full light, a moment's peace, and Legacy Code part mended */
        reset() {
            fight.hits = fight.maxHits
            fight.grace = GRACE
            fight.shots = []
            fight.power = { shield: false, beam: 0, air: 0 }
            for (const b of fight.bugs) Object.assign(b, { charge: 0, cool: 1.1 })
            if (fight.hydra) {
                // It keeps the stage it had reached, with a fresh set of heads
                fight.bugs = fight.bugs.filter((b) => b.kind !== "head")
                Object.assign(fight.hydra, { heads: [], coming: [], awake: false })
            }
            if (fight.twoface) settle(fight.twoface)
            fight.chase?.reset()
            if (!fight.boss) return
            const { bug } = fight.boss
            const third = bug.maxHp / 3
            bug.hp = Math.min(bug.maxHp, Math.ceil(bug.hp / third) * third)
            bug.x = bug.home
            fight.boss.mode = "asleep"
            fight.bugs = fight.bugs.filter((b) => b === bug || b.goal !== bug.goal)
        },

        /** `dark` runs from 0 by day to 1 at night */
        step(dt: number, p: Player, firing: boolean, dark: number, emit: (e: CombatEvent) => void) {
            fight.grace = Math.max(0, fight.grace - dt)
            fight.cool = Math.max(0, fight.cool - dt)
            fight.echo = Math.max(0, fight.echo - dt)
            fight.power.beam = Math.max(0, fight.power.beam - dt)
            fight.power.air = Math.max(0, fight.power.air - dt)
            p.air = fight.power.air > 0 ? 1 : 0
            // Only a fresh press parries, so holding fire doesn't
            fight.parry = firing && !fight.held ? PARRY : Math.max(0, fight.parry - dt)
            fight.held = firing

            if (fight.level && dark > 0.6) {
                for (const m of world.moths) {
                    if (!fixedMoths.has(m.name) && !fight.bugs.some((b) => b.name === m.name)) fight.bugs.push({ ...hatch("moth", m.name, -1, m.x, m.y), age: 0 })
                }
            } else if (dark < 0.3) fight.bugs = fight.bugs.filter((b) => b.kind !== "moth")

            const night = 1 + dark * 0.15
            for (const b of fight.bugs) {
                b.age += dt
                b.hurt = Math.max(0, b.hurt - dt)
                if (b.kind === "boss" || b.kind === "head" || b.kind === "face" || b.kind === "chase") continue
                if (b.kind === "fish") {
                    // Up out of the water and back, then a wait
                    const t = (b.age % b.cool) / 1.25
                    const surface = waterAt(world)
                    const under = b.y > surface
                    b.y = t < 1 ? surface + 60 - Math.sin(t * Math.PI) * 400 : surface + 200
                    b.dir = t < 0.5 ? -1 : 1
                    b.awake = Math.abs(p.x - b.x) < 900 && b.y < surface
                    if (under && b.awake && Math.abs(p.x - b.x) < 700) emit({ type: "splash" })
                    if (Math.abs(b.x - p.x) < 52 && Math.abs(b.y - (p.y - heightOf(p) / 2)) < heightOf(p) / 2 + 26 && fight.grace === 0) hurt(p, p.x < b.x ? -1 : 1, emit)
                    continue
                }
                const flies = b.kind !== "crawler"
                const dx = p.x - b.x
                b.awake = Math.abs(dx) < fight.sight && Math.abs(p.y - b.roofY) < 340
                if (flies) {
                    const sway = b.kind === "moth" ? 130 : 70
                    b.x = b.home + Math.sin(b.age * (b.kind === "moth" ? 1.2 : 0.8)) * sway
                    b.y = b.roofY - 215 + Math.sin(b.age * 1.7) * (b.kind === "moth" ? 38 : 20)
                }
                if (b.charge > 0) {
                    b.charge += dt
                    if (b.charge < rules.charge) continue
                    b.charge = 0
                    b.cool = (1.3 + ((b.age * 7) % 0.7)) * rules.rest
                    const from = { x: b.x + b.dir * 46, y: b.y - (flies ? 0 : 46) }
                    // Crawlers fire along the roof, to be jumped. Flyers aim at his middle, to be ducked once
                    // fired. A slide goes under both.
                    const aim = flies ? Math.atan2(p.y - (heightOf(p) < 150 ? 32 : 80) - from.y, p.x - from.x) : b.dir === 1 ? 0 : Math.PI
                    const speed = (b.kind === "moth" ? 410 : flies ? 330 : 400) * rules.speed * night
                    fight.shots.push({ ...from, vx: Math.cos(aim) * speed, vy: Math.sin(aim) * speed, life: 2.6, from: "bug", damage: 1, heavy: !rules.burns })
                    emit({ type: "static" })
                } else if (b.awake) {
                    b.dir = dx < 0 ? -1 : 1
                    b.cool -= dt
                    const bossBusy = b.goal === legacy?.goal && (fight.boss?.mode === "tell" || fight.boss?.mode === "attack")
                    const busy = bossBusy || fight.bugs.some((o) => o !== b && o.goal === b.goal && o.charge > 0)
                    if (b.cool <= 0 && !busy) b.charge = dt
                } else if (!flies) {
                    b.x += b.dir * 55 * dt
                    if (Math.abs(b.x - b.home) > 120) b.dir = b.x > b.home ? -1 : 1
                }
            }
            if (fight.boss) stepBoss(fight.boss, dt, p, emit)
            if (fight.hydra) {
                const { hydra } = fight
                stepHydra(hydra, dt, p, {
                    speed: rules.speed, rest: rules.rest, charge: rules.charge, random, emit,
                    hatch: (name, x, y) => {
                        const bug = { ...hatch("head", name, -1, x, hydra.roofY), x, y, age: 0 }
                        fight.bugs.push(bug)
                        return bug
                    },
                    shoot: (x, y, vx) => fight.shots.push({ x, y, vx, vy: 0, life: 3, from: "bug", damage: 1, heavy: true }),
                })
                for (const { bug, mode, grown } of hydra.heads) {
                    if (grown < 1 || (mode !== "bite" && p.x < bug.x - 90)) continue
                    if (Math.abs(bug.x - p.x) < 84 && Math.abs(bug.y - (p.y - heightOf(p) / 2)) < heightOf(p) / 2 + 48 && fight.grace === 0) hurt(p, -1, emit)
                }
            }

            if (fight.twoface) {
                const { twoface } = fight
                stepTwoFace(twoface, dt, p, {
                    speed: rules.speed, rest: rules.rest, charge: rules.charge, random, emit,
                    shoot: (x, y, vx, vy, life) => fight.shots.push({ x, y, vx, vy, life, from: "bug", damage: 1, heavy: true }),
                })
                const { bug } = twoface
                if (bug.awake && Math.abs(bug.x - p.x) < 96 && Math.abs(bug.y - (p.y - heightOf(p) / 2)) < heightOf(p) / 2 + 70 && fight.grace === 0) hurt(p, p.x < bug.x ? -1 : 1, emit)
            }

            if (fight.chase) {
                const { chase } = fight
                chase.step(dt, p, {
                    speed: rules.speed, rest: rules.rest, charge: rules.charge, random, emit,
                    shoot: (x, y, vx, vy, life) => fight.shots.push({ x, y, vx, vy, life, from: "bug", damage: 1, heavy: true }),
                })
                if (chase.touches(p) && fight.grace === 0) {
                    chase.caught()
                    hurt(p, 1, emit)
                }
                if (chase.done) {
                    fight.chase = null
                    fight.bugs = fight.bugs.filter((b) => b !== chase.bug)
                    fight.shots = fight.shots.filter((s) => s.from === "hero")
                    emit({ type: "fixed", bug: { ...chase.bug, kind: "boss" } })
                }
            }

            if (firing && fight.cool === 0) {
                const reach = Math.min(REACH, fight.sight - 70)
                fight.cool = FIRE_GAP
                const from = { x: p.x + p.facing * 40, y: p.y - (heightOf(p) < 150 ? 48 : 100) }
                let to: { x: number; y: number } | null = null
                let best = Infinity
                for (const b of fight.bugs) {
                    const at = heart(b)
                    const ahead = (at.x - p.x) * p.facing
                    if (ahead < -10 || ahead > reach || Math.abs(b.y - p.y) > (b.kind === "head" || b.kind === "chase" ? 620 : 380) || ((b.kind === "fish" || b.kind === "face" || b.kind === "chase") && !b.awake)) continue
                    // The Hydra's heads are picked by height: jump for the high ones, duck for the low
                    const score = b.kind === "head" ? Math.abs(at.y - from.y) : ahead
                    if (score < best) [to, best] = [at, score]
                }
                const aim = to ? Math.atan2(to.y - from.y, to.x - from.x) : p.facing === 1 ? 0 : Math.PI
                for (const spread of fight.power.beam > 0 ? [0, -0.15, 0.15] : [0]) {
                    fight.shots.push({
                        ...from, vx: Math.cos(aim + spread) * BEAM, vy: Math.sin(aim + spread) * BEAM,
                        life: reach / BEAM, from: "hero", damage: spread ? 0.5 : 1, heavy: false,
                    })
                }
                emit({ type: "beam" })
            }

            const near = (s: Shot, x: number, y: number, r: number) => Math.hypot(s.x - x, s.y - y) < r
            for (const s of fight.shots) {
                s.x += s.vx * dt
                s.y += s.vy * dt
                s.life -= dt
                if (s.from === "bug" && fight.parry > 0 && (s.x - p.x) * p.facing > -20 && Math.abs(s.x - p.x) < PARRY_REACH && s.y > p.y - 175 && s.y < p.y + 10) {
                    // Straight back to the nearest bug, and four times as strong as his own beam
                    const to = fight.bugs.filter((b) => b.awake).map(heart).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0]
                    const aim = to ? Math.atan2(to.y - s.y, to.x - s.x) : p.facing === 1 ? 0 : Math.PI
                    Object.assign(s, { from: "hero", vx: Math.cos(aim) * 1000, vy: Math.sin(aim) * 1000, life: 1.2, damage: 4, heavy: false })
                    fight.parry = 0
                    emit({ type: "parry" })
                }
                if (s.from === "hero") {
                    // Light burns static out of the air
                    const static_ = fight.shots.find((o) => o.from === "bug" && !o.heavy && o.life > 0 && near(s, o.x, o.y, 46))
                    if (static_) static_.life = 0
                    const b = fight.bugs.find((o) =>
                        o.kind === "boss" ? Math.abs(s.x - o.x) < 205 && s.y > o.roofY - 300 && s.y < o.roofY : ((o.kind !== "fish" && o.kind !== "face" && o.kind !== "chase") || o.awake) && near(s, o.x, heart(o).y, o.kind === "chase" ? 170 : o.kind === "face" ? 112 : o.kind === "head" ? 74 : 58)
                    )
                    if (!b) continue
                    // The calm face sends his own light back. A shot of its own, returned, gets through either face.
                    if (b.kind === "face" && fight.twoface && !open(fight.twoface) && s.damage < 4) {
                        s.life = 0
                        if (fight.echo > 0) continue
                        fight.echo = 0.7
                        const aim = Math.atan2(p.y - 80 - s.y, p.x - s.x)
                        fight.shots.push({ x: s.x, y: s.y, vx: Math.cos(aim) * 400 * rules.speed, vy: Math.sin(aim) * 400 * rules.speed, life: 2.4, from: "bug", damage: 1, heavy: false })
                        emit({ type: "bounced", bug: b })
                        continue
                    }
                    s.life = 0
                    b.hurt = 0.2
                    b.awake = true
                    // Legacy Code is thick-skinned until it has worn itself out
                    b.hp -= s.damage * (b.kind === "boss" && fight.boss?.mode === "open" ? 3 : 1)
                    if (b.hp > 0) continue
                    fix(b, emit)
                } else if (Math.abs(s.x - p.x) < 30 && s.y > p.y - heightOf(p) && s.y < p.y && fight.grace === 0) {
                    s.life = 0
                    hurt(p, Math.sign(s.vx) || 1, emit)
                }
            }
            fight.shots = fight.shots.filter((s) => s.life > 0)

            const bump = fight.bugs.find((b) =>
                b.kind === "crawler" ? Math.abs(b.x - p.x) < 62 && p.y > b.roofY - 70 : b.kind === "boss" && Math.abs(b.x - p.x) < 200 && p.y > b.roofY - 270
            )
            if (!bump) return
            if (bump.kind === "boss") p.x = p.x < bump.x ? Math.min(p.x, bump.x - 200) : Math.max(p.x, bump.x + 200)
            if (fight.grace === 0) hurt(p, p.x < bump.x ? -1 : 1, emit)
        },
    }

    /** Where to aim at a bug */
    function heart(b: Bug) {
        if (b.kind === "boss") return { x: b.x + b.dir * 150, y: b.roofY - 140 }
        return { x: b.x, y: b.y - (b.kind === "crawler" ? 42 : 0) }
    }

    function stepBoss(boss: Boss, dt: number, p: Player, emit: (e: CombatEvent) => void) {
        const { bug } = boss
        const dx = p.x - bug.x
        bug.awake = Math.abs(dx) < 950 && Math.abs(p.y - bug.roofY) < 340
        if (!bug.awake) {
            boss.mode = "asleep"
            return
        }
        bug.dir = dx < 0 ? -1 : 1
        boss.t -= dt
        const next = (mode: Boss["mode"], t: number) => Object.assign(boss, { mode, t })
        if (boss.mode === "asleep") {
            next("roar", 1.3)
            emit({ type: "roar" })
        }
        if (boss.mode === "stalk") bug.x = between(bug.x + bug.dir * 70 * dt, bug.home - 90, bug.home + 90)
        if (boss.t > 0) return
        if (boss.mode === "attack") {
            const lane = boss.lanes.shift()
            if (!lane) return void next("open", 2.3)
            const speed = 440 * rules.speed
            fight.shots.push({ x: bug.x + bug.dir * 185, y: bug.roofY - LANE_Y[lane], vx: bug.dir * speed, vy: 0, life: 3, from: "bug", damage: 1, heavy: true })
            emit({ type: "static" })
            // The last shot is followed at once by a rest, the others by the next shot
            boss.t = boss.lanes.length ? 0.86 / Math.sqrt(rules.speed) : 0.25
        } else if (boss.mode === "open") next("stalk", 0.8 * rules.rest)
        else if (boss.mode === "tell") next("attack", 0)
        else {
            const rage = Math.min(2, Math.floor((1 - bug.hp / bug.maxHp) * 3))
            const choices = ATTACKS[rage]
            boss.lanes = [...choices[boss.round++ % choices.length]]
            next("tell", rules.charge + 0.15)
        }
    }

    function fix(b: Bug, emit: (e: CombatEvent) => void) {
        if (b.kind === "head" && fight.hydra) {
            const outcome = cut(fight.hydra, b, { random }, fight.level === "easy" ? 1 : 2)
            fight.bugs = outcome === "grew" ? fight.bugs.filter((o) => o !== b) : fight.bugs.filter((o) => o.kind !== "head")
            if (outcome !== "beaten") return emit({ type: outcome, bug: b })
            fight.hydra = null
            fight.shots = fight.shots.filter((s) => s.from === "hero")
            return emit({ type: "fixed", bug: { ...b, kind: "boss", name: world.boss.name } })
        }
        if (b.kind === "chase" && fight.chase) {
            // It can't be stopped with light, only knocked back
            b.hp = b.maxHp
            fight.chase.stagger()
            return emit({ type: "stagger" })
        }
        if (b.kind === "face" && fight.twoface) {
            fight.shots = fight.shots.filter((s) => s.from === "hero")
            if (crack(fight.twoface, { random }) === "stage") return emit({ type: "stage", bug: b })
            fight.twoface = null
            fight.bugs = fight.bugs.filter((o) => o !== b)
            return emit({ type: "fixed", bug: { ...b, kind: "boss" } })
        }
        const gone = b.kind === "boss" ? fight.bugs.filter((o) => o.goal === b.goal) : [b]
        if (b.kind === "boss") {
            fight.boss = null
            fight.shots = fight.shots.filter((s) => s.from === "hero")
        }
        if (b.kind === "moth") fixedMoths.add(b.name)
        fight.bugs = fight.bugs.filter((o) => !gone.includes(o))
        for (const bug of gone) emit({ type: "fixed", bug })
        if (b.goal >= 0 && !fight.guarding(b.goal)) emit({ type: "cleared", index: b.goal })
    }

    /** Legacy Code calls for help as it weakens */
    function callForHelp() {
        const { boss } = fight
        if (!boss) return
        const lost = Math.floor((1 - boss.bug.hp / boss.bug.maxHp) * 3)
        if (lost <= boss.waves || boss.waves >= (fight.level === "easy" ? 1 : 2)) return
        const helpers = world.guards.filter((g) => g.goal === legacy?.goal)
        const wave = boss.waves++ === 0 ? helpers.slice(0, 1) : helpers.slice(1)
        fight.bugs.push(...wave.map((g) => ({ ...guard(g), age: 0, cool: 1.2 })))
    }

    function hurt(p: Player, push: number, emit: (e: CombatEvent) => void) {
        if (fight.power.shield) {
            fight.power.shield = false
            fight.grace = 1
            return emit({ type: "shielded" })
        }
        fight.hits--
        fight.grace = GRACE
        p.slide = 0
        p.rope = null
        p.zip = null
        p.sprung = false
        p.ropeRest = 0.6
        p.vx = push * 380
        p.vy = -420
        p.grounded = false
        emit({ type: fight.hits > 0 ? "hit" : "down" })
    }

    const step = fight.step
    fight.step = (...args) => {
        step(...args)
        callForHelp()
    }
    fight.set(start)
    return fight
}

export type Combat = ReturnType<typeof createCombat>
