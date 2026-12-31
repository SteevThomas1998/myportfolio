"use client"

import { Check, Copy } from "lucide-react"
import { useEffect, useState } from "react"

/** For anyone whose email doesn't open from a link */
export function CopyEmail({ email, className }: { email: string; className?: string }) {
    const [copied, setCopied] = useState<"yes" | "no" | null>(null)
    useEffect(() => {
        if (!copied) return
        const t = setTimeout(() => setCopied(null), 2500)
        return () => clearTimeout(t)
    }, [copied])
    return (
        <button
            type="button"
            onClick={() => navigator.clipboard.writeText(email).then(() => setCopied("yes"), () => setCopied("no"))}
            className={className}
        >
            {copied === "yes" ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
            <span aria-live="polite">{copied === "yes" ? "Copied" : copied === "no" ? email : "Copy my email"}</span>
        </button>
    )
}
