"use client"

import { useSyncExternalStore } from "react"

// Trophies and Projectionist save data, kept in this browser only.

export const trophies = {
    "opening-night": { name: "Opening night", how: "Start The Projectionist" },
    "now-showing": { name: "Now showing", how: "Light your first rooftop screen" },
    "full-house": { name: "Full house", how: "Light all four screens" },
    "one-take": { name: "One take", how: "Light all four without falling once" },
    "full-stack": { name: "Full stack", how: "Collect every skill reel" },
    "day-for-night": { name: "Day for night", how: "Change the time of day" },
    "location-scout": { name: "Location scout", how: "Visit the travel page" },
    "directors-notes": { name: "Director's notes", how: "Open a blog post" },
    "stayed-for-credits": { name: "Stayed for the credits", how: "Watch the home page credits to the end" },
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
    sound: boolean
}

const KEY = "projectionist"
const EMPTY: Progress = { trophies: [], lit: [], skills: [], takes: 1, x: null, sound: true }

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
            x: Number.isFinite(saved.x) ? saved.x : null,
            sound: saved.sound !== false,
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
        localStorage.setItem(KEY, JSON.stringify(state))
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

// Opening the game from anywhere: hero menu, home section, command palette,
// the walking projectionist, and the rooftop doors
const OPEN = "projectionist:open"
/** With `x`, skips the title screen and starts there, such as at a rooftop door */
export const openGame = (x?: number) => window.dispatchEvent(new CustomEvent(OPEN, { detail: x }))
export function onOpenGame(listener: (x?: number) => void) {
    // An event sent without a detail carries null, not undefined
    const handle = (e: Event) => listener((e as CustomEvent<number | null>).detail ?? undefined)
    window.addEventListener(OPEN, handle)
    return () => window.removeEventListener(OPEN, handle)
}
