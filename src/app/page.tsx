import type { Metadata } from "next"
import { GameHome } from "@/components/game/game-home"
import { JsonLd } from "@/components/json-ld"
import { ShortVersion } from "@/components/short-version"
import { gameGraph } from "@/lib/seo"

// Each world has its own address (/?world=kerala), but they are all this page
export const metadata: Metadata = { alternates: { canonical: "/" } }

export default function Home() {
    return (
        <>
            <GameHome />
            <ShortVersion />
            <JsonLd data={gameGraph} />
        </>
    )
}
