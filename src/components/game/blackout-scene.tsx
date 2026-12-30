"use client"

import { useEffect, useRef, type PointerEvent } from "react"
import { motion, useInView, useMotionTemplate, useReducedMotion, useSpring } from "framer-motion"
import { useProgress } from "@/lib/game/progress"
import { cinemas } from "@/lib/game/level"

/**
 * Manchester in a power cut. The pointer is a searchlight: two aligned
 * Higgsfield plates, lights off and lights on, with the lit one showing
 * through a soft mask. Leads into the playable scene.
 */
export function BlackoutScene({ as: Heading = "h2" }: { as?: "h1" | "h2" }) {
    const ref = useRef<HTMLElement>(null)
    const pointerAt = useRef(0)
    const reduce = useReducedMotion()
    const visible = useInView(ref)
    const { lit } = useProgress()
    const x = useSpring(70, { stiffness: 90, damping: 20 })
    const y = useSpring(55, { stiffness: 90, damping: 20 })
    const mask = useMotionTemplate`radial-gradient(circle max(24vmin, 190px) at ${x}% ${y}%, #000 25%, transparent 100%)`

    // With no pointer around (or on touch), the light sweeps the skyline by itself
    useEffect(() => {
        if (reduce || !visible) return
        const id = setInterval(() => {
            const t = performance.now()
            if (t - pointerAt.current < 2500) return
            x.set(60 + Math.sin(t / 2600) * 30)
            y.set(56 + Math.sin(t / 1700) * 9)
        }, 120)
        return () => clearInterval(id)
    }, [reduce, visible, x, y])

    const onPointerMove = (e: PointerEvent<HTMLElement>) => {
        const box = e.currentTarget.getBoundingClientRect()
        pointerAt.current = performance.now()
        x.set(((e.clientX - box.left) / box.width) * 100)
        y.set(((e.clientY - box.top) / box.height) * 100)
    }

    const restored = lit.length === cinemas.length
    const plate = "absolute inset-0 bg-cover bg-[position:70%_center]"

    return (
        <section
            ref={ref}
            id="play"
            onPointerMove={onPointerMove}
            className="reel-night relative flex min-h-[100svh] items-end overflow-hidden bg-reel-ink text-reel-bone"
            aria-label="The Projectionist, a playable scene"
        >
            <div aria-hidden className={plate} style={{ backgroundImage: "url(/cinema/game/blackout.webp)" }} />
            <motion.div
                aria-hidden
                className={plate}
                style={{
                    backgroundImage: "url(/cinema/hero-plate.webp)",
                    ...(restored ? {} : { maskImage: mask, WebkitMaskImage: mask }),
                }}
            />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-reel-ink via-reel-ink/30 to-transparent" />

            <div className="relative w-full px-4 pb-40 pt-32 sm:px-[6vw] sm:pb-20">
                <Heading className="max-w-4xl font-display text-[clamp(2.75rem,8vw,7.5rem)] leading-[0.92]">
                    {restored ? "You brought the lights back." : <>The power&apos;s out. <span className="italic">Find the lights.</span></>}
                </Heading>
                <p className="mt-5 max-w-xl font-sans text-lg text-reel-bone/80 sm:text-xl">
                    Play The Projectionist: a short run across the Manchester rooftops, switching on four cinema screens.
                    Each one is showing a project I built.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
                    <button
                        type="button"
                        onClick={() => window.location.assign("/")}
                        className="min-h-12 bg-reel-sodium px-8 font-pixel text-[13px] uppercase tracking-[0.02em] text-reel-ink outline-none hover:bg-reel-bone focus-visible:ring-2 focus-visible:ring-reel-bone focus-visible:ring-offset-4 focus-visible:ring-offset-reel-ink"
                    >
                        {lit.length > 0 && !restored ? "Continue" : "Play the scene"}
                    </button>
                    <p className="font-sans text-reel-bone/70">
                        {lit.length > 0
                            ? `${lit.length} of ${cinemas.length} screens lit`
                            : "Two minutes. Keyboard, touch or gamepad."}
                    </p>
                </div>
            </div>
        </section>
    )
}
