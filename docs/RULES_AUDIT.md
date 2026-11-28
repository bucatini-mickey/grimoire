# Rules audit: docs/rules against the engine (task grim-003)

Read in full: `docs/rules/` (INTERACTIONS, ENGINE-DESIGN, PROGRESS, SOURCES, characters.json, jinx-pairs.json) and
`src/core/` (engine, rules, night, state, script, types, deal, candidates, suggest, the four script files,
travellers, fabled), plus `src/net/announce.ts`. Branch `queue/grimoire` at d20f5ba (it is 7 commits ahead of main
and has the newest INTERACTIONS.md). **No code was changed.**

How findings were checked:
- **[run]** = reproduced with a throwaway test scenario (deleted afterwards, not committed).
- **[read]** = from reading the code only.
- **[verify]** = depends on what the official rule really is; I could not check the wiki from here, so decide from the source.

Ability wording is our own paraphrase and the Storyteller decides open choices, so a finding is a gap when the engine
(1) contradicts a line in INTERACTIONS.md, (2) guesses where it should ask, or (3) has no way to express the rule.

## Summary

| # | Severity | Finding |
|---|---|---|
| A1 | High | Innkeeper who picks themself as the drunk one still protects both (doc says neither); the test is vacuous [run] **Fixed, 70a52aa** |
| A2 | High | Exorcist on a Pukka or Shabaloth stops them waking, so the Pukka's old victim does not die and no regurgitation (doc says it still happens) [run] **Fixed, 92af3f1** |
| A3 | High | An Innkeeper-protected Imp who chooses themself still starpasses [run] **Fixed, 70a52aa, c55e3d4** |
| A4 | High | A Drunk who believes they are the Juggler is never woken, which gives the Drunk away [run] **Fixed, 1f5c4b0** |
| A5 | High | The Goon is not triggered by abilities that choose players through "tell" steps (Fortune Teller, Chambermaid, Dreamer, Seamstress, Ravenkeeper) [read] **Fixed, 1f5c4b0** |
| A6 | Medium | Madness executions only by day; doc says "even at night" [run] **Fixed, 92af3f1, fa70f5c** |
| A7 | Medium | Bone Collector does not restore used once-per-game abilities (doc says it does) [read] **Fixed, 92af3f1** |
| B1 | Medium | Alignment checks ignore Spy/Recluse registration (Tea Lady, Pacifist, Moonchild, Klutz, Mastermind day, Gambler, Exorcist, Snake Charmer) [read, verify] **Fixed in part, 27 Nov; Mastermind day, Exorcist and Snake Charmer open** |
| B2 | Medium | Courtier and Philosopher take the first copy of a duplicated character instead of asking [read] **Fixed, daf1457** |
| B3 | Medium | A changed player is not told after night 1; no belief asked for a new Drunk/Lunatic/Marionette [read] **Fixed, 402684d** |
| B4 | Medium | Character changes keep alignment, `adjust` recomputes it; Pit-Hag never asks [read, verify] **Fixed, 27 Nov** |
| B5 | Medium | Evil Twin: no step lets the twins learn each other [read] **Fixed, 6c5dddd** |
| B6 | Medium | Sweetheart's drunkenness ignores a poisoned/drunk Sweetheart [read] **Fixed, daf1457** |
| B7 | Medium | Red herring not asked when a Fortune Teller is made mid-game [read] **Fixed, daf1457** |
| B8 | Low-Med | Exile threshold is not in the docs; engine uses half of the living [verify] **Open: the official wiki gives no number** |
| B9 | Low-Med | Assassin skips the Mayor's bounce (and the Fool); PROGRESS says the bounce applies to any night kill [verify] **Engine is right, 27 Nov** |
| C1-C9 | Low | Smaller engine gaps (Clockmaker, Sage, Dreamer, Chambermaid, Doomsayer, Mayor count, announcements, bluffs, Fang Gu) **C1-C5, C7 fixed, C6 in part, 27 Nov; C8 left** |
| D1-D9 | Low | Doc-to-doc inconsistencies and stale notes **Done, 27 Nov (D1 was an engine fault)** |

## A. Engine contradicts INTERACTIONS.md

