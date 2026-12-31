import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { CopyEmail } from "@/components/copy-email"
import { education } from "@/lib/credentials"
import { experience } from "@/lib/experience"
import { allProjects } from "@/lib/projects"
import { reelArt } from "@/lib/reels"
import { cn } from "@/lib/utils"

const EMAIL = "stevethomaswk@gmail.com"
const LINKEDIN = "https://linkedin.com/in/steve-thomas-2788641a9"
const mailto = `mailto:${EMAIL}?subject=${encodeURIComponent("A role for you")}`

const title = "Hire Steev Thomas — Full Stack Developer, Manchester"
const description = "The one-minute version: what I do, the results I've had, three projects and how to reach me."
export const metadata: Metadata = {
    title,
    description,
    alternates: { canonical: "/hire" },
    openGraph: { type: "website", siteName: "Steev Thomas", title, description, url: "/hire", images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Steev Thomas, Full Stack Developer, Manchester" }] },
    twitter: { card: "summary_large_image", title, description, images: ["/og.jpg"] },
}

const now = experience[0]
const masters = education[0]

/** The card at the top. Everything on it is from the About page. */
const facts: [string, string][] = [
    ["Now", `${now.title}, ${now.company.split(" · ")[0]}`],
    ["Based in", "Manchester, UK"],
    ["Experience", "Four years of production web apps"],
    ["Degree", `${masters.title}, ${masters.detail.split(" · ")[0]}`],
    ["Works with", "React, Next.js, Angular, Node.js, TypeScript, Shopify, WordPress, Supabase, AWS"],
    ["Open to", "New roles and freelance work"],
]

/** Results from the work history (lib/experience.ts), shortened */
const results: { figure: string; what: string; where: string }[] = [
    { figure: "99.5%+", what: "uptime across three production Angular and React apps", where: "Stride Real Estate" },
    { figure: "~30%", what: "faster page loads, through CloudFront and front-end tuning", where: "Stride Real Estate" },
    { figure: "Under 6 weeks", what: "to move a whole shop from WordPress to Shopify, with zero downtime", where: "Ledivano Italia" },
    { figure: "~15%", what: "better add-to-cart rate, after SEO and analytics work", where: "Ledivano Italia" },
    { figure: "12+", what: "WordPress sites launched, all on schedule", where: "Winsoft Solutions" },
]

/** The need, and the project that shows it */
const work: { need: string; slug: string; did: string }[] = [
    { need: "A product built end to end", slug: "stealeen-job-tracker", did: "A React and Node app that reads job emails with AI and files them in a Supabase database." },
    { need: "A shop that does something unusual", slug: "macromade-shopify-theme", did: "A custom Shopify theme with a weekly meal-box builder, subscriptions and full GA4 tracking." },
    { need: "Something new in the browser", slug: "physio-de-casa", did: "Live pose detection from a webcam, turned into exercise feedback. Nothing to install." },
]

const button = "pixel-btn inline-flex min-h-12 items-center justify-center gap-2.5 px-5 pb-1 font-pixel text-[13px] uppercase tracking-[0.02em]"
const link = "text-reel-sodium underline decoration-2 underline-offset-4 hover:text-reel-bone"

function Reach({ className }: { className?: string }) {
    return (
        <div className={cn("flex flex-wrap gap-x-4 gap-y-5", className)}>
            <a href={mailto} className={cn(button, "pixel-go")}>Email me</a>
            <CopyEmail email={EMAIL} className={cn(button, "bg-reel-ink text-reel-bone hover:text-reel-sodium")} />
            <a href={LINKEDIN} target="_blank" rel="noopener noreferrer" className={cn(button, "bg-reel-ink text-reel-bone hover:text-reel-sodium")}>LinkedIn</a>
        </div>
    )
}

export default function HirePage() {
    return (
        <div className="overflow-x-clip px-4 pb-24 sm:px-[6vw]">
            <header className="pt-12 md:pt-16">
                <h1 className="font-display text-[clamp(2.6rem,7.4vw,6.5rem)] leading-[0.95] text-reel-bone">
                    Hiring? <span className="block text-reel-sodium sm:inline">One minute.</span>
                </h1>
                <p className="mt-6 max-w-2xl text-xl leading-snug text-reel-bone/85 sm:text-2xl">
                    I&apos;m Steev, a full stack developer. I build production web apps, online shops and AI features, and I look after them once they&apos;re live.
                </p>
                <Reach className="mt-8 px-[3px]" />
            </header>

            {/* Player card */}
            <section aria-labelledby="card" className="reel-night pixel mx-[3px] mt-14 grid overflow-hidden bg-reel-ink text-reel-bone md:grid-cols-[15rem_1fr] lg:grid-cols-[22rem_1fr]">
                <div className="relative min-h-[19.5rem] overflow-hidden md:min-h-0">
                    <Image src="/cinema/game/blackout.webp" alt="" fill sizes="(min-width: 768px) 22rem, 100vw" className="object-cover object-[62%_50%]" />
                    <div aria-hidden className="absolute inset-x-0 bottom-0 h-16 border-t-[3px] border-[#5b6b8c] bg-[#14161d]" />
                    {/* The standing pose from the game's sprite sheet: column 5 of 6, row 3 of 3 */}
                    <div
                        role="img"
                        aria-label="Steev as he appears in the game, in a long coat with a satchel of film reels"
                        className="absolute bottom-[3.75rem] left-1/2 h-[13.5rem] w-[12.375rem] -translate-x-1/2 bg-[url(/cinema/game/projectionist.webp)] bg-no-repeat [background-position:80%_100%] [background-size:600%_300%] lg:h-[17rem] lg:w-[15.6rem]"
                    />
                </div>
                <div className="p-6 sm:p-9">
                    <h2 id="card" className="font-display text-3xl leading-none sm:text-4xl">Steev Thomas</h2>
                    <dl className="mt-6 divide-y divide-reel-bone/15 border-t border-reel-bone/15">
                        {facts.map(([name, value]) => (
                            <div key={name} className="grid gap-1 py-3.5 sm:max-md:grid-cols-[8.5rem_1fr] sm:max-md:gap-5 lg:grid-cols-[8.5rem_1fr] lg:gap-5">
                                <dt className="font-pixel text-xs uppercase leading-6 text-reel-sodium">{name}</dt>
                                <dd className="text-lg leading-snug">{value}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </section>

            <section aria-labelledby="results" className="mt-20">
                <h2 id="results" className="font-display text-[clamp(2rem,4.6vw,3.75rem)] leading-none text-reel-bone">Results</h2>
                <ul className="mt-8 border-t-2 border-reel-bone/25">
                    {results.map((r) => (
                        <li key={r.figure + r.where} className="grid items-baseline gap-x-8 gap-y-1 border-b border-reel-bone/15 py-5 md:grid-cols-[16.5rem_1fr] lg:grid-cols-[19rem_1fr_12rem]">
                            <p className="font-display text-3xl leading-none text-reel-sodium md:row-span-2 lg:row-span-1 lg:text-4xl">{r.figure}</p>
                            <p className="text-lg leading-snug text-reel-bone sm:text-xl">{r.what}</p>
                            <p className="text-base text-reel-bone/75 lg:text-right">{r.where}</p>
                        </li>
                    ))}
                </ul>
            </section>

            <section aria-labelledby="work" className="mt-20">
                <h2 id="work" className="font-display text-[clamp(2rem,4.6vw,3.75rem)] leading-none text-reel-bone">If you need&hellip;</h2>
                <ul className="mt-9 grid gap-x-8 gap-y-12 lg:grid-cols-3">
                    {work.map(({ need, slug, did }) => {
                        const project = allProjects.find((p) => p.slug === slug)!
                        const name = project.title.split(" — ")[0]
                        return (
                            <li key={slug} className="grid content-start gap-x-7 sm:max-lg:grid-cols-[17rem_1fr]">
                                <div className="pixel relative m-[3px] aspect-[16/9] overflow-hidden bg-reel-film sm:max-lg:row-span-4">
                                    <Image src={reelArt(slug)!.poster} alt="" fill sizes="(min-width: 1024px) 28vw, (min-width: 640px) 17rem, 100vw" className="object-cover" />
                                </div>
                                <h3 className="mt-5 font-display text-2xl leading-tight text-reel-bone sm:max-lg:mt-0">{need}</h3>
                                <p className="mt-3 text-lg leading-snug text-reel-bone/85"><strong className="font-semibold text-reel-bone">{name}.</strong> {did}</p>
                                <p className="mt-4 flex flex-wrap gap-x-6 text-lg">
                                    <Link href={project.link} className={cn(link, "inline-flex min-h-11 items-center")}>How I built {name}</Link>
                                </p>
                            </li>
                        )
                    })}
                </ul>
            </section>

            <section aria-labelledby="jobs" className="mt-20">
                <h2 id="jobs" className="font-display text-[clamp(2rem,4.6vw,3.75rem)] leading-none text-reel-bone">Where I&apos;ve worked</h2>
                <ol className="mt-8 border-t-2 border-reel-bone/25">
                    {experience.map((e) => {
                        const [company, place] = e.company.split(" · ")
                        return (
                            <li key={e.company} className="grid items-baseline gap-x-8 gap-y-1 border-b border-reel-bone/15 py-5 md:grid-cols-[1fr_auto] lg:grid-cols-[1fr_1fr_14rem]">
                                <p className="font-display text-xl leading-tight text-reel-bone sm:text-2xl">{e.title}</p>
                                <p className="text-lg leading-snug text-reel-bone/85 md:max-lg:order-last md:max-lg:col-span-2">{company}, {place}</p>
                                <p className="text-base text-reel-bone/75 md:text-right">{e.year}</p>
                            </li>
                        )
                    })}
                </ol>
                <p className="mt-6 text-lg">
                    <Link href="/about" className={cn(link, "inline-flex min-h-11 items-center")}>Read the full history</Link>
                </p>
            </section>

            <section aria-labelledby="talk" className="mt-20 border-t-2 border-reel-sodium pt-10">
                <h2 id="talk" className="font-display text-[clamp(2.2rem,5.6vw,4.75rem)] leading-[0.98] text-reel-bone">Sound like a fit?</h2>
                <p className="mt-5 max-w-2xl text-xl leading-snug text-reel-bone/85">
                    Tell me about the role and I&apos;ll get back to you. You can also use the <Link href="/#contact" className={link}>contact form</Link>, or <Link href="/" className={link}>play the game</Link> if you have longer than a minute.
                </p>
                <Reach className="mt-8 px-[3px]" />
            </section>
        </div>
    )
}
