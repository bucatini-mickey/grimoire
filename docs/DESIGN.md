# Design notes

## The three modes

1. **In person** (built first). Everyone is in one room playing only this. The app is the Storyteller's grimoire on one phone. Nothing is networked.
2. **Virtual village.** Top-down characters walking a village to conspire, played online and on phones, maybe with proximity voice later.
3. **Event companion** (the wedding-reception idea, started in `../BOTC`). People mingle while the game runs in the background, and timers call them to a meeting point. Rules-wise it is mode 1 plus a clock and per-player screens.

All three share one rules engine. Modes 2 and 3 differ only in who holds which screen and how events travel.

### Single phone: recall ("Remind me")

When the Storyteller hands the one phone round, a page is gone once turned. A player must be able to ask for all of it again, so each seat keeps a history of what it was shown (note of 11 Nov: "I need to be able to recall all info, including demon bluffs").

- **"All info" for a seat** is the pages shown to it, in order: its role, ability and alignment; on night 1 the Demon (and fellow Minions) for a Minion, the Minions for the Demon; the Demon's *Your bluffs* page; and every choice page and night-result page after that, each with its night. The Spy's look at the grimoire is a page too.
- **Replays, never recomputes.** Recall draws exactly the pages already shown and nothing new: no fresh grimoire look-up, no newer answer, no information the player was not given. A Drunk or poisoned player gets back the false answer they were given (and the Drunk their pretend Townsfolk), never the truth, and nothing tells them they were deceived. A page is recorded when it is put in front of the player, so what is kept is what they saw even if the Storyteller then undoes the step. If the Storyteller backs out and shows a different answer, both showings are kept (`showing` 1, 2), since the player saw both.
- **The data** (`src/net/history.ts`): `saved.history[seat]` is a list of `ShownPage`, each with a `kind` (`role`, `evil-team`, `bluffs`, `choice`, `night-result`, `twin`, `grimoire`), the `night`, the `page` (which `wakepages.ts` page it was) and the words on it (`sections`, a choice's options and what was chosen, or the grimoire as shown). `wakeOf(entry, seat)` rebuilds a wake that `wakeRows` draws exactly as before, so the "Remind me" screen (grim-046) only picks pages and draws them. Older saves load with an empty history (`reviveHistory`).
- **The "Remind me" screen** (grim-046; `recallIndex` in history.ts, `recallIndexRows` in wakepages.ts, `recallRows` in main.ts). The Storyteller opens it from a seat's panel (tap the seat, *Remind me*) or beside *Skip* in tonight's wake panel (not for a seat with its own linked phone, whose pages are on that phone). It goes: the Storyteller is asked **Hand to <name>?** (the seat named, nothing of it shown; *Not now* closes it), then the page naming who takes the phone (*I am holding the phone*, or *Not now*), then the index, then the plain *Hand the phone back* page, so nothing is left on screen. The turns live in `src/ui/recallflow.ts` (pure, so tested); every button on a recalled page goes to the index of that same seat, and a page key from another seat finds nothing. The index lists *About me* (**Who I am**; **My Demon** / **My Minions**, which open the same first page since an evil first page holds both; **My bluffs** for the Demon, kept for the rest of the game; **My twin** for the Evil Twin and the good twin) and then each night in order (**Whom I chose**, **What I learned**, **The grimoire I saw**, and **Who I am now** if a later wake said something new such as the new Demon; the plain "You are the Imp" of each later night is not repeated). A page shown twice with different words is listed once per showing. Each opens the page as it was shown (same `wakeRows`, portraits as in grim-041), with one button back to the index; a choice is shown as it was made and cannot be made again. A seat shown nothing yet gets *Nothing yet*. It works for dead players, reads only the kept pages (never the game), and records nothing. Demo addresses for review: `#demo=recall`, `#demo=recall-page`. Tests: tests/recall.test.ts, tests/recall-leaks.test.ts (the leak review of grim-047: the confirm, Back staying on one seat, nothing on screen/title/undo/log, the share holding none of it).
- **Storyteller-side only.** It sits beside the saved game, not in `GameState`, so `views.ts` cannot send it and phones, the share summary and the village never receive it. Undo (`H.forgetAfter`) drops pages from a night now undone, and all of them if it goes back before the first night (the characters may be dealt again); it also takes any open *Remind me* away, as do a new game and the end of a game. *Remind me* is a screen only: not saved, no event, no undo step, never in the window title. The setup share is built from the script and the player count alone. Phone mode keeps its own per-player log (`logEntry`); this is for hand-the-phone only. Tests: tests/history.test.ts.

### Telling a player something new (a changed character, a twin)

The engine keeps what a player is still owed (`GameState.news`: their own character changed, or a twin). It goes on their next wake tonight, whatever that wake is for; with none coming, a `told` step is made just after the change (changed by day: the start of the coming night). The page says "You are now the X" with the ability, and a team only where the change set one; a new Drunk, Lunatic or Marionette sees what the Storyteller said they think they are. Each twin gets a *Your twin* page (name and character, or names only, the Storyteller's choice for both). The phone card keeps what the player knows until they are told. Skipping the `told` step drops it; skipping any other wake keeps it. The new Demon keeps its own step.

### Village: shared homes at night

When there are more players than homes, several share a room (`sendHome` gives homes by seat modulo the number of homes). The rule at night:

- A housemate of the visited player neither hears the Storyteller's visit nor sees the Storyteller. They also see and hear none of the visited player's reactions or messages.
- The visited player sees and hears exactly what a lone player in that room would. A housemate being present changes nothing for them.
- The Storyteller still sees and hears everything (All ears is unchanged). Day, dusk and the circle are unchanged.
- How it is done: map.ts `visitedBy` settles who is visited (the player chosen, else the room's only player); `loudness` (ears) and `perceives` (eyes: sprite, lantern, name, People list) both read it. The host sends each phone only what `perceives` allows, so a housemate's phone is never told where the Storyteller or anyone else is, and voice calls to those who may not hear are closed at once. Tests: tests/nighthomes.test.ts.
- Open question, with the user (INBOX.md): can housemates see each other asleep? Until answered, they are hidden from each other at night.

### Ruling demos: complicated interactions to step through and rule on (grim-059)

The user's note of 14 Dec: rather than rules questions as cards, build demos where the complicated interactions take place (the Spy and Recluse registering, the Pit-Hag making an Evil Twin, the Exorcist on a Pukka or Shabaloth, the Mastermind's extra day, the Goon turning, madness), so the Storyteller sees each play out, decides how it is resolved, and leaves a ruling as a note to Claude.

- **A demo is a whole game made ready.** `src/ui/rulingdemos.ts` builds each one from the commands play uses (`DemoTable`: deal, wake the night until a step, dawn, dusk) and stops just before the rule bites, so the Storyteller steps through it on the real grimoire, with Undo, and answers the engine's own questions. Eight so far: `spy-recluse-night`, `spy-recluse-day`, `pit-hag-evil-twin`, `exorcist-pukka`, `exorcist-shabaloth`, `mastermind-day`, `goon-turns`, `madness`. Each carries the question to rule on, the steps to take (names and characters written from the cast, so the words cannot drift from the game) and what the app does now; `tests/rulingdemos.test.ts` plays each through with the commands its steps name and checks every claim the words make. To add one: a `Cast`, an entry in `RULING_DEMOS`, a test.
- **Where.** The Codex, fourth entry: *Demos* (address `#demos`); one demo is `#demo=<id>`. It opens on its brief (what to rule on, try this, what the app does now) and then the grimoire, with a slim bar on top (*Brief*, *Ruling*, *Restart*, *Demos*). Nothing about a demo is saved: `demoOnly` stops the game being written, and `quietRecording` (recording.ts) stops it being recorded or joining the record a real game has open; the Settings tab of a demo is the demo's own.
- **The ruling.** *Ruling* opens a page with three verdicts (*Right as it is*, *Change it*, *Not sure*) and a few words. They are kept on the device under their own key (`grimoire.rulings`, `src/ui/rulingnotes.ts`), apart from any game. *Copy for Claude* (or *Share*, on a phone) makes a note that begins "Grimoire ruling on a demo", names the demo and its address, gives the question and the answer, to be pasted into a note on the Switchboard; the list has *Copy every ruling* for one paste. Nothing is sent anywhere by the app.
- **Pages** (`src/ui/demopages.ts`) are pure row builders like `stscreen.ts` and `recallflow.ts`, tested in `tests/rulingpages.test.ts`.
- **The open questions (grim-060).** Five more, for what the rules leave open since 8 Nov (the user's yes of 20 Dec): `mayor-vortox`, `fang-gu-innkeeper`, `courtier-mastermind`, `shabaloth-demon`, `pit-hag-zombuul`. Each lists `options`: the ways it could be ruled, lettered, one of them marked as what the app does, none argued for. They show on the brief and ruling pages and go into the copied note, so a ruling of "b" says which. Four need characters no one edition holds together, so they are dealt on a custom script (`mixed` in rulingdemos.ts). No engine behaviour was changed; a ruling that differs is built as its own task. What the app does in each, to be changed only on a ruling: the Mayor's three-player win is checked before the Vortox's rule (`endDay`); the Fang Gu's own death in a jump ignores protection; the Demon's poison ends with its death before the Mastermind is checked (`die`); a Shabaloth may bring back any dead player it chose last night, a dead Demon included, who then wakes the same night; a player who seems dead and is made the Soldier is not safe (`hasWorkingAbility` wants `alive`), though the Sailor and the Fool would save them.

## Why TypeScript, not Python / Broadside's engine

The game has to run on players' phones without installing anything, so it has to run in a browser, which means JavaScript. TypeScript keeps the rules typed, and Node 22+ runs it directly for tests. The engine has no dependencies. Broadside's engine is Python and terminal-only, so nothing is shared at code level. What carries over is the shape: a fixed-width cell grid (`ascii.ts` ~ Broadside's `render/buffer.py`) and an event log. `ascii.ts` deliberately knows nothing about Clocktower, so it could drive menus elsewhere.

## The engine: event-sourced

- **Commands** are requests from the Storyteller (`choose`, `tell`, `nominate`, `vote`...).
- `perform(state, command)` refuses with a plain-English reason, or returns **events**: facts such as `died`, `info-given` or `vote-tallied`.
- `reduce(state, event)` only records facts. Every decision is made in `engine.ts`.

What this buys:

- **Undo** is "drop the last command's events and replay".
- **Saving** is just storing the log, and replay is exact (tested).
- **The interaction graph** is a read of the log, so it cannot drift from what happened.
- **Networking later** is sending events. The host's engine stays authoritative, and each player is sent only the events they are allowed to see.

### Storyteller decisions

Where the rules leave a choice open, a command carries the answer (`mayorRedirect`, `newDemon`, `nominatorIsTownsfolk`, `targetIsDemon`). If the answer is missing and the choice really is open, the engine refuses with a `decision` code naming what it needs, and the UI asks. If the choice is not open (a real Townsfolk nominating the Virgin), no question is asked.

### Information

For every info role, `judgeInfo` decides whether a piece of information *could be true* under some allowed registration of the Spy and Recluse. True information is always accepted. False information is accepted only if the receiver is drunk or poisoned, or with an explicit `override`, and both cases are logged.

## Hosting (mode 3 first version built: WebRTC through PeerJS; see README)

The constraint: free, no accounts, no odd apps, works on phones.

- **Mode 1 needs none of this**: one HTML file on the Storyteller's phone.
- **Static hosting is free and easy.** GitHub Pages can serve the HTML (`../BOTC` already deploys this way).
- **A phone as host.** `../BOTC/docs/decisions.md` ruled out the host phone acting as a *server*, because a browser tab cannot accept incoming connections. **WebRTC** gets around that. The Storyteller's tab is the authoritative host, and each player's browser connects to it peer-to-peer over data channels. The catch is that WebRTC still needs a one-time handshake ("signalling"). The options are a free public broker (PeerJS's cloud), a tiny relay we host, or no server at all, by swapping the handshake as QR codes (clunky but genuinely serverless). The host tab must also stay open and awake.

Recommendation when we get there: WebRTC with the host on the Storyteller's phone and QR-code join, with PeerJS signalling as the convenience path. The engine needs no changes for any of these.

## Rulings and assumptions

- Seats are players, not places: `GameState.order` is who sits where, and the Storyteller can swap two players mid-game. Neighbours (Empath, Chef), the vote order and the circle all read the order.
- A poisoned Spy still sees the true grimoire on the phone; the Storyteller is warned and may tell them otherwise in person.
- First night: every player is woken exactly once. A player with a first-night ability learns everything in that wake (a Poisoner or Spy also learns their Demon and fellow Minions there). A Minion with no first-night ability wakes at the Minion-info point and the Demon at the Demon-info point to learn the evil team. Anyone else is woken at the end of the night just to see their character (night.ts).

- The Imp kills before the Fortune Teller, Butler and other later wakes (official order). What players see on the phone at night never gives a death away early: only players dead when the night began are marked.
- The red herring is always a good player, however it is set. The Drunk may be one of the Demon's bluffs when not in play.

## The app icon

`src/ui/appicon.ts` draws every icon: a symbol and four colours (ground, leaf, frame, ink) as plain RGBA, so `build.mjs` writes the shipped `icon-192.png` / `icon-512.png` with it and the page draws the Storyteller's design (and the previews) with the same function. A design is kept in `localStorage` (`grimoire.icon`); at start and on *Use this icon* it is put on the page's `icon`, `apple-touch-icon` and manifest links (PNG data URLs; a blob manifest with absolute `start_url` and `scope`). A browser can't change an installed app's icon, only the icon an app is added with, so the designer says plainly that the app must be added again. The default stays the shipped icon (the capital G); with no design saved nothing is touched.

## Things to verify against official sources

- Vote order. Implemented as the official rule: clockwise starting with the player after the nominee, the nominee last. If your group counts from the nominee first, it is one line in `voteOrder` (rules.ts).

- Night order: checked against the community role data used by clocktower.online (bra1n/townsquare roles.json). First night: Poisoner, Washerwoman, Librarian, Investigator, Chef, Empath, Fortune Teller, Butler, Spy. Other nights: Poisoner, Monk, Scarlet Woman, Imp, Ravenkeeper, Empath, Fortune Teller, Undertaker, Butler, Spy. Ours matches.
- That the Spy and Recluse keep registering while dead. Assumed yes, which only ever widens the Storyteller's choices.
- That the Scarlet Woman's "5 or more alive" counts the Demon before it dies. Implemented that way: 5 alive, the Demon is slayed, and the Scarlet Woman becomes the Demon.

## Next steps (mode 1)

- Travellers, and Teensyville scripts.
- Storyteller reminder tokens. (Per-player notes are done: the notebook, src/net/notebook.ts.)
- A proper interaction graph drawing (the Ties grid is the data already).
- Fonts bundled into the file for fully offline use, and character close-ups as ASCII stained glass.
