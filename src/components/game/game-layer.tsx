"use client"

import dynamic from "next/dynamic"
import { usePathname } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Trophy } from "lucide-react"
import { Walker } from "./walker"
import { onOpenGame, onUnlock, trophies, unlock, type TrophyId } from "@/lib/game/progress"

// The game and its engine only load once someone presses play
const Projectionist = dynamic(() => import("./projectionist").then((m) => m.Projectionist), { ssr: false })

const CODE = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "KeyB", "KeyA"]

/** Site-wide game layer: the playable scene, trophy pop-ups, and one old secret. */
export function GameLayer() {
    const pathname = usePathname()
    // Where to start from: null is closed, no `x` is the title screen
    const [open, setOpen] = useState<{ x?: number } | null>(null)
    const [queue, setQueue] = useState<TrophyId[]>([])
    const id = queue[0]

    useEffect(() => onOpenGame((x) => setOpen({ x })), [])
    const close = useCallback(() => setOpen(null), [])
    useEffect(() => onUnlock((id) => setQueue((q) => [...q, id])), [])

    useEffect(() => {
        if (!id) return
        const t = setTimeout(() => setQueue((q) => q.slice(1)), 3600)
        return () => clearTimeout(t)
    }, [id])

    useEffect(() => {
        if (pathname === "/travel") unlock("location-scout")
        else if (pathname.startsWith("/blog/")) unlock("directors-notes")
    }, [pathname])

    useEffect(() => {
        let at = 0
        const onKey = (e: KeyboardEvent) => {
            at = e.code === CODE[at] ? at + 1 : e.code === CODE[0] ? 1 : 0
            if (at < CODE.length) return
            at = 0
            document.documentElement.classList.toggle("crt")
            unlock("old-school")
        }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [])

    return (
        <>
            <Walker />
            {open && <Projectionist startAt={open.x} onClose={close} />}
            <div className="pointer-events-none fixed left-4 top-20 z-[110] sm:left-8" role="status">
                <AnimatePresence mode="wait">
                    {id && (
                        <motion.div
                            key={id}
                            initial={{ opacity: 0, x: -40 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -40 }}
                            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                            className="reel-night flex items-center gap-4 border border-reel-sodium/50 bg-reel-ink/95 py-3 pl-4 pr-6 text-reel-bone"
                        >
                            <Trophy className="h-6 w-6 shrink-0 text-reel-sodium" aria-hidden />
                            <div>
                                <p className="font-display text-xl leading-tight">{trophies[id].name}</p>
                                <p className="font-serif text-sm text-reel-bone/70">
                                    <span className="sr-only">Trophy unlocked: </span>
                                    {id === "old-school" ? "You know the code" : trophies[id].how}
                                </p>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </>
    )
}
