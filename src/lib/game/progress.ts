"use client"

import { useSyncExternalStore } from "react"
import { MODES, type Level, type Mode } from "./combat"
import type { WorldId } from "./world"

// Trophies and saved games, kept in this browser only.

export const trophies = {
    "opening-night": { name: "Opening night", how: "Set off across the rooftops" },
    "now-showing": { name: "Now showing", how: "Light your first rooftop screen" },
    "full-house": { name: "Full house", how: "Light all four screens" },
    "one-take": { name: "One take", how: "Light all four without a retake" },
    "full-stack": { name: "Full stack", how: "Collect every skill reel" },
    "day-for-night": { name: "Day for night", how: "Change the time of day" },
    "location-scout": { name: "Location scout", how: "Visit the travel page" },
    "conflict-resolved": { name: "Conflict resolved", how: "Beat the Plugin Hydra in Kerala" },
    "paper-trail": { name: "Paper trail", how: "Find every CV page in Kerala" },
    "straight-answer": { name: "Straight answer", how: "Beat the Two-Faced API in Istanbul" },
    "fully-certified": { name: "Fully certified", how: "Find every page in Istanbul" },
    "zero-downtime": { name: "Zero downtime", how: "Outrun The Migration in Dublin" },
    "moved-in": { name: "Moved in", how: "Find every page in Dublin" },
    "good-company": { name: "Good company", how: "Talk to someone in every world" },
    "full-picture": { name: "The full picture", how: "Find every piece of Steev's CV" },
    "return-to-sender": { name: "Return to sender", how: "Send a shot back by firing just before it lands" },
    "frequent-flyer": { name: "Frequent flyer", how: "Collect every stamp on the travel map" },
    "directors-notes": { name: "Director's notes", how: "Open a blog post" },
    debugger: { name: "Debugger", how: "Clear the bugs from all four cinemas" },
    refactored: { name: "Refactored", how: "Beat Legacy Code" },
    "night-shift": { name: "Night shift", how: "Fix a bug that only comes out at night" },
    "hard-mode": { name: "Hard mode", how: "Light the whole city on Hard" },
    "old-school": { name: "Old school", how: "A secret. ↑ ↑ ↓ ↓ …" },
} as const

export type TrophyId = keyof typeof trophies
export const trophyIds = Object.keys(trophies) as TrophyId[]

/** Where a run through one world has got to */
export interface RunSave {
    /** Goals done: screens lit, or signboards reached */
    lit: string[]
    /** Film reels in Manchester, loose CV pages elsewhere */
    found: string[]
    cleared: string[]
    takes: number
    x: number | null
    hour: number | null
    time: number | null
    runMode: Mode
    best: Partial<Record<Mode, number>>
    /** Finished at least once */
    done: boolean
}

export interface Progress {
    /** Runs in worlds other than Manchester, whose own is spread through the fields below */
    worlds: Partial<Record<WorldId, RunSave>>
    trophies: TrophyId[]
    /** Worlds whose person he has talked to */
    met: WorldId[]
    /** Every piece of the CV ever found. Starting a level again doesn't lose them. */
    cv: string[]
    /** Slugs of lit screens */
    lit: string[]
    skills: string[]
    /** Countries stamped on the travel map */
    stamps: string[]
    takes: number
    x: number | null
    /** Time of day on the rooftops, 0 to 24 */
    hour: number | null
    sound: boolean
    /** Whether the bugs are out. Off is "just explore" */
    bugs: boolean
    /** How tough the bugs are, when they are out */
    level: Level
    /** Seconds into this run, or null if it began before runs were timed */
    time: number | null
    /** The easiest setting used during this run, which is the one its time counts for */
    runMode: Mode
    /** Fastest finish on each setting */
    best: Partial<Record<Mode, number>>
    /** Slugs of cinemas cleared of bugs */
    cleared: string[]
}

/** Raised when the rooftops move, so an old position isn't mistaken for a new one */
const LAYOUT = 2

// The game's first working title. Renaming it would lose everyone's saved game.
const KEY = "projectionist"
const FRESH: RunSave = { lit: [], found: [], cleared: [], takes: 1, x: null, hour: null, time: 0, runMode: "easy", best: {}, done: false }
const EMPTY: Progress = { worlds: {}, trophies: [], met: [], cv: [], lit: [], skills: [], stamps: [], takes: 1, x: null, hour: null, sound: false, bugs: true, level: "easy", time: 0, runMode: "easy", best: {}, cleared: [] }

let state: Progress = EMPTY
let loaded = false
const listeners = new Set<() => void>()
const unlockListeners = new Set<(id: TrophyId) => void>()

