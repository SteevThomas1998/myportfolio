"use client"

import type { KeyboardEvent } from "react"
import { openGame } from "@/lib/game/progress"

const item =
    "group flex min-h-10 items-center gap-3 font-mono text-[11px] uppercase tracking-[0.25em] text-reel-bone/85 outline-none hover:text-reel-sodium focus-visible:text-reel-sodium sm:text-xs"
const cursor = (
    <span aria-hidden className="w-3 -translate-x-1 text-reel-sodium opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100">
        ▸
    </span>
)

/** The opening shot's main menu. Tab in, then arrow keys move between items like a game menu. */
export function TitleMenu() {
    const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
        const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0
        if (!step) return
        e.preventDefault()
        const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("a, button"))
        const at = items.indexOf(document.activeElement as HTMLElement)
        items[(at + step + items.length) % items.length]?.focus()
    }

    return (
        <nav aria-label="Main menu" onKeyDown={onKeyDown} className="-ml-6 grid shrink-0 grid-cols-2 gap-x-6 sm:ml-0 sm:grid-cols-1">
            <button type="button" onClick={() => openGame()} className={item}>{cursor}Play the scene</button>
            <a href="#work" className={item}>{cursor}Select a reel</a>
            <a href="#credits" className={item}>{cursor}Roll credits</a>
            <a href="#contact" className={item}>{cursor}Get in touch</a>
        </nav>
    )
}
