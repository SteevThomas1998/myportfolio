"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { Key } from "@/components/game/key"
import { CONTROLS, GOAL, STEPS, TIPS, type Device } from "@/lib/game/controls"
import { cn } from "@/lib/utils"

/** The game's instructions and controls, starting with the ones for this device */
export function HowToPlay({ home }: { home: boolean }) {
    const [device, setDevice] = useState<Device>("Keyboard")
    useEffect(() => {
        if (navigator.getGamepads?.().some((p) => p?.connected)) setDevice("Gamepad")
        else if (window.matchMedia("(pointer: coarse)").matches) setDevice("Touch")
    }, [])

    return (
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
            <p className="text-base leading-snug">{GOAL}</p>

            <div>
                <h3 className="font-display text-2xl leading-none">Controls</h3>
                <div role="group" aria-label="Show controls for" className="mt-4 flex gap-3.5 px-[3px]">
                    {(Object.keys(CONTROLS) as Device[]).map((d) => (
                        <button
                            key={d}
                            type="button"
                            aria-pressed={device === d}
                            onClick={() => setDevice(d)}
                            className={cn("pixel-btn min-h-10 flex-1 px-1 pb-1 font-pixel text-[11px] uppercase", device === d ? "pixel-go" : "text-reel-bone/85")}
                        >
                            {d}
                        </button>
                    ))}
                </div>
                <dl className="mt-4">
                    {CONTROLS[device].map(({ does, keys }) => (
                        <div key={does} className="flex items-center justify-between gap-4 border-b border-reel-bone/15 py-3">
                            <dt className="text-base font-semibold">{does}</dt>
                            <dd className="flex flex-wrap justify-end gap-2.5 pr-[3px]">
                                {keys.map((k) => (
                                    <Key key={k}>{k}</Key>
                                ))}
                            </dd>
                        </div>
                    ))}
                </dl>
            </div>

            <div>
                <h3 className="font-display text-2xl leading-none">Lighting the city</h3>
                <ol className="mt-3 space-y-3">
                    {STEPS.map((step, i) => (
                        <li key={step} className="flex gap-3 text-base leading-snug text-reel-bone/90">
                            <span aria-hidden className="font-pixel text-reel-sodium">{i + 1}</span>
                            {step}
                        </li>
                    ))}
                </ol>
                <p className="mt-4 text-base leading-snug text-reel-bone/90">{TIPS}</p>
            </div>

            {!home && (
                <Link href="/" className="pixel-btn pixel-go mx-[3px] flex min-h-11 items-center justify-center pb-1 font-pixel text-[13px] uppercase">Play the game</Link>
            )}
        </div>
    )
}
