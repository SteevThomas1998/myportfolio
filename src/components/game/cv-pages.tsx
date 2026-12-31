"use client"

import * as Dialog from "@radix-ui/react-dialog"
import Link from "next/link"
import { chaptersOf, pageCount, pagesOf } from "@/lib/game/cv"
import { PLACES } from "@/lib/game/places"
import type { RunSave } from "@/lib/game/progress"
import type { WorldId } from "@/lib/game/world"
import { cn } from "@/lib/utils"

type Page = ReturnType<typeof pagesOf>[number]
function Pages({ pages, found }: { pages: Page[]; found: string[] }) {
    if (!pages.length) return null
    return (
        <ul className="mt-3 space-y-2">
            {pages.map(([key, p]) => (
                <li key={key} className={cn("flex gap-3 text-base leading-snug", found.includes(key) ? "text-reel-bone/90" : "text-reel-bone/70")}>
                    <span aria-hidden className="font-pixel text-reel-sodium">{found.includes(key) ? "■" : "□"}</span>
                    {found.includes(key) ? p.text : "Page not found yet"}
                </li>
            ))}
        </ul>
    )
}

/** A world's pages as they stand, with gaps for the ones he hasn't found */
export function CvPages({ world, run, button }: { world: WorldId; run: RunSave; button: string }) {
    const words = PLACES[world].pages
    const allPages = pageCount(world)
    const pages = pagesOf(world)
    const have = run.lit.length + run.found.length
    return (
        <>
            <Dialog.Title className="pr-10 font-display text-4xl leading-none sm:text-5xl">{words.title}</Dialog.Title>
            <p className="mt-3 text-lg text-reel-bone/80">
                {have === allPages ? words.all : `${have} of ${allPages} pages found. ${words.hint}`}
            </p>
            <ol className="mt-7 space-y-6">
                {chaptersOf(world).map(([id, c]) => {
                    const open = run.lit.includes(id)
                    return (
                        <li key={id} className="border-t border-reel-bone/20 pt-5">
                            <h3 className={cn("font-display text-2xl leading-tight", !open && "text-reel-bone/70")}>{open ? c.title : words.loose ? "A missing certificate" : "A missing chapter"}</h3>
                            <p className="mt-1 text-base text-reel-bone/75">{open ? `${c.where} · ${c.years}` : "Reach its signboard to read it."}</p>
                            <Pages pages={pages.filter(([, p]) => p.chapter === id)} found={run.found} />
                        </li>
                    )
                })}
                {words.loose && (
                    <li className="border-t border-reel-bone/20 pt-5">
                        <h3 className="font-display text-2xl leading-tight">{words.loose}</h3>
                        <Pages pages={pages.filter(([, p]) => !p.chapter)} found={run.found} />
                    </li>
                )}
            </ol>
            <div className="mt-8 flex flex-wrap gap-4">
                <Dialog.Close className={button}>{words.back}</Dialog.Close>
                <Link href="/about" className={button}>Read it all on About</Link>
            </div>
        </>
    )
}
