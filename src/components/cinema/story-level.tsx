"use client"

import Image from "next/image"
import { useEffect, useRef, useState } from "react"
import { useInView } from "framer-motion"
import { ChapterScene } from "@/components/cinema/chapter-scene"
import { openGame } from "@/lib/game/progress"
import { stops } from "@/lib/story"
import { cn } from "@/lib/utils"

// The game's sprite sheet: 16 run frames, then the standing pose
const COLS = 6
const RUN_FRAMES = 16
const IDLE = 16
/** Page pixels scrolled per run frame */
const STRIDE = 24
/** Panels are 21:9 and overlap by this share of their width, dissolving into each other */
const RATIO = 21 / 9
const OVERLAP = 0.16
const STEP = 1 - OVERLAP
/** Where he runs, as a share of the window's width */
const HERO_AT = { wide: 0.3, narrow: 0.26 }

const clamp = (v: number) => Math.min(1, Math.max(0, v))

/** Sizes read from the page: phone browsers change the window's height as their toolbars move */
function measure(track: HTMLElement) {
    const vw = window.innerWidth
    const panel = track.firstElementChild?.clientWidth ?? window.innerHeight * RATIO
    return {
        panel,
        hero: vw * (vw < 768 ? HERO_AT.narrow : HERO_AT.wide),
        distance: panel * (1 + STEP * (stops.length - 1)) - vw,
    }
}

/**
 * The story so far as a side-scrolling level. Scrolling down runs the
 * projectionist from Kerala to Manchester, and each place's lights come on as
 * he gets there. Visitors who prefer less motion get the same chapters stacked.
 */
