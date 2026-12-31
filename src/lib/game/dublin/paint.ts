import type { Kit, Pack, Seen } from "../pack"
import { BAR } from "../physics"
import { CRUMBLES, fallen, type Platform } from "../world"
import { EYE } from "./chase"
import { DECKS, switchAt } from "./level"

type Name = "lamp" | "terminal" | "bus" | "girder" | "lever" | "crate" | "barge" | "slates" | "gull"
/** Where each picture is in dublin/props.webp */
export const SHEET: Record<Name, readonly [number, number, number, number]> = {
    lamp: [0, 0, 130, 451], terminal: [138, 0, 300, 396], bus: [446, 0, 560, 335], girder: [0, 459, 360, 315], lever: [368, 459, 200, 265],
    crate: [576, 459, 170, 180], barge: [0, 782, 620, 170], slates: [628, 782, 420, 170], gull: [1056, 782, 150, 138],
}
const BEAST = { w: 650, h: (650 * 646) / 900, front: 0.93 }
const CRATE = 62

export const paint: Pack["paint"] = ({ ctx, world, player, fight, calm, art, sign, pixel, now, shaded, prop, glow, bubble, terminals }: Kit) => {
    const tall = (name: Name, w: number) => (w * SHEET[name][3]) / SHEET[name][2]
    const live = switchAt(world)
    /** When the switch was thrown, so the lever can come down */
    let thrown: number | null = null

    function quay(p: Platform) {
        const block = shaded("block", 0.55)
        // The parapet, then straight to the street doors, since the river hides anything lower
        const across = 1200
        const h = (across * 968) / 2000
        ctx.save()
        ctx.beginPath()
        ctx.rect(p.x, p.y - 20, p.w, h + 20)
        ctx.clip()
        ctx.fillStyle = "#17110f"
        ctx.fillRect(p.x, p.y + 6, p.w, h)
        for (let i = 0; block && i * across < p.w; i++) {
            ctx.save()
            ctx.translate(p.x + i * across + (i % 2 ? across : 0), p.y - h * DECKS.block.top)
            ctx.scale(i % 2 ? -1 : 1, 1)
            const { width, height } = block
            ctx.drawImage(block, 0, 0, width, height * 0.066, 0, 0, across + 1, h * 0.066 + 1)
            ctx.drawImage(block, 0, height * 0.46, width, height * 0.54, 0, h * 0.066, across + 1, h * 0.54)
            ctx.restore()
        }
        ctx.restore()
        ctx.fillStyle = `rgba(${now().edge},0.5)`
        ctx.fillRect(p.x, p.y, p.w, 2.5)
    }

    function platform(p: Platform) {
        if (p.art === "block") return quay(p)
        const name = p.art as "bus" | "barge" | "girder" | "slates"
        const { top, side } = DECKS[name]
        const w = p.w / (1 - side * 2)
        const h = tall(name, w)
        const x = p.x - w * side
        const y = p.y - h * top
        const { time, sun } = now()
        if (name === "bus") {
            // A low road over the river, as long as the bus's run
            const reach = (p.drift?.x ?? 0) + 70
            const left = p.homeX - reach
            const road = p.w + reach * 2
            ctx.fillStyle = "#15171b"
            ctx.fillRect(left, y + h - 5, road, 13)
            for (let at = 40; at < road - 20; at += 150) ctx.fillRect(left + at, y + h, 20, 200)
            ctx.fillStyle = `rgba(${now().edge},0.4)`
            ctx.fillRect(left, y + h - 5, road, 2)
            ctx.save()
            // The bus was painted facing left, so it turns round to head right
            ctx.translate(p.vx > 0 ? x + w : x, 0)
            ctx.scale(p.vx > 0 ? -1 : 1, 1)
            prop("bus", 0, y + (calm ? 0 : Math.sin(time * 21) * 0.8), w)
            glow(w * 0.02, y + h * 0.72, 90, "255,214,150", 0.2 + (1 - sun) * 0.4)
            ctx.restore()
            return
        }
        if (name === "girder") {
            // Its chains run up out of sight to a crane
            const [sx, sy] = SHEET.girder
            const sheet = shaded("props", 0.45)
            const link = h * 0.6
            for (let i = 1; sheet && i < 7; i++) ctx.drawImage(sheet, sx, sy, 360, 188, x, y - i * link, w, link + 1)
            prop("girder", x, y, w)
            return
        }
        if (name === "barge") {
            prop("barge", x, y, w)
            glow(x + w * 0.25, y + h * 0.1, 80, "255,190,100", 0.2 + (1 - sun) * 0.35)
            return
        }
        const t = p.crumble ?? 0
        const post = ctx.createLinearGradient(0, p.y, 0, p.y + 420)
        post.addColorStop(0, "#2a2320")
        post.addColorStop(1, "rgba(18,18,22,0.4)")
        ctx.fillStyle = post
        for (const share of [0.13, 0.87]) ctx.fillRect(x + w * share - 6, y + h * 0.9, 12, 420)
        ctx.save()
        if (fallen(p)) {
            const since = t - CRUMBLES
            const back = Math.max(0, (t - 3) / 0.6)
            ctx.globalAlpha = back > 0 ? back : Math.max(0, 1 - since * 1.4)
            if (!back) ctx.translate(0, since * since * 900)
        } else if (t && !calm) ctx.translate(Math.sin(time * 70) * 3, Math.sin(time * 53) * 2)
        prop("slates", x, y, w)
        ctx.restore()
    }

    /** A striped bar on chains from a gantry, with just room to slide under */
    function bar({ x, y }: { x: number; y: number }) {
        const top = y - BAR.top
        ctx.fillStyle = "#1b1d22"
        for (const at of [-62, 48]) ctx.fillRect(x + at, top, 14, BAR.top)
        ctx.fillRect(x - 76, top - 14, 152, 18)
        ctx.fillStyle = "#23262d"
        ctx.fillRect(x - 48, top, 96, BAR.top - BAR.gap - 40)
        const low = y - BAR.gap - 40
        ctx.save()
        ctx.beginPath()
        ctx.rect(x - 58, low, 116, 40)
        ctx.clip()
        ctx.fillStyle = "#ffb347"
        ctx.fillRect(x - 58, low, 116, 40)
        ctx.fillStyle = "#14110f"
        for (let i = -2; i < 6; i++) {
            ctx.beginPath()
            ctx.moveTo(x - 58 + i * 30, low + 40)
            ctx.lineTo(x - 43 + i * 30, low + 40)
            ctx.lineTo(x - 13 + i * 30, low)
            ctx.lineTo(x - 28 + i * 30, low)
            ctx.fill()
        }
        ctx.restore()
        ctx.fillStyle = "#efe7da"
        ctx.font = `17px ${pixel}`
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.fillText("SLIDE", x, low - 24)
        ctx.fillText("↓", x, low - 50)
        glow(x, low + 20, 110, "255,180,70", 0.25)
    }

    function crate(name: string, x: number, y: number, tilt = 0) {
        ctx.save()
        ctx.translate(x, y - CRATE / 2)
        ctx.rotate(tilt)
        prop("crate", -CRATE / 2, -CRATE / 2, CRATE)
        ctx.font = `11px ${pixel}`
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        const w = ctx.measureText(name.toUpperCase()).width + 10
        ctx.fillStyle = "rgba(7,8,12,0.85)"
        ctx.fillRect(-w / 2, -8, w, 17)
        ctx.fillStyle = "#ffb347"
        ctx.fillText(name.toUpperCase(), 0, 1)
        ctx.restore()
    }

    function scene(seen: Seen) {
        const { time, sun } = now()
        for (const p of world.platforms) if (seen(p.x, p.w, 260)) platform(p)
        for (const p of world.platforms) {
            if (p.art !== "block") continue
            for (let at = 90; at < p.w; at += 700) {
                if (!seen(p.x + at, 0, 200)) continue
                prop("lamp", p.x + at - 38, p.y - tall("lamp", 76) + 3, 76)
                glow(p.x + at, p.y - tall("lamp", 76) * 0.84, 130, "255,190,100", 0.18 + (1 - sun) * 0.42)
            }
        }
        for (const b of world.bars ?? []) if (seen(b.x, 0, 200)) bar(b)
        terminals(seen)
        // Boxes still out on the river ride whatever they were left on
        for (const c of world.crates ?? []) {
            if (c.state !== "waiting" || !seen(c.x, 0, 300)) continue
            glow(c.x, c.y - 34, 90, "255,190,100", calm ? 0.4 : 0.35 + Math.sin(time * 4) * 0.15)
            crate(c.name, c.x, c.y)
        }
        const shop = world.goals.find((g) => g.crates)
        const here = (world.crates ?? []).filter((c) => c.state === "delivered")
        if (shop && seen(shop.x, 0, 500)) here.forEach((c, i) => crate(c.name, shop.x - 170 + (i === 2 ? 32 : i * 66), shop.y + 2 - (i === 2 ? CRATE : 0)))
        if (seen(live.x, 0, 300)) {
            if (thrown === null && player.x >= live.x) thrown = time
            const down = thrown === null ? 0 : Math.min(1, (time - thrown) * 3)
            const w = 130
            ctx.save()
            ctx.translate(live.x, live.y)
            if (down) ctx.scale(1 - 2 * down || 0.01, 1)
            prop("lever", -w / 2, -tall("lever", w) + 3, w)
            ctx.restore()
            glow(live.x, live.y - 60, 170, down ? "120,255,150" : "255,190,90", 0.4 + (calm ? 0 : Math.sin(time * 5) * 0.12))
            ctx.font = `28px ${sign}`
            ctx.textAlign = "center"
            ctx.textBaseline = "middle"
            const label = down ? "NEW SHOP: LIVE" : "GO LIVE"
            const wide = ctx.measureText(label).width + 36
            ctx.fillStyle = "rgba(7,8,12,0.85)"
            ctx.fillRect(live.x - wide / 2, live.y - 268, wide, 50)
            ctx.fillStyle = down ? "#9dffb0" : "#ffb347"
            ctx.fillText(label, live.x, live.y - 241)
        }
        for (const g of world.cats) {
            if (!seen(g.x, 0, 400)) continue
            ctx.save()
            ctx.translate(g.x, g.y)
            ctx.scale(player.x < g.x ? 1 : -1, 1)
            prop("gull", -34, -61 + (calm ? 0 : Math.abs(Math.sin(time * 1.4 + g.x)) * 2), 68)
            ctx.restore()
            if (Math.abs(player.x - g.x) < 230 && Math.abs(player.y - g.y) < 230) bubble(g.says, g.x, g.y - 200)
        }
    }

    function boss() {
        const { chase } = fight
        if (!chase?.awake) return
        const beast = art.beast
        const { time } = now()
        const { bug } = chase
        const ground = bug.roofY + 26
        const reeling = chase.stunned > 0
        const stride = calm || reeling ? 0 : Math.abs(Math.sin(time * 7))
        const left = chase.x - BEAST.w * BEAST.front
        // Dust and dark behind it, where the old shop used to be
        const dark = ctx.createLinearGradient(left - 500, 0, left + BEAST.w * 0.55, 0)
        dark.addColorStop(0, "rgba(6,6,10,0.96)")
        dark.addColorStop(0.6, "rgba(10,8,12,0.75)")
        dark.addColorStop(1, "rgba(10,8,12,0)")
        ctx.fillStyle = dark
        ctx.fillRect(left - 1400, ground - 900, BEAST.w * 0.55 + 1400, 1300)
        if (!beast) return
        ctx.save()
        ctx.translate(left + BEAST.w * 0.4, ground)
        ctx.rotate((reeling ? -0.12 : -0.02) + stride * 0.035)
        ctx.translate((bug.hurt > 0 && !calm ? Math.sin(time * 60) * 7 : 0) - BEAST.w * 0.4, -stride * 16)
        ctx.drawImage(beast, 0, -BEAST.h - 40, BEAST.w, BEAST.h + 40)
        ctx.restore()
        glow(chase.x - EYE.back, bug.y + 26 - stride * 16, reeling ? 60 : 105, reeling ? "255,210,140" : "255,70,40", 0.9)
        if (chase.aim) glow(chase.x - 10, player.roof.y - (chase.aim === "low" ? 45 : 108), 110, "255,70,60", 0.95)
        // How much of the shop is over
        const x = player.x + 60
        const y = player.roof.y - 430
        const label = reeling ? "Knocked back" : world.boss.name
        ctx.font = `24px ${sign}`
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        const wide = Math.max(330, ctx.measureText(label).width + 40)
        ctx.fillStyle = "rgba(7,8,12,0.84)"
        ctx.fillRect(x - wide / 2, y - 26, wide, 84)
        ctx.fillStyle = "#ffd9d2"
        ctx.fillText(label, x, y - 6)
        ctx.font = `16px ${pixel}`
        ctx.fillStyle = "#ffb347"
        ctx.fillText(`MIGRATED ${Math.round(chase.along * 100)}%`, x, y + 20)
        ctx.fillStyle = "rgba(255,255,255,0.18)"
        ctx.fillRect(x - 150, y + 36, 300, 9)
        ctx.fillStyle = "#ff8a3d"
        ctx.fillRect(x - 150, y + 36, 300 * chase.along, 9)
    }

    function front() {
        // What he's carrying, stacked over his head
        const carried = (world.crates ?? []).filter((c) => c.state === "carried")
        const head = player.y - (player.slide > 0 || player.ducking ? 78 : 164)
        const sway = calm ? 0 : Math.sin(now().time * 5) * 0.03 - player.vx / 9000
        carried.forEach((c, i) => crate(c.name, player.x + sway * i * 60, head - i * (CRATE - 4), sway * (i + 1)))
    }

    return { scene, boss, front }
}
