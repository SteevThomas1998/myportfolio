"use client"

import * as Dialog from "@radix-ui/react-dialog"
import Image from "next/image"
import Link from "next/link"
import { allProjects } from "@/lib/projects"
import { cn } from "@/lib/utils"

/** A client site from one of the posters */
export default function PosterPanel({ slug, button, primary }: { slug: string; button: string; primary: string }) {
    const project = allProjects.find((p) => p.slug === slug)
    if (!project) return null
    const [name, about] = project.title.split(" — ")
    return (
        <>
            <p className="font-pixel text-xs uppercase text-reel-sodium">Client site · {about}</p>
            <Dialog.Title className="mt-2 pr-10 font-display text-3xl leading-tight sm:text-4xl">{name}</Dialog.Title>
            <div className="pixel relative mt-6 aspect-[16/9] overflow-hidden">
                <Image src={project.image!} alt={`The ${name} website`} fill sizes="(min-width: 768px) 40rem, 90vw" className="object-cover object-top" />
            </div>
            <p className="mt-6 text-lg leading-snug text-reel-bone/90">{project.description}</p>
            <ul className="mt-4 space-y-2">
                {project.features!.slice(0, 4).map((f) => (
                    <li key={f} className="flex gap-3 text-base leading-snug text-reel-bone/85"><span aria-hidden className="font-pixel text-reel-sodium">■</span>{f}</li>
                ))}
            </ul>
            <p className="mt-5 text-base text-reel-bone/75">{project.tags.join(", ")}</p>
            <div className="mt-7 flex flex-wrap gap-4">
                <Dialog.Close className={cn(button, primary)}>Carry on</Dialog.Close>
                <Link href={project.link} className={button}>Open the project</Link>
            </div>
        </>
    )
}
