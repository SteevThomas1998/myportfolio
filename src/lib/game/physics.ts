import { buildings, WORLD_END, type Building } from "./level"

export const STEP = 1 / 120
const RUN = 470
const ACCEL = 3400
const FRICTION = 3800
const GRAVITY = 2500
const JUMP = 1050
const COYOTE = 0.1
const BUFFER = 0.13
const HALF = 26
/** Feet this far below a roof edge still make the ledge */
const LEDGE = 34

export interface Input {
    left: boolean
    right: boolean
    jump: boolean
}

export interface Player {
    x: number
    y: number
    vx: number
    vy: number
    facing: 1 | -1
    grounded: boolean
    /** Last roof stood on, where a fall restarts from */
    roof: Building
    distance: number
    coyote: number
    buffer: number
    jumpHeld: boolean
}

export function roofAt(x: number): Building {
    return buildings.find((b) => x >= b.x && x <= b.x + b.w) ?? buildings[0]
}

export function spawn(x: number): Player {
    const roof = roofAt(x)
    const inset = Math.min(Math.max(x, roof.x + 90), roof.x + roof.w - 90)
    return {
        x: inset, y: roof.y, vx: 0, vy: 0, facing: 1, grounded: true, roof,
        distance: 0, coyote: 0, buffer: 0, jumpHeld: false,
    }
}

/** Advance the player by one fixed step. Returns what happened, for sound and effects. */
export function step(p: Player, input: Input, dt = STEP): "jump" | "land" | "fall" | null {
    let event: "jump" | "land" | "fall" | null = null
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0)

    if (dir) {
        p.facing = dir as 1 | -1
        p.vx += dir * ACCEL * dt
        p.vx = Math.max(-RUN, Math.min(RUN, p.vx))
    } else {
        const slow = FRICTION * dt * (p.grounded ? 1 : 0.35)
        p.vx = Math.abs(p.vx) <= slow ? 0 : p.vx - Math.sign(p.vx) * slow
    }

    p.buffer = input.jump && !p.jumpHeld ? BUFFER : Math.max(0, p.buffer - dt)
    p.coyote = p.grounded ? COYOTE : Math.max(0, p.coyote - dt)
    p.jumpHeld = input.jump
    if (p.buffer > 0 && p.coyote > 0) {
        p.vy = -JUMP
        p.grounded = false
        p.buffer = p.coyote = 0
        event = "jump"
    }

    // Letting go early cuts the jump short
    p.vy += GRAVITY * dt * (p.vy < 0 && !input.jump ? 2.2 : 1)
    p.vy = Math.min(p.vy, 1500)

    const prevY = p.y
    let nx = p.x + p.vx * dt
    p.y += p.vy * dt
    nx = Math.max(HALF, Math.min(WORLD_END - HALF, nx))

    const wasGrounded = p.grounded
    p.grounded = false
    for (const b of buildings) {
        if (nx + HALF <= b.x || nx - HALF >= b.x + b.w || p.y < b.y) continue
        if (p.vy >= 0 && prevY <= b.y + LEDGE) {
            p.y = b.y
            if (!wasGrounded && p.vy > 260) event = "land"
            p.vy = 0
            p.grounded = true
            p.roof = b
        } else {
            // Into the side of a building
            nx = p.x < b.x + b.w / 2 ? b.x - HALF : b.x + b.w + HALF
            p.vx = 0
        }
    }

    if (p.grounded) p.distance += Math.abs(nx - p.x)
    p.x = nx
    if (p.y > p.roof.y + 900) event = "fall"
    return event
}

/** Back on the roof the player last stood on, by the edge they fell from. */
export function respawn(p: Player) {
    const x = p.x > p.roof.x + p.roof.w / 2 ? p.roof.x + p.roof.w - 240 : p.roof.x + 240
    Object.assign(p, spawn(x), { facing: x > p.roof.x + p.roof.w / 2 ? 1 : -1 })
}
