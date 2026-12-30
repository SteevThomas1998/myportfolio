"use client"

import { useSyncExternalStore } from "react"

// Trophies and saved games, kept in this browser only.

export const trophies = {
    "opening-night": { name: "Opening night", how: "Set off across the rooftops" },
    "now-showing": { name: "Now showing", how: "Light your first rooftop screen" },
    "full-house": { name: "Full house", how: "Light all four screens" },
    "one-take": { name: "One take", how: "Light all four without a retake" },
    "full-stack": { name: "Full stack", how: "Collect every skill reel" },
    "day-for-night": { name: "Day for night", how: "Change the time of day" },
    "location-scout": { name: "Location scout", how: "Visit the travel page" },
    "directors-notes": { name: "Director's notes", how: "Open a blog post" },
    debugger: { name: "Debugger", how: "Clear the bugs from all four cinemas" },
    "old-school": { name: "Old school", how: "A secret. ↑ ↑ ↓ ↓ …" },
} as const

export type TrophyId = keyof typeof trophies
export const trophyIds = Object.keys(trophies) as TrophyId[]

export interface Progress {
    trophies: TrophyId[]
    /** Slugs of lit screens */
    lit: string[]
    skills: string[]
    takes: number
    x: number | null
    /** Time of day on the rooftops, 0 to 24 */
    hour: number | null
    sound: boolean
    /** Whether the bugs are out. Off is "just explore" */
    bugs: boolean
    /** Slugs of cinemas cleared of bugs */
    cleared: string[]
}

/** Raised when the rooftops move, so an old position isn't mistaken for a new one */
const LAYOUT = 2

// The game's first working title. Renaming it would lose everyone's saved game.
const KEY = "projectionist"
const EMPTY: Progress = { trophies: [], lit: [], skills: [], takes: 1, x: null, hour: null, sound: false, bugs: true, cleared: [] }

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
        state = {
            trophies: list(saved.trophies).filter((id): id is TrophyId => id in trophies),
            lit: list(saved.lit),
            skills: list(saved.skills),
            takes: Number.isFinite(saved.takes) ? saved.takes : 1,
            x: saved.layout === LAYOUT && Number.isFinite(saved.x) ? saved.x : null,
            hour: Number.isFinite(saved.hour) && saved.hour >= 0 && saved.hour < 24 ? saved.hour : null,
            sound: saved.layout === LAYOUT && saved.sound === true,
            bugs: saved.bugs !== false,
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

const subscribe = (l: () => void) => {
    listeners.add(l)
    return () => void listeners.delete(l)
}

export function useProgress() {
    return useSyncExternalStore(subscribe, getProgress, () => EMPTY)
}
