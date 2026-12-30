"use client"

import * as Dialog from "@radix-ui/react-dialog"
import { Lock, Trophy, X } from "lucide-react"
import { trophies, trophyIds, useProgress } from "@/lib/game/progress"
import { cn } from "@/lib/utils"

/** Button with the trophy count, opening the full list. `label` spells it out for the mobile menu. */
export function TrophyCase({ label }: { label?: boolean }) {
    const { trophies: won } = useProgress()

    return (
        <Dialog.Root>
            <Dialog.Trigger
                aria-label={`Trophies, ${won.length} of ${trophyIds.length} won`}
                className="inline-flex h-10 min-w-10 items-center justify-center gap-2 border border-reel-bone/15 bg-reel-bone/[0.04] px-2.5 font-mono text-xs text-reel-bone/70 hover:border-reel-sodium/60 hover:text-reel-bone"
            >
                <Trophy className={cn("h-3.5 w-3.5", won.length > 0 && "text-reel-sodium")} />
                <span className="tabular-nums">{label && "Trophies "}{won.length}/{trophyIds.length}</span>
            </Dialog.Trigger>
            <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-[104] bg-black/70 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
                <Dialog.Content className="fixed left-1/2 top-1/2 z-[105] max-h-[85svh] w-[min(44rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-reel-bone/20 bg-reel-page p-6 text-reel-bone outline-none sm:p-10">
                    <Dialog.Title className="font-display text-4xl italic sm:text-5xl">Trophy cabinet</Dialog.Title>
                    <Dialog.Description className="mt-2 font-serif text-lg text-reel-bone/70">
                        {won.length === trophyIds.length
                            ? "Every last one. You have seen the whole site."
                            : `${won.length} of ${trophyIds.length} won. Look around the site and play the scene to find the rest.`}
                    </Dialog.Description>
                    <ul className="mt-6 grid gap-x-10 sm:grid-cols-2">
                        {trophyIds.map((id) => {
                            const has = won.includes(id)
                            const Icon = has ? Trophy : Lock
                            return (
                                <li key={id} className="flex items-start gap-4 border-t border-reel-bone/15 py-4">
                                    <Icon className={cn("mt-1 h-5 w-5 shrink-0", has ? "text-reel-sodium" : "text-reel-bone/40")} aria-hidden />
                                    <div>
                                        <p className={cn("font-display text-xl leading-tight", !has && "text-reel-bone/65")}>
                                            {trophies[id].name}
                                            <span className="sr-only">{has ? " (won)" : " (locked)"}</span>
                                        </p>
                                        <p className="mt-0.5 font-serif text-reel-bone/65">{trophies[id].how}</p>
                                    </div>
                                </li>
                            )
                        })}
                    </ul>
                    <Dialog.Close aria-label="Close" className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center text-reel-bone/60 hover:text-reel-sodium">
                        <X className="h-5 w-5" />
                    </Dialog.Close>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    )
}
