"use client"

import Link from "next/link"
import { ModeToggle } from "@/components/mode-toggle"
import { Button } from "@/components/ui/button"
import { Menu, X } from "lucide-react"
import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { Logo } from "@/components/logo"
import { TrophyCase } from "@/components/game/trophy-case"
import { motion, AnimatePresence } from "framer-motion"
import { Search } from "lucide-react"

function CommandTrigger() {
    return (
        <button
            onClick={() => {
                const event = new KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true })
                document.dispatchEvent(event)
            }}
            aria-label="Search the site"
            className="inline-flex h-10 w-10 items-center justify-center gap-2 pixel-btn bg-reel-ink/70 font-pixel text-xs text-reel-bone/75 sm:max-md:w-[200px] sm:max-md:justify-start sm:max-md:px-3 lg:w-[200px] lg:justify-start lg:px-3 hover:text-reel-bone"
        >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden sm:max-md:inline lg:inline">Search...</span>
            <kbd className="pointer-events-none ml-auto hidden h-5 select-none items-center gap-1 border border-reel-bone/25 px-1.5 font-pixel text-[10px] font-medium sm:max-md:inline-flex lg:inline-flex">
                <span className="text-xs">⌘</span>K
            </kbd>
        </button>
    )
}

const navLinks = [
    { href: "/projects", label: "Projects" },
    { href: "/blog", label: "Blog" },
    { href: "/about", label: "About" },
    { href: "/travel", label: "Travel" },
    { href: "/", label: "Play" },
    { href: "/hire", label: "Hire me" },
]

export function Header() {
    const [open, setOpen] = useState(false)
    // The home page opens in the game, which keeps the night palette whatever its time of day; the header floats over it
    const pathname = usePathname()
    const home = pathname === "/"
    // ...until the page beneath the game scrolls up under it
    const [past, setPast] = useState(false)
    useEffect(() => {
        const check = () => setPast(window.scrollY > window.innerHeight - 64)
        check()
        window.addEventListener("scroll", check, { passive: true })
        return () => window.removeEventListener("scroll", check)
    }, [pathname])
    const cinematic = home && !past

    return (
        <>
            <header className={cn("sticky top-0 z-50 w-full", cinematic ? "reel-night bg-gradient-to-b from-reel-ink/95 via-reel-ink/85 via-60% to-transparent text-reel-bone" : "border-b border-reel-bone/10 bg-reel-page/80 backdrop-blur-md")}>
                <div className="container flex h-14 max-w-screen-2xl items-center">
                    <div className="mr-4 hidden md:flex">
                        <Link href="/" className="mr-8 flex items-center py-1.5">
                            <Logo className="[&_.font-pixel]:hidden lg:[&_.font-pixel]:block" />
                        </Link>
                        <nav className="flex items-center gap-4 text-sm lg:gap-6">
                            {navLinks.map(link => (
                                <Link
                                    key={link.href}
                                    href={link.href}
                                    className={cn("whitespace-nowrap font-pixel text-xs uppercase tracking-[0.02em] transition-colors hover:text-reel-sodium", (link.href === "/" ? pathname === "/" : pathname.startsWith(link.href)) ? "text-reel-bone" : "text-reel-bone/70")}
                                >
                                    {link.label}
                                </Link>
                            ))}
                        </nav>
                    </div>

                    {/* Mobile hamburger */}
                    <div className="flex items-center gap-1 md:hidden">
                        <Button
                            variant="ghost"
                            className="h-10 w-10 px-0 text-base hover:bg-transparent focus-visible:bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0"
                            onClick={() => setOpen(true)}
                        >
                            <Menu className="h-6 w-6" />
                            <span className="sr-only">Open Menu</span>
                        </Button>
                        <Link href="/" className="flex items-center py-1.5">
                            <Logo className="[&_.font-pixel]:hidden min-[440px]:[&_.font-pixel]:block" />
                        </Link>
                    </div>

                    <div className="flex flex-1 items-center justify-end gap-3.5">
                        <div>
                            <CommandTrigger />
                        </div>
                        <div className="hidden sm:max-md:block lg:block">
                            <TrophyCase />
                        </div>
                        <nav className="flex items-center">
                            <ModeToggle />
                        </nav>
                    </div>
                </div>
            </header>

            {/* Full-screen mobile menu overlay */}
            <AnimatePresence>
                {open && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className="fixed inset-0 z-[100] flex flex-col bg-reel-page md:hidden"
                    >
                        {/* Close button */}
                        <div className="flex justify-end p-5">
                            <button
                                onClick={() => setOpen(false)}
                                className="rounded-full border border-reel-sodium p-1.5 text-reel-sodium transition-colors hover:bg-reel-sodium/10"
                            >
                                <X className="h-5 w-5" />
                                <span className="sr-only">Close Menu</span>
                            </button>
                        </div>

                        {/* Nav links */}
                        <nav className="flex flex-col items-center justify-center flex-1 gap-8">
                            {navLinks.map((link, i) => (
                                <motion.div
                                    key={link.href}
                                    initial={{ opacity: 0, y: 24 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.3, delay: 0.05 + i * 0.07, ease: [0.22, 1, 0.36, 1] }}
                                >
                                    <Link
                                        href={link.href}
                                        onClick={() => setOpen(false)}
                                        className="font-display text-5xl text-reel-bone/85 transition-colors duration-200 hover:text-reel-sodium"
                                    >
                                        {link.label}
                                    </Link>
                                </motion.div>
                            ))}
                        </nav>

                        {/* CTA */}
                        <motion.div
                            initial={{ opacity: 0, y: 16 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3, delay: 0.35 }}
                            className="flex flex-col items-center gap-4 px-8 pb-12"
                        >
                            <TrophyCase label />
                            <Link href="/#contact" onClick={() => setOpen(false)} className="w-full max-w-xs">
                                <Button
                                    variant="outline"
                                    size="lg"
                                    className="w-full rounded-none border-reel-bone/30 bg-transparent font-pixel text-[13px] uppercase tracking-[0.02em] transition-colors hover:border-reel-sodium hover:text-reel-sodium"
                                >
                                    Get in Touch →
                                </Button>
                            </Link>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    )
}
