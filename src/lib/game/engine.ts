import { buildings, cinemas, DOOR_W, doors, FACADE_RATIO, PROJECTOR_H, SCREEN_W, skills, START_X, WORLD_END } from "./level"
import { respawn, spawn, step, STEP, type Input } from "./physics"

const ART = {
    blackout: "/cinema/game/blackout.webp",
    lit: "/cinema/hero-plate.webp",
    mid: "/cinema/game/mid.webp",
    mill: "/cinema/game/mill.webp",
    warehouse: "/cinema/game/warehouse.webp",
    narrow: "/cinema/game/narrow.webp",
    screen: "/cinema/game/screen.webp",
    projector: "/cinema/game/projector.webp",
    door: "/cinema/game/door.webp",
    reel: "/cinema/game/reel.webp",
    hero: "/cinema/game/projectionist.webp",
}
type Art = Record<keyof typeof ART, HTMLImageElement> & { shots: HTMLImageElement[] }

const image = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image()
        img.onload = () => resolve(img)
        img.onerror = () => reject(new Error(`Could not load ${src}`))
        img.src = src
    })

export async function loadArt(): Promise<Art> {
    const keys = Object.keys(ART) as (keyof typeof ART)[]
    const [plates, shots] = await Promise.all([
        Promise.all(keys.map((k) => image(ART[k]))),
        Promise.all(cinemas.map((c) => image(c.reel.image))),
    ])
    return { ...(Object.fromEntries(keys.map((k, i) => [k, plates[i]])) as Record<keyof typeof ART, HTMLImageElement>), shots }
}

export type GameEvent =
    | { type: "jump" | "land" | "fall" | "finale" }
    | { type: "skill"; name: string }
    | { type: "lit"; index: number }
    /** What the player is standing at, if anything */
    | { type: "near"; at: Spot | null }
    | { type: "door"; index: number }

export interface Spot {
    kind: "cinema" | "door"
    index: number
}

interface Options {
    canvas: HTMLCanvasElement
    art: Art
    lit: string[]
    skills: string[]
    x: number | null
    calm: boolean
    onEvent: (e: GameEvent) => void
}

// Sprite sheet: 16 run frames, then the standing pose
const CELL = { w: 352, h: 384, cols: 6 }
const RUN_FRAMES = 16
const IDLE = 16
const AIR = 12
const HERO_H = 168

const SCREEN_H = (SCREEN_W * 942) / 900
const DOOR_H = (DOOR_W * 555) / 620
/** Picture area inside the screen frame, as shares of its size */
const PANEL = { x: 0.03, y: 0.047, w: 0.94, h: 0.51 }
/** Countdown leader before the picture appears */
const LEADER = 1.5

