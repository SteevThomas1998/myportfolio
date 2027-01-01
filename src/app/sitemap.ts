import type { MetadataRoute } from "next"
import { blogPosts } from "@/lib/blog-data"
import { allProjects } from "@/lib/projects"
import { SITE } from "@/lib/seo"

export default function sitemap(): MetadataRoute.Sitemap {
    return ["/", "/hire", "/about", "/projects", "/blog", "/travel", ...allProjects.map((p) => `/projects/${p.slug}`), ...blogPosts.map((p) => `/blog/${p.slug}`)]
        .map((path) => ({ url: path === "/" ? SITE : `${SITE}${path}` }))
}
