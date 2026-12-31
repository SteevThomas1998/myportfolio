// How the game is played, in one place: the guide in the assistant panel shows
// it, and the assistant itself is told it (app/api/chat/route.ts).

export const GAME_NAME = "Blackout Run"

/** Sent on window: open the guide, or pause a run while a panel is open over it */
export const HOW_TO_PLAY = "game:how-to-play"
export const PAUSE_GAME = "game:pause"

export const GOAL =
    "You're Steev Thomas, and Manchester has lost its power. Cross the rooftops and switch the four cinemas back on. Each one shows a project."

export const STEPS = [
    "Bugs guard each cinema, and they shoot first. Jump the low shots, duck the high ones, or slide under both. Two hits with your light beam fix a bug on Easy, more on the harder settings.",
    "The last roof belongs to Legacy Code. It glows low or high just before each shot. Dodge the lot and it wears itself out, and that's when your beam hurts it most.",
    "Pick up tools on the way: TypeScript stops the next hit, AWS gives you a double jump, and React fires three beams at once. Moths come out at night.",
    "Fire just before a shot reaches you and it flies back, four times as strong. Holding fire won't do it.",
    "Once the bugs are gone, use the projector to light the screen and read the project's story. Every screen you light moves the day on: night, sunrise, midday, dusk.",
    "Kerala and Kochi is a second world: cross the houseboats, mind the tide, and catch a rope by jumping at it. Signboards tell Steev's story as you reach them, and there are loose pages to collect: gather the pages of Steev's CV. Only one of the Plugin Hydra's heads is the real conflict, and its eye flickers amber.",
    "The departures board past the phone box leads on to the next world, and there's one at the end of each. The Worlds button goes straight to any of them.",
    "Istanbul is the third: awnings throw you up, old tiles drop away, and you slide down a cable by jumping at it. Hold right on it to go faster. The Two-Faced API can only be hurt while its eyes are orange, whatever its sign says.",
    "Dublin is the fourth: carry three boxes of the old shop over the river to the new one. Then The Migration chases you to the GO LIVE switch. Run, slide under the bars, and turn to fire at its eye to knock it back.",
    "Someone in each world has questions about Steev's CV. Pick the line that answers each one, and they'll give you something for the road. Everything you find goes into one CV: open it with My CV on the pause screen.",
    "Collect the film reels for Steev's skills. Posters show client sites. Doors lead to the other pages, and the phone box to his contact form.",
    "Fall or run out of lights and it's another take, from the last thing you stood on.",
]

export type Device = "Keyboard" | "Touch" | "Gamepad"

/** What each control does. Keys that do the same job sit side by side. */
export const CONTROLS: Record<Device, { does: string; keys: string[] }[]> = {
    Keyboard: [
        { does: "Run", keys: ["←", "→", "A", "D"] },
        { does: "Jump", keys: ["Space", "↑", "W"] },
        { does: "Duck, or slide while running", keys: ["↓", "S"] },
        { does: "Light beam", keys: ["F", "J", "Click"] },
        { does: "Use", keys: ["E"] },
        { does: "Pause", keys: ["P", "Esc"] },
    ],
    Touch: [
        { does: "Run", keys: ["←", "→"] },
        { does: "Jump", keys: ["↑"] },
        { does: "Duck, or slide while running", keys: ["↓"] },
        { does: "Light beam", keys: ["☀"] },
        { does: "Use", keys: ["Tap the prompt"] },
    ],
    Gamepad: [
        { does: "Run", keys: ["Stick", "D-pad"] },
        { does: "Jump", keys: ["A"] },
        { does: "Duck, or slide while running", keys: ["Stick down", "D-pad"] },
        { does: "Light beam", keys: ["X", "RT"] },
        { does: "Use", keys: ["B", "Y"] },
        { does: "Pause", keys: ["Start"] },
    ],
}

export const TIPS = "Hold jump to go higher. If you'd rather not fight, set the bugs to Off. Easy, Normal and Hard each keep their own best time."
