import { experience } from "@/lib/experience"

// The CV, as pages found in the worlds. Everything here is also on the About page.

const job = (company: string) => experience.find((e) => e.company.startsWith(company))!

export interface Chapter {
    title: string
    where: string
    years: string
    /** One line for the page he's handed when the terminal is fixed */
    summary: string
}

export const chapters: Record<string, Chapter> = {
    degree: {
        title: "BE in Computer Science Engineering",
        where: "DMI Engineering College, Kanyakumari",
        years: "2016 – 2020",
        summary: "Where the code started, down at the southern tip of India.",
    },
    winsoft: { title: job("Winsoft").title, where: job("Winsoft").company, years: job("Winsoft").year, summary: "First job: WordPress sites for shops, hotels and services, launched on schedule." },
    stride: { title: job("Stride").title, where: job("Stride").company, years: job("Stride").year, summary: "Two years remote from Kochi for a team in Dallas, looking after Angular and React apps." },
}

/** Loose pages to find along the way, each one a line from a job */
export const loosePages: Record<string, { chapter: string; short: string; text: string }> = {
    "winsoft-0": { chapter: "winsoft", short: "12+ sites shipped", text: job("Winsoft").bullets[0] },
    "winsoft-1": { chapter: "winsoft", short: "25% faster deploys", text: job("Winsoft").bullets[1] },
    "winsoft-2": { chapter: "winsoft", short: "Top 3 on Google", text: job("Winsoft").bullets[2] },
    "stride-0": { chapter: "stride", short: "99.5% uptime", text: job("Stride").bullets[0] },
    "stride-1": { chapter: "stride", short: "30% faster pages", text: job("Stride").bullets[1] },
    "stride-2": { chapter: "stride", short: "3+ time zones", text: job("Stride").bullets[2] },
    "stride-3": { chapter: "stride", short: "Bugs fixed in 48 hours", text: job("Stride").bullets[3] },
}
