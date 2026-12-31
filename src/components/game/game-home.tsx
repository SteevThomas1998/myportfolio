"use client"

import dynamic from "next/dynamic"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react"
import * as Dialog from "@radix-ui/react-dialog"
import { useReducedMotion } from "framer-motion"
import { useTheme } from "next-themes"
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pause, Sun, Volume2, VolumeX, X } from "lucide-react"
import { Key } from "@/components/game/key"
import { CvPages } from "@/components/game/cv-pages"
import { ShareRun } from "@/components/game/share-run"
import { ChapterPage } from "@/components/game/chapter-page"
import { WorldPicker } from "@/components/game/world-picker"
import { MODES } from "@/lib/game/combat"
import { clock, MODE_NAMES, type Run } from "@/lib/game/share"
import { createGame, loadArt, type Art, type Game, type GameEvent, type Spot } from "@/lib/game/engine"
import { chaptersOf, pageCount } from "@/lib/game/cv"
import { BOSS, buildings, cinemas, doors, skills, START_X } from "@/lib/game/level"
import { PLACES } from "@/lib/game/places"
import type { WorldId } from "@/lib/game/world"
import { isWorld, makeWorld } from "@/lib/game/worlds"
import { GAME_NAME, HOW_TO_PLAY, PAUSE_GAME } from "@/lib/game/controls"
import { getProgress, modeOf, runOf, saveRun, setProgress, unlock, useProgress } from "@/lib/game/progress"
import { createSound, type Sound } from "@/lib/game/sound"
import { foundOf, totalOf } from "@/lib/game/record"
import { cn } from "@/lib/utils"

// Fetched the first time they're opened
const TalkPanel = dynamic(() => import("@/components/game/talk-panel"))
const PosterPanel = dynamic(() => import("@/components/game/poster-panel"))
const FullCv = dynamic(() => import("@/components/game/full-cv"))

/** ready: standing on the first roof under his name, waiting for a key */
type Phase = "ready" | "playing" | "paused" | "finale"
type Control = "left" | "right" | "jump" | "down" | "fire"
const CONTROLS = ["left", "right", "jump", "down", "fire"] as const

const KEYS: Record<string, Control> = {
    ArrowLeft: "left", KeyA: "left",
    ArrowRight: "right", KeyD: "right",
    ArrowUp: "jump", KeyW: "jump", Space: "jump",
    ArrowDown: "down", KeyS: "down",
    KeyF: "fire", KeyJ: "fire",
}

/** Keys the game doesn't use that would scroll the page. They work again once paused. */
const SCROLL_KEYS = ["PageDown", "PageUp", "Home", "End"]

const mono = "font-pixel text-xs uppercase tracking-[0.02em]"
const button =
    `${mono} pixel-btn inline-flex min-h-11 items-center justify-center bg-reel-ink/85 px-5 pb-1 text-reel-bone hover:text-reel-sodium focus-visible:text-reel-sodium`
const primary = "pixel-go hover:text-reel-ink focus-visible:text-reel-ink"

/** The guide lives in the assistant panel (components/chat-bot.tsx) */
const howToPlay = () => window.dispatchEvent(new Event(HOW_TO_PLAY))

/** Trophies for beating a world's boss, and for finding its every page */
const BEATEN = { manchester: "refactored", kerala: "conflict-resolved", istanbul: "straight-answer", dublin: "zero-downtime" } as const
const ALL_PAGES = { manchester: "full-stack", kerala: "paper-trail", istanbul: "fully-certified", dublin: "moved-in" } as const

/** What each goal in a world is saved as */
const goalIds = (world: WorldId) => (world === "manchester" ? cinemas.map((c) => c.reel.slug) : chaptersOf(world).map(([id]) => id))

/** Scroll to a part of the page below the game */
const show = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" })

/**
 * The home page opens inside the game, Blackout Run. He stands on a rooftop under
 * Steev's name, and the first key or tap sets him off. Each cinema he lights
 * tells a project's story, the skill reels list the stack, and the phone box on
 * the last roof leads to the contact form. Everything here is also written out
 * on the page beneath, one press of "Skip to the work" away.
 */
