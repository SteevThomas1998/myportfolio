"use client"

import { useEffect, useState } from "react"
import { caption, drawCard, linkedIn, type Run } from "@/lib/game/share"
import { cn } from "@/lib/utils"

/** The picture of a finished run, with ways to send it */
export function ShareRun({ run, button, primary }: { run: Run; button: string; primary: string }) {
    const [card, setCard] = useState<{ url: string; file: File } | null>(null)
    const [failed, setFailed] = useState(false)
    const [copied, setCopied] = useState(false)
    const [canShare, setCanShare] = useState(false)

    useEffect(() => {
        let url = ""
        let gone = false
        drawCard(run).then(
            (blob) => {
                if (gone) return
                const file = new File([blob], "blackout-run.png", { type: "image/png" })
                url = URL.createObjectURL(blob)
                setCard({ url, file })
                setCanShare(!!navigator.canShare?.({ files: [file] }))
            },
            () => setFailed(true)
        )
        return () => {
            gone = true
            if (url) URL.revokeObjectURL(url)
        }
    }, [run])

    const text = caption(run)
    return (
        <>
            {/* eslint-disable-next-line @next/next/no-img-element -- drawn in the browser, so there is nothing to optimise */}
            {card ? <img src={card.url} alt={text} width={1200} height={630} className="pixel mt-6 h-auto w-full" /> : (
                <p className="pixel mt-6 flex aspect-[1200/630] w-full items-center justify-center text-reel-bone/75">{failed ? "The picture didn't come out, but the words below still work." : "Developing your picture…"}</p>
            )}
            <p className="mt-6 text-lg leading-snug text-reel-bone/85">{text}</p>
            <div className="mt-6 flex flex-wrap gap-4">
                {card && canShare && (
                    <button type="button" className={cn(button, primary)} onClick={() => void navigator.share({ files: [card.file], text }).catch(() => {})}>Share</button>
                )}
                {card && <a href={card.url} download="blackout-run.png" className={cn(button, !canShare && primary)}>Save picture</a>}
                <button
                    type="button"
                    className={button}
                    onClick={() => void navigator.clipboard?.writeText(text).then(() => setCopied(true), () => {})}
                >
                    {copied ? "Copied" : "Copy words"}
                </button>
                <a href={linkedIn} target="_blank" rel="noopener noreferrer" className={button}>Open LinkedIn</a>
            </div>
            <p className="mt-5 text-base text-reel-bone/75">For LinkedIn, save the picture and copy the words, then add both to your post.</p>
        </>
    )
}
