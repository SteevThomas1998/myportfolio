"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react"
import * as Dialog from "@radix-ui/react-dialog"
import { useReducedMotion } from "framer-motion"
import { ArrowLeft, ArrowRight, ArrowUp, Pause, Volume2, VolumeX, X } from "lucide-react"
import { createGame, loadArt, type Game, type GameEvent, type Spot } from "@/lib/game/engine"
import { cinemas, doors, skills } from "@/lib/game/level"
import { createSound, type Sound } from "@/lib/game/sound"
import { getProgress, setProgress, unlock, useProgress } from "@/lib/game/progress"
import { cn } from "@/lib/utils"

type Phase = "title" | "playing" | "paused" | "finale"
type Control = "left" | "right" | "jump"

const KEYS: Record<string, Control> = {
    ArrowLeft: "left", KeyA: "left",
    ArrowRight: "right", KeyD: "right",
    ArrowUp: "jump", KeyW: "jump", Space: "jump",
}

const mono = "font-mono text-[11px] uppercase tracking-[0.25em]"

function MenuButton({ children, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
    return (
        <button
            type="button"
            {...props}
            className={cn(
                mono,
                "group flex min-h-11 items-center gap-3 text-left text-reel-bone/75 outline-none hover:text-reel-sodium focus-visible:text-reel-sodium disabled:text-reel-bone/40",
                className
            )}
        >
            <span aria-hidden className="text-reel-sodium opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 group-disabled:opacity-0">▸</span>
            {children}
        </button>
    )
}

const menuLink =
    `${mono} inline-flex min-h-11 items-center border border-reel-bone/25 px-5 text-reel-bone outline-none hover:border-reel-sodium hover:text-reel-sodium focus-visible:border-reel-sodium focus-visible:text-reel-sodium`

function Key({ children }: { children: ReactNode }) {
    return <kbd className="inline-flex h-7 min-w-7 items-center justify-center border border-reel-bone/30 px-2 font-mono text-xs text-reel-bone">{children}</kbd>
}

/**
 * The Projectionist: a playable scene. Run the rooftops in a power cut and
 * switch on four rooftop cinemas, each showing one of the home page reels.
 * Rooftop doors lead to the site's pages. Fills the screen as a dialog;
 * `onClose` hands back to the page. With `startAt` it skips the title screen.
 */
export function Projectionist({ onClose, startAt }: { onClose: () => void; startAt?: number }) {
    const router = useRouter()
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const game = useRef<Game | null>(null)
    const art = useRef<Awaited<ReturnType<typeof loadArt>> | null>(null)
    const sound = useRef<Sound | null>(null)
    // Gamepad buttons on the last poll, kept across phases so one press of
    // Start doesn't pause and then resume again
    const padBefore = useRef<boolean[]>([])
    const held = useRef({ keys: new Set<Control>(), touch: new Set<Control>(), pad: new Set<Control>() })
    const [phase, setPhase] = useState<Phase>("title")
    const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
    const [near, setNear] = useState<Spot | null>(null)
    const [leaving, setLeaving] = useState<string | null>(null)
    const [slate, setSlate] = useState(0)
    const progress = useProgress()
    const calm = !!useReducedMotion()
    const started = progress.lit.length > 0 || progress.skills.length > 0

    const load = useCallback(() => {
        setStatus("loading")
        loadArt().then(
            (loaded) => {
                art.current = loaded
                setStatus("ready")
            },
            () => setStatus("error")
        )
    }, [])

    useEffect(() => {
        sound.current = createSound()
        load()
        return () => {
            if (game.current) setProgress({ x: game.current.checkpoint })
            game.current?.destroy()
            game.current = null
            sound.current?.destroy()
        }
    }, [load])

    const sync = useCallback(() => {
        if (!game.current) return
        const { keys, touch, pad } = held.current
        for (const c of ["left", "right", "jump"] as const) game.current.input[c] = keys.has(c) || touch.has(c) || pad.has(c)
    }, [])

    const onEvent = useCallback((e: GameEvent) => {
        const s = sound.current
        const saved = getProgress()
        if (e.type === "jump") s?.jump()
        else if (e.type === "land") s?.land()
        else if (e.type === "near") setNear(e.at)
        else if (e.type === "door") {
            s?.door()
            game.current?.pause()
            setLeaving(doors[e.index].href)
        }
        else if (e.type === "fall") {
            s?.fall()
            setProgress({ takes: saved.takes + 1 })
            setSlate((n) => n + 1)
        } else if (e.type === "skill") {
            s?.skill()
            const found = [...saved.skills, e.name]
            setProgress({ skills: found })
            if (found.length === skills.length) unlock("full-stack")
        } else if (e.type === "lit") {
            s?.light()
            const lit = [...saved.lit, cinemas[e.index].reel.slug]
            setProgress({ lit, x: game.current?.checkpoint ?? null })
            unlock("now-showing")
            if (lit.length === cinemas.length) {
                unlock("full-house")
                if (saved.takes === 1) unlock("one-take")
            }
        } else if (e.type === "finale") {
            game.current?.pause()
            setPhase("finale")
        }
    }, [])

    const resume = useCallback(() => {
        held.current.keys.clear()
        held.current.touch.clear()
        sound.current?.play(getProgress().sound)
        game.current?.play()
        setPhase("playing")
    }, [])

    const start = useCallback((fresh: boolean, from?: number) => {
        if (!art.current || !canvasRef.current) return
        if (fresh) setProgress({ lit: [], skills: [], takes: 1, x: null })
        const { lit, skills: found, x } = getProgress()
        setLeaving(null)
        game.current?.destroy()
        setNear(null)
        game.current = createGame({ canvas: canvasRef.current, art: art.current, lit, skills: found, x: from ?? x, calm, onEvent })
        unlock("opening-night")
        resume()
    }, [calm, onEvent, resume])

    // Coming up through a door from one of the pages
    const arrived = useRef(false)
    useEffect(() => {
        if (startAt === undefined || status !== "ready" || arrived.current) return
        arrived.current = true
        start(false, startAt)
    }, [startAt, status, start])

    // Through a door: fade out, then on to the page
    useEffect(() => {
        if (!leaving) return
        router.prefetch(leaving)
        const t = setTimeout(() => {
            router.push(leaving)
            onClose()
        }, calm ? 0 : 450)
        return () => clearTimeout(t)
    }, [leaving, router, onClose, calm])

    const pause = useCallback(() => {
        game.current?.pause()
        sound.current?.pause()
        setPhase((p) => (p === "playing" ? "paused" : p))
    }, [])

    const toggleSound = () => {
        const next = !getProgress().sound
        setProgress({ sound: next })
        if (phase === "playing") sound.current?.play(next)
    }

    // Keyboard
    useEffect(() => {
        if (phase !== "playing") return
        const down = (e: KeyboardEvent) => {
            if (e.metaKey || e.ctrlKey || e.altKey) return
            sound.current?.wake()
            // Space and Enter still press whatever button or link has focus
            const onControl = (e.target as HTMLElement).closest?.("a, button")
            const control = KEYS[e.code]
            if (control && !(onControl && e.code === "Space")) {
                e.preventDefault()
                held.current.keys.add(control)
                sync()
            } else if (e.code === "KeyE" && !e.repeat) game.current?.interact()
            else if (e.code === "KeyP" && !e.repeat) pause()
        }
        const up = (e: KeyboardEvent) => {
            const control = KEYS[e.code]
            if (!control) return
            held.current.keys.delete(control)
            sync()
        }
        window.addEventListener("keydown", down)
        window.addEventListener("keyup", up)
        const onHide = () => document.hidden && pause()
        window.addEventListener("blur", pause)
        document.addEventListener("visibilitychange", onHide)
        return () => {
            window.removeEventListener("keydown", down)
            window.removeEventListener("keyup", up)
            window.removeEventListener("blur", pause)
            document.removeEventListener("visibilitychange", onHide)
        }
    }, [phase, pause, sync])

    // Gamepad: stick or d-pad to run, A to jump, X or B to switch on, Start to pause
    useEffect(() => {
        if (!navigator.getGamepads) return
        let raf = 0
        const poll = () => {
            raf = requestAnimationFrame(poll)
            const pad = navigator.getGamepads().find((p) => p?.connected)
            if (!pad) return
            const on = pad.buttons.map((b) => b.pressed)
            const before = padBefore.current
            padBefore.current = on
            const pressed = (i: number) => on[i] && !before[i]
            if (phase === "playing") {
                const x = pad.axes[0] ?? 0
                const set = (c: Control, v: boolean) => (v ? held.current.pad.add(c) : held.current.pad.delete(c))
                set("left", x < -0.35 || on[14])
                set("right", x > 0.35 || on[15])
                set("jump", on[0])
                sync()
                if (pressed(2) || pressed(1)) game.current?.interact()
                if (pressed(9)) pause()
            } else if (pressed(0) || pressed(9)) {
                if (phase === "title" && status === "ready") start(false)
                else if (phase === "paused" || phase === "finale") resume()
            }
        }
        raf = requestAnimationFrame(poll)
        return () => cancelAnimationFrame(raf)
    }, [phase, status, start, resume, pause, sync])

    const touch = (control: Control) => {
        const set = (on: boolean) => (e: PointerEvent) => {
            e.preventDefault()
            if (on) held.current.touch.add(control)
            else held.current.touch.delete(control)
            sync()
        }
        return {
            onPointerDown: set(true), onPointerUp: set(false), onPointerCancel: set(false), onPointerLeave: set(false),
            onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
        }
    }

    const reel = near?.kind === "cinema" ? cinemas[near.index].reel : null
    const door = near?.kind === "door" ? doors[near.index] : null
    const nearLit = !!reel && progress.lit.includes(reel.slug)
    const pad = "pointer-events-auto flex h-16 w-16 touch-none select-none items-center justify-center border border-reel-bone/30 bg-reel-ink/60 text-reel-bone active:border-reel-sodium active:text-reel-sodium"
    const chip = "flex h-11 w-11 items-center justify-center text-reel-bone/75 hover:text-reel-sodium"

    return (
        <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
            <Dialog.Portal>
                <Dialog.Content
                    aria-describedby={undefined}
                    onPointerDown={() => sound.current?.wake()}
                    onEscapeKeyDown={(e) => {
                        if (phase === "title" || phase === "finale") return
                        e.preventDefault()
                        if (phase === "playing") pause()
                        else resume()
                    }}
                    className="game-screen reel-night fixed inset-0 z-[100] overflow-hidden bg-reel-ink text-reel-bone outline-none"
                >
                    <Dialog.Title className="sr-only">The Projectionist, a playable scene</Dialog.Title>
                    <canvas ref={canvasRef} className={cn("absolute inset-0 h-full w-full", phase === "title" && "invisible")} />

                    {/* HUD */}
                    {phase === "playing" && (
                        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 bg-gradient-to-b from-reel-ink/80 to-transparent p-4 pb-12 sm:px-8">
                            <div className={cn(mono, "flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 tracking-[0.18em]")}>
                                <span className="text-reel-sodium">Take {String(progress.takes).padStart(2, "0")}</span>
                                <span className="flex items-center gap-1.5" role="img" aria-label={`${progress.lit.length} of ${cinemas.length} screens lit`}>
                                    {cinemas.map((c) => (
                                        <span
                                            key={c.reel.slug}
                                            className={cn("h-3.5 w-6 border", progress.lit.includes(c.reel.slug) ? "border-reel-sodium bg-reel-sodium shadow-[0_0_14px_rgb(var(--reel-sodium)/0.8)]" : "border-reel-bone/50")}
                                        />
                                    ))}
                                </span>
                                <span>Skills {progress.skills.length}/{skills.length}</span>
                            </div>
                            <div className="pointer-events-auto flex">
                                <button type="button" onClick={toggleSound} className={chip} aria-label={progress.sound ? "Mute" : "Unmute"}>
                                    {progress.sound ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
                                </button>
                                <button type="button" onClick={pause} className={chip} aria-label="Pause">
                                    <Pause className="h-5 w-5" />
                                </button>
                            </div>
                        </div>
                    )}

                    {/* At a projector: switch it on, then read about what's showing */}
                    {phase === "playing" && (reel || door) && !leaving && (
                        <div className="absolute inset-x-4 bottom-28 mx-auto max-w-2xl [@media(max-height:480px)]:!bottom-5 [@media(max-height:480px)]:!max-w-[22rem] [@media(pointer:fine)]:bottom-6" aria-live="polite">
                            {reel && nearLit ? (
                                <div className="flex flex-col gap-3 border border-reel-bone/20 bg-reel-ink/85 p-4 duration-500 animate-in fade-in slide-in-from-bottom-3 sm:flex-row sm:items-end sm:justify-between sm:gap-8 sm:p-5 [@media(max-height:480px)]:!items-center [@media(max-height:480px)]:!p-3">
                                    <div>
                                        <p className="font-display text-2xl leading-none sm:text-3xl">{reel.title}</p>
                                        <p className="mt-2 font-serif text-sm leading-snug text-reel-bone/80 sm:text-base [@media(max-height:480px)]:hidden">{reel.logline}</p>
                                        <p className="mt-2 hidden font-mono text-xs text-reel-bone/60 sm:block [@media(max-height:480px)]:!hidden">{reel.stack.join(", ")}</p>
                                    </div>
                                    <Link href={`/projects/${reel.slug}`} onClick={onClose} className={cn(menuLink, "shrink-0 justify-center border-reel-sodium/60 text-reel-sodium")}>
                                        Open project
                                    </Link>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    // Keep keyboard focus on the game so Space still jumps
                                    onPointerDown={(e) => {
                                        e.preventDefault()
                                        game.current?.interact()
                                    }}
                                    onClick={() => game.current?.interact()}
                                    className={cn(mono, "mx-auto flex min-h-12 items-center gap-3 border border-reel-sodium bg-reel-ink/85 px-5 text-reel-bone hover:text-reel-sodium")}
                                >
                                    <span className="hidden [@media(pointer:fine)]:inline"><Key>E</Key></span>
                                    {door ? `Go in to ${door.label}` : "Switch on the projector"}
                                </button>
                            )}
                        </div>
                    )}

                    {/* Clapperboard flash after a fall */}
                    {phase === "playing" && slate > 0 && (
                        <p key={slate} aria-hidden className="game-slate pointer-events-none absolute inset-x-0 top-[26%] text-center font-display text-6xl italic sm:text-8xl">
                            Cut! <span className="text-reel-sodium">Take {progress.takes}</span>
                        </p>
                    )}

                    {/* Touch controls */}
                    {phase === "playing" && (
                        <div className="pointer-events-none absolute inset-x-4 bottom-6 hidden justify-between [@media(pointer:coarse)]:flex">
                            <div className="flex gap-3">
                                <button type="button" aria-label="Run left" className={pad} {...touch("left")}><ArrowLeft /></button>
                                <button type="button" aria-label="Run right" className={pad} {...touch("right")}><ArrowRight /></button>
                            </div>
                            <button type="button" aria-label="Jump" className={cn(pad, "w-24 border-reel-sodium/60")} {...touch("jump")}><ArrowUp /></button>
                        </div>
                    )}

                    {/* Title screen */}
                    {phase === "title" && startAt === undefined && (
                        <div className="absolute inset-0 overflow-y-auto bg-cover bg-[position:78%_center] sm:bg-center" style={{ backgroundImage: "url(/cinema/game/keyart.webp)" }}>
                            <div className="flex min-h-full flex-col justify-between bg-gradient-to-r from-reel-ink/90 via-reel-ink/50 to-transparent p-6 pt-20 sm:p-[6vw]">
                                <div>
                                    <h2 className="font-display text-[clamp(3rem,9vw,8.5rem)] leading-[0.88]">
                                        The <span className="block italic">Projectionist</span>
                                    </h2>
                                    <p className="mt-5 max-w-md font-serif text-lg text-reel-bone/85 sm:text-xl">
                                        The power is out across Manchester. Run the rooftops, switch on four cinema screens
                                        and bring the city back. Each one is showing something I built.
                                    </p>
                                </div>
                                <div className="mt-10 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
                                    <div className="-ml-6 flex flex-col">
                                        {status === "error" ? (
                                            <MenuButton onClick={load}>The film jammed. Try again</MenuButton>
                                        ) : (
                                            <>
                                                <MenuButton key={status} autoFocus={status === "ready"} disabled={status === "loading"} onClick={() => start(false)} className="text-base">
                                                    {status === "loading" ? "Threading the film…" : started ? "Continue" : "Start"}
                                                </MenuButton>
                                                {started && <MenuButton disabled={status === "loading"} onClick={() => start(true)}>New game</MenuButton>}
                                            </>
                                        )}
                                        <MenuButton onClick={toggleSound} aria-pressed={progress.sound}>Sound: {progress.sound ? "on" : "off"}</MenuButton>
                                        <MenuButton onClick={onClose}>Back to the site</MenuButton>
                                    </div>
                                    <div className="hidden items-center gap-6 font-serif text-base text-reel-bone/80 [@media(pointer:fine)]:flex">
                                        <span className="flex items-center gap-1.5"><Key>←</Key><Key>→</Key> run</span>
                                        <span className="flex items-center gap-1.5"><Key>Space</Key> jump</span>
                                        <span className="flex items-center gap-1.5"><Key>E</Key> switch on</span>
                                        <span>or plug in a gamepad</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* On the stairs up from a page, while the rooftops load */}
                    {phase === "title" && startAt !== undefined && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
                            <p className="font-display text-4xl italic sm:text-6xl">
                                {status === "error" ? "The door is stuck." : "Climbing to the roof…"}
                            </p>
                            {status === "error" && <MenuButton onClick={load}>Try again</MenuButton>}
                        </div>
                    )}

                    {/* Down through a door */}
                    {leaving && <div className="absolute inset-0 bg-reel-ink duration-500 animate-in fade-in" />}

                    {/* Intermission */}
                    {phase === "paused" && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-reel-ink/80">
                            <h2 className="font-display text-6xl italic sm:text-8xl">Intermission</h2>
                            <div className="mt-8 flex flex-col">
                                <MenuButton autoFocus onClick={resume}>Resume</MenuButton>
                                <MenuButton onClick={() => start(true)}>Start again</MenuButton>
                                <MenuButton onClick={onClose}>Back to the site</MenuButton>
                            </div>
                        </div>
                    )}

                    {phase === "finale" && (
                        <div
                            className="absolute inset-0 flex flex-col items-center justify-end bg-cover bg-center px-6 pb-[9vh] text-center duration-1000 animate-in fade-in"
                            style={{ backgroundImage: "linear-gradient(to top, rgb(var(--reel-ink)) 8%, rgb(var(--reel-ink) / 0.7) 45%, transparent 75%), url(/cinema/hero-plate.webp)" }}
                        >
                            <h2 className="font-display text-[clamp(3rem,9vw,8rem)] italic leading-[0.9]">The city&apos;s back on.</h2>
                            <p className="mt-6 max-w-lg font-serif text-lg text-reel-bone/85 sm:text-xl">
                                Four screens lit in {progress.takes === 1 ? "a single take" : `${progress.takes} takes`}, with {progress.skills.length} of {skills.length} skill reels found.
                                If you have a screen that needs lighting, I&apos;d like to hear about it.
                            </p>
                            <div className="mt-8 flex flex-wrap justify-center gap-3">
                                <Link href="/#contact" onClick={onClose} className={cn(menuLink, "border-reel-sodium bg-reel-sodium text-reel-ink hover:bg-transparent")}>Get in touch</Link>
                                <Link href="/projects" onClick={onClose} className={menuLink}>All projects</Link>
                                <button type="button" onClick={resume} className={menuLink}>Keep exploring</button>
                            </div>
                        </div>
                    )}

                    {phase !== "playing" && (
                        <Dialog.Close aria-label="Close the game" className={cn(chip, "absolute right-4 top-4 z-10 sm:right-8")}>
                            <X className="h-6 w-6" />
                        </Dialog.Close>
                    )}
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    )
}
