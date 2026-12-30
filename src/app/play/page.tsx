import type { Metadata } from "next"
import { BlackoutScene } from "@/components/game/blackout-scene"

const title = "The Projectionist — a playable scene by Steev Thomas"
const description = "Run the Manchester rooftops in a power cut and switch on four cinema screens, each showing a project by Steev Thomas."

export const metadata: Metadata = {
    title,
    description,
    openGraph: { title, description, url: "/play", images: [{ url: "/cinema/game/og.jpg", width: 1200, height: 630, alt: "A projectionist on a dark Manchester rooftop lighting a distant cinema screen" }] },
    twitter: { card: "summary_large_image", title, description, images: ["/cinema/game/og.jpg"] },
}

export default function PlayPage() {
    return <BlackoutScene as="h1" />
}
