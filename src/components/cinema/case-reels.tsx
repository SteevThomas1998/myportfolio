"use client"

import Link from "next/link"
import Image from "next/image"
import { useRef, useState, type PointerEvent } from "react"
import {
    AnimatePresence,
    motion,
    useMotionValueEvent,
    useReducedMotion,
    useScroll,
    useSpring,
    useTransform,
    type MotionValue,
} from "framer-motion"
import { reelArt, reels, type Reel } from "@/lib/reels"
import { useProgress } from "@/lib/game/progress"

function FilmFrame({ reel, p, reduce }: { reel: Reel; p: MotionValue<number>; reduce: boolean | null }) {
    const y = useTransform(p, [0, 1], ["4%", "-4%"])
    const scale = useTransform(p, [0, 0.3], [1.06, 1])
    const clip = useTransform(p, [0, 0.18], ["inset(18% 12% 18% 12%)", "inset(0% 0% 0% 0%)"])
    const sprocketY = useTransform(p, [0, 1], ["0px", "-440px"])
    // The frame tips towards the pointer like a print held in the hand
    const rotateX = useSpring(0, { stiffness: 140, damping: 18 })
    const rotateY = useSpring(0, { stiffness: 140, damping: 18 })
    const onPointerMove = (e: PointerEvent<HTMLElement>) => {
        if (reduce || e.pointerType === "touch") return
        const box = e.currentTarget.getBoundingClientRect()
        rotateY.set(((e.clientX - box.left) / box.width - 0.5) * 9)
        rotateX.set((0.5 - (e.clientY - box.top) / box.height) * 7)
    }
    const settle = () => {
        rotateX.set(0)
        rotateY.set(0)
    }

    return (
        <motion.div
            onPointerMove={onPointerMove}
            onPointerLeave={settle}
            style={reduce ? undefined : { clipPath: clip, rotateX, rotateY, transformPerspective: 1100 }}
            className="relative flex h-full w-full gap-0 bg-[rgb(var(--reel-film))] shadow-[0_40px_120px_-30px_rgb(var(--reel-sodium)/0.3)]"
        >
            <motion.div style={reduce ? undefined : { backgroundPositionY: sprocketY }} className="sprockets w-5 shrink-0 sm:w-7" />
            <div className="relative flex-1 overflow-hidden">
                <motion.div style={reduce ? undefined : { y, scale }} className="absolute inset-[-5%]">
                    <Image
                        src={reel.image}
                        alt={`${reel.title} screenshot`}
                        fill
                        sizes="(min-width: 1024px) 55vw, 100vw"
                        className="object-cover object-top"
                    />
                </motion.div>
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-reel-ink/70 via-transparent to-transparent" />
            </div>
            <motion.div style={reduce ? undefined : { backgroundPositionY: sprocketY }} className="sprockets w-5 shrink-0 sm:w-7" />
        </motion.div>
    )
}

