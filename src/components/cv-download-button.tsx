"use client"

import { Download } from "lucide-react"

export function CVDownloadButton() {
    return (
        <a
            href="/Steev_Thomas_CV.pdf"
            download="Steev_Thomas_CV.pdf"
            className="group inline-flex items-center gap-3 pixel-btn pixel-hot px-5 py-3 font-pixel text-xs uppercase tracking-[0.02em] text-reel-sodium hover:text-reel-bone"
        >
            <Download className="h-4 w-4" />
            Download the script (CV)
        </a>
    )
}
