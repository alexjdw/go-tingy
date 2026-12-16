---
type: Feature
title: 'OGS import and export'
description: "Import puzzles and collections from online-go.com by link; send puzzles to the player's own OGS collections."
tags: [ogs, import, export, web]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-15'
---

# OGS (online-go.com) puzzles

SGF stays the format the app stores. OGS is a place to take puzzles from and, for the player's own, to send them to
(`src/ogs/`, pure TS, API docs at https://online-go.com/api-docs/).

- **Import** (Import SGF > "Import from OGS", all platforms, no account): paste `online-go.com/puzzle/45` or
  `.../puzzle-collection/18`. `api.ts` reads `GET /api/v1/puzzles/{id}` or `/puzzles/collections/{id}` plus `/puzzles/`
  (CORS is open to any origin), `convert.ts` turns each into SGF (`ogsToSgf`), and the puzzles join the import batch like files
  (checks, duplicates by `sgfHash`, collection named after the OGS one). Each gets `SO[<its OGS address>]` as its source.
  A private puzzle is read with the OGS sign-in if there is one.
- **What OGS holds:** setup stones, who moves, board size (also not square), a solution tree with right/wrong flags and comments,
  and marks (cross, letter, triangle, square, circle). Mapping: `correct_answer` = `TE`, `wrong_answer` = `BM`, `text` = `C`,
  marks = `MA`/`LB`/`TR`/`SQ`/`CR`. OGS plays the colors in turn, so a tree that does not alternate is warned about.
- **What it does not hold** (arrows, territory and influence `GFX`, eye marks, crops, folders, questions) is written by
  `sgfToOgs` as a block `⟦gf1 {json}⟧` at the end of `puzzle_description`, by each node's place in the tree (`0.1` = second branch
  of the first). Reading removes it and puts the properties back; a missing or damaged block, or a tree changed on OGS, gives a
  plain OGS puzzle (with a warning for what no longer fits). Other OGS players see the block.
- **Send to OGS** (web, + menu of a puzzle, needs `EXPO_PUBLIC_OGS_CLIENT_ID` at build time): OAuth2 authorization code with
  PKCE and no secret (`src/ogs/pkce.ts`, `src/ui/ogsAuth.ts`); register a **public** client at
  https://online-go.com/oauth2/applications/ with redirect `<app address>/ogs-callback`. The player signs in with the OGS account they already have (OGS skips its own page when they are already signed in there; the app never sees a password). The 30-day token (scope `read write`) is kept in local storage until it runs out or they sign out (which revokes it), and is sent only to online-go.com. `OgsSend` sends to the OGS collection with the puzzle's own collection name (`findCollection`; made, private, when the player has none of that name), or to another collection chosen from the list or a new one, shows the warnings, then `POST /api/v1/puzzles/` (a puzzle sent before has `Problem.ogsId` and is updated with
  `PUT`).
- **Rate limits** (`src/ogs/limiter.ts`, used through `src/ui/ogsFetch.ts` for every request): OGS publishes none; the only figure
  found is a forum post's ~500 requests an hour for a whole application. So each browser sends at most one read every 2 s and one
  write every 5 s, queued, at most 60 requests in any hour (the count survives reloads), and after a 429 nothing until its
  `Retry-After` (10 minutes if none). A whole collection imports in 2 requests. Tests: `tests/ogs/limiter.test.ts`.
- **Verified against the live server (2026-12-16):** with a real sign-in, a private collection and a puzzle were made, read back,
  changed and deleted. Findings: creating a collection needs `price` (sent as `'0.00'`); listing a player's collections filters
  by their numeric id (`?owner=<id>`, from `/me/`), not their name; the answer to a puzzle write may be only the id, so the app
  accepts that; a collection can be deleted only once empty (403 otherwise); OGS keeps a 3,000-character description, and the
  `⟦gf1 …⟧` block, marks, lines, arrows and dimming all came back intact. `has_solution` stays false until a node carries
  `correct_answer` (SGF `TE`). Not yet tried: editing the puzzle in OGS's own editor, which may drop the block.

Tests: `tests/ogs/*.test.ts` (conversion both ways, the API with a fake server, PKCE against the RFC's example),
`tests/web/ogs.web.ts` (import through a stand-in OGS).

## Testing sign-in locally (https)

OGS wants https redirect addresses, so a local sign-in goes through a small https proxy.

1. One-time: `winget install FiloSottile.mkcert`, then `mkcert -install` (adds a local certificate authority to the system trust
   store), then in `.certs/` run `mkcert -cert-file localhost.pem -key-file localhost-key.pem localhost 127.0.0.1`.
   `.certs/` is git-ignored; never commit or share the key.
2. Each time: `npm run web` starts the dev server and the https proxy and opens `https://localhost:8443` (`npm run web:http` is plain http).
3. Register `https://localhost:8443/ogs-callback` as a redirect uri and `https://localhost:8443` as an allowed origin, and set
   `EXPO_PUBLIC_OGS_CLIENT_ID` before starting the web server.

The browser tests do not sign in; they use a stand-in OGS.

The client id for local runs is kept in `okf/puzzles/ogs-client.local.md`, which is git-ignored and must not be duplicated into
tracked files. `npm run web` reads it when `EXPO_PUBLIC_OGS_CLIENT_ID` is not set. The Pages build gets the id from the
`OGS_CLIENT_ID` repository variable.
