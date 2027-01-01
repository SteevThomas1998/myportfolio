import type { Metadata } from "next"
import { pageMeta } from "@/lib/seo"

export const metadata: Metadata = pageMeta("/projects", "Projects — Steev Thomas", "Web apps, Shopify themes and client sites by Steev Thomas, with how each one was built.")

export default function Layout({ children }: { children: React.ReactNode }) {
    return children
}
