import type { Metadata } from "next"
import { education, laurels, skills } from "./credentials"
import { experience } from "./experience"
import type { Project } from "./projects"
import type { BlogPost } from "./blog-data"

// What search engines are told about the site. All of it is taken from the same
// lists the pages use, so it can't say anything the pages don't.

export const SITE = "https://steevthomas.com"
const PERSON = { "@id": `${SITE}/#person` }
const WEBSITE = { "@id": `${SITE}/#website` }
type Thing = Record<string, unknown>
const graph = (...things: Thing[]) => ({ "@context": "https://schema.org", "@graph": things })

/** Title, description and address for a page, for search and for shared links */
export function pageMeta(path: string, title: string, description: string): Metadata {
    return {
        title,
        description,
        alternates: { canonical: path },
        openGraph: { type: "website", siteName: "Steev Thomas", title, description, url: path, images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Steev Thomas, Full Stack Developer, Manchester" }] },
        twitter: { card: "summary_large_image", title, description, images: ["/og.jpg"] },
    }
}

const now = experience[0]
const places = (detail: string) => detail.split(" · ")[0]

/** Who the site is about. Other pages point here rather than repeating it. */
export const siteGraph = graph(
    {
        "@type": "Person",
        ...PERSON,
        name: "Steev Thomas",
        url: SITE,
        jobTitle: ["Full Stack Developer", now.title],
        description: "Full stack developer in Manchester building production web apps, online shops and AI features.",
        worksFor: { "@type": "Organization", name: places(now.company) },
        address: { "@type": "PostalAddress", addressLocality: "Manchester", addressCountry: "GB" },
        alumniOf: education.map((e) => ({ "@type": "CollegeOrUniversity", name: places(e.detail) })),
        // Only the certificates still in date
        hasCredential: laurels.filter((l) => !/expired/i.test(l.detail)).map((l) => ({
            "@type": "EducationalOccupationalCredential", name: l.title, recognizedBy: { "@type": "Organization", name: places(l.issuer) },
        })),
        knowsAbout: skills.filter((s) => s.role !== "In rehearsal").flatMap((s) => s.names),
        sameAs: ["https://github.com/SteevThomas1998", "https://linkedin.com/in/steve-thomas-2788641a9"],
    },
    { "@type": "WebSite", ...WEBSITE, url: SITE, name: "Steev Thomas", inLanguage: "en-GB", publisher: PERSON }
)

export const gameGraph = graph({
    "@type": "VideoGame",
    name: "Blackout Run",
    url: SITE,
    description: "A portfolio you can play: run through Manchester, Kerala, Istanbul and Dublin as Steev Thomas, and find his work along the way.",
    genre: "Platform game",
    gamePlatform: "Web browser",
    playMode: "SinglePlayer",
    isAccessibleForFree: true,
    author: PERSON,
    image: `${SITE}/og.jpg`,
})

const page = (path: string, name: string, type = "WebPage"): Thing => ({ "@type": type, "@id": `${SITE}${path}`, url: `${SITE}${path}`, name, isPartOf: WEBSITE, about: PERSON })
export const aboutGraph = graph({ ...page("/about", "About Steev Thomas", "ProfilePage"), mainEntity: PERSON })
export const hireGraph = graph(page("/hire", "Hire Steev Thomas"))

const trail = (...steps: [name: string, path: string][]): Thing => ({
    "@type": "BreadcrumbList",
    itemListElement: steps.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE}${path}` })),
})

export const projectGraph = (project: Project) =>
    graph(
        {
            "@type": "CreativeWork",
            name: project.title.split(" — ")[0],
            headline: project.title,
            description: project.description,
            url: `${SITE}/projects/${project.slug}`,
            ...(project.image && { image: `${SITE}${project.image}` }),
            keywords: project.tags.join(", "),
            creator: PERSON,
            ...(project.liveLink && { sameAs: project.liveLink }),
        },
        trail(["Projects", "/projects"], [project.title.split(" — ")[0], `/projects/${project.slug}`])
    )

/** "April 28, 2025" or "April 2025" as a date machines read, no more exact than it was written */
export function isoDate(written: string) {
    const [, month, day, year] = written.match(/^(\w+)(?: (\d+),)? (\d{4})$/) ?? []
    const m = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].indexOf(month) + 1
    if (!m) return undefined
    return [year, String(m).padStart(2, "0"), day?.padStart(2, "0")].filter(Boolean).join("-")
}

export const postGraph = (post: BlogPost) =>
    graph(
        {
            "@type": "BlogPosting",
            headline: post.title,
            description: post.excerpt,
            url: `${SITE}/blog/${post.slug}`,
            mainEntityOfPage: `${SITE}/blog/${post.slug}`,
            datePublished: isoDate(post.date),
            image: `${SITE}/og.jpg`,
            keywords: post.tags.join(", "),
            author: { "@type": "Person", ...PERSON, name: "Steev Thomas", url: SITE },
            publisher: PERSON,
        },
        trail(["Blog", "/blog"], [post.title, `/blog/${post.slug}`])
    )
