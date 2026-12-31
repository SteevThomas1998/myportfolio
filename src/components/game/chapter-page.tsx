import * as Dialog from "@radix-ui/react-dialog"
import { chapters, loosePages } from "@/lib/game/cv"
import { cn } from "@/lib/utils"

/** The page behind a signboard: one chapter of the CV, with the loose pages found for it */
export function ChapterPage({ id, back, found, button }: { id: string; back: string; found: string[]; button: string }) {
    const chapter = chapters[id]
    const pages = Object.entries(loosePages).filter(([, p]) => p.chapter === id)
    return (
        <>
            <div className="mt-6 bg-[#f3e8d2] p-5 text-[#1c1612] shadow-[0_0_0_3px_#07080c,0_0_0_6px_#c4622a] sm:p-7">
                <p className="font-pixel text-xs uppercase text-[#8a3a10]">{chapter.years}</p>
                <Dialog.Title className="mt-2 font-display text-3xl leading-none sm:text-4xl">{chapter.title}</Dialog.Title>
                <p className="mt-2 text-lg font-semibold">{chapter.where}</p>
                <p className="mt-3 text-lg leading-snug">{chapter.summary}</p>
                {pages.length > 0 && (
                    <ul className="mt-5 space-y-3 border-t-2 border-dashed border-[#1c1612]/25 pt-4">
                        {pages.map(([key, p]) => (
                            <li key={key} className="flex gap-3 text-base leading-snug">
                                <span aria-hidden className="font-pixel text-[#8a3a10]">{found.includes(key) ? "■" : "□"}</span>
                                {found.includes(key) ? p.text : <span className="text-[#1c1612]/70">A page is still out there.</span>}
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            <Dialog.Close className={cn(button, "mt-7")}>{back}</Dialog.Close>
        </>
    )
}
