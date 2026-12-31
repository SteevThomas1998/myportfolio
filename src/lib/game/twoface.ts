// The Two-Faced API: one bronze head with two faces. The calm face sends his
// light straight back, and only the angry one can be hurt. From the second
// stage the sign beside it lies about which is which, but the eyes never do.

import type { Bug } from "./combat"
import type { Player } from "./physics"

export const FACE_STAGES = 3
const HOVER = 235
const TURN = 0.55
const FALL = 780

type Lane = "low" | "high"
export interface TwoFace {
    bug: Bug
    /** Where it hangs, at each end of the roof */
    perches: { left: number; right: number }
    side: "left" | "right"
    roofY: number
    awake: boolean
    angry: boolean
    /** Seconds left of this face, and of turning to it */
    faceFor: number
    turning: number
    /** What its sign says */
    says: "200 OK" | "500 ERROR"
    stage: number
    stunned: number
    /** tell: glowing before it shoots. blink: gone, on its way to the other end. */
    mode: "wait" | "tell" | "shoot" | "blink"
    t: number
    lanes: Lane[]
    /** Shots about to fall, and where */
    drops: { x: number; t: number }[]
    time: number
    round: number
}

const VOLLEYS: Lane[][][] = [
    [["low", "low"], ["high", "high"], ["low", "high"]],
    [["low", "high", "low"], ["high", "low"], ["high", "high", "low"]],
    [["low", "high", "low", "high"], ["high", "low", "low"], ["low", "low", "high", "low"]],
]
const CALM = [3.4, 3.2, 2.8]
const ANGRY = [3.4, 3.1, 2.8]

export const createTwoFace = (bug: Bug, middle: number, wide: number): TwoFace => ({
    bug, perches: { left: middle - wide / 2 + 220, right: middle + wide / 2 - 220 }, side: "right", roofY: bug.roofY,
    awake: false, angry: false, faceFor: CALM[0], turning: 0, says: "200 OK", stage: 0, stunned: 0,
    mode: "wait", t: 1.8, lanes: [], drops: [], time: 0, round: 0,
})

/** Whether light hurts it just now */
export const open = (f: TwoFace) => f.angry && f.turning <= 0 && f.mode !== "blink"

interface Hooks {
    speed: number
    rest: number
    charge: number
    random: () => number
    shoot: (x: number, y: number, vx: number, vy: number, life: number) => void
    emit: (e: { type: "roar" | "static" | "turn" }) => void
}

function show(f: TwoFace, angry: boolean, hooks: Pick<Hooks, "random">) {
    f.angry = angry
    f.turning = TURN
    f.faceFor = (angry ? ANGRY : CALM)[f.stage] + TURN
    const honest = f.stage === 0 || hooks.random() < 0.45
    f.says = angry === honest ? "500 ERROR" : "200 OK"
}

/** Back to its corner after he's had to start the fight again. It keeps its stage, and mends a little. */
export function settle(f: TwoFace) {
    Object.assign(f, { awake: false, angry: false, turning: 0, says: "200 OK", mode: "wait", t: 1.6, lanes: [], drops: [], faceFor: CALM[f.stage], side: "right", stunned: 0 })
    f.bug.hp = Math.max(f.bug.hp, Math.ceil(f.bug.maxHp * 0.6))
}

export function stepTwoFace(f: TwoFace, dt: number, p: Player, hooks: Hooks) {
    const { bug } = f
    const near = p.x > f.perches.left - 420 && p.x < f.perches.right + 420 && Math.abs(p.y - f.roofY) < 520
    f.time += dt
    bug.awake = near && f.mode !== "blink"
    if (!f.awake) {
        if (near) {
            f.awake = true
            hooks.emit({ type: "roar" })
        }
    }
    const home = f.perches[f.side]
    const to = { x: home + Math.sin(f.time * 0.9) * 36, y: f.roofY - HOVER + Math.sin(f.time * 1.6) * 20 }
    if (f.mode !== "blink") {
        const k = Math.min(1, dt * 6)
        bug.x += (to.x - bug.x) * k
        bug.y += (to.y - bug.y) * k
    }
    bug.dir = f.side === "right" ? -1 : 1
    bug.charge = f.mode === "tell" ? 1 : 0

    // Falling ones land whatever else it's doing
    for (const d of f.drops) d.t -= dt
    for (const d of f.drops.filter((d) => d.t <= 0)) hooks.shoot(d.x, f.roofY - 620, 0, FALL, 620 / FALL)
    f.drops = f.drops.filter((d) => d.t > 0)

    if (!f.awake || !near) return
    if (f.stunned > 0) {
        f.stunned -= dt
        return
    }
    f.turning = Math.max(0, f.turning - dt)
    f.faceFor -= dt
    f.t -= dt
    if (f.mode === "blink") {
        if (f.t > 0) return
        f.side = f.side === "right" ? "left" : "right"
        bug.x = f.perches[f.side]
        Object.assign(f, { mode: "wait", t: 0.9 })
        show(f, false, hooks)
        return
    }
    if (f.faceFor <= 0 && f.mode === "wait") {
        // At the end of an angry spell in the last stage it slips to the other end of the roof
        if (f.angry && f.stage === 2) {
            Object.assign(f, { mode: "blink", t: 0.8 })
            hooks.emit({ type: "turn" })
            return
        }
        show(f, !f.angry, hooks)
        hooks.emit({ type: "turn" })
        f.t = Math.max(f.t, TURN)
    }
    if (f.t > 0) return
    if (f.mode === "tell") Object.assign(f, { mode: "shoot", t: 0 })
    else if (f.mode === "shoot") {
        const lane = f.lanes.shift()
        if (!lane) return void Object.assign(f, { mode: "wait", t: (1.15 - f.stage * 0.2) * hooks.rest + 0.3 })
        hooks.shoot(bug.x + bug.dir * 110, f.roofY - (lane === "low" ? 45 : 108), bug.dir * 460 * hooks.speed, 0, 3.6)
        hooks.emit({ type: "static" })
        f.t = f.lanes.length ? 0.72 / Math.sqrt(hooks.speed) : 0.3
    } else if (f.stage > 0 && f.round++ % 2 === 1) {
        // A burst from above, with a way out on either side of him
        const count = 3 + f.stage * 2
        const from = p.x + (hooks.random() - 0.5) * 60 - ((count - 1) / 2) * 170
        for (let i = 0; i < count; i++) f.drops.push({ x: from + i * 170, t: hooks.charge + 0.6 + i * 0.12 })
        Object.assign(f, { mode: "wait", t: (0.7 - f.stage * 0.1) * hooks.rest + 0.35 })
    } else {
        const set = VOLLEYS[f.stage]
        f.lanes = [...set[Math.floor(hooks.random() * set.length)]]
        Object.assign(f, { mode: "tell", t: hooks.charge + 0.2 })
    }
}

/** Its face has cracked. Says whether that was the last of it. */
export function crack(f: TwoFace, hooks: Pick<Hooks, "random">): "stage" | "beaten" {
    f.stage++
    if (f.stage >= FACE_STAGES) return "beaten"
    f.bug.hp = f.bug.maxHp
    f.stunned = 1.5
    Object.assign(f, { mode: "wait", t: 1, lanes: [], drops: [] })
    show(f, false, hooks)
    return "stage"
}
