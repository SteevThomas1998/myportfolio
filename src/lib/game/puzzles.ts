// The small bugs on the terminals. Each opens a gate and hands over a chapter of
// the CV. The code is made up for the game.

export interface Puzzle {
    /** What's going wrong, as someone would report it */
    report: string
    language: string
    code: string
    /** The line with the bug, counted from 1 */
    line: number
    ask: string
    options: { code: string; right?: boolean; why: string }[]
}

export const puzzles: Record<string, Puzzle> = {
    degree: {
        report: "The marks page prints everyone's mark, then one extra line that says undefined.",
        language: "JavaScript",
        code: "// Print every student's mark\nfor (let i = 0; i <= marks.length; i++) {\n    console.log(marks[i])\n}",
        line: 2,
        ask: "Which loop fixes it?",
        options: [
            { code: "for (let i = 1; i <= marks.length; i++)", why: "That skips the first student and still runs one past the end." },
            { code: "for (let i = 0; i < marks.length; i++)", right: true, why: "Lists count from 0, so the last mark sits at length minus 1." },
            { code: "for (let i = 0; i <= marks.length; i--)", why: "Counting down from 0 never finishes." },
        ],
    },
    winsoft: {
        report: "A hotel's booking page works, but anyone can type their own SQL into the web address.",
        language: "PHP, WordPress",
        code: "$id = $_GET['id'];\n$room = $wpdb->get_row(\n    \"SELECT * FROM rooms WHERE id = $id\"\n);",
        line: 3,
        ask: "What makes the query safe?",
        options: [
            { code: "\"SELECT * FROM rooms WHERE id = '$id'\"", why: "Quotes are easy to break out of." },
            { code: "$wpdb->prepare(\"SELECT * FROM rooms WHERE id = %d\", $id)", right: true, why: "A prepared query treats what they type as a number, never as SQL." },
            { code: "\"SELECT * FROM rooms WHERE id = \" . htmlspecialchars($id)", why: "That protects a web page's HTML, not a database." },
        ],
    },
    stride: {
        report: "The estate agents' dashboard asks the server for its listings again and again, forever.",
        language: "React",
        code: "useEffect(() => {\n    fetchListings().then(setListings)\n})",
        line: 3,
        ask: "How should the last line read?",
        options: [
            { code: "}, [listings])", why: "Each answer changes listings, which asks again. Still forever." },
            { code: "}, [])", right: true, why: "An empty list means it runs once, when the page first opens." },
            { code: "}, null)", why: "That's the same as leaving it out, so it runs after every render." },
        ],
    },
}
