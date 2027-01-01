import type { Metadata } from "next"
import { pageMeta } from "@/lib/seo"

export const metadata: Metadata = pageMeta("/blog", "Blog — Steev Thomas", "Notes by Steev Thomas on building web apps, AI features and the pipelines behind them.")

export default function Layout({ children }: { children: React.ReactNode }) {
    return children
}