export function StoryLevel() {
    const section = useRef<HTMLElement>(null)
    const track = useRef<HTMLDivElement>(null)
    const sprite = useRef<HTMLDivElement>(null)
    const lit = useRef<(HTMLDivElement | null)[]>([])
    const [at, setAt] = useState(0)
    // The plates are large, so they wait until the level is a screen away
    const near = useInView(section, { once: true, margin: "100% 0px" })

    useEffect(() => {
        const el = section.current
        if (!el) return
        let raf = 0
        let rest: ReturnType<typeof setTimeout>
        let last = window.scrollY
        let run = 0

        const pose = (frame: number) => {
            if (sprite.current) sprite.current.style.backgroundPosition = `${((frame % COLS) / (COLS - 1)) * 100}% ${(Math.floor(frame / COLS) / 2) * 100}%`
        }

        const draw = () => {
            raf = 0
            if (!track.current) return
            const { panel, hero, distance } = measure(track.current)
            const box = el.getBoundingClientRect()
            const p = clamp(-box.top / (box.height - window.innerHeight))
            const x = p * distance
            track.current.style.transform = `translate3d(${-x}px, 0, 0)`

            // How far he is into each panel decides how brightly it is lit
            const walked = x + hero
            lit.current.forEach((node, i) => {
                const into = (walked - i * panel * STEP) / panel
                if (node) node.style.opacity = i === 0 ? String(clamp(p * 14)) : String(clamp((into - OVERLAP * 0.4) / 0.2))
            })
            setAt(Math.min(stops.length - 1, Math.max(0, Math.floor((walked / panel - OVERLAP * 0.5) / STEP))))

            const scrolled = window.scrollY - last
            last = window.scrollY
            if (scrolled && p > 0 && p < 1) {
                run += Math.min(Math.abs(scrolled) / STRIDE, 1)
                pose(Math.floor(run) % RUN_FRAMES)
                if (sprite.current) sprite.current.style.scale = scrolled < 0 ? "-1 1" : "1 1"
                clearTimeout(rest)
                rest = setTimeout(() => pose(IDLE), 180)
            }
        }
        const wake = () => {
            raf ||= requestAnimationFrame(draw)
        }

        pose(IDLE)
        wake()
        window.addEventListener("scroll", wake, { passive: true })
        window.addEventListener("resize", wake)
        return () => {
            cancelAnimationFrame(raf)
            clearTimeout(rest)
            window.removeEventListener("scroll", wake)
            window.removeEventListener("resize", wake)
        }
    }, [near])

    /** Scroll to the point where he is well into a stop */
    const goTo = (i: number) => {
        const el = section.current
        if (!el || !track.current) return
        const { panel, hero, distance } = measure(track.current)
        const x = i * panel * STEP + panel * 0.42 - hero
        const top = window.scrollY + el.getBoundingClientRect().top
        window.scrollTo({ top: top + clamp(x / distance) * (el.offsetHeight - window.innerHeight), behavior: "smooth" })
    }

    return (
        <>
            <section
                ref={section}
                data-level
                aria-label="The story so far, from Kerala to Manchester"
                className="reel-night relative h-[720vh] bg-reel-ink md:h-[560vh] text-reel-bone motion-reduce:hidden"
            >
                <div className="sticky top-0 h-[100svh] overflow-hidden supports-[height:100dvh]:h-[100dvh]">
                    <div ref={track} aria-hidden className="absolute inset-y-0 left-0 flex will-change-transform">
                        {near && stops.map((stop, i) => (
                            <div
                                key={stop.id}
                                className={cn("story-panel relative h-full shrink-0", i === 0 && "story-panel-first", i === stops.length - 1 && "story-panel-last")}
                                style={{ width: `${RATIO * 100}svh`, marginLeft: i ? `${-RATIO * OVERLAP * 100}svh` : 0 }}
                            >
                                <Image src={`/cinema/story/${stop.id}-dark.webp`} alt="" fill sizes="234vh" loading="eager" className="object-cover" />
                                <div ref={(node) => { lit.current[i] = node }} className="absolute inset-0 opacity-0">
                                    <Image src={`/cinema/story/${stop.id}.webp`} alt="" fill sizes="234vh" loading="eager" className="object-cover" />
                                </div>
                            </div>
                        ))}
                    </div>
                    <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-reel-ink/85 via-reel-ink/25 via-50% to-transparent" />
                    {/* Holds the text clear of the buildings on wide screens */}
                    <div aria-hidden className="absolute left-0 top-0 hidden h-[75svh] w-[65vw] bg-[radial-gradient(ellipse_at_0%_30%,rgb(var(--reel-ink)/0.8),transparent_70%)] md:block" />

                    {/* Him, with the light he carries */}
                    <div aria-hidden className="absolute bottom-[4.5svh] left-[26%] -translate-x-1/2 md:left-[30%]">
                        <div className="absolute left-1/2 top-1/2 h-[70svh] w-[70svh] -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(closest-side,rgb(255_176_96/0.2),transparent)]" />
                        <div ref={sprite} className="story-hero relative" />
                    </div>

                    {/* The four chapters share one spot; the one he has reached is showing */}
                    <div className="absolute inset-x-4 top-20 sm:inset-x-[6vw] sm:top-[15svh]">
                        {stops.map((stop, i) => (
                            <article
                                key={stop.id}
                                className={cn(
                                    "absolute inset-x-0 top-0 max-w-4xl transition-[opacity,transform,visibility] duration-500 ease-out",
                                    i === at ? "visible opacity-100" : cn("invisible opacity-0", i < at ? "-translate-x-10" : "translate-x-10")
                                )}
                            >
                                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-reel-bone/80 sm:text-xs">
                                    <span className="text-reel-sodium">{stop.years}</span> {stop.place}
                                </p>
                                <h2 className="mt-3 font-display text-[clamp(2.25rem,5.5vw,5rem)] leading-[0.95]">{stop.heading}</h2>
                                <p className="mt-4 max-w-xl font-serif text-base leading-relaxed text-reel-bone/85 sm:text-xl">{stop.body}</p>
                                {i === stops.length - 1 && (
                                    <button
                                        type="button"
                                        onClick={() => openGame()}
                                        className="mt-5 min-h-11 border border-reel-sodium bg-reel-ink/50 px-5 font-mono text-xs uppercase tracking-[0.18em] text-reel-sodium outline-none hover:bg-reel-sodium hover:text-reel-ink focus-visible:bg-reel-sodium focus-visible:text-reel-ink"
                                    >
                                        Carry on across the rooftops
                                    </button>
                                )}
                            </article>
                        ))}
                    </div>

                    {/* Stop markers: how far he has come, and a way to jump */}
                    <nav aria-label="Jump to a place" className="absolute right-4 top-1/2 hidden -translate-y-1/2 flex-col items-end sm:right-[3vw] md:flex">
                        {stops.map((stop, i) => (
                            <button
                                key={stop.id}
                                type="button"
                                onClick={() => goTo(i)}
                                aria-current={i === at ? "step" : undefined}
                                className={cn(
                                    "flex min-h-11 items-center gap-3 font-serif text-lg outline-none [text-shadow:0_1px_10px_rgb(var(--reel-ink)),0_0_3px_rgb(var(--reel-ink))] hover:text-reel-sodium focus-visible:text-reel-sodium",
                                    i === at ? "text-reel-bone" : "text-reel-bone/80"
                                )}
                            >
                                {stop.name}
                                <span aria-hidden className={cn("h-3 w-3 border", i <= at ? "border-reel-sodium bg-reel-sodium shadow-[0_0_12px_rgb(var(--reel-sodium)/0.9)]" : "border-reel-bone/60")} />
                            </button>
                        ))}
                    </nav>
                </div>
            </section>

            <div className="hidden motion-reduce:block">
                {stops.map((stop, i) => (
                    <ChapterScene key={stop.id} chapter={{ ...stop, number: String(i + 1).padStart(2, "0"), image: `/cinema/story/${stop.id}.webp` }} />
                ))}
            </div>
        </>
    )
}
