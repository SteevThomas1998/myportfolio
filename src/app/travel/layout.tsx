import type { Metadata } from "next"
import { pageMeta } from "@/lib/seo"

export const metadata: Metadata = pageMeta("/travel", "Travel — Steev Thomas", "A world map to fly around, with the places Steev Thomas has lived in and visited.")

export default function Layout({ children }: { children: React.ReactNode }) {
    return children
}