export function createGame({ canvas, art, calm, onEvent, ...save }: Options) {
    const ctx = canvas.getContext("2d")!
    const input: Input = { left: false, right: false, jump: false }
    const got = new Set(save.skills)
    // Seconds since each screen was lit; saved ones start fully on
    const litFor: (number | null)[] = cinemas.map((c) => (save.lit.includes(c.reel.slug) ? 99 : null))
    const player = spawn(save.x ?? START_X)
    const pops: { x: number; y: number; text: string; age: number }[] = []
    const rain = Array.from({ length: calm ? 0 : 130 }, () => ({ x: Math.random(), y: Math.random(), z: 0.4 + Math.random() * 0.6 }))

    let near: Spot | null = null
    let finale = litFor.every((t) => t !== null) ? -1 : 0
    let power = litFor.filter((t) => t !== null).length / cinemas.length
    let time = 0
    let shake = 0
    let raf = 0
    let last = 0
    let acc = 0
    const cam = { x: player.x, y: player.y, zoom: 1 }
    // Portrait phones see a taller slice so there is room to look ahead
    const portrait = () => canvas.width < canvas.height
    const baseView = () => (portrait() ? 1080 : 900)

    function interact() {
        if (!near) return
        if (near.kind === "door") return onEvent({ type: "door", index: near.index })
        if (litFor[near.index] !== null) return
        litFor[near.index] = 0
        onEvent({ type: "lit", index: near.index })
    }

    function tick(dt: number) {
        time += dt
        acc = Math.min(acc + dt, 0.1)
        while (acc >= STEP) {
            acc -= STEP
            const e = step(player, input)
            if (!e) continue
            if (e === "fall") {
                respawn(player)
                shake = calm ? 0 : 0.35
            }
            onEvent({ type: e })
        }

        for (const s of skills) {
            if (got.has(s.name) || Math.abs(s.x - player.x) > 62 || Math.abs(s.y - (player.y - 80)) > 105) continue
            got.add(s.name)
            pops.push({ x: s.x, y: s.y, text: s.name, age: 0 })
            onEvent({ type: "skill", name: s.name })
        }
        for (const p of pops) p.age += dt
        if (pops.length && pops[0].age > 1.6) pops.shift()

        const cinema = cinemas.findIndex((c) => Math.abs(player.x - c.projectorX - 40) < 130 && Math.abs(player.y - c.y) < 160)
        const door = doors.findIndex((d) => Math.abs(player.x - d.x) < 95 && Math.abs(player.y - d.y) < 160)
        const kind = cinema !== -1 ? "cinema" : door !== -1 ? "door" : null
        const index = kind === "cinema" ? cinema : door
        if (kind !== (near?.kind ?? null) || (near && index !== near.index)) {
            near = kind && { kind, index }
            onEvent({ type: "near", at: near })
        }

        litFor.forEach((t, i) => {
            if (t !== null) litFor[i] = t + dt
        })
        const on = litFor.filter((t) => t !== null && t > LEADER).length
        power += (on / cinemas.length - power) * Math.min(1, dt * 1.4)
        if (finale >= 0 && on === cinemas.length) {
            finale += dt
            if (finale > 2.6) {
                finale = -1
                onEvent({ type: "finale" })
            }
        }
        shake = Math.max(0, shake - dt)

        // On narrow views, pull back at a lit screen to frame the whole picture
        const framed = near?.kind === "cinema" && litFor[near.index] !== null ? cinemas[near.index] : null
        const span = SCREEN_W + 330
        const wide = framed ? Math.max(1, span / ((baseView() * canvas.width) / canvas.height)) : 1
        cam.zoom += (wide - cam.zoom) * Math.min(1, dt * 3)
        const lead = framed && wide > 1 ? framed.screenX + SCREEN_W + 24 - span / 2 : player.x + player.vx * 0.28
        cam.x += (lead - cam.x) * Math.min(1, dt * (framed && wide > 1 ? 3 : 5))
        const floor = player.grounded ? player.y : Math.min(player.y + 120, player.roof.y)
        cam.y += (floor - cam.y) * Math.min(1, dt * 3.2)
    }

    function cover(img: HTMLImageElement, w: number, h: number, pan: number) {
        const s = Math.max((w * 1.06) / img.naturalWidth, h / img.naturalHeight)
        const iw = img.naturalWidth * s
        const ih = img.naturalHeight * s
        ctx.drawImage(img, -(iw - w) * pan, (h - ih) * 0.4, iw, ih)
    }

    function drawScreen(i: number) {
        const c = cinemas[i]
        const t = litFor[i]
        const top = c.y - SCREEN_H + 4
        const px = c.screenX + SCREEN_W * PANEL.x
        const py = top + SCREEN_H * PANEL.y
        const pw = SCREEN_W * PANEL.w
        const ph = SCREEN_H * PANEL.h
        const lens = { x: c.projectorX + 71, y: c.y - PROJECTOR_H * 0.5 }
        const showing = t !== null && t > LEADER

        if (showing) {
            const glow = ctx.createRadialGradient(px + pw / 2, py + ph / 2, 60, px + pw / 2, py + ph / 2, 760)
            glow.addColorStop(0, "rgba(255,170,95,0.34)")
            glow.addColorStop(1, "rgba(255,138,61,0)")
            ctx.globalCompositeOperation = "lighter"
            ctx.fillStyle = glow
            ctx.fillRect(px - 600, py - 600, pw + 1200, ph + 1200)
            ctx.globalCompositeOperation = "source-over"
        }
        ctx.drawImage(art.screen, c.screenX, top, SCREEN_W, SCREEN_H)

        if (t !== null) {
            ctx.save()
            ctx.beginPath()
            ctx.rect(px, py, pw, ph)
            ctx.clip()
            if (showing) {
                const shot = art.shots[i]
                const s = Math.max(pw / shot.naturalWidth, ph / shot.naturalHeight)
                const flicker = calm ? 1 : 0.95 + Math.sin(time * 47) * 0.02 + Math.sin(time * 13) * 0.02
                ctx.fillStyle = "#fff"
                ctx.fillRect(px, py, pw, ph)
                ctx.drawImage(shot, px + (pw - shot.naturalWidth * s) / 2, py, shot.naturalWidth * s, shot.naturalHeight * s)
                ctx.globalCompositeOperation = "multiply"
                ctx.fillStyle = "rgb(255,232,205)"
                ctx.fillRect(px, py, pw, ph)
                ctx.globalCompositeOperation = "source-over"
                ctx.fillStyle = `rgba(7,8,12,${1 - Math.min(1, (t - LEADER) * 2) * flicker})`
                ctx.fillRect(px, py, pw, ph)
            } else {
                // Academy leader: 3, 2, 1
                const beat = (t % 0.5) / 0.5
                const cx = px + pw / 2
                const cy = py + ph / 2
                ctx.fillStyle = "#d9cbb4"
                ctx.fillRect(px, py, pw, ph)
                ctx.fillStyle = "rgba(20,16,12,0.28)"
                ctx.beginPath()
                ctx.moveTo(cx, cy)
                ctx.arc(cx, cy, pw, -Math.PI / 2, -Math.PI / 2 + beat * Math.PI * 2)
                ctx.fill()
                ctx.strokeStyle = "rgba(20,16,12,0.75)"
                ctx.lineWidth = 3
                for (const r of [ph * 0.42, ph * 0.36]) {
                    ctx.beginPath()
                    ctx.arc(cx, cy, r, 0, Math.PI * 2)
                    ctx.stroke()
                }
                ctx.fillStyle = "#16120e"
                ctx.font = `700 ${ph * 0.52}px "JetBrains Mono", ui-monospace, monospace`
                ctx.textAlign = "center"
                ctx.textBaseline = "middle"
                ctx.fillText(String(3 - Math.floor(t / 0.5)), cx, cy + 8)
            }
            ctx.restore()

            const beam = ctx.createLinearGradient(lens.x, lens.y, px + pw, py)
            beam.addColorStop(0, "rgba(255,214,160,0.06)")
            beam.addColorStop(0.35, "rgba(255,190,120,0.02)")
            beam.addColorStop(1, "rgba(255,190,120,0.004)")
            ctx.globalCompositeOperation = "lighter"
            ctx.fillStyle = beam
            // Nested cones, so the beam's edges fall off softly. The picture
            // itself is masked out, or the cones would band across it.
            ctx.save()
            ctx.beginPath()
            ctx.rect(lens.x - 10, py - 10, px + pw - lens.x + 20, lens.y - py + 20)
            ctx.rect(px, py, pw, ph)
            ctx.clip("evenodd")
            for (let k = 0; k < 14; k++) {
                const inset = (k * ph) / 29
                ctx.beginPath()
                ctx.moveTo(lens.x, lens.y)
                ctx.lineTo(px + inset * 0.25, py + inset)
                ctx.lineTo(px + pw, py + inset)
                ctx.lineTo(px + pw, py + ph - inset)
                ctx.fill()
            }
            ctx.restore()
            ctx.globalCompositeOperation = "source-over"
        }

        ctx.drawImage(art.projector, c.projectorX - 73, c.y - PROJECTOR_H + 3, 146, PROJECTOR_H)
        // A lamp that says "come here" until it has been switched on
        const pulse = t !== null ? 1 : calm ? 0.6 : 0.45 + Math.sin(time * 4) * 0.25
        const spot = ctx.createRadialGradient(lens.x, lens.y, 2, lens.x, lens.y, t !== null ? 90 : 46)
        spot.addColorStop(0, `rgba(255,226,180,${pulse})`)
        spot.addColorStop(1, "rgba(255,138,61,0)")
        ctx.globalCompositeOperation = "lighter"
        ctx.fillStyle = spot
        ctx.fillRect(lens.x - 90, lens.y - 90, 180, 180)
        ctx.globalCompositeOperation = "source-over"
    }

    function drawDoor(i: number) {
        const d = doors[i]
        const left = d.x - DOOR_W / 2
        const top = d.y - DOOR_H + 3
        ctx.drawImage(art.door, left, top, DOOR_W, DOOR_H)
        ctx.fillStyle = `rgba(5,8,16,${0.34 - power * 0.24})`
        ctx.fillRect(left + 6, top, DOOR_W - 12, DOOR_H)
        // Light from the window and over the sign, brighter as you walk up
        const here = near?.kind === "door" && near.index === i
        const pulse = (here ? 0.38 : 0.26) + (calm ? 0 : Math.sin(time * 2.6 + i) * 0.05)
        ctx.globalCompositeOperation = "lighter"
        for (const [y, r] of [[top + DOOR_H * 0.55, 90], [top + DOOR_H * 0.18, 130]]) {
            const glow = ctx.createRadialGradient(d.x, y, 4, d.x, y, r)
            glow.addColorStop(0, `rgba(255,190,110,${pulse})`)
            glow.addColorStop(1, "rgba(255,138,61,0)")
            ctx.fillStyle = glow
            ctx.fillRect(d.x - r, y - r, r * 2, r * 2)
        }
        ctx.globalCompositeOperation = "source-over"
        ctx.fillStyle = here ? "#ffd9a8" : "#e9d9bf"
        ctx.font = `600 32px "JetBrains Mono", ui-monospace, monospace`
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.fillText(d.label.toUpperCase(), d.x, top + DOOR_H * 0.272)
    }

    function drawHero() {
        const moving = Math.abs(player.vx) > 40
        const frame = !player.grounded ? AIR : moving ? Math.floor(player.distance / 18) % RUN_FRAMES : IDLE
        const h = HERO_H
        const w = (h * CELL.w) / CELL.h
        const height = Math.max(0, player.roof.y - player.y)
        ctx.fillStyle = `rgba(0,0,0,${Math.max(0, 0.45 - height / 500)})`
        if (player.x > player.roof.x && player.x < player.roof.x + player.roof.w) {
            ctx.beginPath()
            ctx.ellipse(player.x, player.roof.y + 2, 44, 6, 0, 0, Math.PI * 2)
            ctx.fill()
        }
        ctx.save()
        ctx.translate(player.x, player.y + 3)
        ctx.scale(player.facing, 1)
        if (!player.grounded) ctx.rotate(Math.max(-0.12, Math.min(0.14, player.vy / 7000)))
        else if (!moving && !calm) ctx.scale(1, 1 + Math.sin(time * 2.4) * 0.006)
        ctx.drawImage(
            art.hero,
            (frame % CELL.cols) * CELL.w, Math.floor(frame / CELL.cols) * CELL.h, CELL.w, CELL.h,
            -w / 2, -h, w, h
        )
        ctx.restore()
    }

    function render() {
        const W = canvas.width
        const H = canvas.height
        const view = baseView() * cam.zoom
        const s = H / view
        const vw = W / s
        const jolt = shake > 0 ? Math.sin(shake * 70) * shake * 22 : 0
        const left = Math.max(0, Math.min(WORLD_END - vw, cam.x - vw / 2))
        const topY = cam.y - view * (portrait() ? 0.6 : 0.7) + jolt

        ctx.setTransform(s, 0, 0, s, 0, 0)
        const pan = left / WORLD_END
        cover(art.blackout, vw, view, pan)
        if (power > 0.004) {
            ctx.globalAlpha = Math.min(1, power)
            cover(art.lit, vw, view, pan)
            ctx.globalAlpha = 1
        }

        // Middle distance: one plate, mirrored tile by tile so the seams meet
        const mw = 1700
        const mh = (mw * 521) / 2000
        const my = view * 0.5 - topY * 0.12
        const off = left * 0.3
        for (let i = Math.floor(off / mw); i * mw - off < vw; i++) {
            ctx.save()
            ctx.translate(i * mw - off + (i % 2 ? mw : 0), my)
            ctx.scale(i % 2 ? -1 : 1, 1)
            ctx.drawImage(art.mid, 0, 0, mw + 1, mh)
            ctx.restore()
        }
        const base = ctx.createLinearGradient(0, my + mh * 0.45, 0, my + mh * 0.95)
        base.addColorStop(0, "rgba(6,11,18,0)")
        base.addColorStop(1, "rgb(6,11,18)")
        ctx.fillStyle = base
        ctx.fillRect(0, my + mh * 0.45, vw, view)
        const fog = ctx.createLinearGradient(0, view * 0.5, 0, view)
        fog.addColorStop(0, "rgba(10,18,32,0)")
        fog.addColorStop(1, `rgba(${20 + power * 60},${26 + power * 22},${40},0.6)`)
        ctx.fillStyle = fog
        ctx.fillRect(0, view * 0.5, vw, view * 0.5)

        ctx.translate(-left, -topY)
        const seen = (x: number, w: number, pad = 0) => x + w > left - pad && x < left + vw + pad

        for (const b of buildings) {
            if (!seen(b.x, b.w)) continue
            const h = b.w * FACADE_RATIO[b.art]
            ctx.drawImage(art[b.art], b.x, b.y, b.w, h)
            // Windows sit in the dark until the power comes back
            ctx.fillStyle = `rgba(5,8,16,${0.62 - power * 0.5})`
            ctx.fillRect(b.x, b.y, b.w, h)
            const deep = ctx.createLinearGradient(0, b.y + 120, 0, b.y + 480)
            deep.addColorStop(0, "rgba(4,6,12,0)")
            deep.addColorStop(1, "rgba(4,6,12,0.85)")
            ctx.fillStyle = deep
            ctx.fillRect(b.x, b.y + 120, b.w, h)
            ctx.fillStyle = "rgba(150,185,230,0.55)"
            ctx.fillRect(b.x, b.y, b.w, 2.5)
        }

        cinemas.forEach((c, i) => {
            if (seen(c.projectorX, SCREEN_W + 220, 600)) drawScreen(i)
        })

        doors.forEach((d, i) => {
            if (seen(d.x, 0, DOOR_W)) drawDoor(i)
        })

        for (const k of skills) {
            if (got.has(k.name) || !seen(k.x, 0, 80)) continue
            const bob = calm ? 0 : Math.sin(time * 2.2 + k.x) * 7
            const halo = ctx.createRadialGradient(k.x, k.y + bob, 6, k.x, k.y + bob, 72)
            halo.addColorStop(0, "rgba(255,170,90,0.45)")
            halo.addColorStop(1, "rgba(255,138,61,0)")
            ctx.fillStyle = halo
            ctx.fillRect(k.x - 72, k.y + bob - 72, 144, 144)
            ctx.save()
            ctx.translate(k.x, k.y + bob)
            if (!calm) ctx.rotate(time * 0.9)
            ctx.drawImage(art.reel, -27, -27, 54, 54)
            ctx.restore()
        }

        drawHero()

        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.font = `600 24px "JetBrains Mono", ui-monospace, monospace`
        for (const p of pops) {
            const a = Math.min(1, (1.6 - p.age) * 2)
            ctx.fillStyle = `rgba(7,8,12,${a * 0.75})`
            const tw = ctx.measureText(p.text).width + 28
            ctx.fillRect(p.x - tw / 2, p.y - 118 - p.age * 34 - 20, tw, 40)
            ctx.fillStyle = `rgba(255,178,112,${a})`
            ctx.fillText(p.text, p.x, p.y - 118 - p.age * 34 + 1)
        }

        // Rain, in screen space with a little drag from the camera
        ctx.setTransform(s, 0, 0, s, 0, 0)
        ctx.lineWidth = 1.3
        for (const r of rain) {
            const y = ((r.y + time * (0.9 + r.z)) % 1) * (view + 80) - 40
            const x = ((((r.x * vw * 1.3 - left * r.z * 0.9 - y * 0.12) % (vw + 40)) + vw + 40) % (vw + 40)) - 20
            ctx.strokeStyle = `rgba(170,200,240,${0.1 + r.z * 0.16})`
            ctx.beginPath()
            ctx.moveTo(x, y)
            ctx.lineTo(x - 4 * r.z, y + 34 * r.z)
            ctx.stroke()
        }
    }

    function resize() {
        const box = canvas.getBoundingClientRect()
        const dpr = Math.min(window.devicePixelRatio || 1, 2, 2400 / Math.max(box.width, box.height, 1))
        canvas.width = Math.max(1, Math.round(box.width * dpr))
        canvas.height = Math.max(1, Math.round(box.height * dpr))
        render()
    }

    const loop = (now: number) => {
        const dt = Math.min(0.1, (now - last) / 1000)
        last = now
        tick(dt)
        render()
        raf = requestAnimationFrame(loop)
    }

    resize()
    window.addEventListener("resize", resize)

    return {
        input,
        interact,
        player,
        /** Position to save: the last safe footing */
        get checkpoint() {
            return Math.round(player.grounded ? player.x : player.roof.x + 120)
        },
        play() {
            cancelAnimationFrame(raf)
            last = performance.now()
            raf = requestAnimationFrame(loop)
        },
        pause() {
            cancelAnimationFrame(raf)
            input.left = input.right = input.jump = false
        },
        destroy() {
            cancelAnimationFrame(raf)
            window.removeEventListener("resize", resize)
        },
    }
}

export type Game = ReturnType<typeof createGame>
