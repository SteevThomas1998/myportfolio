// The time of day over the rooftops. The clock runs while the game does:
// dusk at the start, through the night, and on to daybreak and midday.

export type Sky = "blackout" | "night" | "dawn" | "day"

/** Real seconds for a full day */
const DAY_LENGTH = 180
/** Every new game opens at dusk, as the power goes */
export const START_HOUR = 18.5

export type Rgb = [number, number, number]

interface Look {
    /** Haze laid over the middle distance: colour, then strength */
    haze: [...Rgb, number]
    /** Colour the ground fades to */
    ground: Rgb
    /** Light catching the roof edges */
    edge: Rgb
    /** How dark unlit things are */
    shade: number
    /** How dark the foot of each building is */
    foot: number
    /** 0 at night, 1 at midday */
    sun: number
    rain: number
}

const LOOKS: Record<Sky, Look> = {
    blackout: { haze: [6, 11, 18, 0], ground: [6, 11, 18], edge: [150, 185, 230], shade: 0.62, foot: 0.85, sun: 0, rain: 1 },
    night: { haze: [7, 12, 30, 0.45], ground: [4, 7, 16], edge: [120, 150, 215], shade: 0.7, foot: 0.88, sun: 0, rain: 0 },
    dawn: { haze: [150, 92, 74, 0.55], ground: [70, 43, 38], edge: [255, 205, 160], shade: 0.26, foot: 0.72, sun: 0.75, rain: 0 },
    day: { haze: [92, 122, 150, 0.56], ground: [46, 62, 76], edge: [235, 242, 250], shade: 0.08, foot: 0.62, sun: 1, rain: 0 },
}

/** Each sky holds between its pair of hours, and blends into the next in between */
const HOURS: [number, Sky][] = [
    [4.5, "night"], [6, "dawn"], [7, "dawn"], [9, "day"], [16, "day"], [18, "blackout"], [19, "blackout"], [21, "night"],
]

const mix = (a: number, b: number, k: number) => a + (b - a) * k
const mixAll = <T extends number[]>(a: T, b: T, k: number) => a.map((v, i) => mix(v, b[i], k)) as T

export function daylight(hour: number) {
    const next = HOURS.findIndex(([h]) => h > hour)
    const [toHour, to] = HOURS[next === -1 ? 0 : next]
    const [fromHour, from] = HOURS[(next === -1 ? 0 : next) === 0 ? HOURS.length - 1 : next - 1]
    const span = (toHour - fromHour + 24) % 24
    const t = ((hour - fromHour + 24) % 24) / span
    const k = from === to ? 0 : t * t * (3 - 2 * t)
    const a = LOOKS[from]
    const b = LOOKS[to]
    return {
        from,
        to,
        blend: k,
        haze: mixAll(a.haze, b.haze, k),
        ground: mixAll(a.ground, b.ground, k),
        edge: mixAll(a.edge, b.edge, k),
        shade: mix(a.shade, b.shade, k),
        foot: mix(a.foot, b.foot, k),
        sun: mix(a.sun, b.sun, k),
        rain: mix(a.rain, b.rain, k),
        /** 1 in the dead of night */
        dark: (from === "night" ? 1 - k : 0) + (to === "night" ? k : 0),
    }
}

export const later = (hour: number, seconds: number) => (hour + (seconds * 24) / DAY_LENGTH) % 24

/** The times a lit cinema moves the day on to: daybreak, midday, dusk and night */
const TIMES = [6.2, 11, START_HOUR, 22.5]

/** Hours until the next of those times that will look clearly different from now */
export const untilNext = (hour: number) => Math.min(...TIMES.map((t) => (t - hour + 24) % 24).filter((h) => h > 2.5))

/** Where the sun or moon is on its way over: 0 rising, 1 setting, null when down */
export function crossing(hour: number, rise: number, set: number) {
    const t = ((hour - rise + 24) % 24) / ((set - rise + 24) % 24)
    return t < 1 ? t : null
}

/**
 * A smooth run through the hours, forwards or back. It gives its time to
 * sunrise and sunset, and skims the hours when the sky hardly changes.
 */
export function sweep(from: number, hours: number) {
    const STEPS = 240
    const wrap = (h: number) => ((h % 24) + 24) % 24
    const travelled = [0]
    let sun = daylight(wrap(from)).sun
    for (let i = 1; i <= STEPS; i++) {
        const now = daylight(wrap(from + (hours * i) / STEPS))
        // Most time goes to the hours when the light itself changes fastest
        travelled.push(travelled[i - 1] + (Math.abs(hours) / STEPS) * (now.blend > 0 ? 0.8 : 0.2) + Math.abs(now.sun - sun) * 1.8)
        sun = now.sun
    }
    const total = travelled[STEPS]
    return {
        /** Seconds */
        length: Math.min(4.8, 1.2 + total * 0.5),
        /** The hour at a point from 0 to 1, easing in and out */
        at(t: number) {
            if (t >= 1 || !total) return wrap(from + hours)
            const goal = total * (0.5 - Math.cos(Math.max(0, t) * Math.PI) / 2)
            const i = Math.max(1, travelled.findIndex((d) => d >= goal))
            const part = (goal - travelled[i - 1]) / (travelled[i] - travelled[i - 1])
            return wrap(from + (hours * (i - 1 + part)) / STEPS)
        },
    }
}
