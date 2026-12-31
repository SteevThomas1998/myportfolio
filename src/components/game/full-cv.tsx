"use client"

import * as Dialog from "@radix-ui/react-dialog"
import Link from "next/link"
import type { ReactNode } from "react"
import { experience } from "@/lib/experience"
import { chapters, loosePages } from "@/lib/game/cv"
import { cinemas, skills } from "@/lib/game/level"
import { PLACES } from "@/lib/game/places"
import { useProgress } from "@/lib/game/progress"
import { foundOf, has, NOW, posters, totalOf } from "@/lib/game/record"
import type { WorldId } from "@/lib/game/world"
import { cn } from "@/lib/utils"

const WORLDS: WorldId[] = ["manchester", "kerala", "istanbul", "dublin"]

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="mt-9">
            <h3 className="border-b-2 border-reel-sodium pb-2 font-display text-2xl leading-tight">{title}</h3>
            <div className="mt-4 space-y-6">{children}</div>
        </section>
    )
}

/** My whole CV, filled in by what's been found in every world so far */
export default function FullCv({ at, button, primary, onTravel }: { at: WorldId; button: string; primary: string; onTravel: (world: WorldId) => void }) {
    const progress = useProgress()
    const found = foundOf(progress)
    const total = totalOf()
    const got = (id: string) => has(progress, id)
    const mark = (on: boolean) => <span aria-hidden className={cn("font-pixel", on ? "text-reel-sodium" : "text-reel-bone/60")}>{on ? "■" : "□"}</span>

    const missing = (world: WorldId, how: string) => (
        <p className="text-base text-reel-bone/70">
            Still in {PLACES[world].name}. {how}
        </p>
    )
    const lines = (ids: string[]) => (
        <ul className="mt-3 space-y-2">
            {ids.map((id) => (
                <li key={id} className={cn("flex gap-3 text-base leading-snug", got(id) ? "text-reel-bone/90" : "text-reel-bone/70")}>
                    {mark(got(id))}
                    {got(id) ? loosePages[id].text : `A page is still out in ${PLACES[loosePages[id].world].name}`}
                </li>
            ))}
        </ul>
    )
    const chapter = (id: string, how = "Reach its signboard.") => {
        const c = chapters[id]
        const pages = Object.keys(loosePages).filter((k) => loosePages[k].chapter === id)
        return (
            <div key={id}>
                <p className={cn("font-display text-xl leading-tight", !got(id) && "text-reel-bone/70")}>{got(id) ? c.title : "Not found yet"}</p>
                {got(id) ? <p className="mt-1 text-base text-reel-bone/75">{c.where} · {c.years}</p> : missing(c.world, how)}
                {pages.length > 0 && lines(pages)}
            </div>
        )
    }
    const now = experience.find((e) => e.company.startsWith("NutreeLife"))!

    return (
        <>
            <Dialog.Title className="pr-10 font-display text-4xl leading-none sm:text-5xl">Steev&apos;s CV</Dialog.Title>
            <p className="mt-3 text-lg text-reel-bone/80">
                {found === total ? "Every line of it, from all four worlds." : "It fills in as you play. Signboards, loose pages, lit screens, posters and conversations each add a piece."}
            </p>
            <div className="mt-5 h-4 bg-reel-bone/15" role="progressbar" aria-label="CV found" aria-valuemin={0} aria-valuemax={total} aria-valuenow={found}>
                <div className="h-full bg-reel-sodium" style={{ width: `${(found / total) * 100}%` }} />
            </div>
            <p className="mt-2 font-pixel text-xs uppercase text-reel-sodium">{found} of {total} pieces</p>

            <ul className="mt-6 grid gap-4 px-[3px] sm:grid-cols-2">
                {WORLDS.map((w) => (
                    <li key={w}>
                        <button type="button" onClick={() => onTravel(w)} className={cn("pixel-btn flex w-full items-center justify-between gap-3 bg-reel-ink px-4 pb-4 pt-3 text-left", w === at && "pixel-hot")}>
                            <span className="font-display text-lg leading-tight">{PLACES[w].name}</span>
                            <span className="shrink-0 font-pixel text-xs uppercase text-reel-sodium">{foundOf(progress, w)}/{totalOf(w)}{w === at ? " · Here" : ""}</span>
                        </button>
                    </li>
                ))}
            </ul>

            <Section title="Experience">
                <div>
                    <p className={cn("font-display text-xl leading-tight", !got(NOW) && "text-reel-bone/70")}>{got(NOW) ? now.title : "My job now"}</p>
                    {got(NOW) ? (
                        <>
                            <p className="mt-1 text-base text-reel-bone/75">{now.company} · {now.year}</p>
                            <ul className="mt-3 space-y-2">
                                {now.bullets.map((b) => <li key={b} className="flex gap-3 text-base leading-snug text-reel-bone/90">{mark(true)}{b}</li>)}
                            </ul>
                        </>
                    ) : missing("manchester", "Talk to the hiring manager on the first roof.")}
                </div>
                {chapter("ledivano", "Carry the shop over the river.")}
                {chapter("stride")}
                {chapter("winsoft")}
            </Section>
            <Section title="Projects">
                {cinemas.map(({ reel }) => (
                    <div key={reel.slug}>
                        <p className={cn("font-display text-xl leading-tight", !got(reel.slug) && "text-reel-bone/70")}>{got(reel.slug) ? reel.title : "A dark screen"}</p>
                        {got(reel.slug) ? (
                            <p className="mt-1 text-base leading-snug text-reel-bone/85">{reel.logline} <Link href={`/projects/${reel.slug}`} className="text-reel-sodium underline underline-offset-4">Open it</Link></p>
                        ) : missing("manchester", "Light its cinema.")}
                    </div>
                ))}
            </Section>
            <Section title="Client sites">
                {posters.map(({ slug, name, world }) => (
                    <div key={slug}>
                        <p className={cn("font-display text-xl leading-tight", !got(slug) && "text-reel-bone/70")}>{got(slug) ? name : "A poster"}</p>
                        {got(slug) ? <Link href={`/projects/${slug}`} className="mt-1 inline-block text-base text-reel-sodium underline underline-offset-4">Open the project</Link> : missing(world, "Stop at its poster.")}
                    </div>
                ))}
            </Section>
            <Section title="Education">
                {chapter("msc")}
                {chapter("degree")}
            </Section>
            <Section title="Certificates">
                {chapter("gcloud")}
                {chapter("mean")}
                {chapter("ceh")}
            </Section>
            <Section title="Skills">
                <ul className="flex flex-wrap gap-x-5 gap-y-2">
                    {skills.map((s) => (
                        <li key={s.name} className={cn("flex items-center gap-2 text-base", got(s.name) ? "text-reel-bone" : "text-reel-bone/70")}>
                            {mark(got(s.name))}{got(s.name) ? s.name : "Reel in Manchester"}
                        </li>
                    ))}
                </ul>
                {lines(Object.keys(loosePages).filter((k) => !loosePages[k].chapter))}
            </Section>

            <div className="mt-9 flex flex-wrap gap-4">
                <Dialog.Close className={cn(button, primary)}>Back to the game</Dialog.Close>
                <Link href="/about" className={button}>Read it all without playing</Link>
            </div>
        </>
    )
}
