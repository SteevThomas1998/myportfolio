"use client"

import * as Dialog from "@radix-ui/react-dialog"
import { useState } from "react"
import { chapters, loosePages } from "@/lib/game/cv"
import { puzzles } from "@/lib/game/puzzles"
import { cn } from "@/lib/utils"

interface Props {
    id: string
    /** What the way back to the game is called */
    back: string
    solved: boolean
    /** Loose pages found so far */
    found: string[]
    button: string
    primary: string
    onSolve: () => void
    onWrong: () => void
}

/** A terminal: one small bug to fix, then the chapter of the CV it was holding */
export function Terminal({ id, back, solved, found, button, primary, onSolve, onWrong }: Props) {
    const [picked, setPicked] = useState<number | null>(null)
    const [misses, setMisses] = useState(0)
    const puzzle = puzzles[id]
    const chapter = chapters[id]
    const pages = Object.entries(loosePages).filter(([, p]) => p.chapter === id)

    if (solved) {
        const right = puzzle.options.find((o) => o.right)!
        return (
            <>
                <p className="font-pixel text-xs uppercase text-reel-sodium">{picked === null ? "Terminal fixed" : `Fixed. ${right.why}`}</p>
                <div className="mt-5 bg-[#f3e8d2] p-5 text-[#1c1612] shadow-[0_0_0_3px_#07080c,0_0_0_6px_#c4622a] sm:p-7">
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
                <Dialog.Close className={cn(button, primary, "mt-7")}>{picked === null ? back : "Through the gate"}</Dialog.Close>
            </>
        )
    }

    const lines = puzzle.code.split("\n")
    return (
        <>
            <p className="font-pixel text-xs uppercase text-[#7ce7f7]">Terminal · {puzzle.language}</p>
            <Dialog.Title className="mt-2 pr-10 font-display text-3xl leading-tight sm:text-4xl">Fix the bug to open the gate</Dialog.Title>
            <p className="mt-3 text-lg leading-snug text-reel-bone/85">{puzzle.report}</p>
            <pre className="mt-5 overflow-x-auto bg-[#04090d] py-4 font-mono text-sm leading-7 [font-variant-ligatures:none] text-[#bfeff7] shadow-[inset_0_0_0_2px_rgb(124_231_247/0.3)]">
                {lines.map((line, i) => (
                    <code key={i} className={cn("block min-w-max px-4", i + 1 === puzzle.line && "bg-[#ff5a46]/20 text-[#ffd9d2]")}>
                        <span aria-hidden className="mr-4 select-none text-[#bfeff7]/50">{i + 1}</span>
                        {line}
                    </code>
                ))}
            </pre>
            <fieldset className="mt-6">
                <legend className="text-lg font-semibold">{puzzle.ask}</legend>
                <div className="mt-4 grid gap-4 px-[3px]">
                    {puzzle.options.map((o, i) => {
                        const wrong = picked === i && !o.right
                        return (
                            <button
                                key={o.code}
                                type="button"
                                onClick={() => {
                                    setPicked(i)
                                    if (o.right) return onSolve()
                                    setMisses((n) => n + 1)
                                    onWrong()
                                }}
                                className={cn("pixel-btn overflow-x-auto whitespace-pre-wrap break-words bg-[#04090d] px-4 pb-4 pt-3 text-left font-mono text-sm leading-6 [font-variant-ligatures:none]", wrong && "text-[#ff9b8c]", misses > 1 && o.right && "!bg-reel-sodium/30")}
                            >
                                {o.code}
                            </button>
                        )
                    })}
                </div>
            </fieldset>
            <p aria-live="polite" className="mt-5 min-h-[1.75rem] text-base text-[#ff9b8c]">
                {picked !== null && puzzle.options[picked].why}
                {misses > 1 && <span className="text-reel-bone"> The one that works is shaded orange.</span>}
            </p>
        </>
    )
}
