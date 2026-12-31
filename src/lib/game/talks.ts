import { education, laurels, skills } from "@/lib/credentials"
import { experience } from "@/lib/experience"
import { reels } from "@/lib/reels"
import type { WorldId } from "./world"

// Someone to talk to in each world. The people are made up, and they only ask.
// Every answer is a real line from Steev's CV, quoted from the same lists the
// About page and the project stories use, so all three choices are always true.

export interface Fact {
    text: string
    /** Where on the CV it comes from */
    from: string
}
interface Answer {
    fact: Fact
    right?: boolean
    /** What they say to it */
    reply: string
}
export interface Talk {
    who: string
    hello: string
    questions: { ask: string; answers: Answer[] }[]
    bye: string
}

const job = (company: string, line: number): Fact => {
    const e = experience.find((x) => x.company.startsWith(company))!
    return { text: e.bullets[line], from: `${e.company.split(" · ")[0]}, ${e.year}` }
}
const project = (slug: string, act: number): Fact => {
    const r = reels.find((x) => x.slug === slug)!
    return { text: r.acts[act].body, from: `${r.title}, ${r.year}` }
}
const kit = (role: string): Fact => ({ text: skills.find((s) => s.role === role)!.names.join(", "), from: role })
const certificate = (title: string): Fact => {
    const l = laurels.find((x) => x.title.startsWith(title))!
    return { text: l.title, from: `${l.issuer}. ${l.detail}` }
}
const studied = (title: string): Fact => {
    const e = education.find((x) => x.title.startsWith(title))!
    return { text: `${e.title}. ${e.detail}`, from: e.years }
}

