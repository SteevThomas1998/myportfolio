import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Sun } from "lucide-react"

const ICONS: Record<string, [typeof Sun, string]> = {
    "←": [ArrowLeft, "Left arrow"],
    "→": [ArrowRight, "Right arrow"],
    "↑": [ArrowUp, "Up arrow"],
    "↓": [ArrowDown, "Down arrow"],
    "☀": [Sun, "Light button"],
}

/** A keycap or button, as shown in the game's instructions */
export function Key({ children }: { children: string }) {
    const [Icon, name] = ICONS[children] ?? []
    return (
        <kbd className="pixel-btn inline-flex h-7 min-w-7 items-center justify-center bg-reel-ink/85 px-1.5 pb-1 font-pixel text-xs text-reel-bone">
            {Icon ? <><Icon className="h-4 w-4" strokeWidth={2.5} aria-hidden /><span className="sr-only">{name}</span></> : children}
        </kbd>
    )
}
