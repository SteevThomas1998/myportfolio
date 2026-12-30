"use client"

import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { useReducedMotion } from "framer-motion"
import { doorFor } from "@/lib/game/level"
import { openGame } from "@/lib/game/progress"

// Sprite sheet: 16 run frames then the standing pose, drawn at half size
const CELL = { w: 66, h: 72, cols: 6 }
const RUN_FRAMES = 16
const IDLE = 16
/** Page pixels scrolled per run frame */
const STRIDE = 26
/** Room kept free on the right for the AI assistant button */
const LAUNCHER = 190
const EDGE = 8

/**
 * The projectionist runs along a rooftop at the foot of the window as the page
 * scrolls, lighting its windows behind him. When the scrolling stops he ducks
 * behind the parapet, so he never sits on top of anything being read.
 * Press him to jump into the game, at this page's rooftop door if it has one.
 */
export function Walker() {
    const pathname = usePathname()
    const reduce = useReducedMotion()
    const root = useRef<HTMLDivElement>(null)
    const hero = useRef<HTMLButtonElement>(null)
    const sprite = useRef<HTMLSpanElement>(null)
    const windows = useRef<HTMLDivElement>(null)
    const [shown, setShown] = useState(false)
    const door = doorFor(pathname)

    useEffect(() => {
        let raf = 0
        let duck: ReturnType<typeof setTimeout>
        let x = -1
        let run = 0
        let lastY = window.scrollY

        const pose = (frame: number) => {
            if (sprite.current) {
                sprite.current.style.backgroundPosition = `${-(frame % CELL.cols) * CELL.w}px ${-Math.floor(frame / CELL.cols) * CELL.h}px`
            }
        }

        const tick = () => {
            raf = 0
            const range = document.documentElement.scrollHeight - window.innerHeight
            const y = window.scrollY
            // On the home page he waits for the title menu to clear
            // He steps aside where a scene has him running full size
            const level = document.querySelector("[data-level]")?.getBoundingClientRect()
            const starring = !!level?.height && level.top < window.innerHeight * 0.6 && level.bottom > window.innerHeight * 0.6
            const visible = pathname !== "/play" && range > 400 && !starring && (pathname !== "/" || y > window.innerHeight * 0.4)
            setShown(visible)
            const progress = range > 0 ? Math.min(1, Math.max(0, y / range)) : 0
            // Windows light up to where he stands, then all of them at the end
            const light = (px: number) => {
                if (windows.current) windows.current.style.clipPath = `inset(0 ${progress > 0.995 ? 0 : window.innerWidth - px}px 0 0)`
            }

            const target = EDGE + progress * Math.max(0, window.innerWidth - LAUNCHER - CELL.w - EDGE)
            const scrolled = y - lastY
            lastY = y
            if (reduce) {
                // No running: he stands ducked at the start and only the windows change
                pose(IDLE)
                light(progress * window.innerWidth)
                return
            }
            x = x < 0 ? target : x + (target - x) * 0.18
            light(x + CELL.w / 2)
            if (hero.current) hero.current.style.transform = `translateX(${x}px)`
            if (scrolled) {
                run += Math.min(Math.abs(scrolled) / STRIDE, 1)
                pose(Math.floor(run) % RUN_FRAMES)
                if (sprite.current) sprite.current.style.scale = scrolled < 0 ? "-1 1" : "1 1"
                root.current?.setAttribute("data-up", "")
                clearTimeout(duck)
                duck = setTimeout(() => {
                    pose(IDLE)
                    root.current?.removeAttribute("data-up")
                }, 450)
            }
            if (scrolled || Math.abs(target - x) > 0.5) raf = requestAnimationFrame(tick)
        }
        const wake = () => {
            raf ||= requestAnimationFrame(tick)
        }

        pose(IDLE)
        wake()
        window.addEventListener("scroll", wake, { passive: true })
        // Images and fonts change the page's height after it loads
        const resized = new ResizeObserver(wake)
        resized.observe(document.body)
        return () => {
            cancelAnimationFrame(raf)
            clearTimeout(duck)
            window.removeEventListener("scroll", wake)
            resized.disconnect()
        }
    }, [pathname, reduce])

    return (
        <div ref={root} className="walker" data-shown={shown || undefined}>
            <button
                ref={hero}
                type="button"
                tabIndex={shown ? 0 : -1}
                aria-label={door ? `Play The Projectionist from the ${door.label} door` : "Play The Projectionist"}
                title="Play The Projectionist"
                onClick={() => openGame(door?.x)}
                className="walker-hero"
            >
                <span ref={sprite} aria-hidden className="walker-sprite" />
            </button>
            <div aria-hidden className="walker-roof">
                <div ref={windows} className="walker-lights" />
            </div>
        </div>
    )
}
