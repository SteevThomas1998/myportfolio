"use client"

import { useState, useRef, useEffect } from "react"
import { ArrowUp, Gamepad2, Sparkles, X } from "lucide-react"
import { usePathname } from "next/navigation"
import { motion, AnimatePresence, useReducedMotion } from "framer-motion"
import { useChat } from "ai/react"
import ReactMarkdown from "react-markdown"
import { HowToPlay } from "@/components/game/how-to-play"
import { HOW_TO_PLAY, PAUSE_GAME } from "@/lib/game/controls"
import { cn } from "@/lib/utils"

const PROMPTS = ["What has Steev built?", "What's his tech stack?", "Is he open to new roles?"]

// Markdown inherits the panel's reel colours instead of the prose palette.
const PROSE =
    "prose prose-sm max-w-none prose-p:my-0 prose-p:leading-relaxed prose-ul:my-1 prose-li:my-0 " +
    "[--tw-prose-body:currentColor] [--tw-prose-bold:currentColor] [--tw-prose-bullets:currentColor] " +
    "[--tw-prose-counters:currentColor] [--tw-prose-headings:currentColor] [--tw-prose-code:currentColor] " +
    "[--tw-prose-links:rgb(var(--reel-sodium))]"

type Tab = "play" | "ask"
const TABS: { id: Tab; label: string }[] = [
    { id: "play", label: "How to play" },
    { id: "ask", label: "Ask my AI" },
]

/**
 * The help menu: how to play the game on the home page, and an AI assistant
 * that talks about Steev's work.
 */
