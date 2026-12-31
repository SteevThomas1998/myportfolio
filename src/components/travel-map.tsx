"use client"

import Image from "next/image"
import Link from "next/link"
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react"
import { useReducedMotion } from "framer-motion"
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Lock } from "lucide-react"
import { setProgress, getProgress, unlock, useProgress } from "@/lib/game/progress"
import { cn } from "@/lib/utils"
import { BASE, bend, routes, stages, towards, way } from "@/lib/world-map"

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
const open = stages.filter((s) => s.open)
const label = "font-pixel text-xs uppercase"

/**
 * The travel page's world map, as a game's level select. Steev flies between
 * the stages: the places he's been are open and stamp his passport, the ones
 * still to come are locked. On phones the map is larger than its window and
 * follows him about.
 */
export function TravelMap() {
    const calm = useReducedMotion()
    const frame = useRef<HTMLDivElement>(null)
    const world = useRef<HTMLDivElement>(null)
    const plane = useRef<HTMLDivElement>(null)
    const buttons = useRef<(HTMLButtonElement | null)[]>([])
    const raf = useRef(0)
    const here = useRef(BASE)
    const [current, setCurrent] = useState(BASE)
    const [flying, setFlying] = useState(false)
    const { stamps } = useProgress()
    const stage = stages[current]

    /** Slide the map so a point on it is in the middle of the window */
    const look = useCallback((x: number, y: number) => {
        const f = frame.current
        const w = world.current
        if (!f || !w) return
        const slide = (at: number, size: number, room: number) => Math.min(0, Math.max(room - size, room / 2 - at * size))
        w.style.transform = `translate3d(${slide(x, w.offsetWidth, f.clientWidth)}px, ${slide(y, w.offsetHeight, f.clientHeight)}px, 0)`
    }, [])

    useEffect(() => {
        const centre = () => look(stages[here.current].x, stages[here.current].y)
        centre()
        const resized = new ResizeObserver(centre)
        if (frame.current) resized.observe(frame.current)
        return () => {
            resized.disconnect()
            cancelAnimationFrame(raf.current)
        }
    }, [look])

    const stamp = (...at: number[]) => {
        const had = getProgress().stamps
        const fresh = at.map((i) => stages[i]).filter((s) => s.open && !had.includes(s.loc.name)).map((s) => s.loc.name)
        if (!fresh.length) return
        const all = [...had, ...fresh]
        setProgress({ stamps: all })
        if (open.every((s) => all.includes(s.loc.name))) unlock("frequent-flyer")
    }

    const land = (i: number, focus: boolean) => {
        here.current = i
        setCurrent(i)
        setFlying(false)
        look(stages[i].x, stages[i].y)
        if (focus) buttons.current[i]?.focus({ preventScroll: true })
    }

    const go = (to: number, focus = false) => {
        if (flying) return
        // Setting off stamps the place he's leaving, too
        stamp(here.current)
        if (to === here.current) return
        const legs = way(here.current, to)
        if (calm) {
            stamp(...legs)
            return land(to, focus)
        }
        setFlying(true)
        let from = here.current
        let leg = 0
        let began = 0
        const tick = (now: number) => {
            began ||= now
            const next = legs[leg]
            const { x1, y1, x2, y2, d, cx, cy } = bend(stages[from], stages[next])
            const t = Math.min(1, (now - began) / (450 + d * 1.5))
            const e = t * t * (3 - 2 * t)
            const u = 1 - e
            const x = u * u * x1 + 2 * u * e * cx + e * e * x2
            const y = u * u * y1 + 2 * u * e * cy + e * e * y2
            const dx = u * (cx - x1) + e * (x2 - cx)
            const dy = u * (cy - y1) + e * (y2 - cy)
            if (plane.current) {
                const back = dx < 0
                const tilt = (Math.atan2(dy, Math.abs(dx)) * 180) / Math.PI
                const lift = Math.sin(e * Math.PI)
                plane.current.style.left = `${x / 16}%`
                plane.current.style.top = `${y / 9}%`
                plane.current.style.transform = `translate(-50%, -50%) translateY(${-14 * lift}px) scale(${(back ? -1 : 1) * (0.75 + lift * 0.35)}, ${0.75 + lift * 0.35}) rotate(${Math.max(-50, Math.min(60, tilt + 12))}deg)`
            }
            look(x / 1600, y / 900)
            if (t === 1) {
                stamp(next)
                from = next
                began = now
                if (++leg === legs.length) return land(to, focus)
            }
            raf.current = requestAnimationFrame(tick)
        }
        raf.current = requestAnimationFrame(tick)
    }

    const onKey = (e: KeyboardEvent) => {
        const arrow = ARROWS[e.key]
        if (!arrow || e.metaKey || e.ctrlKey || e.altKey) return
        e.preventDefault()
        const next = towards(here.current, ...arrow)
        if (next !== null) go(next, true)
    }

    const stamped = open.filter((s) => stamps.includes(s.loc.name)).length

    return (
        <section aria-label="World map" className="pixel reel-night relative m-[3px] bg-reel-ink text-reel-bone lg:max-w-[max(56rem,calc((100svh-10.5rem)*16/9))]" onKeyDown={onKey}>
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b-[3px] border-[rgb(var(--reel-line))] px-4 py-3">
                <h2 className="font-display text-2xl leading-none">World map</h2>
                <p className={cn(label, "flex items-center gap-3")}>
                    <span className="flex gap-1.5" aria-hidden>
                        {open.map((s, i) => <span key={s.n} className={cn("h-3 w-3 border-2", i < stamped ? "border-reel-sodium bg-reel-sodium" : "border-reel-bone/60")} />)}
                    </span>
                    Stamps {stamped}/{open.length}
                </p>
            </div>

            <div ref={frame} className="relative aspect-[4/5] overflow-hidden bg-[#153a50] sm:aspect-[4/3] md:aspect-video">
                <div ref={world} className="absolute left-0 top-0 aspect-video h-full will-change-transform md:w-full">
                    <Image src="/cinema/travel/overworld.webp" alt="" fill sizes="(min-width: 768px) 90vw, 230vw" className="select-none object-cover" draggable={false} />

                    <svg viewBox="0 0 1600 900" className="absolute inset-0 h-full w-full" aria-hidden>
                        {routes.map(([a, b]) => {
                            const { x1, y1, x2, y2, cx, cy } = bend(stages[a], stages[b])
                            const clear = stages[a].open && stages[b].open
                            const d = `M${x1},${y1} Q${cx},${cy} ${x2},${y2}`
                            return (
                                <g key={`${a}-${b}`} fill="none" strokeDasharray="7 11">
                                    <path d={d} stroke="#07080c" strokeWidth={12} opacity={0.75} />
                                    <path d={d} stroke={clear ? "#ffb070" : "#cfc7ba"} strokeWidth={6} opacity={clear ? 1 : 0.7} />
                                </g>
                            )
                        })}
                    </svg>

                    <ol>
                        {stages.map((s, i) => {
                            const active = i === current && !flying
                            return (
                                <li key={s.n} className={cn("absolute", active && "z-10")} style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%` }}>
                                    <button
                                        ref={(el) => { buttons.current[i] = el }}
                                        type="button"
                                        onClick={() => go(i)}
                                        aria-current={i === current || undefined}
                                        aria-label={`Stage ${s.n}: ${s.loc.place}, ${s.loc.name}${s.open ? stamps.includes(s.loc.name) ? ", stamped" : "" : ", locked"}`}
                                        className="world-stage group"
                                        style={{ "--shift": s.shift } as React.CSSProperties}
                                    >
                                        <span
                                            aria-hidden
                                            className={cn("world-landmark", !s.open && "world-locked", active && "world-active")}
                                            style={{ backgroundPosition: `${(s.art / 7) * 100}% 0` }}
                                        />
                                        <span aria-hidden className={cn("world-node", s.open ? "bg-reel-sodium text-reel-ink" : "bg-[#4b4c52] text-reel-bone")}>
                                            {s.open ? s.n : <Lock className="h-3 w-3" strokeWidth={3} />}
                                        </span>
                                        <span aria-hidden className={cn("world-name", i === current ? "text-reel-sodium" : "text-reel-bone")}>{s.loc.pins[0].label}</span>
                                    </button>
                                    {active && <span aria-hidden className="world-steev" />}
                                </li>
                            )
                        })}
                    </ol>

                    <div ref={plane} aria-hidden className={cn("world-plane", !flying && "invisible")} />
                </div>

                <p className={cn(label, "pixel absolute right-4 top-4 hidden items-center gap-2 bg-reel-ink/85 px-3 py-2 [@media(pointer:fine)]:flex")}>
                    <ArrowLeft className="h-4 w-4" aria-hidden /><ArrowUp className="h-4 w-4" aria-hidden /><ArrowDown className="h-4 w-4" aria-hidden /><ArrowRight className="h-4 w-4" aria-hidden />
                    or click a stage
                </p>
            </div>

            {/* The stage he's at */}
            <div aria-live="polite" className="world-card grid gap-x-10 gap-y-4 border-t-[3px] border-[rgb(var(--reel-line))] p-4 sm:p-6 md:max-lg:grid-cols-[1fr_auto] md:items-center lg:absolute lg:bottom-5 lg:left-5 lg:w-[25rem] lg:border-0 lg:bg-reel-ink/90 lg:p-5">
                <div>
                    <p className={cn(label, stage.open ? "text-reel-sodium" : "text-reel-bone/75")}>
                        Stage {stage.n} · {stage.open ? stage.loc.tag === "Visited" ? "Cleared" : stage.loc.tag : "Locked"}
                    </p>
                    <p className="mt-2 font-display text-3xl leading-none sm:text-4xl lg:text-3xl">{stage.loc.name}</p>
                    <p className="mt-2 max-w-2xl text-lg leading-snug lg:text-base text-reel-bone/85">
                        <span className="font-semibold text-reel-bone">{stage.loc.place}.</span> {stage.loc.description}
                    </p>
                    {stage.play && (
                        <Link href={stage.play} className="pixel-btn pixel-go ml-[3px] mt-4 inline-flex min-h-11 items-center px-5 pb-1 font-pixel text-[13px] uppercase">Play this world</Link>
                    )}
                </div>
                {stage.open ? (
                    stamps.includes(stage.loc.name) && (
                        <p key={stage.n} className="world-stamp justify-self-start font-pixel uppercase md:max-lg:justify-self-end lg:absolute lg:-top-9 lg:right-4 lg:bg-reel-ink">
                            <span className="block font-display text-xl normal-case leading-none">{stage.loc.pins[0].label}</span>
                            Passport stamped
                        </p>
                    )
                ) : (
                    <p className={cn(label, "flex items-center gap-2 text-reel-bone/85")}><Lock className="h-4 w-4" aria-hidden /> Not visited yet</p>
                )}
            </div>
        </section>
    )
}
