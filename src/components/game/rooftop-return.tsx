"use client"

import Image from "next/image"
import { usePathname } from "next/navigation"
import { doorFor } from "@/lib/game/level"
import { openGame } from "@/lib/game/progress"

/** At the foot of each page that has a rooftop door in the game: the way back up to it. */
export function RooftopReturn() {
    const door = doorFor(usePathname())
    if (!door) return null

    return (
        <section aria-label="Back to the rooftops" className="reel-night relative overflow-hidden bg-reel-ink text-reel-bone">
            <div
                aria-hidden
                className="absolute inset-0 bg-cover bg-[position:70%_35%] opacity-60"
                style={{ backgroundImage: "url(/cinema/game/blackout.webp)" }}
            />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-reel-ink via-reel-ink/70 to-transparent" />
            <div className="relative flex flex-col gap-8 px-4 pt-14 sm:flex-row sm:items-end sm:justify-between sm:px-[6vw]">
                <div className="sm:pb-14">
                    <h2 className="font-display text-[clamp(2.25rem,5vw,4.5rem)] italic leading-none">There&apos;s a way up.</h2>
                    <p className="mt-3 max-w-md font-serif text-lg text-reel-bone/80">
                        This page has a door on the rooftops in The Projectionist. Step through and carry on from there.
                    </p>
                    <button
                        type="button"
                        onClick={() => openGame(door.x)}
                        className="mt-6 min-h-12 border border-reel-sodium px-6 font-mono text-xs uppercase tracking-[0.2em] text-reel-sodium outline-none hover:bg-reel-sodium hover:text-reel-ink focus-visible:bg-reel-sodium focus-visible:text-reel-ink"
                    >
                        Climb to the rooftop
                    </button>
                </div>
                <Image src="/cinema/game/door.webp" alt="" width={620} height={555} sizes="16rem" className="h-auto w-52 self-center sm:w-64 sm:self-end" />
            </div>
        </section>
    )
}