export function ChatBot() {
    const [isOpen, setIsOpen] = useState(false)
    const [tab, setTab] = useState<Tab>("ask")
    const home = usePathname() === "/"
    const panel = useRef<HTMLDivElement>(null)
    const opener = useRef<Element | null>(null)
    const scrollRef = useRef<HTMLDivElement>(null)
    const inputRef = useRef<HTMLInputElement>(null)
    const reduce = useReducedMotion()

    const { messages, input, handleInputChange, handleSubmit, isLoading, append } = useChat({
        initialMessages: [
            {
                id: "welcome",
                role: "assistant",
                content: "Hi, I'm Steev's AI assistant. Ask me anything about his projects, skills or experience, or how to play the game.",
            },
        ],
    })

    useEffect(() => {
        scrollRef.current?.scrollIntoView({ behavior: "smooth" })
    }, [messages, isLoading])

    const open = (next: Tab) => {
        opener.current = document.activeElement
        window.dispatchEvent(new Event(PAUSE_GAME))
        setTab(next)
        setIsOpen(true)
    }
    const close = () => {
        setIsOpen(false)
        if (opener.current instanceof HTMLElement) opener.current.focus({ preventScroll: true })
    }

    useEffect(() => {
        const guide = () => open("play")
        window.addEventListener(HOW_TO_PLAY, guide)
        return () => window.removeEventListener(HOW_TO_PLAY, guide)
    }, [])

    useEffect(() => {
        if (!isOpen) return
        if (tab === "ask") inputRef.current?.focus()
        else panel.current?.querySelector<HTMLElement>("[role=tab][aria-selected=true]")?.focus({ preventScroll: true })
    }, [isOpen, tab])

    const fresh = messages.length === 1

    return (
        <>
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        ref={panel}
                        role="dialog"
                        aria-label="Help: how to play, and Steev's AI assistant"
                        onKeyDown={(e) => {
                            if (e.key === "Escape") close()
                            else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && (e.target as HTMLElement).role === "tab") setTab(tab === "play" ? "ask" : "play")
                        }}
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 16 }}
                        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                        className={cn("pixel fixed bottom-28 right-5 z-50 flex h-[min(560px,calc(100svh-9rem))] w-[min(400px,calc(100vw-2.5rem))] flex-col bg-reel-ink text-reel-bone", home && "reel-night")}
                    >
                        <div className="flex items-stretch border-b-[3px] border-[rgb(var(--reel-line))]">
                            <div role="tablist" aria-label="Help" className="flex flex-1">
                                {TABS.map((t) => (
                                    <button
                                        key={t.id}
                                        type="button"
                                        role="tab"
                                        id={`help-tab-${t.id}`}
                                        aria-controls="help-panel"
                                        aria-selected={tab === t.id}
                                        tabIndex={tab === t.id ? 0 : -1}
                                        onClick={() => setTab(t.id)}
                                        className={cn(
                                            "flex min-h-12 flex-1 items-center justify-center gap-2 px-2 font-pixel text-xs uppercase outline-none focus-visible:underline focus-visible:underline-offset-4",
                                            tab === t.id ? "bg-reel-sodium text-reel-ink" : "text-reel-bone/80 hover:text-reel-sodium"
                                        )}
                                    >
                                        {t.id === "play" ? <Gamepad2 className="h-4 w-4" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
                                        {t.label}
                                    </button>
                                ))}
                            </div>
                            <button type="button" onClick={close} className="flex w-12 items-center justify-center text-reel-bone/75 hover:text-reel-sodium" aria-label="Close help">
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {/* Transcript */}
                        <div role="tabpanel" id="help-panel" aria-labelledby={`help-tab-${tab}`} className="flex min-h-0 flex-1 flex-col">
                        {tab === "play" ? <HowToPlay home={home} /> : (<>
                        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
                            {messages.map((message) =>
                                message.role === "user" ? (
                                    <div key={message.id} className="flex justify-end">
                                        <div className="max-w-[85%] bg-reel-bone px-3.5 py-2.5 text-base text-reel-ink">
                                            {message.content}
                                        </div>
                                    </div>
                                ) : (
                                    <div key={message.id} className="space-y-1.5">
                                        <p className="font-pixel text-[10px] uppercase tracking-[0.02em] text-reel-sodium">AI</p>
                                        <div className={`${PROSE} font-sans text-[15px] text-reel-bone/90`}>
                                            <ReactMarkdown>{message.content}</ReactMarkdown>
                                        </div>
                                    </div>
                                )
                            )}
                            {isLoading && messages[messages.length - 1]?.role === "user" && (
                                <div className="space-y-1.5" aria-live="polite">
                                    <p className="font-pixel text-[10px] uppercase tracking-[0.02em] text-reel-sodium">AI</p>
                                    <p className="flex items-center gap-1 text-reel-bone/60">
                                        <span className="sr-only">Thinking</span>
                                        {[0, 1, 2].map((i) => (
                                            <motion.span
                                                key={i}
                                                className="h-1.5 w-1.5 rounded-full bg-current"
                                                animate={reduce ? undefined : { opacity: [0.25, 1, 0.25] }}
                                                transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
                                            />
                                        ))}
                                    </p>
                                </div>
                            )}
                            {fresh && (
                                <div className="flex flex-wrap gap-3.5 px-1 pt-1">
                                    {PROMPTS.map((p) => (
                                        <button
                                            key={p}
                                            type="button"
                                            onClick={() => append({ role: "user", content: p })}
                                            className="pixel-btn px-3 pb-2.5 pt-2 text-left text-sm text-reel-bone/85 hover:text-reel-bone"
                                        >
                                            {p}
                                        </button>
                                    ))}
                                </div>
                            )}
                            <div ref={scrollRef} />
                        </div>

                        <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-reel-bone/15 px-4 py-3">
                            <input
                                ref={inputRef}
                                placeholder="Ask a question…"
                                value={input}
                                onChange={handleInputChange}
                                aria-label="Message the AI assistant"
                                className="min-w-0 flex-1 bg-transparent py-2 font-sans text-base text-reel-bone placeholder:text-reel-bone/40 focus:outline-none"
                            />
                            <button
                                type="submit"
                                disabled={!input.trim() || isLoading}
                                aria-label="Send"
                                className="pixel-btn pixel-go mr-1 flex h-10 w-10 shrink-0 items-center justify-center pb-1 disabled:opacity-40"
                            >
                                <ArrowUp className="h-4 w-4" />
                            </button>
                        </form>
                        <p className="px-5 pb-3 font-pixel text-[10px] uppercase tracking-[0.02em] text-reel-bone/75">
                            Written by AI, so it can be wrong
                        </p>
                        </>)}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Launcher. Over the game it keeps the night palette in both themes. */}
            <motion.button
                type="button"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.2, duration: 0.5 }}
                onClick={() => (isOpen ? close() : open(home && fresh ? "play" : "ask"))}
                aria-expanded={isOpen}
                className={cn("chat-launcher pixel-btn fixed bottom-9 right-5 z-50 flex h-14 items-center gap-3 bg-reel-ink pl-2.5 pr-4 text-reel-bone", home && "reel-night")}
            >
                <span className="pixel-go flex h-9 w-9 items-center justify-center">
                    {isOpen ? <X className="h-5 w-5" /> : home ? <Gamepad2 className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
                </span>
                <span className="flex flex-col items-start gap-1 pb-1 text-left uppercase leading-none">
                    <span className="font-pixel text-sm">{isOpen ? "Close" : home ? "How to play" : "Ask my AI"}</span>
                    <span className="font-pixel text-[11px] text-reel-sodium">{isOpen ? "Help" : home ? "+ Ask my AI" : "AI assistant"}</span>
                </span>
            </motion.button>
        </>
    )
}
