import Image from "next/image"
import Link from "next/link"
import { Contact } from "@/components/contact"
import { reelArt, reels } from "@/lib/reels"

const stack: [string, string][] = [
    ["Front end", "React, Angular, Next.js, TypeScript, HTML5 and CSS3"],
    ["Back end", "Node.js, Express, REST APIs"],
    ["Data", "Supabase, PostgreSQL, MySQL"],
    ["Commerce and content", "Shopify (Liquid), WordPress, Elementor"],
    ["Cloud and tools", "AWS, Vercel, Railway, Git and GitHub"],
    ["Also", "TensorFlow.js, OpenAI, Framer Motion"],
]

/** Everything the game tells you, written out for anyone who would rather read. */
export function ShortVersion() {
    return (
        <>
            <section id="work" aria-labelledby="work-title" className="scroll-mt-14 px-4 pb-16 pt-20 sm:px-[6vw] md:pt-28">
                <h2 id="work-title" className="font-display text-[clamp(2.75rem,8vw,7rem)] leading-[0.92] text-reel-bone">
                    The <span className="italic">short</span> version
                </h2>
                <p className="mt-6 max-w-2xl font-serif text-lg leading-relaxed text-reel-bone/80 sm:text-xl">
                    I&apos;m Steev Thomas, a full stack developer in Manchester with an MSc in Computing Science. For four
                    years I&apos;ve shipped production web apps across JavaScript frameworks, Shopify, WordPress and the
                    cloud. These are the four projects showing on the rooftops.
                </p>
                <ul className="mt-12 grid gap-x-6 gap-y-12 sm:grid-cols-2">
                    {reels.map((reel) => (
                        <li key={reel.slug}>
                            <Link href={`/projects/${reel.slug}`} className="group block outline-none">
                                <span className="relative block aspect-[16/9] overflow-hidden bg-[rgb(var(--reel-film))] ring-reel-sodium ring-offset-4 ring-offset-reel-page group-hover:ring-2 group-focus-visible:ring-2">
                                    <Image
                                        src={reelArt(reel.slug)!.poster}
                                        alt=""
                                        fill
                                        sizes="(min-width: 640px) 44vw, 100vw"
                                        className="object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none"
                                    />
                                </span>
                                <h3 className="mt-5 font-display text-3xl leading-none text-reel-bone group-hover:text-reel-sodium sm:text-4xl">{reel.title}</h3>
                                <p className="mt-2 max-w-lg font-serif text-lg text-reel-bone/75">{reel.logline}</p>
                            </Link>
                        </li>
                    ))}
                </ul>
                <Link href="/projects" className="mt-12 inline-flex min-h-11 items-center font-serif text-xl text-reel-sodium underline underline-offset-4">
                    See all projects
                </Link>

                <h2 className="mt-20 font-display text-[clamp(2.25rem,5vw,4.5rem)] italic leading-none text-reel-bone">What I work with</h2>
                <dl className="mt-8 grid gap-x-12 md:grid-cols-2">
                    {stack.map(([area, names]) => (
                        <div key={area} className="border-t border-reel-bone/15 py-5">
                            <dt className="font-display text-2xl text-reel-bone">{area}</dt>
                            <dd className="mt-1 font-serif text-lg text-reel-bone/75">{names}</dd>
                        </div>
                    ))}
                </dl>
            </section>
            <div id="contact" className="scroll-mt-14 pb-12">
                <Contact />
            </div>
        </>
    )
}
