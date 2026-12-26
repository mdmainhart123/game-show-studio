# Game Show Studio: Handoff Guide

*For anyone (person or AI, including Muse) who joins Matt in building this app. Last updated December 26, 2026.*

The code shows **what** the studio does. This guide holds the **why**: Matt's vision, the rules that live outside the code, decisions already made, and what his group has liked or ruled out. Read it before changing anything, and keep it up to date when a decision changes. **Standing rule: whoever ships a change updates this guide in the same push (or a docs-only follow-up commit right after), so the guide never drifts from the app again.**

---

## 1. What this is and who it's for

Game Show Studio is a browser game-show app (static HTML/CSS/JS, no server, no install). Matt runs it on a **classroom smartboard** with **adult recovery and mental-health groups**. It is also a portfolio piece he shares while job hunting, so polish matters.

- **Repo:** `mdmainhart123/game-show-studio`. All app files are in `app/`.
- **Live site:** https://mdmainhart123.github.io/game-show-studio/ (GitHub Pages, deploys on every push to `main`).
- The root `README.md`, `main.js`, `preload.js` and `build/` come from the older Windows/Electron version. The README's Netlify section is out of date: **GitHub Pages is the live site now.**

### What success looks like for Matt
- Readable from the back of the room, with no scrolling at smartboard size.
- Easy to run while facilitating: few taps, clear "whose turn" cues, nothing that blocks a tap.
- Hopeful, shame-free, and fun. The group should leave feeling good.
- Everyone gets a voice, including quieter members (see Silent Vote and Quiet Voice in Hot Seat).

## 2. Design intent

