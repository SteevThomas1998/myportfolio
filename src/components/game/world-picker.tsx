"use client"

import * as Dialog from "@radix-ui/react-dialog"
import { Lock } from "lucide-react"
import { modeOf, runOf, useProgress } from "@/lib/game/progress"
import { clock, MODE_NAMES } from "@/lib/game/share"
import type { WorldId } from "@/lib/game/world"
import { cn } from "@/lib/utils"

/** `art` is the picture in public/cinema/travel/landmarks.webp. Worlds without an id are still to come. */
const WORLDS: { id?: WorldId; name: string; art: number; about: string }[] = [
    { id: "manchester", name: "Manchester", art: 0, about: "Four cinemas, four projects, and Legacy Code on the last roof." },
    { id: "kerala", name: "Kerala and Kochi", art: 1, about: "Houseboats, tides and rope swings. My degree and first jobs, guarded by the Plugin Hydra." },
    { id: "istanbul", name: "Istanbul", art: 4, about: "Zip lines, awnings and loose tiles. My certificates and toolkit, kept from you by the Two-Faced API." },
    { id: "dublin", name: "Dublin", art: 2, about: "My Master's, and a shop to carry over the Liffey a box at a time. Then run: The Migration is behind you." },
]

export function WorldPicker({ at, onPick }: { at: WorldId; onPick: (world: WorldId) => void }) {
    const progress = useProgress()
    const mode = modeOf(progress)
    return (
        <>
            <Dialog.Title className="pr-10 font-display text-4xl leading-none sm:text-5xl">Choose a world</Dialog.Title>
            <p className="mt-3 text-lg text-reel-bone/80">Each one is a place I&apos;ve lived or been to, with a chapter of my story in it. The departures board at the end of each leads to the next.</p>
            <ul className="mt-7 grid gap-5 px-[3px] sm:grid-cols-2">
                {WORLDS.map(({ id, name, art, about }) => {
                    const run = id && runOf(progress, id)
                    const best = run?.best[mode]
                    const inside = (
                        <>
                            <span
                                aria-hidden
                                className={cn("block h-24 w-24 shrink-0 bg-[url(/cinema/travel/landmarks.webp)] bg-no-repeat [background-size:800%_100%]", !id && "world-locked")}
                                style={{ backgroundPosition: `${(art / 7) * 100}% 0` }}
                            />
                            <span className="min-w-0">
                                <span className="block font-display text-xl leading-tight">{name}</span>
                                <span className="mt-1.5 block text-base leading-snug text-reel-bone/85">{about}</span>
                                <span className={cn("mt-2 flex items-center gap-2 font-pixel text-xs uppercase", id ? "text-reel-sodium" : "text-reel-bone/75")}>
                                    {!id ? <><Lock className="h-3.5 w-3.5" aria-hidden /> Not built yet</>
                                        : id === at ? "You are here"
                                        : best !== undefined ? `Best ${clock(best)} on ${MODE_NAMES[mode]}`
                                        : run?.lit.length ? "Carry on" : "Play"}
                                </span>
                            </span>
                        </>
                    )
                    const box = "flex w-full items-center gap-4 bg-reel-ink p-4 text-left"
                    return (
                        <li key={name}>
                            {id ? <button type="button" onClick={() => onPick(id)} className={cn("pixel-btn h-full pb-5", id === at && "pixel-hot", box)}>{inside}</button>
                                : <div className={cn("pixel h-full", box)}>{inside}</div>}
                        </li>
                    )
                })}
            </ul>
        </>
    )
}
