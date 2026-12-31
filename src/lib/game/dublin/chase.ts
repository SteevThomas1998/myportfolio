// The Migration: the old shop's server, and everything ever plugged into it,
// coming down the quays behind him. Light knocks it back for a moment. What
// ends it is reaching the switch at the far end and going live.

import type { Bug } from "../combat"
import type { Chase, ChaseHooks } from "../pack"

/** It never drops further behind than this, so it is always at his heels */
const LEASH = 590
const STAGGER = 1.15
export const EYE = { back: 128, up: 410 }

export function createChase(bug: Bug, from: number, to: number): Chase {
    let rest = 2.4
    let telling = 0
    let queue: ("low" | "high")[] = []
    /** Put it back behind him on the next step */
    let placing = false
    let recoil = 0
    const speedOf = (h: ChaseHooks) => 268 + 132 * h.speed

    const chase: Chase = {
        bug, x: from - 1400, awake: false, done: false, stunned: 0, aim: null, along: 0,
        reset() {
            placing = true
            queue = []
            telling = 0
            rest = 2.2
            chase.aim = null
            bug.hp = bug.maxHp
        },
        stagger() {
            chase.stunned = STAGGER
            chase.aim = null
            queue = []
        },
        caught() {
            chase.stagger()
            recoil = 0.8
        },
        touches: (p) => chase.awake && p.x - chase.x < 30 && p.y > bug.roofY - 520,
        step(dt, p, hooks) {
            if (!chase.awake) {
                if (p.x < from) return
                chase.awake = true
                placing = true
                hooks.emit({ type: "roar" })
            }
            if (placing) {
                placing = false
                chase.x = p.x - 860
                chase.stunned = 0.5
            }
            chase.along = Math.max(0, Math.min(1, (p.x - from) / (to - from)))
            if (p.x >= to && p.grounded) {
                chase.done = true
                return
            }
            bug.roofY += (p.safe.y - bug.roofY) * Math.min(1, dt * 2)
            chase.stunned = Math.max(0, chase.stunned - dt)
            const gap = p.x - chase.x
            recoil = gap > 480 ? 0 : Math.max(0, recoil - dt)
            let speed = speedOf(hooks)
            // Fast enough to stay in sight, and a shade slower once it's right behind him
            if (gap > LEASH) speed = Math.max(speed, Math.min(1000, 470 + (gap - LEASH) * 2))
            else if (gap < 230) speed *= 0.93
            chase.x += (recoil > 0 ? -640 : chase.stunned > 0 ? -90 : speed) * dt
            Object.assign(bug, { x: chase.x - EYE.back, y: bug.roofY - EYE.up, dir: 1, awake: true })

            // It throws things past his heels: low ones to jump, high ones to duck or slide under
            if (chase.stunned > 0) return
            if (telling > 0) {
                telling -= dt
                if (telling > 0) return
                const lane = queue.shift()!
                hooks.shoot(chase.x - 20, p.roof.y - (lane === "low" ? 45 : 108), 640 + 170 * hooks.speed, 0, 2.6)
                hooks.emit({ type: "static" })
                chase.aim = queue[0] ?? null
                if (chase.aim) telling = 0.75
                else rest = 0.7 + 1.7 * hooks.rest
                return
            }
            rest -= dt
            if (rest > 0 || !p.grounded || p.x > to - 500) return
            const two = hooks.speed > 1 && chase.along > 0.25 && hooks.random() < 0.6
            queue = Array.from({ length: two ? 2 : 1 }, () => (hooks.random() < 0.5 ? "low" : "high"))
            chase.aim = queue[0]
            telling = hooks.charge + 0.3
        },
    }
    return chase
}
