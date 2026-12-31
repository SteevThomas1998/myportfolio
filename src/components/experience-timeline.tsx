"use client"

import { motion } from "framer-motion"
import { experience } from "@/lib/experience"

export function ExperienceTimeline() {
    return (
        <div className="divide-y divide-reel-bone/10 border-y border-reel-bone/10">
            {experience.map((item, index) => (
                <motion.article
                    key={index}
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-80px" }}
                    transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                    className="grid gap-4 py-10 md:grid-cols-[14rem_1fr] md:gap-10"
                >
                    <div className="font-pixel text-xs uppercase tracking-[0.02em] text-reel-bone/75">
                        <span className="text-reel-sodium">Take {String(experience.length - index).padStart(2, "0")}</span>
                        <br />
                        {item.year}
                    </div>
                    <div>
                        <h3 className="font-display text-3xl leading-tight text-reel-bone sm:text-4xl">{item.title}</h3>
                        <p className="mt-1 font-sans text-lg italic text-reel-bone/70">{item.company}</p>
                        <ul className="mt-5 max-w-3xl space-y-2.5">
                            {item.bullets.map((bullet, i) => (
                                <li key={i} className="flex items-start gap-3 font-sans text-reel-bone/75 sm:text-[17px]">
                                    <span className="mt-[0.6em] h-px w-4 shrink-0 bg-reel-sodium" />
                                    {bullet}
                                </li>
                            ))}
                        </ul>
                        <p className="mt-5 font-pixel text-[11px] uppercase tracking-[0.02em] text-reel-bone/75 sm:text-xs">
                            {item.skills.join(" · ")}
                        </p>
                    </div>
                </motion.article>
            ))}
        </div>
    )
}