export function GameHome() {
    const router = useRouter()
    const stage = useRef<HTMLElement>(null)
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const title = useRef<HTMLDivElement>(null)
    const game = useRef<Game | null>(null)
    const art = useRef<Art | null>(null)
    const world = useRef<WorldId>("manchester")
    const [worldId, setWorldId] = useState<WorldId>("manchester")
    const sound = useRef<Sound | null>(null)
    // Gamepad buttons on the last poll, so one press isn't read twice
    const padBefore = useRef<boolean[]>([])
    const held = useRef({ keys: new Set<Control>(), touch: new Set<Control>(), pad: new Set<Control>() })
    const [phase, setPhase] = useState<Phase>("ready")
    const phaseNow = useRef<Phase>("ready")
    const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
    const [near, setNear] = useState<Spot | null>(null)
    const [guarding, setGuarding] = useState(0)
    const [missing, setMissing] = useState(0)
    const [hits, setHits] = useState(3)
    const [maxHits, setMaxHits] = useState(3)
    const [boss, setBoss] = useState(false)
    const [run, setRun] = useState<Run | null>(null)
    const timer = useRef<HTMLSpanElement>(null)
    const [leaving, setLeaving] = useState<string | null>(null)
    const [slate, setSlate] = useState(0)
    const [panel, setPanel] = useState<"story" | "skills" | "share" | "worlds" | "chapter" | "poster" | "talk" | "cv" | null>(null)
    const [reading, setReading] = useState(0)
    const [poster, setPoster] = useState("")
    const progress = useProgress()
    const calm = !!useReducedMotion()
    const savedFurtherOn = progress.x !== null && progress.x > buildings[0].w
    const abroad = worldId !== "manchester"
    const here = PLACES[worldId]
    const next = PLACES[here.next]
    const travelRef = useRef<(to: WorldId) => void>(() => {})
    const saved = runOf(progress, worldId)

    const go = useCallback((next: Phase) => {
        phaseNow.current = next
        setPhase(next)
    }, [])

    /** Keep the place, the hour and the clock for next time */
    const save = useCallback(() => {
        const g = game.current
        if (g) saveRun(world.current, { x: g.checkpoint, hour: g.hour, time: runOf(getProgress(), world.current).time === null ? null : g.elapsed })
    }, [])
    /** Show the lights he has left, and whether Legacy Code still stands */
    const count = useCallback(() => {
        setHits(game.current?.hits ?? 3)
        setMaxHits(game.current?.maxHits ?? 3)
        setBoss(game.current?.boss ?? false)
    }, [])

    const sync = useCallback(() => {
        if (!game.current) return
        const { keys, touch, pad } = held.current
        for (const c of CONTROLS) game.current.input[c] = keys.has(c) || touch.has(c) || pad.has(c)
    }, [])

    const onEvent = useCallback((e: GameEvent) => {
        const s = sound.current
        const at = world.current
        const away = at !== "manchester"
        const allPages = pageCount(at)
        const saved = runOf(getProgress(), at)
        const retake = () => {
            saveRun(at, { takes: saved.takes + 1 })
            setSlate((n) => n + 1)
        }
        switch (e.type) {
            case "jump": s?.jump(); break
            case "land": s?.land(); break
            case "slide": s?.slide(); break
            case "beam": s?.beam(); break
            case "static": s?.static(); break
            case "near":
                setNear(e.at)
                setGuarding(e.at?.kind === "cinema" ? game.current?.guarding(e.at.index) ?? 0 : 0)
                setMissing(e.at?.kind === "chapter" ? game.current?.missing(e.at.index) ?? 0 : 0)
                break
            case "hit": s?.hit(); break
            case "down": s?.fall(); retake(); break
            case "fall": s?.fall(); retake(); break
            case "roar": s?.roar(); break
            case "tool": s?.tool(); break
            case "catch": s?.catch(); break
            case "bounce": s?.bounce(); break
            case "turn": s?.turn(); break
            case "bounced": s?.shielded(); break
            case "stagger": s?.slam(); break
            case "exit":
                s?.door()
                travelRef.current(PLACES[at].next)
                return
            case "slam": s?.slam(); break
            case "splash": s?.splash(); break
            case "grew": s?.grew(); break
            case "stage": s?.fixed(); s?.roar(); break
            case "parry":
                s?.parry()
                unlock("return-to-sender")
                break
            case "chapter":
            case "poster":
                s?.skill()
                game.current?.pause()
                sound.current?.pause()
                save()
                if (e.type === "chapter") setReading(e.index)
                else {
                    const { slug } = makeWorld(at).posters![e.index]
                    const { cv } = getProgress()
                    if (!cv.includes(slug)) setProgress({ cv: [...cv, slug] })
                    setPoster(slug)
                }
                setPanel(e.type)
                go("paused")
                break
            case "person":
                s?.skill()
                game.current?.pause()
                sound.current?.pause()
                save()
                setPanel("talk")
                go("paused")
                break
            case "shielded": s?.shielded(); break
            case "fixed":
                s?.fixed()
                if (e.bug.kind === "boss") unlock(BEATEN[at])
                else if (e.bug.kind === "moth") unlock("night-shift")
                setGuarding((n) => n && ((e.bug.goal >= 0 ? game.current?.guarding(e.bug.goal) ?? 0 : n)))
                break
            case "cleared": {
                setGuarding(0)
                const id = goalIds(at)[e.index]
                const cleared = saved.cleared.includes(id) ? saved.cleared : [...saved.cleared, id]
                saveRun(at, { cleared })
                if (!away && cleared.length === cinemas.length) unlock("debugger")
                break
            }
            case "door":
                s?.door()
                game.current?.pause()
                setLeaving(doors[e.index].href)
                break
            case "phone":
                s?.door()
                game.current?.pause()
                go("paused")
                show("contact")
                break
            case "skill": {
                s?.skill()
                const found = [...saved.found, e.name]
                saveRun(at, { found })
                if (away ? found.length + saved.lit.length === allPages : found.length === skills.length) unlock(ALL_PAGES[at])
                break
            }
            case "lit": {
                const id = goalIds(at)[e.index]
                const lit = [...saved.lit, id]
                saveRun(at, { lit, x: game.current?.checkpoint ?? null })
                if (away) {
                    s?.solved()
                    if (lit.length + saved.found.length === allPages) unlock(ALL_PAGES[at])
                    break
                }
                s?.light()
                unlock("now-showing")
                if (lit.length === cinemas.length) {
                    unlock("full-house")
                    if (saved.takes === 1) unlock("one-take")
                }
                break
            }
            case "finale": {
                game.current?.pause()
                const time = saved.time === null ? null : game.current?.elapsed ?? null
                const before = saved.best[saved.runMode]
                const best = time !== null && (before === undefined || time < before)
                saveRun(at, { time, done: true, ...(best && { best: { ...saved.best, [saved.runMode]: time } }) })
                if (!away && saved.runMode === "hard") unlock("hard-mode")
                setRun({
                    world: at, time, mode: saved.runMode, takes: saved.takes, best,
                    skills: saved.found.length + (away ? saved.lit.length : 0), allSkills: away ? allPages : skills.length,
                })
                go("finale")
            }
        }
        count()
    }, [go, count, save])

    /** Put him on a roof. The name and the city stay still until he moves. */
    const place = useCallback((x: number, hour: number | null = null) => {
        if (!art.current || !canvasRef.current) return
        const { bugs, level, met } = getProgress()
        const { lit, found, time, done } = runOf(getProgress(), world.current)
        game.current?.destroy()
        setNear(null)
        setLeaving(null)
        game.current = createGame({
            canvas: canvasRef.current, art: art.current, world: makeWorld(world.current), lit, skills: found, x, hour, calm, done, met: met.includes(world.current), level: bugs ? level : null, elapsed: time ?? 0, onEvent,
            onFrame: (left, elapsed) => {
                const now = clock(elapsed)
                if (timer.current && timer.current.textContent !== now) timer.current.textContent = now
                // His name hangs in the sky, further off than the rooftops
                if (title.current) title.current.style.transform = `translate3d(${-left * 0.55}px, 0, 0)`
            },
        })
        game.current.play()
        count()
    }, [calm, onEvent, count])

    const load = useCallback(() => {
        setStatus("loading")
        const to = world.current
        loadArt(window.innerWidth < 768, to).then(
            (loaded) => {
                // He may have changed his mind while it loaded
                if (world.current !== to) return
                art.current = loaded
                setStatus("ready")
            },
            () => setStatus("error")
        )
    }, [])

    useEffect(() => {
        sound.current = createSound()
        const asked = new URLSearchParams(window.location.search).get("world")
        if (isWorld(asked)) {
            world.current = asked
            setWorldId(asked)
        }
        load()
        return () => {
            if (phaseNow.current !== "ready") save()
            game.current?.destroy()
            game.current = null
            sound.current?.destroy()
        }
    }, [load, save])

    const start = useCallback(() => {
        if (!game.current || phaseNow.current === "playing") return
        if (phaseNow.current === "ready") unlock("opening-night")
        else {
            held.current.keys.clear()
            held.current.touch.clear()
        }
        sound.current?.play(getProgress().sound)
        game.current.clock = true
        game.current.play()
        go("playing")
    }, [go])

    // The city comes alive as soon as it has loaded. Arriving through a
    // rooftop door (/?roof=about) starts at that door instead.
    useEffect(() => {
        if (status !== "ready" || game.current) return
        if (world.current !== "manchester") {
            // Other worlds are only reached on purpose, so he sets off at once
            const run = runOf(getProgress(), world.current)
            if (!run.lit.length && !run.time) saveRun(world.current, { runMode: modeOf(getProgress()) })
            place(run.x ?? makeWorld(world.current).start, run.hour)
            window.history.replaceState(null, "", "/")
            return start()
        }
        const roof = new URLSearchParams(window.location.search).get("roof")
        const door = doors.find((d) => d.href === `/${roof}`)
        place(door?.x ?? START_X, door ? getProgress().hour : null)
        if (door) {
            window.history.replaceState(null, "", "/")
            start()
        }
    }, [status, place, start])

    /** Off to another world, or back to one */
    const travel = (to: WorldId) => {
        setPanel(null)
        if (to === world.current) return start()
        if (phaseNow.current !== "ready") save()
        sound.current?.pause()
        game.current?.destroy()
        game.current = null
        world.current = to
        setWorldId(to)
        setRun(null)
        setSlate(0)
        go("ready")
        load()
        stage.current?.scrollIntoView({ block: "start" })
    }

    travelRef.current = travel

    const pause = useCallback(() => {
        if (phaseNow.current !== "playing") return
        game.current?.pause()
        sound.current?.pause()
        save()
        go("paused")
    }, [go, save])

    // Stop drawing while the game is off screen, and pause a run in progress
    useEffect(() => {
        if (!stage.current) return
        const io = new IntersectionObserver(
            ([entry]) => {
                document.documentElement.toggleAttribute("data-stage", entry.intersectionRatio > 0.4)
                if (entry.intersectionRatio < 0.4) {
                    pause()
                    sound.current?.pause()
                    if (phaseNow.current === "ready") game.current?.pause()
                } else if (phaseNow.current === "ready") {
                    game.current?.play()
                    sound.current?.wake()
                }
            },
            { threshold: [0, 0.4, 0.6] }
        )
        io.observe(stage.current)
        return () => {
            io.disconnect()
            document.documentElement.removeAttribute("data-stage")
        }
    }, [pause])

    useEffect(() => {
        const inView = () => (stage.current?.getBoundingClientRect().bottom ?? 0) > window.innerHeight * 0.5
        const down = (e: KeyboardEvent) => {
            if (e.metaKey || e.ctrlKey || e.altKey || !inView() || !game.current) return
            const on = e.target as HTMLElement
            if (on.closest?.("input, textarea, select, [contenteditable], [role=dialog]")) return
            const now = phaseNow.current
            if (e.code === "Escape" && !e.repeat) return now === "playing" ? pause() : now === "paused" ? start() : undefined
            if (now === "finale") return
            // Down only ducks once he's moving about; before that it scrolls the page as usual
            const control = KEYS[e.code] === "down" && now !== "playing" ? undefined : KEYS[e.code]
            // Space still presses whatever button or link has focus
            if (control && !(e.code === "Space" && on.closest?.("a, button"))) {
                e.preventDefault()
                if (now !== "playing" && !e.repeat) start()
                sound.current?.wake()
                held.current.keys.add(control)
                sync()
            } else if (now === "playing" && SCROLL_KEYS.includes(e.code)) {
                // A stray press mid-run mustn't scroll the game away
                e.preventDefault()
            } else if (now === "playing" && !e.repeat) {
                if (e.code === "KeyE") game.current.interact()
                else if (e.code === "KeyP") pause()
            }
        }
        const up = (e: KeyboardEvent) => {
            const control = KEYS[e.code]
            if (!control) return
            held.current.keys.delete(control)
            sync()
        }
        const onHide = () => {
            if (document.hidden) {
                pause()
                sound.current?.pause()
            } else if (phaseNow.current === "ready" && inView()) sound.current?.wake()
        }
        window.addEventListener("keydown", down)
        window.addEventListener("keyup", up)
        window.addEventListener("blur", pause)
        window.addEventListener(PAUSE_GAME, pause)
        document.addEventListener("visibilitychange", onHide)
        return () => {
            window.removeEventListener("keydown", down)
            window.removeEventListener("keyup", up)
            window.removeEventListener("blur", pause)
            window.removeEventListener(PAUSE_GAME, pause)
            document.removeEventListener("visibilitychange", onHide)
        }
    }, [pause, start, sync])

    // Gamepad: stick or d-pad to run, A to jump, X or the right trigger for light,
    // B or Y to use what he's standing at, Start to pause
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
            if (phaseNow.current === "playing") {
                const x = pad.axes[0] ?? 0
                const set = (c: Control, v: boolean) => (v ? held.current.pad.add(c) : held.current.pad.delete(c))
                set("left", x < -0.35 || on[14])
                set("right", x > 0.35 || on[15])
                set("jump", on[0])
                set("down", (pad.axes[1] ?? 0) > 0.5 || on[13])
                set("fire", on[2] || on[7])
                sync()
                if (pressed(1) || pressed(3)) game.current?.interact()
                if (pressed(9)) pause()
            } else if (pressed(0) || pressed(9)) start()
        }
        raf = requestAnimationFrame(poll)
        return () => cancelAnimationFrame(raf)
    }, [start, pause, sync])

    // The site's day and night switch moves the clock over the rooftops too
    const { resolvedTheme } = useTheme()
    const themeBefore = useRef(resolvedTheme)
    useEffect(() => {
        if (themeBefore.current && resolvedTheme && themeBefore.current !== resolvedTheme) game.current?.skipTo(resolvedTheme === "dark" ? 21.5 : 9.5)
        themeBefore.current = resolvedTheme
    }, [resolvedTheme])

    // Through a door: fade out, then on to the page
    useEffect(() => {
        if (!leaving) return
        router.prefetch(leaving)
        const t = setTimeout(() => router.push(leaving), calm ? 0 : 450)
        return () => clearTimeout(t)
    }, [leaving, router, calm])

    const newGame = () => {
        saveRun(world.current, { lit: [], found: [], cleared: [], takes: 1, x: null, hour: null, time: 0, runMode: modeOf(getProgress()) })
        place(makeWorld(world.current).start)
        game.current?.pause()
        start()
    }
    const toggleSound = () => {
        const next = !getProgress().sound
        setProgress({ sound: next })
        sound.current?.play(next)
    }
    /** On to the next setting: explore, easy, normal, hard. Partway through, a run keeps its easiest. */
    const nextMode = () => {
        const run = runOf(getProgress(), world.current)
        const mode = MODES[(MODES.indexOf(modeOf(getProgress())) + 1) % MODES.length]
        const fresh = !run.lit.length && (game.current?.elapsed ?? 0) < 1
        const level = mode === "off" ? null : mode
        setProgress({ bugs: !!level, ...(level && { level }) })
        saveRun(world.current, { runMode: fresh || MODES.indexOf(mode) < MODES.indexOf(run.runMode) ? mode : run.runMode })
        game.current?.setLevel(level)
        setGuarding(near?.kind === "cinema" ? game.current?.guarding(near.index) ?? 0 : 0)
        count()
    }
    /** Someone has had their questions answered */
    const talked = (clean: boolean) => {
        const { met } = getProgress()
        const all = met.includes(world.current) ? met : [...met, world.current]
        setProgress({ met: all })
        if (all.length === 4) unlock("good-company")
        game.current?.thank(clean)
        sound.current?.solved()
    }
    const openPanel = (which: "story" | "skills" | "worlds" | "cv") => {
        pause()
        setPanel(which)
    }

    const touch = (control: Control) => {
        const set = (on: boolean) => (e: PointerEvent) => {
            e.preventDefault()
            if (on) {
                start()
                held.current.touch.add(control)
            } else held.current.touch.delete(control)
            sync()
        }
        return {
            onPointerDown: set(true), onPointerUp: set(false), onPointerCancel: set(false), onPointerLeave: set(false),
            onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
        }
    }

    const reel = near?.kind === "cinema" ? cinemas[near.index].reel : null
    const nearLit = !!reel && progress.lit.includes(reel.slug)
    const prompt = near?.kind === "door" ? `Go in to ${doors[near.index].label}` : near?.kind === "phone" ? "Call Steev" : near?.kind === "exit" ? `Travel to ${next.name}` : near?.kind === "person" ? "Talk about my CV" : near?.kind === "chapter" ? "Read the page" : near?.kind === "poster" ? "See this client site" : "Switch on the projector"
    const pad = "pointer-events-auto flex pixel-btn h-[min(3.5rem,15.5vw)] w-[min(3.5rem,15.5vw)] touch-none sm:h-16 sm:w-16 items-center justify-center bg-reel-ink/85 pb-1 text-reel-bone active:text-reel-sodium"
    const chip = "flex h-11 w-11 items-center justify-center text-reel-bone/80 outline-none hover:text-reel-sodium focus-visible:text-reel-sodium"

    const cvFound = foundOf(progress)
    const cvAll = totalOf()
    useEffect(() => {
        if (cvFound === cvAll) unlock("full-picture")
    }, [cvFound, cvAll])

    const goals = goalIds(worldId)
    const allPages = pageCount(worldId)
    const mode = modeOf(progress)
    const modeLabel = mode === "off" ? "off" : MODE_NAMES[mode]

    const musicSwitch = (
        <button type="button" onClick={toggleSound} aria-label={progress.sound ? "Turn the music off" : "Turn the music on"} className={cn(mono, "flex min-h-11 min-w-11 items-center justify-center gap-2 px-2.5 outline-none hover:text-reel-sodium focus-visible:text-reel-sodium", progress.sound && "text-reel-sodium")}>
            {progress.sound ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
            <span className={cn("whitespace-nowrap", phase === "playing" && "hidden lg:inline")}>Music {progress.sound ? "on" : "off"}</span>
        </button>
    )

    return (
        <section
            ref={stage}
            data-level
            aria-label={`${GAME_NAME}, a playable introduction to Steev Thomas`}
            className="game-screen reel-night relative -mt-14 h-[100svh] min-h-[20rem] overflow-hidden bg-reel-ink text-reel-bone"
            onPointerDown={() => sound.current?.wake()}
        >
            <Image src={here.sky} alt="" fill priority sizes="100vw" className="object-cover object-[30%_40%]" />
            <canvas
                ref={canvasRef}
                aria-hidden
                onPointerDown={(e) => {
                    if (e.pointerType !== "mouse" || e.button !== 0) return
                    if (phaseNow.current !== "playing") return start()
                    held.current.touch.add("fire")
                    sync()
                }}
                onPointerUp={() => {
                    held.current.touch.delete("fire")
                    sync()
                }}
                onPointerLeave={() => {
                    held.current.touch.delete("fire")
                    sync()
                }}
                className={cn("absolute inset-0 h-full w-full transition-opacity duration-700", status === "ready" ? "opacity-100" : "opacity-0")}
            />

            {/* His name, in the sky */}
            <div ref={title} className={cn("pointer-events-none absolute left-4 top-[4.5rem] will-change-transform sm:left-[5vw] sm:top-[max(4rem,10svh)]", abroad && "hidden")}>
                <h1 className={cn("font-display text-[min(23vw,23svh,14rem)] short:!text-[21svh] game-title leading-[0.72] transition-opacity duration-700", phase !== "ready" && "opacity-20")}>
                    Steev <span className="block pl-[0.55em] italic">Thomas</span>
                </h1>
                {phase === "ready" && (
                    <p className="pixel ml-auto mt-5 w-fit bg-reel-ink/85 px-3 pb-1 pt-1.5 font-display text-[min(6.6vw,5svh,2.4rem)] leading-tight sm:mt-7 sm:px-4 short:!mt-3 short:!text-xl">
                        <span className="text-reel-bone/75">in </span>{GAME_NAME}
                    </p>
                )}
            </div>

            {/* Under way to another world, then its name as he arrives */}
            {abroad && phase === "ready" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 bg-reel-ink/60 px-4 text-center">
                    <p className="game-title font-display text-5xl sm:text-7xl">{status === "error" ? here.failed : here.leaving}</p>
                    {status === "error" && <button type="button" onClick={load} className={cn(button, primary)}>Try again</button>}
                    {status === "error" && <button type="button" onClick={() => travel("manchester")} className={button}>Back to Manchester</button>}
                </div>
            )}
            {abroad && phase === "playing" && slate === 0 && (
                <p aria-hidden className="game-slate pointer-events-none absolute inset-x-0 top-[24%] game-title text-center font-display text-5xl leading-tight [animation-duration:3s] sm:text-7xl">
                    {here.title[0]} <span className="text-reel-sodium">{here.title[1]}</span>
                </p>
            )}

            {/* Opening shot */}
            {phase === "ready" && !abroad && (
                <div className="absolute inset-x-4 bottom-28 flex flex-col gap-4 sm:inset-x-[5vw] sm:bottom-8 sm:pr-48 xl:flex-row xl:items-end xl:justify-between xl:gap-12 [@media(pointer:fine)]:bottom-8 short:!bottom-3 short:!px-40">
                    <p className="max-w-lg font-sans text-base lg:max-xl:max-w-3xl xl:max-w-md leading-snug [text-shadow:0_0_14px_rgb(var(--reel-ink)),0_0_4px_rgb(var(--reel-ink))] sm:text-xl short:hidden">
                        Full stack developer in Manchester.{" "}
                        <span className="hidden sm:inline">Four years shipping production web apps. The city&apos;s lost its power, and four</span>
                        <span className="sm:hidden">Four</span> cinemas up here show what I&apos;ve built.{" "}
                        <button type="button" onClick={howToPlay} className="hidden min-h-11 underline decoration-reel-sodium decoration-2 underline-offset-4 [@media(pointer:coarse)]:inline">How to play</button>
                    </p>
                    <div className="flex flex-col gap-3 xl:items-end">
                        <div className="hidden flex-wrap items-center gap-x-5 gap-y-2 font-sans text-base [text-shadow:0_0_14px_rgb(var(--reel-ink)),0_0_4px_rgb(var(--reel-ink))] [@media(pointer:fine)]:flex short:!hidden">
                            <span className="flex items-center gap-2.5"><Key>←</Key><Key>→</Key> run</span>
                            <span className="flex items-center gap-2.5"><Key>Space</Key> jump</span>
                            <span className="flex items-center gap-2.5"><Key>↓</Key> duck</span>
                            <span className="flex items-center gap-2.5"><Key>F</Key> light beam</span>
                            <span className="flex items-center gap-2.5"><Key>E</Key> use</span>
                        </div>
                        <div className="flex flex-wrap gap-x-3 gap-y-4 xl:justify-end">
                            {status === "error" && <button type="button" onClick={load} className={cn(button, primary)}>The film jammed. Try again</button>}
                            <Link href="/hire" className={cn(button, "px-4", status !== "error" && primary)}>Hiring? Start here</Link>
                            {status === "ready" && <button type="button" onClick={() => setPanel("worlds")} className={cn(button, "px-4")}>Worlds</button>}
                            <button type="button" onClick={() => show("work")} className={cn(button, "px-4", savedFurtherOn && "max-sm:hidden")}>Skip to the work</button>
                            {savedFurtherOn && status === "ready" && (
                                <button type="button" onClick={() => { place(getProgress().x ?? START_X, getProgress().hour); start() }} className={button}>Carry on from last time</button>
                            )}
                            <button type="button" onClick={nextMode} aria-label={`Bugs: ${modeLabel}. Change`} className={cn(button, "px-4", savedFurtherOn && "max-sm:hidden")}>
                                Bugs: {modeLabel}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {phase === "ready" && status === "ready" && !abroad && (
                <div className="pixel absolute right-5 top-[4.25rem] bg-reel-ink/80 sm:right-8">{musicSwitch}</div>
            )}

            {/* HUD */}
            {phase === "playing" && (
                <div className="pointer-events-none absolute inset-x-0 top-14 flex items-start justify-between gap-3 px-5 pt-3 sm:px-8">
                    <div className={cn(mono, "flex flex-wrap items-center gap-x-5 sm:max-lg:gap-x-4 pixel gap-y-1 bg-reel-ink/80 px-3")}>
                        <span className="flex min-h-11 items-center text-reel-sodium">Take {String(saved.takes).padStart(2, "0")}</span>
                        {progress.bugs && (
                            <span className="flex items-center gap-1" role="img" aria-label={`${hits} of ${maxHits} lights left`}>
                                {Array.from({ length: maxHits }, (_, i) => (
                                    <Sun key={i} className={cn("h-4 w-4", i < hits ? "fill-reel-sodium text-reel-sodium" : "text-reel-bone/40")} />
                                ))}
                            </span>
                        )}
                        <span className="flex items-center gap-1.5" role="img" aria-label={`${saved.lit.length} of ${goals.length} ${abroad ? "chapters found" : "screens lit"}`}>
                            {goals.map((id) => (
                                <span
                                    key={id}
                                    className={cn("h-3 w-5 border", saved.lit.includes(id) ? "border-reel-sodium bg-reel-sodium shadow-[0_0_14px_rgb(var(--reel-sodium)/0.8)]" : "border-reel-bone/60")}
                                />
                            ))}
                        </span>
                        {saved.time !== null && <span ref={timer} role="timer" aria-label="Time so far" className="min-w-[3.2em] tabular-nums">{clock(saved.time)}</span>}
                        <button type="button" onClick={() => openPanel("skills")} className="pointer-events-auto min-h-11 uppercase underline decoration-reel-bone/40 underline-offset-4 outline-none hover:text-reel-sodium focus-visible:text-reel-sodium">
                            {abroad ? `${worldId === "kerala" ? "CV" : "Pages"} ${saved.lit.length + saved.found.length}/${allPages}` : `Skills ${saved.found.length}/${skills.length}`}
                        </button>
                    </div>
                    <div className="pixel pointer-events-auto flex items-center bg-reel-ink/80 pl-1">
                        <button type="button" onClick={() => show("work")} className={cn(mono, "min-h-11 whitespace-nowrap px-2 outline-none hover:text-reel-sodium focus-visible:text-reel-sodium")}>
                            Skip<span className="hidden lg:inline"> to the work</span>
                        </button>
                        {musicSwitch}
                        <button type="button" onClick={pause} className={chip} aria-label="Pause"><Pause className="h-5 w-5" /></button>
                    </div>
                </div>
            )}

            {/* What he's standing at */}
            {phase === "playing" && near && !leaving && (
                <div
                    className="absolute inset-x-4 bottom-28 mx-auto max-w-2xl short:!bottom-5 short:!max-w-[22rem] [@media(pointer:fine)]:bottom-6"
                    aria-live="polite"
                >
                    {reel && nearLit ? (
                        <div className="flex flex-col pixel gap-3 bg-reel-ink/90 p-4 duration-500 animate-in fade-in slide-in-from-bottom-3 sm:flex-row sm:items-end sm:justify-between sm:gap-8 sm:p-5 short:!items-center short:!p-3">
                            <div>
                                <p className="font-display text-2xl leading-none sm:text-3xl">{reel.title}</p>
                                <p className="mt-2 font-sans text-sm leading-snug text-reel-bone/80 sm:text-base short:hidden">{reel.logline}</p>
                            </div>
                            <button type="button" onClick={() => openPanel("story")} className={cn(button, "pixel-hot shrink-0 text-reel-sodium")}>Read the story</button>
                        </div>
                    ) : guarding > 0 ? (
                        <p className={cn(mono, "pixel mx-auto w-fit bg-reel-ink/90 px-5 py-4 text-center text-[#c9f4ff]")}>
                            {boss && !abroad && near.index === BOSS.cinema ? "Legacy Code runs this one. Beat it to switch on" : `${guarding === 1 ? "One bug" : `${guarding} bugs`} in the wiring. Clear ${guarding === 1 ? "it" : "them"} to switch on`}
                        </p>
                    ) : missing > 0 ? (
                        <p className={cn(mono, "pixel mx-auto w-fit bg-reel-ink/90 px-5 py-4 text-center text-reel-bone")}>
                            {missing === 1 ? "One box of the old shop is" : `${missing} boxes of the old shop are`} still on the river. Carry {missing === 1 ? "it" : "them"} over to open up
                        </p>
                    ) : (
                        <button
                            type="button"
                            // Keep keyboard focus on the game so Space still jumps
                            onPointerDown={(e) => {
                                e.preventDefault()
                                game.current?.interact()
                            }}
                            onClick={(e) => e.detail === 0 && game.current?.interact()}
                            className={cn(mono, "pixel-btn pixel-hot mx-auto flex min-h-12 items-center gap-3 bg-reel-ink/90 px-5 pb-1 text-reel-bone hover:text-reel-sodium")}
                        >
                            <span className="hidden [@media(pointer:fine)]:inline"><Key>E</Key></span>
                            {prompt}
                        </button>
                    )}
                </div>
            )}

            {/* Clapperboard flash after a retake */}
            {phase === "playing" && slate > 0 && (
                <p key={slate} aria-hidden className="game-slate pointer-events-none absolute inset-x-0 top-[26%] game-title text-center font-display text-6xl sm:text-8xl">
                    Cut! <span className="text-reel-sodium">Take {saved.takes}</span>
                </p>
            )}

            {/* Touch controls */}
            {(phase === "playing" || phase === "ready") && status === "ready" && (
                <div className="pointer-events-none absolute inset-x-4 bottom-6 hidden justify-between [@media(pointer:coarse)]:flex">
                    <div className="flex gap-3 sm:gap-4">
                        <button type="button" aria-label="Run left" className={pad} {...touch("left")}><ArrowLeft /></button>
                        <button type="button" aria-label="Run right" className={pad} {...touch("right")}><ArrowRight /></button>
                    </div>
                    <div className="flex gap-3 sm:gap-4">
                        {progress.bugs && <button type="button" aria-label="Fire the light beam" className={cn(pad, "text-reel-sodium")} {...touch("fire")}><Sun /></button>}
                        <button type="button" aria-label="Duck or slide" className={pad} {...touch("down")}><ArrowDown /></button>
                        <button type="button" aria-label="Jump" className={cn(pad, "pixel-hot")} {...touch("jump")}><ArrowUp /></button>
                    </div>
                </div>
            )}

            {leaving && <div className="absolute inset-0 bg-reel-ink duration-500 animate-in fade-in" />}

            {phase === "paused" && !panel && !leaving && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 bg-reel-ink/80 px-4 pt-14">
                    <h2 className="game-title font-display text-6xl sm:text-8xl short:!text-4xl">Intermission</h2>
                    <div className="flex max-w-xl flex-wrap justify-center gap-4">
                        <button type="button" onClick={start} className={cn(button, primary)}>Resume</button>
                        <button type="button" onClick={nextMode} aria-label={`Bugs: ${modeLabel}. Change`} className={button}>Bugs: {modeLabel}</button>
                        <button type="button" onClick={toggleSound} className={button}>Music: {progress.sound ? "on" : "off"}</button>
                        <button type="button" onClick={() => setPanel("worlds")} className={button}>Worlds</button>
                        <button type="button" onClick={() => setPanel("cv")} className={button}>My CV: {cvFound}/{cvAll}</button>
                        <button type="button" onClick={howToPlay} className={button}>How to play</button>
                        <button type="button" onClick={newGame} className={button}>Start again</button>
                        <button type="button" onClick={() => show("work")} className={button}>Skip to the work</button>
                    </div>
                </div>
            )}

            {phase === "finale" && (
                <div
                    className="absolute inset-0 flex flex-col items-center justify-end bg-cover bg-center px-6 pb-[9vh] text-center duration-1000 animate-in fade-in"
                    style={{ backgroundImage: `linear-gradient(to top, rgb(var(--reel-ink)) 8%, rgb(var(--reel-ink) / 0.7) 45%, transparent 75%), url(${here.ending})` }}
                >
                    <h2 className="game-title font-display text-[clamp(3rem,9vw,8rem)] leading-[0.95]">{here.finale}</h2>
                    {run && run.time !== null && (
                        <p className="pixel mt-6 flex flex-wrap items-baseline justify-center gap-x-5 bg-reel-ink/85 px-5 py-3 font-pixel text-sm uppercase">
                            <span className="font-display text-4xl text-reel-sodium">{clock(run.time)}</span>
                            {MODE_NAMES[run.mode]}
                            <span className={cn(run.best && "text-reel-sodium")}>{run.best ? "Your best time" : `Best ${clock(saved.best[run.mode] ?? run.time)}`}</span>
                        </p>
                    )}
                    <p className="mt-6 max-w-lg font-sans text-lg text-reel-bone/85 sm:text-xl short:hidden">
                        {abroad ? (
                            <>
                                {saved.lit.length + saved.found.length} of {allPages} pages found in {saved.takes === 1 ? "a single take" : `${saved.takes} takes`}.
                                {" "}{here.story}
                            </>
                        ) : (
                            <>
                                Four screens lit in {saved.takes === 1 ? "a single take" : `${saved.takes} takes`}, with {saved.found.length} of {skills.length} skill reels found.
                                If you have a screen that needs lighting, I&apos;d like to hear about it.
                            </>
                        )}
                    </p>
                    <div className="mt-8 flex max-w-4xl flex-wrap justify-center gap-4">
                        <button type="button" onClick={() => travel(here.next)} className={cn(button, primary)}>Next stop: {next.name}</button>
                        <button type="button" onClick={() => show("contact")} className={button}>Get in touch</button>
                        {run && <button type="button" onClick={() => setPanel("share")} className={button}>Share my run</button>}
                        <button type="button" onClick={() => setPanel("cv")} className={button}>My CV: {cvFound}/{cvAll}</button>
                        {abroad ? null : <Link href="/projects" className={button}>All projects</Link>}
                        <button type="button" onClick={() => setPanel("worlds")} className={button}>Worlds</button>
                        <button type="button" onClick={newGame} className={button}>Play again</button>
                        <button type="button" onClick={start} className={button}>Keep exploring</button>
                    </div>
                </div>
            )}

            {/* A lit screen's full story, and the skills found so far */}
            <Dialog.Root
                open={!!panel}
                onOpenChange={(open) => {
                    if (open) return
                    setPanel(null)
                    // Closing a panel carries on with the run it interrupted
                    if (phaseNow.current === "paused") start()
                }}
            >
                <Dialog.Portal>
                    <Dialog.Overlay className="fixed inset-0 z-[90] bg-black/70" />
                    <Dialog.Content
                        aria-describedby={undefined}
                        className="reel-night fixed left-1/2 top-1/2 z-[95] max-h-[88dvh] w-[min(46rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 pixel overflow-y-auto bg-reel-ink p-6 text-reel-bone outline-none sm:p-10"
                    >
                        {panel === "talk" ? (
                            <TalkPanel
                                world={worldId} button={button} primary={primary} armed={progress.bugs} onDone={talked} onCv={() => setPanel("cv")}
                                onRight={() => sound.current?.skill()} onWrong={() => sound.current?.wrong()}
                            />
                        ) : panel === "cv" ? (
                            <FullCv at={worldId} button={button} primary={primary} onTravel={travel} />
                        ) : panel === "worlds" ? (
                            <WorldPicker at={worldId} onPick={travel} />
                        ) : panel === "chapter" ? (
                            <ChapterPage id={goals[reading]} back={here.pages.back} found={saved.found} button={button} />
                        ) : panel === "poster" ? (
                            <PosterPanel slug={poster} button={button} primary={primary} />
                        ) : panel === "skills" && abroad ? (
                            <CvPages world={worldId} run={saved} button={button} />
                        ) : panel === "share" && run ? (
                            <>
                                <Dialog.Title className="pr-10 font-display text-4xl leading-none sm:text-5xl">Share my run</Dialog.Title>
                                <ShareRun run={run} button={button} primary={primary} />
                            </>
                        ) : panel === "story" && reel ? (
                            <>
                                <Dialog.Title className="pr-10 font-display text-5xl leading-none sm:text-6xl">{reel.title}</Dialog.Title>
                                <p className="mt-3 font-sans text-lg italic text-reel-bone/75">{reel.logline}</p>
                                <ol className="mt-8 space-y-7">
                                    {reel.acts.map((act) => (
                                        <li key={act.label}>
                                            <h3 className="font-display text-2xl leading-tight sm:text-3xl">{act.heading}</h3>
                                            <p className="mt-2 font-sans text-lg leading-relaxed text-reel-bone/80">{act.body}</p>
                                        </li>
                                    ))}
                                </ol>
                                <p className="mt-8 text-base text-reel-bone/75">{reel.stack.join(", ")}</p>
                                <div className="mt-8 flex flex-wrap gap-4">
                                    <Link href={`/projects/${reel.slug}`} className={cn(button, primary)}>Open the project</Link>
                                    <Dialog.Close className={button}>Back to the roof</Dialog.Close>
                                </div>
                            </>
                        ) : (
                            <>
                                <Dialog.Title className="pr-10 font-display text-5xl leading-none sm:text-6xl">Skills</Dialog.Title>
                                <p className="mt-3 font-sans text-lg text-reel-bone/75">
                                    {saved.found.length === skills.length ? "Every reel found." : `${saved.found.length} of ${skills.length} reels found. The lit ones are yours.`}
                                </p>
                                <ul className="mt-6 grid gap-x-10 sm:grid-cols-2">
                                    {skills.map((k) => (
                                        <li key={k.name} className={cn("flex items-center gap-3 border-t border-reel-bone/15 py-3 font-display text-2xl", saved.found.includes(k.name) ? "text-reel-sodium" : "text-reel-bone/70")}>
                                            {k.name}
                                            <span className="sr-only">{saved.found.includes(k.name) ? "(found)" : "(not found yet)"}</span>
                                        </li>
                                    ))}
                                </ul>
                                <Dialog.Close className={cn(button, "mt-8")}>Back to the roof</Dialog.Close>
                            </>
                        )}
                        <Dialog.Close aria-label="Close" className={cn(chip, "absolute right-3 top-3")}><X className="h-5 w-5" /></Dialog.Close>
                    </Dialog.Content>
                </Dialog.Portal>
            </Dialog.Root>
        </section>
    )
}