All seven are fixed on `queue/grimoire` (checked 16 Nov: each fix read in the code, its test passing, and 5,000 simulator games over all scripts plus 5,000 over random custom scripts with no rule broken).

**A1. BMR-INNKEEPER-SELF [run].** Doc: if the Innkeeper picks themself and is the drunk one, neither guest is protected.
`engine.ts:602-609` adds `safe-tonight` for both guests, then adds the drunk effect, and `attemptDeath` (`engine.ts:905`)
only checks that a `safe-tonight` effect exists, never whether the Innkeeper still works. Scenario (Shabaloth hits the
Innkeeper and a guest, `drunk: Innkeeper`): both survive. The existing test (`tests/bmr.test.ts:107-113`) asserts
`!alive(2) || !alive(3) || isDrunk(2)`, and `isDrunk(2)` is always true there, so it cannot fail. The same
check would be needed if the Innkeeper became droisoned after choosing, but only the self case is reachable in the normal order.
**Fixed (grim-034, commit 70a52aa):** `innkeeperProtects` (rules.ts) also requires the Innkeeper to be sober and healthy now; `attemptDeath` and the grimoire reminder use it. Tests: bmr.test.ts, tests/regressions/innkeeper-self-1.json.

**A2. BMR-EXORCIST [run].** Doc: a chosen Demon's other abilities still work (Zombuul survives, "Pukka's previous victim
dies", "Shabaloth may regurgitate"). `night.ts:209-216` removes Pukka and Shabaloth from the night when `exorcised`, so
nothing wakes: night 2 Pukka poisons seat 3, night 3 the Exorcist picks the Pukka, seat 3 stays alive and poisoned, and
the Pukka's step never appears. The Zombuul part is fine. Either the doc or the engine is wrong; the engine has no way to
run "the death/regurgitation half without the choosing half".
**Fixed (grim-036, commit 92af3f1), as the user ruled (11 Nov: apply abilities logically; where it is ambiguous, leave it to the Storyteller):** the official wording says the Demon "doesn't wake", so nothing is chosen, poisoned or killed by it. Whether the Pukka's "previously poisoned player dies" or the Shabaloth's "might be regurgitated" still happens without the Demon waking is genuinely open, so the engine asks. When the exorcised Demon is told who the Exorcist is (`exorcised:N`), the acknowledgement is refused with the decision `exorcised` until the Storyteller rules `idle` (nothing happens; the victim stays poisoned; no one comes back; the default button) or `acts` (the earlier victim dies and the poison ends; or the Shabaloth regurgitates, asking whom through the existing `regurgitate` question). A Demon with nothing pending (no earlier victim, nobody dead it chose last night), a drunk or poisoned one, the Imp and the Zombuul raise no question. A Shabaloth that did not choose tonight forgets last night's choices. Tests: audit-high.test.ts, tests/regressions/audit-exorcist-*.json.

