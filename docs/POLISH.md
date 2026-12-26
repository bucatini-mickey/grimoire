# Polish round: would someone who makes games for a living be impressed?

Evaluated 2026-12-26 on the live build (`d7a7d17`). Each task has an id: say "do P1" (or a batch, "do batch A") and it can run unattended. Tick off here as they land.

How it was looked at: the real app driven in a browser at phone (390 x 844) and desktop (1440 x 900) size: cover, home, script, players, lobby, join, codex, the Storyteller's night, the village by day, dusk, council and night, and a linked game of three screens. Speeds were taken with the computer slowed five times, as a stand-in for a cheap phone. Not looked at: a real phone, real cameras, voice between two houses, the players' sheet page by page, towns other than Talmberg.

## The verdict

| | Now | Why |
|---|---|---|
| Art direction | Strong | One clear idea (a book, a lettered town, pixel figures), and nobody else's |
| In-game controls | Good | Every button checked is 44 px or more, no weak contrast found, Escape and Tab work |
| First five minutes | Weak | 10 px type, 36 px buttons, a different look from the game itself, no teaching |
| Feel (sound, motion, reward) | Weak | The town is silent but for voices and a bell; deaths, votes and phases arrive as text boxes |
| Speed | Fair | Smooth on a good machine; a hitch at each square on a slow one |
| Trust when things go wrong | Weak | A lost connection is shown as the bare word "network" |

**The one-line answer:** the art would impress them, the first screens would lose them, and the silence would surprise them.

## Batch A: what they would criticise first

- [x] **P1. Bring the setup pages into the clean style.** Home, Play, script, players, lobby, join, codex. *Found:* body type is 10 px on a phone, "tap to open the book" smaller still; top buttons are 36 px tall; pale gold and grey words fall under the 4.5:1 contrast mark on every page measured. *Do:* same type, buttons and dock as in the game (15-16 px, 44 px and up), keeping the illuminated capitals, vine borders and beasts. *Done when:* no text under 13 px, no button under 44 px, no contrast under 4.5. **Large.** *Done:* Setup, codex, lobby and joining are real pages; the painted look keeps its own.
- [x] **P2. The council's notice covers your own face.** *Found:* with nine players, "The council sits" lies over your seat, with Nominate and Raise hand showing. *Do:* put it in the middle of the table, or let it go after a moment or at the first button. *Done when:* no seat is ever covered, 5 to 15 players, on small and large phones. **Small.** *Done:* It lies on the table.
- [x] **P3. Say what is wrong in plain words.** *Found:* "network" in the dock, "Trouble: network" in the lobby. *Do:* a small sign with a state (joining, joined, trying again, lost), a sentence, and a Try again button. **Small.** *Done:* Also fixed: a phone with no signal at its first try never recovered.
- [x] **P4. Two players must never look the same.** *Found:* there are eight colours, so with nine players two are red and two are blue. *Do:* give the second of a colour a pattern (halved, checked, a stripe) on figure, tile and name, or more colours told apart by the colour-blind. **Medium.** *Done:* a colour's second wearer has a chequered band on the face and a broken line under the name.
- [x] **P5. The hitch at each square.** *Found:* slowed five times, the frame when you enter a square takes about 70 ms against 43 ms for the others; about 13 ms of it is working out the town and 7 ms painting it. *Do:* shift the painted picture by a square and paint only the new edge and what changed; work the next square out during the step before. *Done when:* a step's frame costs no more than any other. **Medium.** *Done:* the next square is worked out during the step before, and the shadow round the screen's edge is laid over the map, not lettered into it, so far fewer squares change. At phone sharpness a step's frame now costs what any other does. Sliding the painted picture by a square was tried and taken out: on a sharp screen the copy costs more than painting the squares.

## Batch B: feel, the largest gap between "good app" and "game"

