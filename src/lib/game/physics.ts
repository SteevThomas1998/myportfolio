import type { Platform, Rope, World, Zip } from "./world"
import { fallen, waterAt } from "./world"

export const STEP = 1 / 120
const RUN = 470
const ACCEL = 3400
const FRICTION = 3800
const GRAVITY = 2500
const JUMP = 1050
const COYOTE = 0.1
const BUFFER = 0.13
const HALF = 26
/** A slide: seconds, top speed, and the pause before another */
const SLIDE = 0.5
const SLIDE_SPEED = 680
const SLIDE_REST = 0.35
/** Running at least this fast, ducking becomes a slide */
const SLIDE_FROM = 240
/** Feet this far below a roof edge still make the ledge */
const LEDGE = 34
/** A bar leaves this much room under it, and is too tall to jump */
export const BAR = { gap: 62, top: 340 }
/** On a rope: how far his feet hang below his hands, and how close he must be to catch one */
export const HANG = 150
const CATCH = 118
const WIDEST = 1.15
/** Sliding down a zip line: slowest, its own pace, and as fast as leaning in will take him */
const ZIP = { slow: 300, pace: 560, fast: 760 }
const ZIP_CATCH = 74
/** How hard an awning throws him, and with jump held */
const BOUNCE = 1290
const BOUNCE_HELD = 1500

export interface Input {
    left: boolean
    right: boolean
    jump: boolean
    /** Duck, or slide when running */
    down: boolean
}

export interface Player {
    x: number
    y: number
    vx: number
    vy: number
    facing: 1 | -1
    grounded: boolean
    /** Last roof stood on */
    roof: Platform
    /** Last solid ground stood on, where a fall restarts from */
    safe: Platform
    distance: number
    coyote: number
    buffer: number
    jumpHeld: boolean
    ducking: boolean
    /** Seconds of slide left, then of rest */
    slide: number
    slideRest: number
    /** Down was pressed and hasn't been used yet, so it can be pressed just before landing */
    slideReady: boolean
    downHeld: boolean
    /** Extra jumps allowed in the air, and those left */
    air: number
    airLeft: number
    rope: Rope | null
    /** The zip line he's on, how far along it he is, and how fast */
    zip: { line: Zip; at: number; speed: number } | null
    /** Thrown up by an awning, so letting go of jump doesn't cut it short */
    sprung: boolean
    /** Seconds before he can catch a rope again */
    ropeRest: number
    /** How far his hands still are from the rope's end, just after catching it */
    reachX: number
    reachY: number
}

/** How tall he is to a shot: a slide goes under everything, a duck under the high ones */
export const heightOf = (p: Player) => (p.slide > 0 ? 38 : p.ducking ? 50 : 150)

/** The ground at a point, or the nearest solid ground before it */
export function roofAt(world: World, x: number): Platform {
    const solid = world.platforms.filter((b) => b.safe)
    return solid.find((b) => x >= b.x && x <= b.x + b.w) ?? solid.filter((b) => b.x < x).pop() ?? solid[0]
}

export function spawn(world: World, x: number): Player {
    const roof = roofAt(world, x)
    const inset = Math.min(Math.max(x, roof.x + 90), roof.x + roof.w - 90)
    return {
        x: inset, y: roof.y, vx: 0, vy: 0, facing: 1, grounded: true, roof, safe: roof,
        distance: 0, coyote: 0, buffer: 0, jumpHeld: false,
        ducking: false, slide: 0, slideRest: 0, slideReady: false, downHeld: false, air: 0, airLeft: 0,
        rope: null, zip: null, sprung: false, ropeRest: 0, reachX: 0, reachY: 0,
    }
}

export type Move = "jump" | "land" | "fall" | "slide" | "catch" | "bounce"