**A3. BMR-INNKEEPER-SAFE vs starpass [run].** Doc: the two guests cannot die tonight from anything except the Assassin.
`engine.ts:771-775` handles only the Monk for an Imp choosing themself, then `starpass()` emits `died` directly
(`engine.ts:1024`), bypassing `attemptDeath`. Scenario: Innkeeper protects the Imp, Imp chooses themself, Scarlet Woman
catches; the Imp dies and she becomes the Imp. (The Fang Gu's jump has the same bypass; that one is a documented approximation, SNV-MODEL-FANG-GU.)
**Fixed for the Imp (grim-034, commit 70a52aa):** an Innkeeper-protected Imp who chooses themself is saved like a Monk-protected one (nothing happens, no new Imp). The Fang Gu jump is untouched, pending a ruling. Tests: bmr.test.ts, tests/regressions/innkeeper-starpass-1.json.
**Revisited under the user’s rule (grim-040, commit c55e3d4; 11 Nov: logical application; ambiguity goes to the Storyteller):** the user’s example (the Innkeeper protects the Imp and makes the Imp the drunk one) already gives the logical result: the drunk Imp wakes, picks themself, and nothing happens, with no starpass even for a Scarlet Woman (test in bmr.test.ts). A drunk Imp must fail: the wording leaves no choice for the Storyteller there. The Fang Gu jump now also respects protection (official: an Outsider who does not die does not become the Fang Gu), replacing the old approximation. A1, A2, A4 and A5 already end in a Storyteller choice or the logical reading (which guest is drunk; idle or acts for the exorcised Pukka or Shabaloth; the Drunk Juggler’s answer; the Goon); no further hard-coded outcome found.

**A4. TB-DRUNK-WAKES applied to the Juggler [run].** `juggle()` returns before recording guesses unless the seat's real
character is the Juggler (`engine.ts:1300`), and the Juggler's night step requires recorded guesses (`night.ts:222`). Result:
a Drunk who believes they are the Juggler is skipped on night 2 while a real Juggler wakes. The Storyteller cannot even
give them the false answer, and the skipped wake is a tell. Every other Drunk-as-Townsfolk wakes.
**Fixed (grim-035, commit 1f5c4b0):** `juggle()` keeps the guesses for whoever believes they are the Juggler, so the Drunk wakes the night after like a real one and the Storyteller can give any answer. Tests: goon-juggler.test.ts, tests/regressions/drunk-juggler-1.json.

**A5. BMR-GOON [read].** Doc: the first player each night to choose the Goon with their ability is drunk and the Goon takes
their alignment. `goonCatches` is called from every `choose()` branch, but players whose choosing happens inside an
information step (`tell`, `engine.ts:1075`) never reach it: Fortune Teller, Chambermaid, Dreamer, Seamstress,
Ravenkeeper. Their picks are only checked for shape in `judgeInfo`.
**Fixed (grim-035, commit 1f5c4b0):** `tell()` reads whom these roles chose from the answer (`tellChoices`, rules.ts) and runs the same Goon catch (`goonCatchEvents`) before judging the answer, so a first chooser is drunk and an answer to them is judged as to a drunk player; a Goon already used tonight does not catch again. The grimoire (`afterGoon`, `infoCandidates`) shows the catch and offers false answers once the picks include the Goon. Tests: goon-juggler.test.ts, tests/regressions/goon-information-1.json; checker invariants and two planted-bug checks in tests/sim.

**A6. SNV-MUTANT / SNV-CERENOVUS [run].** Doc: madness execution "even at night; counts as the day's execution". The
`madness` command calls `requireDay` (`engine.ts:256-263`), so at night it is refused ("It is not day."), and it also
refuses once anyone was executed today or while a nomination is open.
**Fixed (grim-036, commit 92af3f1; the Mayor bounce at night, grim-044, fa70f5c):** `madness` also works at night (from night 2; there is no day before night 1). It is the execution of the day just ended: refused if that day already had one (`night.dayExecuted`, set at dusk and by this command), `lastExecution` records that day (the Undertaker still sees it), the room is not told until dawn, and by day every old guard stays. Around it: the Undertaker wakes straight away if their place has passed; the Mastermind's extra day and the Minstrel's drunkenness count from the day just ended; the Innkeeper's guests survive it ("cannot die tonight"); a working Mayor at night asks "Does someone else die instead?" (grim-044, your ruling of 15 Nov): the Mayor stays the day's execution but lives, and the chosen player dies (their protections still apply); "The Mayor dies" executes them as usual. The Storyteller's screen offers the Madness buttons at night too. Tests: audit-high.test.ts, tests/regressions/audit-madness-night-1.json; the simulator now proposes it and checks it.

**A7. TRAV-BONE-COLLECTOR [read].** Doc: the chosen dead player regains their ability, "used once-per-game abilities
included". `engine.ts:712` only adds a `keeps-ability` effect; `spent` is not cleared (compare `revived` in `state.ts:232`), and
`night.ts:221` still filters Professor, Courtier, Assassin, Seamstress and Philosopher on `spent`. A used one stays used.
No test covers it.
**Fixed (grim-036, commit 92af3f1):** the Bone Collector's working choice emits `abilities-restored`, which clears the target's `spent` entries as `revived` does; a drunk or poisoned Bone Collector restores nothing. Tests: audit-high.test.ts, tests/regressions/audit-bone-collector-1.json.

## B. Gaps where the engine guesses, ignores, or cannot express a rule

**B1. Registration only partly applied [read, verify each].** Spy and Recluse registration is handled for information, the
Virgin and the Slayer, but these use the raw `alignment` or `character`: Tea Lady (`rules.ts:136`), Pacifist
(`engine.ts:1247`), Moonchild target (`engine.ts:1410`), Klutz (`engine.ts:1384`), Mastermind's day (`engine.ts:1229`),
Gambler's guess (`engine.ts:863`), Exorcist and Snake Charmer "is the Demon" (`engine.ts:858`, `630`). A Recluse who
could register as evil/Demon, or a Spy who could register as good, never prompts the Storyteller there. Policy says ask.
**Fixed in part (27 November).** Source: the official wiki Glossary (wiki.bloodontheclocktower.com/Glossary), whose
"Register" entry says a player counts as what they register as "for game rule purposes, and for other players' abilities",
and whose "Might" entry leaves the choice to the Storyteller; the Spy and Recluse pages say they "might register". Now asked,
only where it changes what happens and only while the Spy or Recluse is sober and healthy: Pacifist (an executed Spy),
Tea Lady (a neighbour who might count either way), Moonchild (as the choice is made), Klutz, Gambler (a guess the player
could register as, or not). Tests: audit-registration.test.ts; checker invariants and planted bugs in tests/sim.
**Still open (left unchanged, as the wiki does not say):** the Mastermind's day ("their team loses": registering does not
change a player's team, per the Glossary, but the ability still looks at it); the Exorcist (a Recluse registering as the
Demon has no attack to lose); the Snake Charmer (whether a Recluse registering as the Demon swaps characters).
wiki.bloodontheclocktower.com/Snake_Charmer says nothing about it.

