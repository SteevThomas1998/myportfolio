// The Plugin Hydra: a serpent of tangled plugins. Only one of its heads is the
// real conflict, and its eye flickers amber. Cut any other and two grow back, or one on Easy.

import type { Bug } from "./combat"
import type { Player } from "./physics"

const PLUGINS = ["Cache plugin", "Slider plugin", "SEO plugin", "Popup plugin", "Page builder"]
/** Where the heads wait: how far over the bank they lean, and how high */
const PERCHES = [[330, 150], [215, 262], [440, 330], [120, 390], [250, 96]] as const
export const MOST_HEADS = PERCHES.length
export const STAGES = 3

export interface Head {
    bug: Bug
    perch: number
    /** wait: swaying. low, high: lined up to shoot. rear: about to bite. bite: down on the bank. */
    mode: "wait" | "low" | "high" | "rear" | "bite"
    t: number
    shots: number
    /** Where a bite will land */
    mark: number
    /** 0 as it rises from the water, 1 once it is up */
    grown: number
}

export interface Hydra {
    x: number
    roofY: number
    heads: Head[]
    /** The perch of the head that is the real conflict */
    real: number
    stage: number
    awake: boolean
    /** Seconds until the next attack, and of reeling between stages */
    rest: number
    stunned: number
    time: number
    /** Heads still to surface */
    coming: { t: number; perch: number }[]
}

interface Hooks {
    speed: number
    rest: number
    charge: number
    hatch: (name: string, x: number, y: number) => Bug
    shoot: (x: number, y: number, vx: number) => void
    emit: (e: { type: "roar" | "static" | "slam" }) => void
    random: () => number
}

const free = (h: Hydra) => PERCHES.map((_, i) => i).filter((i) => !h.heads.some((o) => o.perch === i) && !h.coming.some((c) => c.perch === i))

export const createHydra = (x: number, roofY: number): Hydra => ({
    x, roofY, heads: [], real: 0, stage: 0, awake: false, rest: 1.6, stunned: 0, time: 0, coming: [],
})

function rise(h: Hydra, perch: number, hooks: Hooks) {
    h.heads.push({ bug: hooks.hatch(PLUGINS[perch], h.x, h.roofY + 160), perch, mode: "wait", t: 0, shots: 0, mark: 0, grown: 0 })
}

/** A new stage: fresh heads, and the conflict moves to another */
export function regroup(h: Hydra, hooks: Pick<Hooks, "random">) {
    h.heads = []
    const perches = PERCHES.map((_, i) => i).sort(() => hooks.random() - 0.5).slice(0, 2 + h.stage)
    // Always one he can reach from the ground
    if (!perches.includes(0)) perches[0] = 0
    h.coming = perches.map((perch, i) => ({ t: 0.3 + i * 0.35, perch }))
    h.real = perches[Math.floor(hooks.random() * perches.length)]
}

export function stepHydra(h: Hydra, dt: number, p: Player, hooks: Hooks) {
    const near = h.x - p.x < 1150 && Math.abs(p.y - h.roofY) < 420
    h.time += dt
    if (!h.awake) {
        if (!near) return
        h.awake = true
        h.rest = 1.8
        if (!h.heads.length && !h.coming.length) regroup(h, hooks)
        hooks.emit({ type: "roar" })
    }
    for (const c of h.coming) c.t -= dt
    for (const c of h.coming.filter((c) => c.t <= 0)) rise(h, c.perch, hooks)
    h.coming = h.coming.filter((c) => c.t > 0)
    h.stunned = Math.max(0, h.stunned - dt)

    for (const head of h.heads) {
        const { bug } = head
        const [lean, up] = PERCHES[head.perch]
        head.grown = Math.min(1, head.grown + dt * 1.4)
        head.t -= dt
        let to = { x: h.x - lean + Math.sin(h.time * 1.1 + head.perch * 2) * 34, y: h.roofY - up + Math.sin(h.time * 1.7 + head.perch) * 14 }
        let pull = 5
        if (head.mode === "low" || head.mode === "high") {
            to = { x: h.x - lean - 30, y: h.roofY - (head.mode === "low" ? 45 : 108) }
            pull = 9
            if (head.t <= 0) {
                hooks.shoot(bug.x - 60, h.roofY - (head.mode === "low" ? 45 : 108), -470 * hooks.speed)
                hooks.emit({ type: "static" })
                if (--head.shots > 0) head.t = 0.62 / hooks.speed
                else Object.assign(head, { mode: "wait", t: 0.4 })
            }
        } else if (head.mode === "rear") {
            to = { x: head.mark + 150, y: h.roofY - 430 }
            pull = 6
            // He can still be tracked for the first half of the warning
            if (head.t > 0.35) head.mark = Math.max(h.x - 900, Math.min(h.x - 60, p.x))
            if (head.t <= 0) Object.assign(head, { mode: "bite", t: 1.15 })
        } else if (head.mode === "bite") {
            to = { x: head.mark, y: h.roofY - 52 }
            pull = 22
            if (head.t > 1 && head.t - dt <= 1) hooks.emit({ type: "slam" })
            if (head.t <= 0) Object.assign(head, { mode: "wait", t: 0.5 })
        }
        const k = Math.min(1, dt * pull)
        bug.x += (to.x - bug.x) * k * Math.max(0.25, head.grown)
        bug.y += (to.y - bug.y) * k * Math.max(0.25, head.grown)
        bug.awake = near
        bug.charge = head.mode === "wait" || head.mode === "bite" ? 0 : 1
    }

    if (!near || h.stunned > 0) return
    h.rest -= dt
    const idle = h.heads.filter((o) => o.mode === "wait" && o.t <= 0 && o.grown === 1)
    if (h.rest > 0 || !idle.length) return
    const head = idle[Math.floor(hooks.random() * idle.length)]
    const roll = hooks.random()
    if (h.stage > 0 && roll < 0.4) Object.assign(head, { mode: "rear", t: hooks.charge + 0.55, mark: p.x })
    else Object.assign(head, { mode: roll < 0.7 ? "low" : "high", t: hooks.charge + 0.2, shots: 1 + Math.floor(hooks.random() * (1.4 + h.stage * 0.7)) })
    h.rest = (1.7 - h.stage * 0.25) * hooks.rest + 0.5
}

/** A head has been cut. Says whether the whole thing is beaten. */
export function cut(h: Hydra, bug: Bug, hooks: Pick<Hooks, "random">, grows = 2): "grew" | "stage" | "beaten" {
    const head = h.heads.find((o) => o.bug === bug)
    h.heads = h.heads.filter((o) => o !== head)
    if (head && head.perch === h.real) {
        h.stage++
        if (h.stage >= STAGES) return "beaten"
        h.stunned = 1.6
        h.rest = 2
        regroup(h, hooks)
        return "stage"
    }
    const room = free(h).sort(() => hooks.random() - 0.5)
    h.coming.push(...room.slice(0, grows).map((perch, i) => ({ t: 1.2 + i * 0.5, perch })))
    return "grew"
}