/** Advance the player by one fixed step. Returns what happened, for sound and effects. */
export function step(p: Player, input: Input, world: World, dt = STEP): Move | null {
    let event: Move | null = null
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0)

    p.ropeRest = Math.max(0, p.ropeRest - dt)
    if (p.rope) return swing(p, p.rope, input, dir, dt)
    if (p.zip) return ride(p, p.zip, input, dt)

    // Boats carry him along
    if (p.grounded) {
        p.x += p.roof.vx * dt
        p.y = p.roof.y
    }

    if (input.down !== p.downHeld) p.slideReady = input.down
    p.downHeld = input.down
    p.slideRest = Math.max(0, p.slideRest - dt)
    const low = input.down && p.grounded
    if (low && p.slideReady && p.slide <= 0 && p.slideRest === 0) {
        p.slideReady = false
        if (Math.abs(p.vx) > SLIDE_FROM) {
            p.slide = SLIDE
            p.facing = Math.sign(p.vx) as 1 | -1
            event = "slide"
        }
    }
    if (p.slide > 0) {
        p.slide = p.grounded ? p.slide - dt : 0
        if (p.slide <= 0) p.slideRest = SLIDE_REST
    }
    p.ducking = low && p.slide <= 0

    if (p.slide > 0) p.vx = p.facing * (RUN + (SLIDE_SPEED - RUN) * (p.slide / SLIDE))
    else if (dir && !p.ducking) {
        p.facing = dir as 1 | -1
        // Speed from a swing wears off rather than stopping dead
        if (Math.sign(p.vx) === dir && Math.abs(p.vx) > RUN) p.vx -= dir * 500 * dt
        else p.vx = Math.max(-RUN, Math.min(RUN, p.vx + dir * ACCEL * dt))
    } else {
        if (dir) p.facing = dir as 1 | -1
        const slow = FRICTION * dt * (p.grounded ? 1 : 0.35)
        p.vx = Math.abs(p.vx) <= slow ? 0 : p.vx - Math.sign(p.vx) * slow
    }

    p.buffer = input.jump && !p.jumpHeld ? BUFFER : Math.max(0, p.buffer - dt)
    p.coyote = p.grounded ? COYOTE : Math.max(0, p.coyote - dt)
    p.jumpHeld = input.jump
    if (p.grounded) p.airLeft = p.air
    if (p.buffer > 0 && p.coyote <= 0 && Math.min(p.air, p.airLeft) > 0) {
        p.vy = -JUMP * 0.95
        p.airLeft--
        p.buffer = 0
        event = "jump"
    }
    if (p.buffer > 0 && p.coyote > 0) {
        p.vy = -JUMP
        p.vx = Math.max(-RUN, Math.min(RUN, p.vx))
        p.slide = 0
        p.ducking = false
        p.grounded = false
        p.buffer = p.coyote = 0
        event = "jump"
    }

    // Letting go early cuts the jump short
    if (p.vy >= 0) p.sprung = false
    p.vy += GRAVITY * dt * (p.vy < 0 && !input.jump && !p.sprung ? 2.2 : 1)
    p.vy = Math.min(p.vy, 1500)

    const prevY = p.y
    let nx = p.x + p.vx * dt
    p.y += p.vy * dt
    nx = Math.max(HALF, Math.min(world.end - HALF, nx))
    for (const { gate, done } of world.goals) {
        if (gate === undefined || done) continue
        if (p.x < gate && nx > gate - HALF) nx = gate - HALF
        else if (p.x >= gate && nx < gate + HALF) nx = gate + HALF
        else continue
        p.vx = 0
        p.slide = 0
    }

    for (const bar of world.bars ?? []) {
        if (heightOf(p) < BAR.gap || p.y < bar.y - BAR.top || p.y > bar.y + 40) continue
        // Someone who stops partway under can always carry on out of the side he's nearer
        if (p.x < bar.x && nx > p.x && nx > bar.x - HALF) nx = Math.max(p.x, bar.x - HALF)
        else if (p.x >= bar.x && nx < p.x && nx < bar.x + HALF) nx = Math.min(p.x, bar.x + HALF)
        else continue
        p.vx = 0
    }

    const wasGrounded = p.grounded
    p.grounded = false
    for (const b of world.platforms) {
        if (nx + HALF <= b.x || nx - HALF >= b.x + b.w || p.y < b.y || fallen(b)) continue
        if (p.vy >= 0 && prevY <= b.y + (b.thin ? 14 : LEDGE)) {
            p.y = b.y
            if (b.bounce && p.vy > 150 && !input.down) {
                p.vy = -(input.jump ? BOUNCE_HELD : BOUNCE)
                p.sprung = true
                p.jumpHeld = input.jump
                p.buffer = 0
                p.roof = b
                event = "bounce"
                continue
            }
            if (b.crumble === null) b.crumble = 0
            if (!wasGrounded && p.vy > 260) event = "land"
            p.vy = 0
            p.grounded = true
            p.roof = b
            if (b.safe) p.safe = b
        } else if (!b.thin) {
            // Into the side of a building
            nx = p.x < b.x + b.w / 2 ? b.x - HALF : b.x + b.w + HALF
            p.vx = 0
        }
    }

    if (p.grounded) p.distance += Math.abs(nx - p.x)
    p.x = nx
    if (!p.grounded && p.vy > -420 && p.ropeRest === 0) {
        // Anywhere on the lower part of it will do
        const hands = { x: p.x, y: p.y - HANG }
        const rope = world.ropes.find((r) => {
            const end = endOf(r)
            const up = Math.max(0, Math.min(r.length * 0.4, end.y - hands.y))
            return Math.hypot(hands.x - (end.x - Math.sin(r.angle) * up), hands.y - (end.y - up)) < CATCH
        })
        if (rope) {
            const end = endOf(rope)
            p.reachX = hands.x - end.x
            p.reachY = hands.y - end.y
            p.rope = rope
            p.slide = 0
            rope.speed = Math.max(-2.6, Math.min(2.6, (p.vx * Math.cos(rope.angle)) / rope.length))
            p.jumpHeld = true
            return "catch"
        }
        for (const line of world.zips) {
            const long = Math.hypot(line.x2 - line.x1, line.y2 - line.y1)
            const at = ((hands.x - line.x1) * (line.x2 - line.x1) + (hands.y - line.y1) * (line.y2 - line.y1)) / long
            if (at < -30 || at > long - 120) continue
            const on = along(line, Math.max(0, at))
            if (Math.hypot(hands.x - on.x, hands.y - on.y) > ZIP_CATCH) continue
            p.zip = { line, at: Math.max(0, at), speed: Math.max(ZIP.slow, Math.min(ZIP.pace, p.vx)) }
            p.reachX = hands.x - on.x
            p.reachY = hands.y - on.y
            p.facing = 1
            p.slide = 0
            p.sprung = false
            p.jumpHeld = true
            return "catch"
        }
    }
    if (p.y > Math.min(p.safe.y + 900, waterAt(world) + 26)) event = "fall"
    return event
}