**B2. Duplicates [read].** BMR-COURTIER says one copy only if a character is duplicated (the Storyteller's choice).
`engine.ts:614` uses the first seat with that character; the Philosopher does the same (`engine.ts:660`).
**Fixed (grim-050, commit daf1457):** with two or more holders (dead ones too) the command is refused with the decision `drunk` until the Storyteller says which; a drunk or poisoned chooser raises no question. Tests: audit-told.test.ts, tests/regressions/audit-duplicate-courtier-1.json.

**B3. GEN-LEARN-OWN-CHANGE (todo in doc) [read].** `night.ts:150-155` shows a changed player their new character only on
night 1. After that a Pit-Hag target, a Barber swap, a Philosopher, and the old Demon turned Snake Charmer (poisoned, good) get no
wake. Only the new Demon is told. Also `changeCharacter` (`engine.ts:1036`) sets `believes = character`, so the Pit-Hag
or Barber making or swapping with a Drunk, Lunatic or Marionette never asks what they should believe (`assign` and
`adjust` do ask for the Drunk).
**Fixed (grim-052, commit 402684d):** a change to what a player knows of themself leaves news for them (`GameState.news`), told on their own later wake that night or on a `told` wake made for it (changed by day: the coming night); on night 1, a player who has already woken is told too. A new Demon keeps its own step; one who chose their own change (the Philosopher, a Pit-Hag on themself) is not woken for it. A new Drunk, Lunatic or Marionette believes what the Storyteller says (decision `believes`, also by hand), and only that is shown. A team is stated only where the change set it, never to those three. Their card waits for the wake. Alignment rules are unchanged (B4). Tests: changes.test.ts, tests/regressions/audit-changed-*.json.

**B4. GEN-ALIGN-INDEPENDENT (todo in doc) [read, verify].** `character-changed` (`state.ts:124`) keeps alignment; only
`became-demon` forces evil; `adjusted` with a character recomputes alignment from the team (`state.ts:203-206`). So a Pit-Hag
turning a good player into a Minion leaves them good, and the manual adjust does the opposite. Nothing asks the
Storyteller. The Barber's "alignments stay" is stated in the doc and correct.
**Fixed (27 November).** Source: wiki.bloodontheclocktower.com/Pit-Hag ("Your ability changes a player's character, but not
their alignment"; a good player made a Demon is a good Demon; nothing is asked) and /Barber (alignments stay on a swap). A new
Demon by the Pit-Hag, a starpass or the Scarlet Woman keeps their side; the Fang Gu's jump still makes the Outsider evil; the
Snake Charmer and the Demon swap sides, whichever they were. A new token by hand keeps the side, with a "Make evil" /
"Make good" button beside it. A player on the other side from their character's usual one is told their team on the wake that
tells the change, and their card shows it (never the Drunk, Lunatic or Marionette; the Goon's card is left as it was). Games
saved earlier play back as they were played. Found on the way and fixed: a player given a twin in the same step that told them
their new character was told it twice and their card lagged. Tests: audit-alignment.test.ts,
tests/regressions/audit-changed-twin-same-step-1.json.

**B5. SNV-EVIL-TWIN [read].** Doc: the twins know each other. The Evil Twin's night step is a bare acknowledge
(`engine.ts:444-451` has no branch), the good twin has no step, and nothing displays the other twin. The twin link is only an
effect. The ability text in `sects-and-violets.ts` ("a good player of the opposite team") is also garbled.
**Fixed (grim-051, commit 6c5dddd):** each twin's wake carries a page naming the other (with their character, or the name alone if the Storyteller says so, the same for both), on night 1 and when a pairing is made mid-game, where the Storyteller names the good twin; "Remind me" keeps it; a pairing ends when its Evil Twin is something else. The text is reworded. The docs do not say whether characters are shown: asked of the user. Tests: twins.test.ts, tests/regressions/audit-evil-twin-made-1.json.

**B6. GEN-DROISON-TRIGGER (todo in doc) [read].** The Sweetheart case (`engine.ts:676-681`) only checks the character, not
whether the Sweetheart was drunk or poisoned when they died. Same family: a droisoned Klutz is handled, a droisoned Sweetheart is not.
**Fixed (grim-050, commit daf1457):** judged at the moment of death, however they die; the step never appears and nothing brings it back (the Bone Collector neither). Tests: audit-told.test.ts, tests/regressions/audit-sweetheart-poisoned-1.json.

**B7. Red herring mid-game [read].** It is asked in `assign` only. A Fortune Teller made by the Pit-Hag, Philosopher or Barber
has none, so `fortuneAnswers` can never answer "yes" through it, and nothing prompts for `set-red-herring`.
**Fixed (grim-050, commit daf1457):** a real Fortune Teller with no red herring cannot be answered until the Storyteller chooses one (decision `redHerring`; asked before any answer is offered). A herring already set is kept. Tests: audit-told.test.ts, tests/regressions/audit-red-herring-made-1.json.

**B8. Exile threshold [verify].** `engine.ts:1331`: `ceil(living/2)` supporters (the dead may support, so the count can exceed
it). INTERACTIONS (TRAV-EXILE) gives no threshold. Please check the wiki: I believe the official count is over all players,
not only the living.
**Open (looked 27 November, no change).** The official wiki says any player, dead or alive, may support an exile and
that no ability affects it (Glossary "Exile"; Voudon), but none of the pages read (Glossary, Travellers, Rules Explanation,
Voudon, Deviant, Scapegoat, Thief, Butcher, Gangster) gives the number needed. Search results quoting copies of the printed
rules say half of all players, dead included; those are not the publisher's pages, so it is a question for you.

**B9. Assassin vs Mayor/Fool [verify].** `ignoreProtection` skips the whole block, including the Mayor's bounce and the
Fool (`engine.ts:901-924`). PROGRESS E1 says the checker covers "the Mayor's bounce for any night kill"; BMR-ASSASSIN says
"regardless of any protection". Decide whether the bounce counts as protection.
**No code change (27 November).** wiki.bloodontheclocktower.com/Assassin: the chosen player dies "even if for some reason
they could not", protected in any way, and nothing they do prevents it (the Fool dies too). The Mayor page speaks only of
the Mayor being attacked and says nothing of the Assassin, so the Assassin page governs: no bounce. The engine already does
this (tests: bmr.test.ts). PROGRESS E1 now says so.

## C. Smaller engine gaps

- **C1. Clockmaker** (`rules.ts:427-440`): with a Spy/Recluse among the Minions it accepts every number between the
  smallest and the largest distance, but only the actual registration outcomes are true.
  **Fixed, 27 Nov** (audit-clockmaker.test.ts).
- **C2. Sage** (`rules.ts:485-490`): accepts any player who could register as a Demon, not the Demon that killed the Sage (matters with two Demons).
  **Fixed, 27 Nov:** the death records which Demon killed; the two players must include it (or a Recluse registering as the
  Demon). Tests: audit-sage.test.ts.
- **C3. Dreamer** (`rules.ts:441-448`): SNV-DREAMER says not themself or a Traveller; only "not themself" is checked.
  **Fixed, 27 Nov** (audit-small.test.ts).
- **C4. Chambermaid**: BMR-CHAMBERMAID-ALIVE says not woken if fewer than two players can be chosen; `night.ts` has no such case (only reachable with very few players).
  **Fixed, 27 Nov.**
- **C5. Doomsayer** (`engine.ts:236-248`): doc says the Storyteller picks someone who can die; the call is spent even if protection stops the death.
  **Fixed, 27 Nov:** such a choice is refused and nothing is spent.
- **C6. Counting living players is inconsistent [verify].** The Mayor's three-left win, vote threshold, Witch (>3) and Doomsayer (>=4) use `living()`
  (excludes a seemingly-dead Zombuul); two-left and the Scarlet Woman use `livingResidents` (includes it). Unstated in the docs.
  **Fixed in part, 27 Nov:** a living Traveller now counts for the Mayor's three (wiki.bloodontheclocktower.com/Mayor:
  "Travellers count as players for the Mayor's victory, so must be exiled first"). The seemingly dead Zombuul is left as it was.
- **C7. Announcements** (`announce.ts`): GEN-ANNOUNCE lists deaths at dawn, votes, executions, Virgin, Slayer, winner. Day deaths from
  exile, Gunslinger, Doomsayer and the Witch's curse produce no announcement.
  **Fixed, 27 Nov:** each is announced (the curse only as "A death"). Tests: audit-announce.test.ts.
  `game-over` reasons name the hidden cause (Vortox, Evil Twin, Klutz); fine after the end, worth a decision.
- **C8. Bluffs**: `assign` rejects characters in play but not the Drunk's believed character (`engine.ts:411-416`); `deal.ts` avoids it.
  **Left as it is, 27 Nov:** that character is not in play, so the Storyteller may choose it; the random deal offers it only
  when a very small script has nothing else.
- **C9. Documented approximations, confirmed as described**: Philosopher (becomes the character), Barber (no Demon at all), Pit-Hag, Fang Gu
  (jump ignores protection), Mathematician (any count accepted, also under the Vortox), Sweetheart timing, Apprentice.

## D. Docs against docs, and stale notes

- **D1.** SNV-VORTOX says false information "(drunk or poisoned too)"; GEN-OFFERS says a drunk or poisoned player may be offered anything
  well-formed. The engine follows GEN-OFFERS (`engine.ts:1083`). Reword SNV-VORTOX.
  **The engine was wrong, fixed 27 Nov:** wiki.bloodontheclocktower.com/Vortox says "Even if they are drunk or poisoned, it
  must be false." A drunk or poisoned Townsfolk is now offered and given only false information ("I insist" still overrides);
  the Drunk, not a Townsfolk, may be told anything. GEN-OFFERS reworded. Tests: audit-vortox.test.ts.
- **D2.** The BMR header says BMR-TRAVELLERS is todo; the Travellers section says tested. SNV-TRAVELLERS has no status.
- **D3.** The Jinxes section says "not modelled until custom scripts are supported (D3)". Custom scripts now exist (PROGRESS 14:45), and there is no
  jinx code (only the Djinn's text in `fabled.ts`). The seven cross-script pairs and the 131 count match `jinx-pairs.json`.
- **D4.** ENGINE-DESIGN.md describes a plan not built as written: no `CharacterModule` hooks (`registersAs`, `winCheck`...), `attemptKill` is `attemptDeath`,
  character logic is switch statements in `engine.ts`, the opening "Today the engine knows Trouble Brewing by name" is out of date, and the
  `Effect` shape differs from `types.ts`. PROGRESS ticks C2 as done. Mark it as design history or update it.
- **D5.** PROGRESS says "Nothing is committed or pushed" (it is). Counts: "70 experimental characters" vs 66 non-Traveller carousel characters in
  `characters.json` (71 carousel entries include 3 Travellers plus Ferryman and Deus ex Fiasco); "151 non-Fabled characters" vs 138 in `CATALOG` (+15 modelled and 3 experimental Travellers);
  "15 Fabled" is 14 Fabled plus the Storm Catcher, which the data files as Loric.
- **D6.** INTERACTIONS "Experimental" says all todo, but the Cannibal entry says partly modelled. The line `EXP-CHOIRBOY / EXP-KING` is mislabelled (text is the Choirboy's; the King has its own line).
- **D7.** The BMR/SNV headers say one test per id; tests are grouped under coarser ids, and some "tested" entries are tested only in part (BMR-EXORCIST covers the Zombuul only; BMR-INNKEEPER-SELF is vacuous, A1).
- **D8.** The official night sheet has other-night entries for Scarlet Woman, Grandmother and Tinker; our definitions give them `otherNight: null`. The Scarlet Woman is
  covered by the new-Demon slot; Grandmother and Tinker are Storyteller-only. The official data flags `setup: true` on the Drunk and Marionette (handled in `assign`) and on 13 experimental characters (not modelled); our definitions carry no such flag. Not stated in the docs.
- **D9.** `characters.json` agrees with our `team` and first/other-night wake flags for every character we define (checked by script), apart from the entries in D8.

D2 to D8 were put right in INTERACTIONS.md, ENGINE-DESIGN.md and PROGRESS.md on 27 November; D9 needs nothing.

## E. Checked and consistent

Chef pairs and the Recluse/Spy cases; Empath neighbours; Fortune Teller red herring and Recluse; Undertaker; Monk (including a protected Mayor and a self-choosing Imp);
Soldier (Demon only); Mayor bounce and win; Virgin (spent when poisoned, Townsfolk only, ends the day); Slayer; Butler slip; Saint; Poisoner timing; Scarlet Woman
(five, Travellers not counted, starpass); Baron and Godfather/Fang Gu/Vigormortis setup; Sailor, Fool, Tea Lady, Pacifist (execution side), Minstrel, Gambler, Professor,
Devil's Advocate, Assassin, Mastermind, Zombuul (dead-execution, wake rule), Po (three after none), Shabaloth (regurgitate, self-kill), Moonchild, Godfather kill,
Gossip, Tinker; Snake Charmer, Witch, Cerenovus, Evil Twin win rules, Klutz, Vortox win, Courtier and Minstrel durations (`dusk: n+3` / `n+2` read correctly in `state.ts:68`);
Travellers (Gunslinger, Bureaucrat, Thief, Judge, Voudon, Deviant, Harlot, evil Traveller info) and Fabled (Sentinel, Toymaker, Storm Catcher, Ferryman) as the docs describe.

## F. Found by looking into unfinished simulator games (27 November 2026, grim-049)

Fixed. None of these games ended before the 1,500-command cap; the causes and fixes:

- F1. TRAV-VOUDON. A dead player whose vote token was already spent was refused under a working Voudon. The official page (wiki.bloodontheclocktower.com/Voudon, read 27 November 2026) says the dead may vote even without a vote token, and voting uses none. The engine now allows it; the vote screens count only the Voudon and the dead, need 1 vote, and no longer say a ghost vote is spent; a dead player's phone offers a hand while a living Voudon sits at the table.
- F2. SETUP. The random deal could give a count the engine then refused: the Godfather's and the Vigormortis's Outsider changes were taken in one order by the deal and another by the check. Both orders are now answers (13 players: 8/1 or 9/0), and the deal falls back to an allowed count.
- F3. SETUP. The random deal could pick the Drunk on a script with no Townsfolk to spare, or offer too few bluffs on a very small one. The Drunk now goes last there, and what the Drunk or Marionette believes fills a short bluff list.
- F4. VIG. A dead Minion changed by hand (Storyteller's adjust) into another character kept the Vigormortis's retention; it now ends, as when an ability changes them.
- Simulator faults, not rules: it kept proposing a Moonchild who had already chosen, hands that had to be refused (spent ghost votes, living voters under the Voudon), and random custom scripts too small for the table (they never got past setup: most of the "unfinished" custom games).

Left as it is: a custom script with too few Outsiders for a setup character (the Baron on a script with two) can still give a random deal the engine refuses; the Storyteller can change the deal.
  **Fixed, 28 Nov:** where a setup asks for more Outsiders than the script has, all it has are in play and Townsfolk take the other places; the deal and the check agree (SETUP-ROOM in setup.test.ts). The app's own choice, for the user to confirm.
