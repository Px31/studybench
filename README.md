<div align="center">

# Studybench

**A local-first study platform — paste material into Claude, get exams, flashcards, and a walkthrough engine in your browser.**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![Stack](https://img.shields.io/badge/Python_3.10_%2B_Vanilla_JS-zero_build_steps-5147E8)
![MCP](https://img.shields.io/badge/Claude_MCP-compatible-0D8577)
![Local first](https://img.shields.io/badge/local--first-portable_JSON-C2571B)

</div>

Studybench is a study/test platform where **the folder is the install**. A stdlib
Python server fronts a vanilla-JS app; a JSON API over a `data/` folder is the
whole database; and an MCP server lets Claude Desktop file your material,
author tests, and build decks while you study. Copy the folder to any drive and
everything travels with it — no database, no bundler, no accounts.

## Highlights

- **Claude MCP integration** — paste a practice-exam photo or chapter notes into
  Claude and ask for a test; it lands in the app automatically through
  `math_platform_mcp.py` (13 tools: knowledge CRUD, test generation/saving,
  flashcards, topic research).
- **Interactive practice exams with KaTeX-style math typography** — real
  superscripts, true minus signs, italic variables, rendered with zero
  dependencies; parabola questions plot themselves from the equation in the
  prompt (vertex or standard form), on the question card, the review, *and*
  the flashcard that remembers it.
- **Flashcards with recall tracking** — flip, mark learned, deck progress bars;
  missed questions become a deck in one click from the results screen.
- **Keyboard-first navigation** — `Ctrl K` command palette, `?` shortcut sheet,
  `1–4` select, `Enter` submit/next, `0` "I don't know", `Space` flip.
- **Learn mode + recovery** — every question has a step-by-step walkthrough and
  a fresh similar problem; nail it and the question is marked *recovered* on
  your results.
- **New numbers every open** — starting a test redraws it slot-by-slot from its
  own question type, in the exact order you (or Claude) wrote it.
- **Themes, accents, motion** — light/dark/system, six accent hues, a calm
  tactile animation system, reduced-motion respected, installable as a PWA.

## How material flows in

```mermaid
flowchart LR
    A[Practice-exam photo<br/>or chapter notes] --> B[Claude Desktop]
    B -->|"save_test · save_flashcards<br/>add_knowledge · research_topic"| C[math_platform_mcp.py<br/>MCP server]
    C -->|JSON writes + heartbeat| D[(data/ folder<br/>library · tests · flashcards)]
    E[Browser app<br/>index.html + js/] -->|"/api/state · POST · PATCH"| F[server.py :8765]
    D --- F
    F --> E
    E -->|Quick test, fully offline| G[generators.js<br/>32 generators + bank.json]
```

Claude never talks to the browser — it writes the same JSON files the server
serves, and a heartbeat file (`data/.ai_seen.json`) tells the app an agent is
connected so the Claude-powered UI unlocks itself.

## Quickstart

```bash
git clone https://github.com/<you>/studybench.git
cd studybench
python server.py            # 3.10+; opens http://localhost:8765
```

```powershell
# or use the launchers
./start.bat                 # Windows
./start.sh                  # Linux / macOS
python server.py --port 8766 --no-browser   # custom port, no browser
python server.py --host 0.0.0.0             # opt-in LAN exposure (no auth on the API)
```

First run seeds `data/` from the bundled **demo set** — a sample knowledge
card, the *Semester 1 Practice Exam* (50 questions, graph questions included),
and the *Quadratics & Complex Numbers* flashcard deck — so the whole UX is
explorable immediately. Delete or edit `data/` freely; it's your data.

**First launch** runs a setup wizard — **Claude Desktop**, **Codex CLI**, or
**No AI for now** (offline mode: the question bank and local generators still
run everything). Both agent configs stay copyable under **Settings → Local
AI**, and an agent's heartbeat unlocks AI mode automatically once a connector
is live.

### Connecting an agent (MCP setup)

The first-launch wizard shows your exact install path in every snippet below,
and **Settings → Local AI** keeps both configs copyable forever.

#### Claude Desktop

Add this to the `mcpServers` block of Claude's config —
`%APPDATA%\Claude\claude_desktop_config.json` on Windows,
`claude_desktop_config.json` in `~/Library/Application Support/Claude/` on
macOS — and restart Claude:

```json
{
  "mcpServers": {
    "math-platform": {
      "command": "python",
      "args": ["C:\\path\\to\\studybench\\math_platform_mcp.py"]
    }
  }
}
```

#### Codex CLI

Same server, same tools — registered in Codex instead. Append to
`~/.codex/config.toml`:

```toml
[mcp_servers.math-platform]
command = "python"
args = ["C:\\path\\to\\studybench\\math_platform_mcp.py"]
```

…or skip the file entirely:

```bash
codex mcp add math-platform -- python "C:\path\to\studybench\math_platform_mcp.py"
codex mcp list    # confirm the server answers
```

That's the whole setup for either client. `fastmcp` is used when installed;
without it the server serves itself over plain stdio. The agent then gets tools
to add knowledge cards, generate and save tests (math topics generate locally,
any other material Claude authors itself), save flashcard decks — graph
questions carry `{"a": 1, "h": 2, "k": -3}`-style parabola data so the picture
survives onto flashcards — research topics from the web, and explain concepts.

Try it: *"add this to my platform and make a 30-question test on it."*

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Server | Python 3.10 stdlib (`http.server`) | portable, zero deps, JSON over `data/` |
| App | Vanilla JS, no build step | five files, instant load, the folder is the install |
| Styling | One stylesheet, CSS custom-property design system | light/dark + 6 accents from one hue variable |
| Math | `mathHTML()` — KaTeX-flavored typesetting | superscripts, true minus, italic vars, no dependency |
| Graphs | Canvas 2D (`drawParabola`) | vertex-form + equation parsing, theme-aware colors |
| AI bridge | MCP server (stdio, `fastmcp` optional) | same JSON contract as the app's API |

### Folder structure

```
studybench/
├── index.html              app shell + boot order
├── styles.css              design tokens, themes, all styling
├── js/
│   ├── util.js             helpers, canvas graphs, equation→graph parser, theme
│   ├── generators.js       32 question generators, bank matching, slot rotation
│   ├── core.js             API layer, router, modals, prompt templates
│   ├── views.js            every view + learn mode + command palette
│   └── app.js              boot wiring, global shortcuts
├── server.py               local server + JSON API over data/
├── math_platform_mcp.py    MCP server for Claude Desktop
├── bank.json               425 arithmetic-verified questions (--buildbank)
├── seeds/                  demo data shipped with the repo
├── data/                   library.json · tests.json · flashcards.json · media/
├── favicon.svg · manifest.json     logo + PWA manifest
└── start.bat · start.sh    launchers
```

Everything is plain JSON — back it up by copying `data/`, or export from
**Settings → Your data**.

## Workflows

- **Test from notes** — paste material into Claude: *"add this to my platform
  and make a 30-question test."* Or **Add knowledge** → card → **Test with
  Claude**.
- **Test from photos** — **Add knowledge** → photos (up to 15) → **Photo test
  with Claude**: Claude reads the images and authors up to 15 questions, graph
  data included.
- **Math quick test** — math topics generate randomized questions in the
  browser (**Quick test**), no Claude needed. Confirmed bank questions go
  first; every question has an **Explain** button.
- **Exact order, fresh numbers** — a saved exam plays in the order it was
  saved; each open redraws every slot with new numbers from its own question
  type, so an answered test can't be memorized.
- **Research** — *"research ⟨topic⟩ and add it to my platform"*: Claude
  web-researches and saves the material as a card.
- **Flashcards** — missed questions → deck in one click from results (graphs
  ride along on the card faces), or ask Claude for a deck from any card.
- **"I don't understand"** — walkthrough one step at a time, then fresh
  similar problems until you get one right.
- **"I don't know"** — flag it (counts as missed), see the answer, open the
  walkthrough; nail a fresh similar problem and results show
  *N didn't know · M recovered*.

## Settings & shortcuts

Theme (light/dark/system) and six accent colors live in Settings and persist
in the browser. The sidebar collapses to an icon rail and becomes a bottom tab
bar on phones.

| Key | Action |
|---|---|
| `Ctrl K` | Command palette |
| `?` | Shortcut sheet |
| `1–4` | Select an answer |
| `Enter` | Submit · next question · flip card |
| `0` | Mark "I don't know" |
| `Space` | Flip flashcard |
| `←` `→` | Previous / next flashcard |
| `L` | Mark flashcard learned |
| `Esc` | Close a dialog |

## License

[MIT](LICENSE)