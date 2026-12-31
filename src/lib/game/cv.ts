import { education, laurels, skills } from "@/lib/credentials"
import { experience } from "@/lib/experience"
import type { WorldId } from "./world"

// The CV, as pages found in the worlds. Everything here is also on the About page.

const job = (company: string) => experience.find((e) => e.company.startsWith(company))!

const masters = education.find((e) => e.title.startsWith("MSc"))!
const certificate = (title: string) => laurels.find((l) => l.title.startsWith(title))!
const kit = (role: string) => `${role}: ${skills.find((s) => s.role === role)!.names.join(", ")}.`

export interface Chapter {
    world: WorldId
    title: string
    where: string
    years: string
    /** One line for the page he's handed when the terminal is fixed */
    summary: string
}

export const chapters: Record<string, Chapter> = {
    degree: {
        world: "kerala",
        title: "BE in Computer Science Engineering",
        where: "DMI Engineering College, Kanyakumari",
        years: "2016 – 2020",
        summary: "Where the code started, down at the southern tip of India.",
    },
    winsoft: { world: "kerala", title: job("Winsoft").title, where: job("Winsoft").company, years: job("Winsoft").year, summary: "First job: WordPress sites for shops, hotels and services, launched on schedule." },
    stride: { world: "kerala", title: job("Stride").title, where: job("Stride").company, years: job("Stride").year, summary: "Two years remote from Kochi for a team in Dallas, looking after Angular and React apps." },
    msc: { world: "dublin", title: masters.title, where: masters.detail, years: masters.years, summary: "Back to studying, in a new country, with a part-time job in e-commerce alongside it." },
    ledivano: { world: "dublin", title: job("Ledivano").title, where: job("Ledivano").company, years: job("Ledivano").year, summary: "An online shop: its theme, its search ranking, and the move from WordPress to Shopify." },
    ceh: { world: "istanbul", title: certificate("Certified Ethical").title, where: certificate("Certified Ethical").issuer, years: certificate("Certified Ethical").detail, summary: "How to break into systems, with permission, so I know what to lock. The certificate has run its three years." },
    mean: { world: "istanbul", title: certificate("Angular").title, where: certificate("Angular").issuer, years: certificate("Angular").detail, summary: "MongoDB, Express, Angular and Node, from the database to the browser." },
    gcloud: { world: "istanbul", title: certificate("Intro to AI").title, where: certificate("Intro to AI").issuer, years: certificate("Intro to AI").detail, summary: "The groundwork for the AI features I build now." },
}

/** Loose pages to find along the way: lines from a job, or a part of his toolkit, which belongs to no one chapter */
export const loosePages: Record<string, { world: WorldId; chapter: string | null; short: string; text: string }> = {
    "winsoft-0": { world: "kerala", chapter: "winsoft", short: "12+ sites shipped", text: job("Winsoft").bullets[0] },
    "winsoft-1": { world: "kerala", chapter: "winsoft", short: "25% faster deploys", text: job("Winsoft").bullets[1] },
    "winsoft-2": { world: "kerala", chapter: "winsoft", short: "Top 3 on Google", text: job("Winsoft").bullets[2] },
    "stride-0": { world: "kerala", chapter: "stride", short: "99.5% uptime", text: job("Stride").bullets[0] },
    "stride-1": { world: "kerala", chapter: "stride", short: "30% faster pages", text: job("Stride").bullets[1] },
    "stride-2": { world: "kerala", chapter: "stride", short: "3+ time zones", text: job("Stride").bullets[2] },
    "stride-3": { world: "kerala", chapter: "stride", short: "Bugs fixed in 48 hours", text: job("Stride").bullets[3] },
    "ledivano-0": { world: "dublin", chapter: "ledivano", short: "100+ products", text: job("Ledivano").bullets[0] },
    "ledivano-1": { world: "dublin", chapter: "ledivano", short: "20% longer visits", text: job("Ledivano").bullets[1] },
    "ledivano-2": { world: "dublin", chapter: "ledivano", short: "Moved in 6 weeks", text: job("Ledivano").bullets[2] },
    "ledivano-3": { world: "dublin", chapter: "ledivano", short: "15% more baskets", text: job("Ledivano").bullets[3] },
    "kit-0": { world: "istanbul", chapter: null, short: "Languages", text: kit("Languages & frameworks") },
    "kit-1": { world: "istanbul", chapter: null, short: "Databases", text: kit("Databases") },
    "kit-2": { world: "istanbul", chapter: null, short: "DevOps and cloud", text: kit("DevOps & cloud") },
    "kit-3": { world: "istanbul", chapter: null, short: "Tools", text: kit("Tools & platforms") },
    "kit-4": { world: "istanbul", chapter: null, short: "Practices", text: kit("Practices") },
    "kit-5": { world: "istanbul", chapter: null, short: "Learning now", text: kit("In rehearsal").replace("In rehearsal", "Learning now") },
}

export const chaptersOf = (world: WorldId) => Object.entries(chapters).filter(([, c]) => c.world === world)
export const pagesOf = (world: WorldId) => Object.entries(loosePages).filter(([, p]) => p.world === world)
/** Every page in a world, terminals' chapters included */
export const pageCount = (world: WorldId) => chaptersOf(world).length + pagesOf(world).length
