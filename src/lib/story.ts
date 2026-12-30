// The story level on the About page: four stops, left to right.
// Each place has two aligned plates, /cinema/story/<id>.webp (lit) and <id>-dark.webp.

export interface Stop {
    id: string
    /** Short name for the stop markers */
    name: string
    place: string
    years: string
    heading: string
    body: string
}

export const stops: Stop[] = [
    {
        id: "kerala",
        name: "Kerala",
        place: "Kerala & Kanyakumari, India",
        years: "2016 – 2020",
        heading: "Where the code started.",
        body: "A BE in Computer Science Engineering at DMI Engineering College in Kanyakumari, down at the southern tip of India.",
    },
    {
        id: "kochi",
        name: "Kochi",
        place: "Kochi, India",
        years: "2021 – 2024",
        heading: "Shipping, then going remote.",
        body: "Twelve-plus WordPress sites on schedule at Winsoft Solutions. Then two years remote for Stride Real Estate in Dallas, keeping Angular and React apps above 99.5% uptime across three time zones.",
    },
    {
        id: "dublin",
        name: "Dublin",
        place: "Dublin, Ireland",
        years: "2024 – 2025",
        heading: "Back to school, still shipping.",
        body: "An MSc in Computing Science at Griffith College Dublin, alongside e-commerce work for Ledivano Italia, including a WordPress-to-Shopify migration in under six weeks with zero downtime.",
    },
    {
        id: "manchester",
        name: "Manchester",
        place: "Manchester, United Kingdom",
        years: "2026 →",
        heading: "The current scene.",
        body: "AI & Web Developer at NutreeLife Ltd, building intelligent tools and AI-driven features into a food-tech platform.",
    },
]
