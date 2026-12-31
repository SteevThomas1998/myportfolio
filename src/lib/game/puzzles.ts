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
    ceh: {
        report: "Someone left a comment with a script in it. Now everyone who opens the page runs their code.",
        language: "JavaScript",
        code: "const box = document.querySelector('#comment')\nbox.innerHTML = comment.text",
        line: 2,
        ask: "Which line shuts the door?",
        options: [
            { code: "box.innerHTML = comment.text.replace('<script>', '')", why: "That misses <img onerror>, <SCRIPT>, and a hundred others." },
            { code: "box.innerHTML = encodeURI(comment.text)", why: "That's for web addresses. It would mangle the comment and still isn't the right lock." },
            { code: "box.textContent = comment.text", right: true, why: "As text, the browser shows the script instead of running it." },
        ],
    },
    mean: {
        report: "The API answers every time, but the name it sends back is always undefined.",
        language: "Node and Express",
        code: "app.get('/users/:id', async (req, res) => {\n    const user = User.findById(req.params.id)\n    res.json({ name: user.name })\n})",
        line: 2,
        ask: "How should line 2 read?",
        options: [
            { code: "const user = User.findById(Number(req.params.id))", why: "The id was fine. The answer still hasn't arrived when line 3 runs." },
            { code: "const user = await User.findById(req.params.id)", right: true, why: "findById gives a promise. Awaiting it waits for the actual user." },
            { code: "const user = User.findById(req.params.id) || {}", why: "A promise is never empty, so the fallback never kicks in." },
        ],
    },
    gcloud: {
        report: "The model scores 99% in the lab, then gets half of the real customers wrong.",
        language: "Python, scikit-learn",
        code: "X_train, X_test, y_train, y_test = train_test_split(X, y)\nmodel.fit(X, y)\nprint(model.score(X_test, y_test))",
        line: 2,
        ask: "Which line gives an honest score?",
        options: [
            { code: "model.fit(X_test, y_test)", why: "Now it studies nothing but the exam paper." },
            { code: "model.fit(X, y, sample_weight=None)", why: "It has still seen every answer before the test." },
            { code: "model.fit(X_train, y_train)", right: true, why: "It learns from one part and is marked on a part it has never seen." },
        ],
    },
}