function load() {
    if (loaded || typeof window === "undefined") return
    loaded = true
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}")
        const list = (v: unknown) => (Array.isArray(v) ? v.filter((s): s is string => typeof s === "string") : [])
        const level = (v: unknown): Level => (v === "normal" || v === "hard" ? v : "easy")
        const best = (v: Partial<Record<Mode, unknown>> | undefined) =>
            Object.fromEntries(MODES.flatMap((m) => (Number.isFinite(v?.[m]) ? [[m, v![m] as number]] : []))) as RunSave["best"]
        const number = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null)
        const runs = (["kerala", "istanbul", "dublin"] as const).flatMap((id) => {
            const run = saved.worlds?.[id]
            if (!run) return []
            return [[id, {
                lit: list(run.lit), found: list(run.found), cleared: list(run.cleared), takes: number(run.takes) ?? 1,
                x: number(run.x), hour: number(run.hour), time: number(run.time) ?? 0,
                runMode: MODES.includes(run.runMode) ? run.runMode : "easy", best: best(run.best), done: run.done === true,
            } satisfies RunSave] as const]
        })
        state = {
            worlds: Object.fromEntries(runs),
            trophies: list(saved.trophies).filter((id): id is TrophyId => id in trophies),
            lit: list(saved.lit),
            skills: list(saved.skills),
            stamps: list(saved.stamps),
            met: list(saved.met).filter((w): w is WorldId => ["manchester", "kerala", "istanbul", "dublin"].includes(w)),
            // Saves from before this list existed start it from what they have
            cv: Array.from(new Set([...list(saved.cv), ...list(saved.lit), ...list(saved.skills), ...runs.flatMap(([, r]) => [...r.lit, ...r.found])])),
            takes: Number.isFinite(saved.takes) ? saved.takes : 1,
            x: saved.layout === LAYOUT && Number.isFinite(saved.x) ? saved.x : null,
            hour: Number.isFinite(saved.hour) && saved.hour >= 0 && saved.hour < 24 ? saved.hour : null,
            sound: saved.layout === LAYOUT && saved.sound === true,
            bugs: saved.bugs !== false,
            level: level(saved.level),
            time: Number.isFinite(saved.time) ? saved.time : list(saved.lit).length ? null : 0,
            runMode: MODES.includes(saved.runMode) ? saved.runMode : saved.bugs === false ? "off" : level(saved.level),
            best: best(saved.best),
            cleared: list(saved.cleared),
        }
    } catch {
        // Unreadable or blocked storage: start fresh
    }
}

export function getProgress() {
    load()
    return state
}

export function setProgress(patch: Partial<Progress>) {
    load()
    state = { ...state, ...patch }
    try {
        localStorage.setItem(KEY, JSON.stringify({ ...state, layout: LAYOUT }))
    } catch {
        // Private mode: progress lasts for this visit
    }
    listeners.forEach((l) => l())
}

export function unlock(id: TrophyId) {
    if (getProgress().trophies.includes(id)) return
    setProgress({ trophies: [...state.trophies, id] })
    unlockListeners.forEach((l) => l(id))
}

export function onUnlock(listener: (id: TrophyId) => void) {
    unlockListeners.add(listener)
    return () => void unlockListeners.delete(listener)
}

/** The setting being played: how tough the bugs are, or "off" */
export const modeOf = (p: Progress): Mode => (p.bugs ? p.level : "off")

/** A world's run, in the same shape whichever world it is */
export function runOf(p: Progress, world: WorldId): RunSave {
    if (world !== "manchester") return p.worlds[world] ?? FRESH
    const { lit, skills: found, cleared, takes, x, hour, time, runMode, best } = p
    return { lit, found, cleared, takes, x, hour, time, runMode, best, done: Object.keys(best).length > 0 }
}
export function saveRun(world: WorldId, patch: Partial<RunSave>) {
    const fresh = [...(patch.lit ?? []), ...(patch.found ?? [])].filter((id) => !getProgress().cv.includes(id))
    if (fresh.length) setProgress({ cv: [...state.cv, ...fresh] })
    if (world !== "manchester") return setProgress({ worlds: { ...state.worlds, [world]: { ...runOf(getProgress(), world), ...patch } } })
    const { lit, found, cleared, takes, x, hour, time, runMode, best } = { ...runOf(getProgress(), world), ...patch }
    setProgress({ lit, skills: found, cleared, takes, x, hour, time, runMode, best })
}

const subscribe = (l: () => void) => {
    listeners.add(l)
    return () => void listeners.delete(l)
}

export function useProgress() {
    return useSyncExternalStore(subscribe, getProgress, () => EMPTY)
}