- [ ] **P6. Sound.** *Found:* voices and one bell. *Do:* soft footsteps by ground (earth, stone, boards), door and lock, a fire near a hearth, wind by night, a bell for dusk, a low toll for a death. Made in code as the bell is, so the file stays small; quiet under voices; one switch, and off until the first tap. **Medium.**
- [x] **P7. The big moments.** Dusk, night, dawn, a nomination, a vote counted, a death, the end. *Found:* most arrive as the same paper box. *Do:* a second or two of staging in letters: light draining from the town, hands rising one by one round the table, the count stamped in, a name struck through. Any tap skips it; none for those who ask for less motion. **Large.** *Done:* `src/town/scene.ts`.
- [x] **P8. Night is an empty room.** *Found:* a player waits in the dark with nothing to do. *Do:* a candle that burns down as the night goes on (never showing who is awake), your notes one tap away, small idle things to touch: the bed, the window, the fire. Nothing may give the game away. **Medium.** *Done:* the candle, idle things to touch, and Notes on the dock. The candle goes by the clock alone.
- [x] **P9. Buttons that answer.** A press that sinks, a tick of sound, a short buzz where the phone has one; the Lock button turning a key. **Small.** *Done:* without the sounds, which wait for P6.
- [x] **P10. A living town.** Smoke, birds that scatter as you pass, a cat, a sign swinging, grass bending. A few, and only what is on the screen. **Medium.** *Done, then put away:* it was too much on the map. Kept in `archive/life.ts`, which says how to bring it back.

## Batch C: knowing what to do

- [x] **P11. Teach by doing.** *Found:* nothing tells a new player to tap to walk, that voices fade with distance, or how to ask for a private word. *Do:* three hints, each shown once at the moment it is useful. **Small.** *Done:* three hints, each shown once.
- [x] **P12. What is that sign?** *Found:* tables, stools, hearths and trees are letters with no key. *Do:* tap or hover a thing for its name; "Signs" in the menu. **Small.** *Done:* `src/town/signs.ts`; the list is under Signs in the menu.
- [x] **P13. A quicker way in.** *Found:* home to the script page is three choices, each a page of reading. *Do:* Join a game and Continue on the home page; modes as three cards with a picture and one line; the invite link filling in the code. **Medium.** *Done:* Join, Run, Codex and Walk are on the first page.
- [x] **P14. One loud button at a time.** *Found:* Talk is as red as Nominate or Raise hand. *Do:* red for the thing to do now; Talk in gold or outline until then. **Small.** *Done:* Talk has a gold edge while it waits.
- [x] **P15. Switches that look like switches.** *Found:* "Listen only" and "Look" have the same arrow as rows that open a page. **Small.**
- [x] **P16. Names in a crowd.** *Found:* names touch and cover people when several stand close. *Do:* set them apart, or only the nearest few and whoever is speaking. **Small.** *Done:* the nearest four, whoever is talking, and whoever is pointed at.

## Batch D: desktop and craft

- [x] **P17. Use the desktop's room.** *Found:* the Storyteller's night leaves the lower third empty and the seats small; the menu covers the town. *Do:* a larger circle, the log or notes in the free space, the menu as a side leaf; keys listed under "?". **Medium.** *Done:* faces half as large again where everyone fits, the last of the log beside the circle, the menu as a leaf at the side, and `src/ui/keys.ts`.
- [x] **P18. Rest when nothing moves.** *Found:* standing still keeps the main thread 11% busy on the phone size and 30% on the desktop size, at full computer speed. *Do:* paint fires and faces only where changed, slower when nobody is moving. Saves battery over a long game. **Medium.** *Done:* standing still is about 6% busy on the phone size and 13% on the desktop size; the limit in `npm run feel` is now 18%.
- [x] **P19. A guard against it getting slow or jumpy again.** *Found:* the checks before going live test the rules, not the feel. *Do:* put the walking, door and tap-size measurements used in this round in `tools/`, with limits. Do this before the larger ones. **Small.** *Done:* `npm run feel`.
- [ ] **P20. A real-phone session.** Two phones, two houses, cameras on, an hour. Needs you; everything above is measured on a computer. **You.**

## Order to do them in

1. **P19, P2, P3, P14, P15**: an evening's small things, and the guard.
2. **P1**: the largest gain in first impression.
3. **P6, P9**, then **P7**: where it starts to feel like a game.
4. **P5, P18**: the speed work, after which the guard's limits are tightened.
5. The rest as you like.

If only three are ever done: **P1, P6, P7**.

## Keep as it is

The lettered town, the simple figures, the paper notices, the illuminated capitals and beasts, the red-initial headings, the fixed dock, the seat circle. These are what make it itself.