export const endOf = (r: Rope) => ({ x: r.x + Math.sin(r.angle) * r.length, y: r.y + Math.cos(r.angle) * r.length })

/** A point some way along a zip line. The cable sags a little in the middle. */
export function along(z: Zip, at: number) {
    const t = at / Math.hypot(z.x2 - z.x1, z.y2 - z.y1)
    return { x: z.x1 + (z.x2 - z.x1) * t, y: z.y1 + (z.y2 - z.y1) * t + Math.sin(t * Math.PI) * 26 }
}

function ride(p: Player, zip: NonNullable<Player["zip"]>, input: Input, dt: number): Move | null {
    const { line } = zip
    const long = Math.hypot(line.x2 - line.x1, line.y2 - line.y1)
    // Lean in to go faster, or back to slow down
    const pace = input.left ? ZIP.slow : input.right ? ZIP.fast : ZIP.pace
    zip.speed += Math.max(-1100 * dt, Math.min(620 * dt, pace - zip.speed))
    zip.at += zip.speed * dt
    const close = Math.exp(-dt * 14)
    p.reachX *= close
    p.reachY *= close
    const hands = along(line, Math.min(zip.at, long))
    p.x = hands.x + p.reachX
    p.y = hands.y + HANG + p.reachY
    p.vx = (zip.speed * (line.x2 - line.x1)) / long
    p.vy = 0
    const jumped = input.jump && !p.jumpHeld
    p.jumpHeld = input.jump
    const ended = zip.at >= long
    if (!jumped && !input.down && !ended) return null
    p.zip = null
    p.ropeRest = 0.3
    p.airLeft = p.air
    p.vx = Math.min(640, p.vx)
    p.vy = jumped ? -860 : ended ? -260 : 0
    return jumped ? "jump" : null
}

/** Ropes nobody is holding settle back to a gentle sway */
export function swayRopes(world: World, p: Player, dt: number) {
    for (const r of world.ropes) {
        if (r === p.rope) continue
        r.speed += (-(GRAVITY / r.length) * Math.sin(r.angle) * 0.6 - r.speed * 1.4) * dt
        r.angle += r.speed * dt
    }
}

function swing(p: Player, rope: Rope, input: Input, dir: number, dt: number): Move | null {
    if (dir) p.facing = dir as 1 | -1
    rope.speed += (-(GRAVITY / rope.length) * 0.75 * Math.sin(rope.angle) + dir * 3.4 * Math.cos(rope.angle) - rope.speed * 0.12) * dt
    rope.angle += rope.speed * dt
    if (Math.abs(rope.angle) > WIDEST) {
        rope.angle = Math.sign(rope.angle) * WIDEST
        rope.speed *= -0.15
    }
    const hands = endOf(rope)
    // The gap closes over a moment, so he's drawn in rather than snapped to it
    const close = Math.exp(-dt * 11)
    p.reachX *= close
    p.reachY *= close
    p.x = hands.x + p.reachX
    p.y = hands.y + HANG + p.reachY
    p.vx = rope.speed * rope.length * Math.cos(rope.angle)
    p.vy = 0
    const jumped = input.jump && !p.jumpHeld
    p.jumpHeld = input.jump
    if (!jumped && !input.down) return null
    // Let go: he keeps the swing's speed, and jumps clear if he jumped
    p.rope = null
    p.ropeRest = 0.45
    p.airLeft = p.air
    p.vx = Math.max(-760, Math.min(760, p.vx * 1.15))
    p.vy = jumped ? -720 - Math.max(0, -rope.speed * rope.length * Math.sin(rope.angle)) * 0.25 : 0
    return jumped ? "jump" : null
}

/** Back on the solid ground he last stood on, by the edge he fell from. */
export function respawn(p: Player, world: World) {
    const { safe } = p
    const inset = Math.min(240, safe.w / 2)
    const right = p.x > safe.x + safe.w / 2
    const x = right ? safe.x + safe.w - inset : safe.x + inset
    Object.assign(p, spawn(world, x), { facing: right ? 1 : -1 })
}
