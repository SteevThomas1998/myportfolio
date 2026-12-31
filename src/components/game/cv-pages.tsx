"use client"

import * as Dialog from "@radix-ui/react-dialog"
import Link from "next/link"
import { chapters, loosePages } from "@/lib/game/cv"
import type { RunSave } from "@/lib/game/progress"
import { cn } from "@/lib/utils"

export const allPages = Object.keys(chapters).length + Object.keys(loosePages).length

/** The CV as it stands, with gaps for the pages he hasn't found */
export function CvPages({ run, button }: { run: RunSave; button: string }) {
    const have = run.lit.length + run.found.length
    return (
        <>
            <Dialog.Title className="pr-10 font-display text-4xl leading-none sm:text-5xl">Steev&apos;s CV</Dialog.Title>
            <p className="mt-3 text-lg text-reel-bone/80">
                {have === allPages ? "Every page from Kerala and Kochi." : `${have} of ${allPages} pages found. Terminals hold the chapters, and the rest are loose on the water.`}
            </p>
            <ol className="mt-7 space-y-6">
                {Object.entries(chapters).map(([id, c]) => {
                    const open = run.lit.includes(id)
                    const pages = Object.entries(loosePages).filter(([, p]) => p.chapter === id)
                    return (
                        <li key={id} className="border-t border-reel-bone/20 pt-5">
                            <h3 className={cn("font-display text-2xl leading-tight", !open && "text-reel-bone/70")}>{open ? c.title : "A missing chapter"}</h3>
                            <p className="mt-1 text-base text-reel-bone/75">{open ? `${c.where} · ${c.years}` : "Fix its terminal to read it."}</p>
                            {pages.length > 0 && (
                                <ul className="mt-3 space-y-2">
                                    {pages.map(([key, p]) => (
                                        <li key={key} className={cn("flex gap-3 text-base leading-snug", run.found.includes(key) ? "text-reel-bone/90" : "text-reel-bone/70")}>
                                            <span aria-hidden className="font-pixel text-reel-sodium">{run.found.includes(key) ? "■" : "□"}</span>
                                            {run.found.includes(key) ? p.text : "Page not found yet"}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </li>
                    )
                })}
            </ol>
            <div className="mt-8 flex flex-wrap gap-4">
                <Dialog.Close className={button}>Back to the water</Dialog.Close>
                <Link href="/about" className={button}>Read it all on About</Link>
            </div>
        </>
    )
}
