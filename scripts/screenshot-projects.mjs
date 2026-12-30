// Captures project screenshots. Pass names to capture only some of them:
//   node scripts/screenshot-projects.mjs portfolio
// The portfolio shots need the site running on http://localhost:3000.
import puppeteer from 'puppeteer'

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const portfolio = { name: 'portfolio', width: 1280, height: 720, scale: 1.5, dark: true }

const projects = [
    {
        name: 'stealeen',
        url: 'https://www.stealeen.com',
        output: 'public/images/projects/stealeen.png',
    },
    {
        name: 'physio-de-casa',
        url: 'https://physio-de-casa.vercel.app/',
        output: 'public/images/projects/physio-de-casa.png',
    },
    {
        ...portfolio,
        url: 'http://localhost:3000',
        output: 'public/images/projects/portfolio-home.webp',
        // Let the title finish arriving
        prepare: () => wait(4000),
    },
    {
        ...portfolio,
        url: 'http://localhost:3000',
        output: 'public/images/projects/portfolio-game.webp',
        // Pick up a saved game beside the second cinema, mid-fight
        save: { layout: 2, lit: ['macromade-shopify-theme'], skills: ['React', 'Next.js', 'TypeScript'], trophies: ['opening-night', 'now-showing'], takes: 1, x: 4960, sound: false, bugs: true, cleared: [] },
        prepare: async (page) => {
            await page.waitForFunction(() => {
                const button = [...document.querySelectorAll('button')].find((b) => /carry on/i.test(b.innerText))
                button?.click()
                return !!button
            })
            await wait(1300)
            await page.keyboard.down('f')
            await wait(420)
        },
    },
    {
        ...portfolio,
        url: 'http://localhost:3000/about',
        output: 'public/images/projects/portfolio-about.webp',
        // Dublin, two thirds of the way through the level
        prepare: async (page) => {
            await page.evaluate(() => {
                const level = document.querySelector('[data-level]')
                window.scrollTo(0, level.offsetTop + (level.offsetHeight - window.innerHeight) * 0.68)
            })
            await wait(4000)
        },
    },
]

const only = process.argv.slice(2)
const browser = await puppeteer.launch({ headless: true })

for (const project of projects.filter((p) => !only.length || only.includes(p.name))) {
    console.log(`Capturing ${project.output}...`)
    const page = await browser.newPage()
    await page.setViewport({ width: project.width ?? 1280, height: project.height ?? 800, deviceScaleFactor: project.scale ?? 1 })
    if (project.dark) await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }])
    if (project.save) await page.evaluateOnNewDocument((save) => localStorage.setItem('projectionist', JSON.stringify(save)), project.save)
    try {
        await page.goto(project.url, { waitUntil: 'networkidle2', timeout: 15000 })
        await project.prepare?.(page)
        const type = project.output.endsWith('.webp') ? 'webp' : 'png'
        await page.screenshot({ path: project.output, type, ...(type === 'webp' && { quality: 85 }) })
        console.log(`  Saved → ${project.output}`)
    } catch (err) {
        console.error(`  Failed: ${err.message}`)
    }
    await page.close()
}

await browser.close()
console.log('Done.')
