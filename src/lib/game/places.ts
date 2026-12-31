import type { WorldId } from "./world"

// The words and pictures that go with each world, and the order they're played in.

export interface Place {
    name: string
    /** Its name as he arrives, the second part in orange */
    title: [string, string]
    /** Where the departures board at the end leads */
    next: WorldId
    /** On the board, where there isn't much room */
    short: string
    /** While it loads, and if it can't */
    leaving: string
    failed: string
    /** Its first picture, and the one behind the ending */
    sky: string
    ending: string
    roof: string
    /** What beating it is called on the share card */
    did: string
    finale: string
    story: string
    /** Its pages: what they are, how many are left, and the way back to the game */
    pages: { title: string; all: string; hint: string; back: string; loose: string }
}

export const PLACES: Record<WorldId, Place> = {
    manchester: {
        name: "Manchester", title: ["Manchester", ""], next: "kerala", short: "Manchester",
        leaving: "Heading home", failed: "No signal", sky: "/cinema/game/blackout.webp", ending: "/cinema/hero-plate.webp", roof: "/cinema/game/mill.webp",
        did: "I lit up Manchester", finale: "The city's back on.", story: "",
        pages: { title: "Skills", all: "", hint: "", back: "Back to the roof", loose: "" },
    },
    kerala: {
        name: "Kerala and Kochi", title: ["Kerala", "and Kochi"], next: "istanbul", short: "Kerala",
        leaving: "Casting off", failed: "The boat turned back", sky: "/cinema/kerala/dusk.webp", ending: "/cinema/kerala/dawn.webp", roof: "/cinema/kerala/bank.webp",
        did: "I beat the Plugin Hydra in Kerala", finale: "Conflict resolved.",
        story: "That was my degree, my first job and two years working for a team in Dallas.",
        pages: { title: "Steev's CV", all: "Every page from Kerala and Kochi.", hint: "Signboards hold the chapters, and the rest are loose on the water.", back: "Back to the water", loose: "" },
    },
    istanbul: {
        name: "Istanbul", title: ["Istanbul", ""], next: "dublin", short: "Istanbul",
        leaving: "Taking off", failed: "The flight turned back", sky: "/cinema/istanbul/dusk.webp", ending: "/cinema/istanbul/dawn.webp", roof: "/cinema/istanbul/block.webp",
        did: "I beat the Two-Faced API in Istanbul", finale: "A straight answer.",
        story: "Those were my certificates, and the tools I use. The jobs I've used them on are in Kerala, and the projects are in Manchester.",
        pages: { title: "Certificates and skills", all: "Every page from Istanbul.", hint: "Signboards hold the certificates, and the rest are out over the roofs.", back: "Back to the roofs", loose: "My toolkit" },
    },
    dublin: {
        name: "Dublin", title: ["Dublin", ""], next: "manchester", short: "Dublin",
        leaving: "Sailing in", failed: "The ferry turned back", sky: "/cinema/dublin/dusk.webp", ending: "/cinema/dublin/dawn.webp", roof: "/cinema/dublin/block.webp",
        did: "I outran The Migration in Dublin", finale: "Zero downtime.",
        story: "That was my Master's, and a shop I moved from WordPress to Shopify in under six weeks. Next came Manchester, where the projects are.",
        pages: { title: "The Dublin years", all: "Every page from Dublin.", hint: "Signboards hold the chapters, and the rest are out along the quays.", back: "Back to the quays", loose: "" },
    },
}
