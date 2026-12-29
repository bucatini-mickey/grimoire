# Lettering

`recursive-casual.woff2` is **Recursive**, copyright 2019 The Recursive Project Authors
(https://github.com/arrowtype/recursive), under the SIL Open Font License, Version 1.1
(https://openfontlicense.org).

It is the Latin file of one cut, taken from Google Fonts on 2026-12-03: weight 400, `CASL` 1,
`CRSV` 1, `MONO` 1
(`https://fonts.googleapis.com/css2?family=Recursive:wght,CASL,CRSV,MONO@400,1,1,1`).

`build.mjs` puts it into the page; `src/ui/typeface.ts` says how it is used.

`recursive-sans.woff2` is the same Recursive, for real buttons and running words (the script sheet, the
Storyteller's controls): `MONO` 0, `CASL` 1, `CRSV` 0.5, upright, weights 400 to 800 kept variable, cut down to
Latin with fontTools from `@fontsource-variable/recursive` 6.0.0.

`fondamento.woff2` is **Fondamento**, copyright 2011 Brian J. Bonislawsky DBA Astigmatic (AOETI), with Reserved Font
Names "Fondamento" and "Fondamento Italic", under the same licence: a broad-pen hand for titles and names. The Latin file
of `@fontsource/fondamento`, unchanged.

`alegreya.woff2` is **Alegreya**, copyright 2011 The Alegreya Project Authors
(https://github.com/huertatipografica/Alegreya), under the same licence: the book's running words and buttons, weights
kept variable. The Latin file of `@fontsource-variable/alegreya`, with its lining figures put in the place of the old-style ones.
(Black-letter is kept for the word on the book's cover, art/title.png, and the count in the vote's window.)

`count.woff2` is made from **New Rocker**, copyright 2011 Pablo Impallari, Brenda Gallo and Rodrigo Fuenzalida, with
Reserved Font Name "New Rocker", under the same licence: its figures and the word "of" alone, cut from
`@fontsource/new-rocker` with fontTools and renamed "Grimoire Count", as the licence asks of a changed copy.

The outlines of some signs in `src/term/pieces.ts` (barrel, statue, cart, spade) are from **DejaVu Sans**, copyright 2003
Bitstream, Inc. (Bitstream Vera), with the DejaVu changes in the public domain, under the Bitstream Vera licence
(https://dejavu-fonts.github.io/License.html).