function ReelScene({ reel, index }: { reel: Reel; index: number }) {
    const ref = useRef<HTMLElement>(null)
    const reduce = useReducedMotion()
    const [act, setAct] = useState(0)
    const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start start", "end end"] })

    useMotionValueEvent(p, "change", (v) => setAct(v < 0.36 ? 0 : v < 0.68 ? 1 : 2))

    const numberY = useTransform(p, [0, 1], ["30%", "-30%"])
    const progress = useTransform(p, [0, 1], ["0%", "100%"])
    const number = String(index + 1).padStart(2, "0")

    return (
        <section ref={ref} id={`reel-${reel.slug}`} className="relative h-[340vh]" aria-label={`Reel ${number}: ${reel.title}`}>
            <div className="sticky top-0 flex h-[100svh] flex-col overflow-hidden px-4 pb-6 pt-20 sm:px-[6vw] lg:grid lg:grid-cols-[1.25fr_1fr] lg:items-center lg:gap-[5vw] lg:pb-12">
                {/* Giant outlined reel number drifting behind */}
                <motion.span
                    aria-hidden
                    style={reduce ? undefined : { y: numberY }}
                    className="text-outline pointer-events-none absolute -right-[4vw] top-[8vh] select-none font-display text-[42vw] leading-none lg:text-[30vw]"
                >
                    {number}
                </motion.span>

                {/* Picture */}
                <div className="relative h-[32svh] w-full shrink-0 lg:h-[68vh]">
                    <FilmFrame reel={reel} p={p} reduce={reduce} />
                    <div className="absolute -bottom-6 left-0 flex w-full justify-between font-pixel text-[11px] uppercase tracking-[0.02em] text-reel-bone/75">
                        <span>Reel {number} / {String(reels.length).padStart(2, "0")}</span>
                        <span>{reel.genre} · {reel.year}</span>
                    </div>
                </div>

                {/* Narration */}
                <div className="relative mt-10 flex flex-1 flex-col lg:mt-0 lg:h-[68vh] lg:justify-between">
                    <div>
                        <h2 className="font-display text-[clamp(2.25rem,6vw,5.5rem)] leading-[0.9] text-reel-bone">
                            {reel.title}
                        </h2>
                        <p className="mt-2 max-w-md font-sans text-sm italic sm:mt-3 text-reel-bone/60 sm:text-lg">{reel.logline}</p>
                    </div>

                    <div className="relative mt-4 min-h-[10rem] flex-1 lg:mt-0 lg:flex-none">
                        <AnimatePresence mode="wait">
                            <motion.div
                                key={act}
                                initial={{ opacity: 0, y: 24, filter: "blur(6px)" }}
                                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                                exit={{ opacity: 0, y: -16, filter: "blur(6px)" }}
                                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                            >
                                <p className="font-pixel text-[11px] uppercase tracking-[0.02em] text-reel-sodium sm:text-[13px]">
                                    {reel.acts[act].label}
                                </p>
                                <h3 className="mt-2 font-display text-xl leading-tight text-reel-bone sm:text-3xl">
                                    {reel.acts[act].heading}
                                </h3>
                                <p className="mt-2 max-w-lg font-sans text-[14px] leading-relaxed text-reel-bone/70 sm:text-lg">
                                    {reel.acts[act].body}
                                </p>
                            </motion.div>
                        </AnimatePresence>
                    </div>

                    <div className="space-y-4">
                        {/* Act scrubber */}
                        <div className="flex items-center gap-3 font-pixel text-[11px] uppercase tracking-[0.02em] text-reel-bone/75">
                            {reel.acts.map((a, i) => (
                                <span key={a.label} className={i === act ? "text-reel-bone" : ""}>
                                    {["I", "II", "III"][i]}
                                </span>
                            ))}
                            <span className="relative h-px flex-1 bg-reel-bone/15">
                                <motion.span style={{ width: progress }} className="absolute inset-y-0 left-0 bg-reel-sodium" />
                            </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <p className="font-pixel text-[11px] uppercase tracking-[0.02em] text-reel-bone/75 sm:text-xs">
                                {reel.stack.join(" · ")}
                            </p>
                            <Link
                                href={`/projects/${reel.slug}`}
                                className="group inline-flex items-center gap-2 border-b border-reel-sodium/50 py-3 font-pixel text-xs uppercase tracking-[0.02em] text-reel-sodium hover:border-reel-sodium"
                            >
                                Watch the full cut
                                <span className="transition-transform group-hover:translate-x-1">→</span>
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    )
}

/** Level select: jump straight to a reel. Screens lit in The Projectionist show as lit here. */
function ReelSelect() {
    const { lit } = useProgress()
    return (
        <ul className="grid grid-cols-2 gap-3 px-4 pb-16 sm:gap-5 sm:px-[6vw] lg:grid-cols-4">
            {reels.map((reel) => (
                <li key={reel.slug}>
                    <a href={`#reel-${reel.slug}`} className="reel-night group block outline-none">
                        <span className="relative block aspect-[4/5] overflow-hidden bg-reel-ink ring-reel-sodium ring-offset-4 ring-offset-reel-page group-hover:ring-2 group-focus-visible:ring-2">
                            <Image
                                src={reelArt(reel.slug)!.poster}
                                alt=""
                                fill
                                sizes="(min-width: 1024px) 22vw, 46vw"
                                className="object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none"
                            />
                            <span className="absolute inset-0 bg-gradient-to-t from-reel-ink via-reel-ink/20 to-transparent" />
                            <span className="absolute inset-x-3 bottom-3 text-reel-bone sm:inset-x-5 sm:bottom-5">
                                <span className="block font-display text-2xl leading-none sm:text-3xl">{reel.title}</span>
                                <span className="mt-1.5 block font-sans text-sm text-reel-bone/75">
                                    {reel.genre}
                                    {lit.includes(reel.slug) && <span className="text-reel-sodium">, screen lit</span>}
                                </span>
                            </span>
                        </span>
                    </a>
                </li>
            ))}
        </ul>
    )
}

export function CaseReels() {
    return (
        <div id="work">
            <div className="flex flex-col items-center px-4 pb-10 pt-24 text-center">
                <p className="font-pixel text-[11px] uppercase tracking-[0.02em] text-reel-sodium sm:text-[13px]">Now showing</p>
                <h2 className="mt-4 font-display text-[clamp(2.75rem,8vw,7.5rem)] italic leading-none text-reel-bone">
                    Four reels
                </h2>
                <p className="mt-4 max-w-md font-sans text-reel-bone/70">
                    Selected work, told in three acts each. Pick one, or keep scrolling.
                </p>
            </div>
            <ReelSelect />
            {reels.map((reel, i) => (
                <ReelScene key={reel.slug} reel={reel} index={i} />
            ))}
            <div className="flex justify-center pb-24 pt-4">
                <Link
                    href="/projects"
                    className="inline-block py-3 font-pixel text-[13px] uppercase tracking-[0.02em] text-reel-bone/75 underline-offset-8 hover:text-reel-sodium hover:underline"
                >
                    Full filmography →
                </Link>
            </div>
        </div>
    )
}
