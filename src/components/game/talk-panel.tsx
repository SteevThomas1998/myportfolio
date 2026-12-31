"use client"

import * as Dialog from "@radix-ui/react-dialog"
import Image from "next/image"
import { useEffect, useRef, useState } from "react"
import { learned, talks } from "@/lib/game/talks"
import type { WorldId } from "@/lib/game/world"
import { cn } from "@/lib/utils"

interface Props {
    world: WorldId
    button: string
    primary: string
    /** Whether there are bugs about, which is when a thank-you is any use */
    armed: boolean
    /** All three answered. `clean` when every one was right first time. */
    onDone: (clean: boolean) => void
    onWrong: () => void
    onRight: () => void
    onCv: () => void
}

/** A conversation: they ask, and the answer is whichever line of the CV fits */
export default function TalkPanel({ world, button, primary, armed, onDone, onWrong, onRight, onCv }: Props) {
    const talk = talks[world]
    const [at, setAt] = useState(-1)
    const [picked, setPicked] = useState<number[]>([])
    const [misses, setMisses] = useState(0)
    const over = at >= talk.questions.length
    const question = talk.questions[at]
    const last = question?.answers[picked[picked.length - 1]]
    const answered = !!last?.right
    const top = useRef<HTMLDivElement>(null)
    const reply = useRef<HTMLDivElement>(null)

    // On a small screen the reply lands below the answers, and a new question above them
    useEffect(() => {
        if (picked.length) reply.current?.scrollIntoView({ block: "nearest" })
    }, [picked])
    useEffect(() => {
        top.current?.scrollIntoView({ block: "nearest" })
    }, [at])

    const next = () => {
        setPicked([])
        setAt(at + 1)
        if (at + 1 === talk.questions.length) onDone(misses === 0)
    }

    return (
        <>
            <div ref={top} className="flex items-end gap-5 border-b border-reel-bone/20">
                <div className="relative h-32 w-24 shrink-0 overflow-hidden sm:h-40 sm:w-32">
                    <Image src={`/cinema/people/${world}.webp`} alt="" width={260} height={520} unoptimized className="absolute left-1/2 top-0 h-[250%] w-auto max-w-none -translate-x-1/2" />
                </div>
                <div className="min-w-0 pb-4 pr-8">
                    <Dialog.Title className="font-display text-2xl leading-tight sm:text-3xl">{talk.who}</Dialog.Title>
                    {!over && at >= 0 && <p className="mt-2 font-pixel text-xs uppercase text-reel-sodium">Question {at + 1} of {talk.questions.length}</p>}
                </div>
            </div>

            {at < 0 && (
                <>
                    <p className="mt-6 text-xl leading-snug">{talk.hello}</p>
                    <button type="button" autoFocus onClick={() => setAt(0)} className={cn(button, primary, "mt-7")}>Go on, ask</button>
                </>
            )}

            {question && (
                <>
                    <p className="mt-6 text-xl font-semibold leading-snug sm:text-2xl">{question.ask}</p>
                    <p className="mt-2 text-base text-reel-bone/75">Every line is from my CV. Which one answers the question?</p>
                    <div className="mt-5 grid gap-4 px-[3px]">
                        {question.answers.map((a, i) => {
                            const wrong = picked.includes(i) && !a.right
                            return (
                                <button
                                    key={i}
                                    type="button"
                                    // Kept focusable, so keyboard focus isn't lost when an answer is ruled out
                                    aria-disabled={wrong || answered}
                                    onClick={() => {
                                        if (wrong || answered) return
                                        setPicked([...picked, i])
                                        if (a.right) return onRight()
                                        setMisses(misses + 1)
                                        onWrong()
                                    }}
                                    className={cn("pixel-btn bg-reel-ink px-4 pb-4 pt-3 text-left", wrong && "opacity-60", answered && !a.right && "opacity-45", answered && a.right && "!bg-reel-sodium/25")}
                                >
                                    <span className="block text-base leading-snug">{a.fact.text}</span>
                                    <span className="mt-2 block font-pixel text-xs uppercase text-reel-sodium">{a.fact.from}</span>
                                </button>
                            )
                        })}
                    </div>
                    <div ref={reply} className="scroll-mb-6">
                        <div aria-live="polite" className="mt-5 min-h-[3.5rem]">
                            {last && <p className={cn("text-lg leading-snug", answered ? "text-reel-bone" : "text-[#ff9b8c]")}>&ldquo;{last.reply}&rdquo;</p>}
                        </div>
                        {answered && <button type="button" autoFocus onClick={next} className={cn(button, primary, "mb-1 mt-2")}>{at + 1 < talk.questions.length ? "Next question" : "Finish"}</button>}
                    </div>
                </>
            )}

            {over && (
                <>
                    <p className="mt-6 text-xl leading-snug">{talk.bye}</p>
                    <h3 className="mt-6 font-pixel text-xs uppercase text-reel-sodium">{misses ? "What you told them" : "Three out of three, first time"}</h3>
                    <ul className="mt-3 space-y-3">
                        {learned(talk).map((f) => (
                            <li key={f.text} className="flex gap-3 text-base leading-snug">
                                <span aria-hidden className="font-pixel text-reel-sodium">■</span>
                                <span>{f.text} <span className="text-reel-bone/70">({f.from})</span></span>
                            </li>
                        ))}
                    </ul>
                    {armed && <p className="mt-6 text-base text-reel-bone/85">They&apos;ve given you something for the road: {misses ? "a TypeScript shield." : "a TypeScript shield and a React triple beam."}</p>}
                    <div className="mt-7 flex flex-wrap gap-4">
                        <Dialog.Close autoFocus className={cn(button, primary)}>Carry on</Dialog.Close>
                        <button type="button" onClick={onCv} className={button}>See my whole CV</button>
                    </div>
                </>
            )}
        </>
    )
}
