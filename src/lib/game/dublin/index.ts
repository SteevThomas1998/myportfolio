import type { Pack } from "../pack"
import { makeDublin } from "./level"
import { paint, SHEET } from "./paint"

export const dublin: Pack = {
    id: "dublin",
    make: makeDublin,
    plates: {
        first: {
            blackout: ["/cinema/dublin/dusk.webp", 1920, 1080],
            mid: ["/cinema/dublin/mid.webp", 1920, 1080],
            block: ["/cinema/dublin/block.webp", 1920, 1080],
            props: ["/cinema/dublin/props.webp"],
        },
        later: {
            beast: ["/cinema/dublin/beast.webp"],
            night: ["/cinema/dublin/night.webp", 1920, 1080],
            dawn: ["/cinema/dublin/dawn.webp", 1920, 1080],
            day: ["/cinema/dublin/day.webp", 1920, 1080],
        },
    },
    sheet: SHEET,
    mid: 674,
    paint,
}