- **Screen target:** smartboard at about **1586×721**. This is the main target. Everything must fit without scrolling.
- **Two looks, same content:** **Classic** (navy and gold, Matt's favorite) and **Playful** (bright purple). Both use the same question bank. Never make content that only appears in one look.
- **Phones and tablets matter too.** Matt checks on his iPhone (portrait, Safari). See section 7.
- **Home screen** (Dec 2026 redesign): games in labeled rows: Quiz & Trivia, Word Games, Party Games (includes Escape Room), then an Activities row. Footer has team chips (tap to change teams) and the Menu hint. Code: `HOME_GROUPS` / `HOME_ACTS` in `core.js`, and the `🏠 HOME` block in `styles.css`.

## 3. Content rules (always)

- Recovery content is welcome in **every** game and both looks. Keep it **hopeful and shame-free**.
- **Never** reference drinking, alcohol, drugs or substances, smoking, suicide or self-harm. **No "war stories."** **No relapse words, ever** (Matt's rule, Dec 20): the word "relapse" and relapse-focused content are banned outright — keep everything positive, with no rebuttals. The Dec 20 cleanup removed every relapse item from the shipped content. ("Trigger" and "craving" legitimately appear in shipped content and are fine.)
- Avoid diet or calorie emphasis. **Flag sensitive topics to Matt** instead of quietly deciding.
- No copyrighted logos, music or song lyrics. **Classic holiday-special characters are welcome** (Matt's call, Dec 22, 2026): Santa, Rudolph, the Grinch, Heat Miser, Snow Miser, the Misfit Toys and their friends may appear and act in any game — nostalgia is the point. Famous short phrases are fine; song lyrics stay out. (Draw It otherwise uses generic subjects; the Hot Seat "Google It" lifeline uses 🔍, not a logo.)
- Trivia: don't let the correct answer always be the longest option.
- Word Guess words are exactly **5 letters**.

## 4. Lesson packages (ZIP or PDFs from Matt)

Build each package into **every game as one named set**. Use the quiz/Kahoot, handout, lesson plan, crossword and word-search files. **Skip** video reflection sheets, group notes and facilitator guides.

| Game | What to add |
|---|---|
| Trivia Blitz + Hot Seat | ~20–25 questions; add `lvl` 1–5 (and `ord`) so Hot Seat climbs |
| Quiz Board | 5 categories × 5 clues (100–500); up to 6 categories allowed |
| Spin & Solve | ~12 phrases (categories: Phrase, Thing, Place, Event) |
| Word Guess | ~12 five-letter words + hint |
| Draw It / Say It / Charades | ~15 words with 4 banned words each (`sayOnly: true` for vocab-only cards) |
| Crossword (+ Match It) | ~15–20 word/clue pairs |
| Myth or Fact | 10+ statements, balanced myths and facts, each with a "why" |
| Prompt Studio | journal + letter prompts; **5 new journal prompts with a follow-up ask** |
| Gratitude Jar | **5 slips** in the "I'm grateful for…, because…" format |

- **Vocabulary sheets:** build terms into the set **in teaching order**. Matt teaches terms in order, building to a "full circle" summary.
- **Where content goes:** new built-in content goes in `app/mycontent.js` under `banks.standard` (the old recovery bank was deleted on Dec 20). Activity content (`letters`, `journal`, `myths`, `gratitude`, `wyr`, `twoTruths`) is in `app/activities-data.js`.
- **Merging:** change `GS_MY_CONTENT.id` whenever you change `mycontent.js`, or browsers won't re-merge. An item with the **same id and a higher `rev`** replaces the old one. Items also match by key (question text, word, phrase), so reword a question if it collides.
- **Folders:** October and November sets are archived in folders (`archive` in `mycontent.js`). **December 2026 sets stay unfoldered.**
- Escape Room picks up sets automatically; sets with Trivia `lvl` values give it a better Hard mode.

## 5. Decisions already made (and why)

Please don't undo these without asking Matt.

- **Recovery ("Mental Health") look removed** (Dec 18). Matt wanted one content set shown in two looks. A saved "recovery" setting now opens as Classic.
- **Spin & Solve Pay It Forward / Gratitude wedges** were Recovery-only, so they disappeared with it (code still in `wheel.js`). Matt said: **don't add them back for now; maybe revisit later.**
- **Wandering cat** (`kitty.js`, on by default in Settings → Every game). It's **off on phones** (`Kitty.phone()`: max-width 760 or max-height 500) because iPhone Safari kept dropping its coat-color filter and it flickered, even after a fade fix. Touch screens (iPad) get a plain orange coat with no CSS filters. The Escape Room helper cat still shows on phones.
- **"REVERT CAT"** is Matt's undo word: remove the wandering cat. Revert commit `f34b229` ("CAT: wandering cat companion…"), or remove `app/kitty.js`, the `🐈 CAT START … CAT END` block in `styles.css`, the `kitty.js` script tag, and the `// 🐈 CAT` lines in `core.js`. Later commits (phone fixes, Escape Room helper cat using `Kitty.coat()`) touch the cat too, so check those. **Keep the GoatCounter CSP fix** (`adbd9aa`).
- **Visitor stats:** GoatCounter (cookie-free), Menu → For the host. The page CSP must allow `gc.zgo.at` and the goatcounter domain.
- **No-repeat question cycles** (`App.cycles`, Dec 20): questions don't repeat until a pool runs out; demos never use up questions; Settings has a reset.
- **Trivia score chips are clickable in Take turns mode** (Dec 20): tapping a team's score box hands them the turn — mid-question it restarts with a fresh clock and shows the hand-off banner; between questions it sets who goes next. Clicks never change scores, and Everyone-answers mode is unaffected.
- **Daily Double steal rule** (Dec 20): the other teams can steal only when the wagering team's clock runs out. A ✗ Wrong ends the clue with no steal. (The How to Play text was corrected to match.)
- **"You're up" hand-off banner** (Dec 20): exists in exactly four places — Trivia (Take turns), Quiz Board, Match It, and Myth or Fact?. Don't assume other games have it.
- **Animation Batch 2** (Dec 20): shared correct-answer glow (gold wash), gentle wrong-answer settle (no shake), Quiz Board tile flips, Match It 3D card flips, Crossword letter wave. WebKit note: Match It's 3D flips need `-webkit-transform-style: preserve-3d`, and the card faces swap via `visibility` mid-flip — plain `preserve-3d` flattens in Safari and mirrors the faces.
- **Dormant content gets deleted, not saved** (Matt's rule, Dec 20): "kill whatever is dormant." Dormant banks are deleted outright, never merged or rescued — the old recovery bank (~4,400 items) was deleted on Dec 20.
- **Content state after the Dec 20 cleanup:** content id `muse-2026-12-20-cleanup2`; counts: Trivia 1,278 · Quiz Board 1,255 · Spin & Solve 686 · Word Guess 468 · Draw It 961.
- **New Year series content (Dec 21, 2026):** a fresh §4 batch was merged into the four series sets — **Winter SAD**, **Hope and the Future**, **Year in Review**, and **New Year, New Intentions** (the existing set's name; Matt's series name is "New Year and New Intentions"). Per topic: +24 Trivia (with `lvl`/`ord`, ord continuing after the existing 22, so Hot Seat climbs), +12 Spin & Solve, +12 Word Guess, +15 Draw It, 11 Myth or Fact?, 6 Two Truths rounds, 8 Would You Rather?, Prompt Studio journal package (5 prompts with follow-up asks) + letters-to-self package (5), and 5 Gratitude Jar slips. Because each topic's Quiz Board already had its 5 categories and each Crossword title was taken, the new board clues (25) live on a second board **"<Topic> — Round Two"** and the new crossword (18 pairs) carries the same "— Round Two" title — the same pattern as "Christmas — More Merry". Content id `muse-2026-12-21-newyear1`.
- **Check-In Wheel questions (Dec 21, 2026):** a new "🎆 New Year" slice (6 reflective questions) plus one new question each in A Win, Grateful, Goal, Coping and Looking Ahead (11 new check-ins total), alongside the existing ones. (The wheel's *draw mechanics* are unchanged here — a no-repeat cycle for check-ins is being tested in the sandbox.)
- **Fun topic packages promoted from the sandbox (Dec 21, 2026):** the Christmas additions, **Nostalgia Trip** and **Game Night** packages (396 items, built in the sandbox Dec 20) are now live, including the **"Christmas — More Merry"** board split (the new Christmas clues and the 18-pair crossword carry that name; the original Christmas board keeps its 5 categories). Content only — the sandbox's Classic polish and pen-lag fix were NOT promoted (UI/gameplay, still sandbox-only); the A–Z pickers were promoted separately the same day (next bullet). Content id `muse-2026-12-21-funpromo1`.
- **A–Z topic pickers promoted to live (Dec 21, 2026, at Matt's go):** every topic/set/category picker now renders its topics in ascending alphabetical order (case-insensitive `localeCompare`), sorted at render time in the UI code — the content data files were not reordered, so future content (including imported sets) sorts itself automatically. Covered: Trivia and Spin & Solve category lists; Quiz Board board picker and the Questions editor's board filter; Hot Seat sources (themed ladders first, sorted among themselves, then sets A→Z — the "All trivia" entry stays pinned on top and the saved/default source logic is unchanged); Match It puzzle picker; Myth or Fact?, Two Truths & a Lie, and Would You Rather topic lists ("Mix of everything" stays first, Two Truths' "Easier mix" stays last); Prompt Studio category dropdown and prompt picker groups; the Crossword puzzle list (A→Z inside each month folder and in the un-foldered remainder); and the host Answer Key picker (boards and trivia categories A→Z within their groups, with the pre-sort default selection preserved). Deliberately left alone: the "Question set" dropdown (Easy → Intermediate → Hard ladders keep progression order — plain A→Z would scramble them) and the Escape Room topic list (already sorted; featured room cards keep their curated order). Code-only change — content id unchanged (`muse-2026-12-21-funpromo1`).
- **Fact-check fixes (Dec 21, 2026):** the Dec 20 audit's remaining likely-wrong/disputed items were corrected in the live bank — Sarah Josepha Hale's campaign is now 36 years (Trivia `5tkoafk1q86c`, Board `10ct9m3nq4wt`); the John Quincy Adams alligator item is framed as a White House legend (`hsugn0vr153w`); "Jingle Bells" is now "the first song played on musical instruments in space" (Myth or Fact?, Christmas); the vampire-servant board clue now answers "Familiar," not "Renfield" (`v49lqsnkg3gx`); the french-fries Hot Seat item now teaches the France/Belgium dispute instead of stating Belgium as settled (`hsvt5m80gy3l`); the golf-dimple item now asks "about how many" with the answer "About 300–500, depending on the model" (`hsby8aq8kcjb`); the zombie-etymology clue now matches its answer (Kimbundu *nzumbi*, `sqey7xfjg3gy`); and one Trivia item was reworded to the corrected resolutions framing ("fade in the first few months," `9px0021rrfab`). The Dec 21 additions (980 items: New Year series + fun packages) also got a full detail-level fact-check the same day: 2 confirmed-wrong items fixed (Word Guess COMET hint `mhfg06` described a meteor; a Winter SAD myth "why" overstated the post-solstice daylight gain). Remaining likely-wrong/disputed/ambiguous items from both audits are listed in §12 for Matt's call — they were NOT changed. No items were added or removed, so bank counts are unchanged. Content id `muse-2026-12-21-factfix1`. Full detail: `~/workspace/game-show-studio-audit/fact-check-dec21-additions.md`.
- **Grounding order aligned (Dec 21, 2026):** Matt set the canonical 5-4-3-2-1 order — **5 see, 4 hear, 3 touch, 2 smell, 1 taste** (standing curriculum decision, §10) — and the one board teaching it differently was aligned: in the Stressful Holiday Moments "5-4-3-2-1" category, the 200 clue now answers "Hear" (`97hq2u51q8ua`) and the 300 clue "Touch" (`8pmbayr641dt`). A bank-wide grep found no other item stating the sense order. Content id `muse-2026-12-21-grounding1`.
- **Acts of Kindness set completed (Dec 22, 2026):** a partial "Acts of Kindness" set already existed (built earlier from a lesson package); it was filled to the full §4 spec for today's group rather than duplicated. Added: `lvl`/`ord` on all 24 Trivia (the existing 22 had neither, so Hot Seat couldn't climb the set) plus 2 new Trivia (pay it forward; a kind act for a neighbor); 3 Crossword pairs (empathy, encourage, neighbor — the puzzle now has 18); 1 Myth or Fact? statement replaced (it duplicated the helper's-high fact) + 1 added (11 total, 6 myths / 5 facts); 6 Two Truths rounds and 8 Would You Rather? (neither existed for the topic); Prompt Studio journal package (5 prompts with follow-up asks) and letters package "A thank-you letter" (5); 5 Gratitude Jar slips; 4 Check-In Wheel questions (Connection, Grateful, Self-Care, Goal slices). Already at spec and untouched: Quiz Board (25 clues, 5 categories), Spin & Solve (15), Word Guess (12), Draw It (20). Content id `muse-2026-12-22-kindness1`. Full fact-check: `~/workspace/game-show-studio-audit/fact-check-acts-of-kindness-studio.md`.
- **Loneliness and Stressful Holiday Moments sets completed (Dec 22, 2026):** both topics already had partial sets (built earlier from lesson packages); they were filled to the full §4 spec for this week's groups rather than duplicated. Added, per topic: `lvl`/`ord` on all 24 Trivia (the existing 22 had neither, so Hot Seat couldn't climb them) plus 2 new Trivia (Loneliness: connection habits, volunteering; Stressful Holiday Moments: bookending, a short walk); 3 Crossword pairs (each puzzle now 18); 11 Myth or Fact? (6 myths / 5 facts — neither topic had any); 6 Two Truths rounds and 8 Would You Rather? (neither existed for these topics); Prompt Studio journal package (5 prompts with follow-up asks) and letters package (5) per topic; 5 Gratitude Jar slips per topic; 4 Check-In Wheel questions per topic (Loneliness: Connection, Grateful, Self-Care, Goal slices; Stressful Holiday Moments: Coping ×2, Self-Care, Looking Ahead). Already at spec and untouched: Quiz Board (25 clues, 5 categories each), Spin & Solve (15 each), Word Guess (12 each), Draw It (20 each). The new grounding items state the canonical order (5 see, 4 hear, 3 touch, 2 smell, 1 taste). Content id `muse-2026-12-22-loneliness-holiday1`. Full fact-check: `~/workspace/game-show-studio-audit/fact-check-loneliness-stressful-holiday-studio.md`.
- **Acts of Kindness Trivia `rev` fix (Dec 22, 2026):** the 22 pre-existing Acts of Kindness Trivia items that received `lvl`/`ord` in the kindness1 push shipped without a `rev` bump, so a browser that had already merged the unleveled copies would never replace them (the merge only swaps in an update when the new copy's `rev` is higher). Those 22 items now carry `"rev": 1` — text, `lvl`, and `ord` unchanged; the 2 Trivia added in kindness1 needed no bump (no stale copy exists). Same pattern as the Loneliness / Stressful Holiday Moments push. Content id `muse-2026-12-22-kindness-rev1`.
- **BETA badge in the header (Dec 21, 2026, at Matt's direction):** a small static **BETA** pill sits in the top header immediately to the right of the "Game Show Studio" title — one shared header markup, so it shows in both the Classic and Playful looks. Style: 11px uppercase letter-spaced pill with an accent outline (`--yellow`; Classic maps that variable to its gold, so the badge follows each look), no animation. It stays visible beside the logo on narrow phones where the title text hides, and follows the title out when a game title takes over the topbar. Built in the sandbox first (sandbox v20261221-1948, commit `d5b6737`), then approved for live the same day. Code-only change — content id unchanged (`muse-2026-12-21-grounding1`).
- **Holiday Party set + Escape Room (Dec 22, 2026):** a brand-new **Holiday Party** topic built for Thursday's (Dec 24) Christmas party — full §4 set: 24 Trivia (`lvl`/`ord`; party games → traditions around the world → Christmas by the numbers → winter wonders), 25 Quiz Board clues in 5 new categories (Santa's Workshop · On the Menu · Deck the Halls · Winter Weather · That's a Wrap), 12 Spin & Solve, 12 Word Guess, 18 Crossword pairs, 15 Draw It, 11 Myth or Fact? (6 myths / 5 facts), 6 Two Truths rounds, 8 Would You Rather?, a Prompt Studio journal package + a holiday thank-you-letter package, 5 Gratitude Jar slips, and 6 Check-In Wheel questions (A Win, Just for Fun ×2, Connection, Grateful, Looking Ahead). Deduped bank-wide and against the Christmas / Christmas — More Merry / Nostalgia Trip sets (several first-choice items were already in the bank and were swapped for fresh ones). Plus a new featured Escape Room for the set: **"The Night Before Lock-In"** (🍪, code `CAKE`, snowy) — an `ER_ROOMS` story entry only; the locks draw on the set's own words, trivia, phrases and myths, so no code changes were needed. Secular-festive: no song titles or lyrics, no religious content. (The "no named characters" wording was superseded by Matt's call the same day — see the expansion bullet below.) Content id `muse-2026-12-22-holidayparty1`. Full fact-check: `~/workspace/game-show-studio-audit/fact-check-holiday-party-studio.md`.
- **Holiday Party expansion — the classic specials (Dec 22, 2026, at Matt's direction):** the Holiday Party set grew by +12 Trivia (`ord` 25–36), +6 Myth or Fact? (the topic now runs 9 myths / 8 facts), +6 Draw It, +4 Spin & Solve, +4 Would You Rather?, +3 Two Truths rounds and +2 Check-In Wheel questions (Just for Fun), all built on the classic TV specials — *Rudolph the Red-Nosed Reindeer* (1964), *How the Grinch Stole Christmas!* (1966) and *The Year Without a Santa Claus* (1974): Rudolph, Hermey, Yukon Cornelius, the Bumble, Sam the Snowman, King Moonracer and the Island of Misfit Toys, the Grinch and Max, Heat Miser and Snow Miser. **Classic holiday-special characters are welcome content now** (Matt, Dec 22, 2026) — they may appear, act and be acted out; song lyrics stay out (famous short phrases are fine). The Escape Room's locks draw on the bigger trivia pool automatically; no code changes. Content id `muse-2026-12-22-holidayparty2`. Fact-check appended to `~/workspace/game-show-studio-audit/fact-check-holiday-party-studio.md`.
- **Christmas Encore set (Dec 24, 2026):** a brand-new **Christmas Encore** topic built the morning of the party, because the group played through the existing Christmas questions on Dec 23 and Matt wanted every game fresh. Full §4 set: 24 Trivia (`lvl`/`ord` 1–24; Scrooge and stories → trees and traditions → around the world → by the numbers), 25 Quiz Board clues in 5 new categories (Sweet Tooth · Reindeer Games · Home for the Holidays · Cozy Corner · December Days), 12 Spin & Solve, 12 Word Guess, 18 Crossword pairs, 15 Draw It, 11 Myth or Fact? (5 facts / 6 myths), 6 Two Truths rounds, 8 Would You Rather?, 5 Gratitude Jar slips, and 4 Check-In Wheel questions (A Win, Just for Fun, Connection, Grateful). Prompt Studio skipped (party day; the Kindness Cards tab covers it). Deduped against the ENTIRE bank with a similarity pass — 13 first-choice items were already in the bank (mostly shared Word Guess words) and were swapped for fresh ones; final gate: 0 collisions, 0 near-dupes, 0 banned hits. Fresh angles throughout (food, weather records, traditions not yet covered, winter animals, around the house); the specials' famous facts were NOT re-asked. Content id `muse-2026-12-24-encore1`. Full fact-check: `~/workspace/game-show-studio-audit/fact-check-christmas-encore.md`.

- **💌 Kindness Cards promoted to live in Prompt Studio (Dec 26, 2026, at Matt's direct ask):** Prompt Studio has a third tab, **💝 Kindness Cards** (`app/kindness.js`) — fillable cards the group writes together, built sandbox-only on Dec 23, 2026 and promoted unchanged (Matt couldn't find them on live because they had never shipped). One card on screen with two fields (**This card is for…** and **The kind words on the card…**); the stack mirrors Whiteboard's page mechanics — **＋ New card** inserts a fresh blank after the current card and moves to it, **◀ ▶** flip through the stack ("Card X of N"), **✕ Delete this card** asks first when the card has writing on it (deleting the last card resets to one blank), ←/→ keys flip cards (never while typing), and the stack lives in module state so cards survive trips to other screens within the session (not saved across reloads — same as Whiteboard). Four starter chips suggest a recipient (Someone having a hard day · A coworker who helped you · Someone new · A stranger in line) and drop it into the For field; the cards themselves start blank. The kind-words area has **real pen ink**: a canvas on the Whiteboard's ink engine (blue ink `#2b50c8` on faint ruled lines, per-card strokes in 0..1 card coordinates, coalesced pointer events, cached rect, frame-batched midpoint-quadratic rendering), **✍️ Pen** primary / **⌨️ Type** keeps the textarea (both kept per card), and **🧽 Clear ink** rubs out the current card's handwriting with a confirm. No overlay sits above the canvas; `touch-action: none` keeps pen strokes from scrolling the page. **Blank-screen guard (the Dec 23 lesson):** `psKind: 'cards'` is not a prompt pool — the screen-entry `pick()` and the saved-category check in `prompts.js` are guarded with `kind !== 'cards'`, matching the tab handlers; any future Prompt Studio kind that isn't a prompt pool must stay out of `pick()`/`cats()` on every path, including screen entry. **Same-day follow-ups (Dec 26, 2026):** (1) Matt found the card screen cluttered on his phone, so the layout was decluttered before this promotion shipped — the pager moved up into a slim header row beside the title, the For field became one slim row, the idea chips and the Pen/Type toggle shrank, and the writing canvas grew to take most of the card (layout/CSS only; every control and behaviour unchanged). (2) **Christmas Prompt Studio packages are PARKED** (Matt: "remove the Christmas anything from the Prompt Studio but keep them stored for next year"): five packages in `activities-data.js` now carry `parked: true` — Letters: *A holiday card* (`holiday`), *A Christmas card* (`pkg-mcx`), *A holiday thank-you letter* (`pkg-mhp`); Journal: *Christmas* (`pkg-mcx`), *Holiday Party* (`pkg-mhp`). `buildCats()` in `prompts.js` excludes parked packages from the picker and the rotation; the data stays in the file, intact. **To restore them next season: delete the `parked: true` flag from each entry (one-flag flip per package) and bump the content id.** Deliberately NOT parked: *Stressful Holiday Moments* (a coping topic, not Christmas content), the New Year series packages, Kindness Cards, Gratitude Jar, and Check-In questions. Content id bumped for the parking: `muse-2026-12-26-kindnesslive1`.

## 6. Group play

The full table of how every game plays with teams versus as one group is in the **Teams and Group play rules** doc (ask Matt for access). The key points:

- **☰ Menu → 👥 Teams:** 0 = "Group" (one shared score), 1 team (group with a custom name), or 2–10 teams taking turns.
- Some games are always whole-group and pointless by design: Word Guess, Crossword, Escape Room, Two Truths & a Lie, Would You Rather?, and all Activities. Keep it that way.
- **Hot Seat lifelines:**
  - Team in the hot seat: 50:50, 👥 Ask the Group, 📞 Phone a Peer, 🔍 Google It.
  - Whole group: 50:50, 🔍 Google It, 🔄 Switch the Question, 🤫 Silent Vote, 🎤 Quiet Voice. (Ask the Group / Phone a Peer don't fit a room that's already answering together.)
  - **Matt is still testing the three group lifelines with his group** to see which they like best. Don't remove any until he reports back.
- **Escape Room:** whole group, co-op, hints are free, wrong answers cost nothing, Easy/Medium/Hard, single room or a 3-room Escape Run (Living Room → Kitchen → Attic, each with its own look and one new lock). Holiday sets get decorations. A helper cat opens locks on right answers and encourages on misses. Plan: https://claude.ai/artifact/Tqtfro8tQCDBBn3atjBY8z

### Animation ground rules
- Short (under ~0.5s typically), **never block a tap**, no flashing more than 3 times a second, wrong answers get **soft cues, not shakes**.
- Every animation must respect **Calm mode** (Settings → Every game → ✨ Animations: Automatic / Full / Calm). Use `App.calm()` in JS and `body.motion-calm` in CSS. Calm = fades only.
- Motion CSS lives in the `✨ MOTION` block at the end of `styles.css`. Animation plan: https://claude.ai/artifact/PoxEFgKWp1aTX2tJSYUutA

## 7. Phones and tablets

- Check new screens at **1586×721** (smartboard), **~390×660** (phone upright) and **~750×340** (phone sideways).
- The Dec 2026 phone fixes are in the `📱 PHONES & TABLETS` block at the end of `styles.css`; older rules are spread through it (max-width 760/560, max-height 500).
- Escape Room keeps at least a 2.6:1 shape (`.er-pan`) and scrolls sideways on narrow screens, with a "swipe sideways" hint. The smartboard layout is unaffected.
- **Smartboard first:** a phone fix must never change the smartboard layout.

## 8. How Matt likes to work

- Warm, casual, collaborative. He iterates: build, show, adjust.
- **He likes a short written plan or summary before coding.** Plans also get saved to his Google Drive "Game Show Studio – Project Plans" folder (reference material for his job hunt), named `YYYY-MM-DD – <Plan name>`.
- Explain things in plain language; he isn't a developer by trade.
- When you suggest options, recommend one.

## 9. Publishing (GitHub Pages only)

1. Test in a browser at 1586×721 in **both looks** (and phone sizes for layout changes).
2. Bump the version: set `APP_VERSION` in `app/core.js` (line 1) and **every** `?v=` in `app/index.html` to the current UTC time, format `YYYYMMDD-HHMM`.
3. If `mycontent.js` changed, give `GS_MY_CONTENT` a new `id`.
4. Commit and **push straight to `main`**. Matt's standing rule: no need to ask first; he tests live and discusses changes afterward.
5. Confirm the "Publish to GitHub Pages" workflow run for that commit finished with **success**.

**Sandbox first (Dec 20, 2026):** new work is built and tested in the sandbox repo **`mdmainhart123/game-show-studio-sandbox`** (staging site: https://mdmainhart123.github.io/game-show-studio-sandbox/) and promoted to this live repo **only at Matt's go**. The sandbox is a twin of this repo with its own Pages site and its own browser storage, so testing there never touches live data. See `SANDBOX.md` in that repo for the full workflow.

**What goes straight to live vs. sandbox first (Matt, Dec 21, 2026):** content changes and additions — new topics, questions, prompts, check-ins — may go **straight to live** (Matt uses the live site with the group first; the sandbox is a feedback/iteration copy, not a holding pen). **UI/UX changes and gameplay-mechanic changes stay in the sandbox** until Matt approves them.

Docs-only changes (like edits to this guide) do **not** need a version bump — the app files didn't change.

**Current live version:** `20261224-1207` (Dec 24, 2026).

**Avoid pull requests and pushed side branches**, and **Netlify is off the table entirely**: it burns Matt's credits on every push and PR preview and gets expensive. GitHub Pages is the only publish target. **Never publish to Netlify unless Matt explicitly asks.**

**Working alongside Claude:** both of us push to `main`. Pull before you start, keep commits focused, and describe changes clearly in the commit message so the other can follow.

**Working alongside Muse:** Muse pushes through the Meta Muse AI GitHub App via the GitHub connector — writes require that app installed on the repo; reads work on OAuth alone.

## 10. Feedback history

What Matt and his group have liked, asked for, or ruled out:

| Date | Feedback | Outcome |
|---|---|---|
| Dec 2 | Remove any substance or smoking references | Cleaned from all built-in content |
| Dec 3 | Would You Rather should be simple: pick a side, no votes | A required typed "why" box was tried, then replaced by an "…and why?" pop-up after a pick |
| Dec 9 | Word Guess should be 5-letter words only; Draw It needs a thinner pen | Done; Extra-thin pen is the default |
| Dec 18 | Clean up the home screen; delete the Mental Health look | Grouped home rows; Recovery look removed |
| Dec 18 | Pay It Forward / Gratitude wedges | Leave out for now, maybe later |
| Dec 18 | "Animations are the next step in improving this studio" | Batches 1 and 2 built; more ideas welcome |
| Dec 18 | Hot Seat group play: drop Ask the Group / Phone a Peer | Group lifelines added (being tested) |
| Dec 18 | Escape Room questions too easy | Easy/Medium/Hard + harder locks first, then the 3-room run |
| Dec 18 | Escape Run rooms looked the same | Each room looks like a different room of a house, holiday decorations, a new lock per room |
| Dec 18 | Matt's idea: a cat that helps in the Escape Room | Built; Matt: "LOVE IT" |
| Dec 18–20 | App didn't look good on his phone; the cat flickered on iPhone | Phone layouts fixed; cat off on phones |
| Dec 20 | Cleanup: all relapse items removed and the word banned, topic names normalized, no-repeat cycles, Animation batch 2 | Live |
| Dec 20 | Trivia score chips should hand over the turn, like Quiz Board; Daily Double help text overstated steals | Chips clickable in Take turns mode; help text corrected (steal only on time-out) |
| Dec 20 | Match It card backs mirrored on iPhone Safari; correct-answer glow too subtle | WebKit 3D fix + visibility face swap; unmistakable gold-wash glow |
| Dec 20 | Teams & Group Play rules doc checked against the code | Verified; corrected to v2 (score-box clicks, Daily Double steal, banner scope) |
| Dec 20 | Full fact-check of every question (3,905 items): 2 confirmed wrong | Mehrabian board clue reworded to match its Trivia twin; Big Ben crossword clue corrected (the bell, not the tower) — both fixed same day; 6 disputed and 3 ambiguous items left for Matt's call |
| Dec 21 | New Year series (Winter SAD, Hope and the Future, New Year and New Intentions, Year in Review) needed fresh Studio content for the Dec 28–Jan 1 run, plus new check-ins | Fresh §4 batch merged into all four sets (second boards/crosswords titled "— Round Two"), Prompt Studio packages added, 🎆 New Year check-in slice + 5 extra check-ins; content went straight to live per Matt's new rule (content live, UI/gameplay sandbox-first) |
| Dec 21 | A–Z topic picker sorting, tested in the sandbox — Matt: "Push it" | Promoted to live as-is (render-time `localeCompare` sort in 11 pickers); Question-set ladder order and Escape Room deliberately untouched; code-only, content id unchanged |
| Dec 21 | 5-4-3-2-1 grounding was taught two ways across boards; Matt picked the canonical order | **Standing curriculum decision (Matt, Dec 21, 2026): the canonical grounding order is 5 see, 4 hear, 3 touch, 2 smell, 1 taste.** The Stressful Holiday Moments board's "5-4-3-2-1" category was aligned to it (`97hq2u51q8ua` 200 → "Hear", `8pmbayr641dt` 300 → "Touch"); the Handling Stress / Holiday Stress boards already matched. All future grounding content uses this order. Content id `muse-2026-12-21-grounding1` |

Matt generally loves: playful touches (the cat, the goat for visitor stats, sound and sparkles), co-op play, and holiday theming. He pushes back on: anything that looks broken or cramped, repeated or too-easy questions, and extra steps for the facilitator.

## 11. Code map (quick)

- `index.html`: loads every script with `?v=`; has the CSP meta tag and GoatCounter.
- `core.js`: `App` (screens, settings, menus, help), home screen, sound (`Sfx`), teams/scoreboard, `App.cycles`, `App.calm()`, `APP_VERSION`.
- `mycontent.js`: Matt's built-in content (`GS_MY_CONTENT`). `data.js`: starter content. `activities-data.js`: activity content.
- One file per game or activity: `trivia.js`, `board.js`, `wheel.js`, `hotseat.js`, `escape.js`, `match.js`, `wyr.js`, `twotruths.js`, `checkin.js`, `gratjar.js`, `kitty.js`, `snow.js`, `prompts.js`, `kindness.js`, and so on.
- `styles.css`: theme variables (`body.theme-classic`, Playful is the default), with labeled blocks near the end (CAT, HOME, ESCAPE ROOM, MOTION, PHONES & TABLETS).

## 12. Open items (Dec 21, 2026)

Known gaps, recorded so the next person sees them:

- **Fact-check leftovers — Matt's calls (from the Dec 20 + Dec 21 audits; deliberately NOT changed):** (a) Saint Lucia crossword clue calls her "Swedish" (she was Sicilian; Sweden is where the candle-crown feast is famous); (b) the Babylonians "earliest New Year promises" claim is stated flatly in the New Year crossword and as a Two Truths "truth" (the Trivia/Board versions are hedged) — historians dispute it; (c) "Robert Burns wrote 'Auld Lang Syne'" as a Two Truths truth overstates sole authorship; (d) minor wording items: lux clue ("a lamp's brightness" vs illuminance), Twelfth Night dated January 5 as settled (Jan 6 in other traditions), French card suits "around 1470" (c. 1480 is the supported date), Monopoly vote "4.3 million fans" (Hasbro said votes), Sorry! clue's "slide" (the card sends/bumps). Full detail in the audit files in `~/workspace/game-show-studio-audit/`. (The 5-4-3-2-1 grounding order was resolved Dec 21, 2026 — see §10.)

- **Hot Seat default source:** on a fresh profile, Hot Seat setup can land on Halloween — the fallback is `sources[1]`, and the Halloween ladders come first in the file. Matt's regular browser has a saved choice, so this only bites fresh profiles.
- **Animation Batch 3 is unbuilt:** Trivia speed-bonus badge, Hot Seat 50:50 slide-away, Spin & Solve solved-puzzle light sweep, Would You Rather split bar (the `.wyr-fill` CSS exists but is never instantiated).
- **Two Truths & a Lie** still plays a buzzer on a wrong pick and doesn't have the Batch 2 glow/settle treatment the other games got.
- **Quiz Board used tiles** show no ✓ — the value just goes transparent.
- **Escape Room drift from its plan:** the Winter Cabin door code is the word GLOW (the plan said a 4-digit code), and `erSets()` room minimums are looser than the plan's thresholds, so rooms can be built from thin sets.
- **Demos exist for only 6 of 19 activities** (Trivia, Quiz Board, Spin & Solve, Word Guess, Draw It, Crossword). Hot Seat and Escape Room demos would help a substitute host most.
- **"Inner Critics" naming:** three variants in the wild — "Inner Critics" (Trivia/Board/Crossword), "Inner Critic & Self-Kindness" (Myth or Fact?), "Inner Critic" (Two Truths). Curriculum call pending with Matt; nothing breaks.
- **Check-In Wheel help text** names two buttons wrong ("Different question" / "Pass it on & spin"; the actual buttons are "New question" / "Spin again").
- **Dead code:** `useBank` in `core.js` is inert since the recovery bank was deleted — a leftover trap for future editors.
- **Home-screen makeover is pending:** Matt rejected crowded redesign mockups; any makeover starts from the existing Classic home (his ~90% view) and polishes it. Don't rebuild from scratch.
- **Content generation:** a durable spec + templates + automated validation are being built with Muse so generation stops depending on chat memory; §4 above is the starting spec.
- **Testing gap:** true 1586×721 smartboard size and a genuinely fresh profile have never been testable from Muse's browser — Matt's in-room check is the final confirmation.