export const talks: Record<WorldId, Talk> = {
    manchester: {
        who: "The hiring manager",
        hello: "You're Steev? I've got three questions and about a minute. Answer from your CV.",
        questions: [
            {
                ask: "What are you working on at the moment?",
                answers: [
                    { fact: job("Stride", 0), reply: "Solid, but that wrapped up in 2024. What about now?" },
                    { fact: job("NutreeLife", 0), right: true, reply: "AI inside a real product, today. That's what I wanted to know." },
                    { fact: job("Winsoft", 0), reply: "That's where you started. Where are you now?" },
                ],
            },
            {
                ask: "Have you put AI into something people can use, or only studied it?",
                answers: [
                    { fact: certificate("Intro to AI"), reply: "That's the studying. Show me something it's in." },
                    { fact: project("kerelite", 1), reply: "Nicely made, but there's no AI in it." },
                    { fact: project("stealeen-job-tracker", 1), right: true, reply: "It reads the inbox so you don't have to. Good, that's in use." },
                ],
            },
            {
                ask: "If I gave you an online shop, could you build the difficult part yourself?",
                answers: [
                    { fact: project("macromade-shopify-theme", 1), right: true, reply: "A box builder with subscriptions, by hand. Yes, that's the difficult part." },
                    { fact: project("physio-de-casa", 1), reply: "Clever, but I can't sell anything with it." },
                    { fact: kit("Practices"), reply: "Good habits. I asked about shops, though." },
                ],
            },
        ],
        bye: "That's all I needed. The rest is up on those rooftops, and the phone box at the end goes straight to you.",
    },
    kerala: {
        who: "The boatman",
        hello: "Sit, the tide's slow. My nephew wants to do what you do. Tell me how it went.",
        questions: [
            {
                ask: "That first job in Kochi. How many websites did you actually finish?",
                answers: [
                    { fact: job("Winsoft", 0), right: true, reply: "Twelve, and none of them sank. I've had worse years with boats." },
                    { fact: job("Winsoft", 1), reply: "So you got quicker at it. But how many?" },
                    { fact: job("Stride", 0), reply: "That was the job after. I mean the first one." },
                ],
            },
            {
                ask: "Some pages take so long I could cross the lagoon. Did you ever fix a slow one?",
                answers: [
                    { fact: job("Winsoft", 2), reply: "So people could find it. Could they load it?" },
                    { fact: job("Stride", 3), reply: "You answered quickly. I asked about the pages." },
                    { fact: job("Stride", 1), right: true, reply: "Nearly a third of the wait, gone. Tell my bank." },
                ],
            },
            {
                ask: "You worked for people in Texas from here? How did that not fall apart?",
                answers: [
                    { fact: studied("BE"), reply: "A good start in life. Not what I asked." },
                    { fact: job("Stride", 2), right: true, reply: "Several jobs, several clocks, and still on time. I'll tell my nephew." },
                    { fact: job("Winsoft", 1), reply: "That's the Kochi job again. I mean the one for Texas." },
                ],
            },
        ],
        bye: "Mind the fish. And the thing at the end with all the heads.",
    },
    istanbul: {
        who: "The simit seller",
        hello: "Simit? No? Then help me. My cousin built my website and now I trust nobody.",
        questions: [
            {
                ask: "Strangers keep trying to get into it. Do you know anything about locks?",
                answers: [
                    { fact: kit("Tools & platforms"), reply: "Many tools. I asked about burglars." },
                    { fact: certificate("Certified Ethical"), right: true, reply: "You learned to break in so you can keep them out. I like this." },
                    { fact: certificate("Angular"), reply: "This is for building the door, not locking it." },
                ],
            },
            {
                ask: "I want every order written down somewhere safe. What would you keep them in?",
                answers: [
                    { fact: kit("Databases"), right: true, reply: "Better than my notebook. It has butter on it." },
                    { fact: kit("Languages & frameworks"), reply: "That's what you write with. Where do the orders live?" },
                    { fact: kit("In rehearsal"), reply: "These you're still learning? Give me one you know." },
                ],
            },
            {
                ask: "When you change something, how do you know it isn't broken for the next customer?",
                answers: [
                    { fact: kit("Databases"), reply: "That keeps the orders. Who checks your work?" },
                    { fact: kit("Tools & platforms"), reply: "A good toolbox still builds a crooked chair." },
                    { fact: kit("Practices"), right: true, reply: "Someone reads it, and something tests it. My cousin did neither." },
                ],
            },
        ],
        bye: "Take one for the road. Watch the old tiles, they don't hold.",
    },
    dublin: {
        who: "The student",
        hello: "Sorry, are you Steev? I start a Master's on Monday and I've a few questions.",
        questions: [
            {
                ask: "Which one did you do, and where?",
                answers: [
                    { fact: studied("BE"), reply: "That's your first degree. I mean the one here." },
                    { fact: certificate("Intro to AI"), reply: "Handy, but that's not a Master's." },
                    { fact: studied("MSc"), right: true, reply: "Computing at Griffith! That's down the road from me." },
                ],
            },
            {
                ask: "And you moved a whole shop to a new platform on the side? How long was it closed?",
                answers: [
                    { fact: job("Ledivano", 2), right: true, reply: "Never closed at all? In under six weeks?" },
                    { fact: job("Ledivano", 0), reply: "That's a lot of products. But was it shut while you moved it?" },
                    { fact: job("Ledivano", 1), reply: "So people stayed longer. Were they ever locked out?" },
                ],
            },
            {
                ask: "Did it make any difference to what people put in their baskets?",
                answers: [
                    { fact: job("Ledivano", 1), reply: "That's them looking around. Did they pick anything up?" },
                    { fact: job("Ledivano", 3), right: true, reply: "More baskets filled, and you can prove it. Nice one." },
                    { fact: job("Ledivano", 0), reply: "That's what was on the shelves. What about the baskets?" },
                ],
            },
        ],
        bye: "Thanks a million. Oh, and if you hear something big behind you, run.",
    },
}

/** What was learned, once it's over: the right answer to each question */
export const learned = (talk: Talk) => talk.questions.map((q) => q.answers.find((a) => a.right)!.fact)
