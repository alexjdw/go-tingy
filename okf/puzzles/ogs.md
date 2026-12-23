---
type: Feature
title: 'OGS import and export'
description: "Import puzzles and collections from online-go.com by link; send puzzles to the player's own OGS collections."
tags: [ogs, import, export, web, android]
generated:
  by: claude-code/claude-sonnet-5-5
  at: '2026-12-23'
---

# OGS (online-go.com) puzzles

SGF stays the format the app stores. OGS is a place to take puzzles from and, for the player's own, to send them to
(`src/ogs/`, pure TS, API docs at https://online-go.com/api-docs/).

- **Import** (Import SGF > "Import from OGS", all platforms, no account): paste `online-go.com/puzzle/45` or
  `.../puzzle-collection/18`. `api.ts` reads `GET /api/v1/puzzles/{id}` or `/puzzles/collections/{id}` plus `/puzzles/`
  (CORS is open to any origin), `convert.ts` turns each into SGF (`ogsToSgf`), and the puzzles join the library at once, with no review list
  (checks, duplicates by `sgfHash` left out, collection named after the OGS one, or the one Browse was in). It runs in the background (see Background work). Each gets `SO[<its OGS address>]` as its source.
  OGS opens a collection's puzzle on its own page (`/puzzle/106626?view-collection=1`) and never shows the collection's number, so a
  puzzle link takes the whole collection too: the puzzle's answer names it (`collection.id`), and `fetchPuzzleWithCollection` reads it (a
  collection that cannot be read, such as a private one, leaves just the puzzle). A puzzle that matches one already in the library by content hash (`sgfHash`, which ignores GN, FF and SO, so OGS's `FF[4]` and source address do not make it look new) is left out, and the result says how many.
  A private puzzle is read with the OGS sign-in if there is one.
- **What OGS holds:** setup stones, who moves, board size (also not square), a solution tree with right/wrong flags and comments,
  and marks (cross, letter, triangle, square, circle). Mapping: `correct_answer` = `TE`, `wrong_answer` = `BM`, `text` = `C`,
  marks = `MA`/`LB`/`TR`/`SQ`/`CR`. OGS plays the colors in turn, so a tree that does not alternate is warned about.
- **What it does not hold** (arrows, territory and influence `GFX`, eye marks, crops, folders, questions) is written by
  `sgfToOgs` as a block `⟦goflash1 {json}⟧` at the end of `puzzle_description`, by each node's place in the tree (`0.1` = second branch
  of the first). Reading removes it and puts the properties back; a missing or damaged block, or a tree changed on OGS, gives a
  plain OGS puzzle (with a warning for what no longer fits). Other OGS players see the block.
- **Send to OGS** (web and the Android app, + menu of a puzzle, needs `EXPO_PUBLIC_OGS_CLIENT_ID` at build time; see [Android](#signing-in-from-the-android-app)): OAuth2 authorization code with
  PKCE and no secret (`src/ogs/pkce.ts`, `src/ui/ogsAuth.ts`); register a **public** client at
  https://online-go.com/oauth2/applications/ with redirect `<app address>/ogs-callback`. The player signs in with the OGS account they already have (OGS skips its own page when they are already signed in there; the app never sees a password). The 30-day token (scope `read write`) is kept in local storage until it runs out or they sign out (which revokes it), and is sent only to online-go.com. `OgsSend` sends to the OGS collection with the puzzle's own collection name (`findCollection`; made, private, when the player has none of that name), or to another collection chosen from the list or a new one, shows the warnings, then `POST /api/v1/puzzles/` (a puzzle sent before has `Problem.ogsId` and is updated with
  `PUT`).
- **Rate limits** (`src/ogs/limiter.ts`, used through `src/ui/ogsFetch.ts` for every request): OGS publishes none; the only figure
  found is a forum post's ~500 requests an hour for a whole application. So each browser sends at most one read every 2 s and one
  write every 5 s, queued, with no hourly cap (live check 2026-12-17: 28 updates down to 1 s apart drew no 429, yet a longer share of creates at 2 s was asked to slow down, so creates seem to be limited harder than updates; the limit is still unknown, and a forum post asking OGS is planned), and after a 429 nothing until its
  `Retry-After` (10 minutes if none). A whole collection imports in 2 requests. Tests: `tests/ogs/limiter.test.ts`.
- **Verified against the live server (2026-12-16):** with a real sign-in, a private collection and a puzzle were made, read back,
  changed and deleted. Findings: creating a collection needs `price` (sent as `'0.00'`); listing a player's collections filters
  by their numeric id (`?owner=<id>`, from `/me/`), not their name; the answer to a puzzle write may be only the id, so the app
  accepts that; a collection can be deleted only once empty (403 otherwise); OGS keeps a 3,000-character description, and the
  `⟦gf1 …⟧` block (the tag then in use), marks, lines, arrows and dimming all came back intact. `has_solution` stays false until a node carries
  `correct_answer` (SGF `TE`). Not yet tried: editing the puzzle in OGS's own editor, which may drop the block.

Tests: `tests/ogs/*.test.ts` (conversion both ways, the API with a fake server, PKCE against the RFC's example),
`tests/web/ogs.web.ts` (import through a stand-in OGS).

## Compatibility rule: OGS import and export must stay backwards compatible

Puzzles and collections shared through OGS outlive the app version that wrote them: they sit on OGS, other players import them
later, and the player's own older copies are updated by newer ones. So **every new feature must keep reading what earlier
versions wrote, and must keep writing something earlier versions can still read** (an older app may ignore what it does not
know, but it must not fail or garble the puzzle).

- **The version stamp is the block's tag.** The block in `puzzle_description` opens with `⟦goflash1 `; the `1` is the format
  version. A puzzle with no block is a plain OGS puzzle (the original, unstamped format). New formats take the next number
  (`⟦goflash2 `, ...). Never reuse or change the meaning of a number once a version has shipped. `gf` is the tag the first
  puzzles were written with, before it was renamed `goflash`: it is still read, as the same version 1 (`OLD_TAGS`).
- **Prefer an additive change.** A new optional field in the block's JSON, or a new SGF property that is carried through the
  `r` / `n` property lists, needs no new version: old readers ignore it and new readers treat its absence as the old behavior.
- **A breaking change gets a new version, and the old code stays.** If a change cannot be read by the old code, or the old data
  would be read wrongly by the new, do not edit the old reader in place. Keep the old reader (and its tests, with the old
  sample puzzles as fixtures) alongside the new one, and choose the reader by the stamp: the importer reads the number after
  `⟦gf`, uses the matching reader, and treats an unknown (newer) number like a missing block, with a warning that the puzzle was
  made by a newer app. The exporter writes the newest version only.
- **Test it with real old data.** Each shipped version keeps a fixture (an OGS puzzle JSON with its block as that version wrote
  it) and a test that imports it and gets the same SGF as before. Changing a fixture's expected result means a breaking change
  and needs a new version instead.
- **Where the selection lives:** `READERS` in `src/ogs/convert.ts` maps each version to its reader, and `splitBlock` picks one by
  the number in the tag. A breaking change adds `readV2` to `READERS`, raises `CURRENT` (what the writer produces) and leaves
  `readV1` alone. A version this app has no reader for (a puzzle from a newer app) is cut off the description, the puzzle imports as
  a plain OGS puzzle and the warning says it was made by a newer version. Tests: `tests/ogs/compat.test.ts` (frozen puzzles per
  version and tag), `tests/ogs/convert.test.ts` (selection).
- **Also covered:** the sharing key (`Problem.ogsHash`) and the OGS fields the app sends (`price`, `collection`, ...). Changing
  how the key is made makes every shared puzzle look changed once, so it re-sends them all: acceptable, but say so in the log.

## Testing sign-in locally (https)

OGS wants https redirect addresses, so a local sign-in goes through a small https proxy.

1. One-time: `winget install FiloSottile.mkcert`, then `mkcert -install` (adds a local certificate authority to the system trust
   store), then in `.certs/` run `mkcert -cert-file localhost.pem -key-file localhost-key.pem localhost 127.0.0.1`.
   `.certs/` is git-ignored; never commit or share the key.
2. Each time: `npm run web` starts the dev server and the https proxy and opens `https://localhost:8443` (`npm run web:http` is plain http).
3. Register `https://localhost:8443/ogs-callback` as a redirect uri and `https://localhost:8443` as an allowed origin, and set
   `EXPO_PUBLIC_OGS_CLIENT_ID` before starting the web server.

The browser tests do not sign in; they use a stand-in OGS.

## Signing in from the Android app

OGS takes only https redirect addresses (a custom scheme like `weiqioverstudy://` cannot be registered), so the app signs in with
the **same client and the same redirect as the web app**, `https://<owner>.github.io/<repo>/ogs-callback`, and that web page hands the
answer back to the app:

1. The app (`startOgsLogin`, `src/ui/ogsAuth.ts`) makes a PKCE verifier and a `state` that starts with `app.` (`APP_STATE_PREFIX`),
   and opens OGS's sign-in in the system browser with `WebBrowser.openAuthSessionAsync(url, "weiqioverstudy://ogs-callback")`.
2. OGS sends the player to the web page. `useOgsUi` sees the `app.` state, shows "Signed in to OGS" with an **Open Go Flashcards**
   button (`OgsAppHandoff`) and opens `weiqioverstudy://ogs-callback?code=…&state=…` by itself (only `code`, `state`, `error` and
   `error_description` are passed on: `appLinkFor`, `src/ogs/oauth.ts`). The button is there for browsers that block a link that
   was not tapped.
3. The browser closes, the app has the code and checks the `state`, trades the code and the verifier for a token (no secret) and
   keeps it in the Android keystore (`expo-secure-store`, `src/ui/ogsPlatform.native.ts`; the web keeps it in local storage).
   A code taken by another app that registers the same scheme is useless without the verifier.

`app.json` has `scheme: "weiqioverstudy"` (a test checks that it matches `OGS_APP_SCHEME`). What differs between the web and the app
is in `src/ui/ogsPlatform.ts` (web) and `ogsPlatform.native.ts` (the app has no `crypto` global, so `expo-crypto` makes the random
bytes and the SHA-256). The APK build (`release.yml`) gets `EXPO_PUBLIC_OGS_CLIENT_ID` from the `OGS_CLIENT_ID` variable and works out
`EXPO_PUBLIC_OGS_REDIRECT_URI` from the repository (`https://<owner>.github.io/<repo>/ogs-callback`); without either, Send to OGS is
hidden, as on the web. Verify on a device: tap Send to OGS, sign in, and the app opens again and sends. Tests: `tests/ogs/oauth.test.ts`,
`tests/web/ogs-handoff.web.ts`. The web page must be deployed (Pages) with this change before the app can sign in.

The client id for local runs is kept in `okf/puzzles/ogs-client.local.md`, which is git-ignored and must not be duplicated into
tracked files. `npm run web` reads it when `EXPO_PUBLIC_OGS_CLIENT_ID` is not set. The Pages build gets the id from the
`OGS_CLIENT_ID` repository variable.

## Sharing a collection between two players

Open the collection in Browse and press **Sync to OGS**, which appears under the collections. If the player is not signed in, a prompt asks them to sign in first. (The collection's menu, opened by double tap or long press on its name, also has **Share on OGS**, but nothing in the screen shows that gesture, so the button is the main way.) This is one way, by link:

1. The app finds the player's OGS collection of the same name, or makes one, and makes it **public** (a private OGS collection
   cannot be read by anyone else). Anyone with the link can open it.
2. It sends the player's own puzzles (not questions, broken puzzles or the built-in ones). Each keeps its OGS id and a key
   (`ogsHash`, the title and SGF as sent), so sharing again sends only new or changed puzzles, and a run that stopped half way
   carries on where it was. A puzzle that is not the player's to change on OGS (it came from another player) is sent as their
   own copy.
3. The details of the background task (tap the arrow at the top right) show the link (`/puzzle-collection/<id>`). The other player pastes it in Import SGF > OGS link, and gets the
   collection as it is. To get later changes they import again (identical puzzles are skipped as duplicates).

**Only the player's own creations are sent.** A puzzle carries `Problem.mine` when it was made here (the Editor from scratch, New from
game, lessons cut from a puzzle of their own) or the player said so ("I made this puzzle" in Send to OGS, "I made these N puzzles" in
Share on OGS). Anything else is never sent, whether it came from OGS, another website or a file, and whether or not it was edited:
`isOwn` (`src/ogs/share.ts`) decides, sharing leaves such puzzles out and says how many, and a collection with none of the player's own makes no
call to OGS at all. Puzzles an earlier version sent (they have `ogsId`) still count, unless their SGF names a source (`SO` or `CP`).
Opening a puzzle in the Editor does not make it mine. The app cannot tell where an imported file came from, so the mark is the
player's word for it; only they can claim a puzzle.

There is no bulk call: the puzzle list endpoint rejects an array (`400 INVALID_BODY`, "Request body must be an object", tried live 2026-12-17), so each puzzle is one request.

Sending is paced: one write every 5 seconds, no hourly cap (see Rate limits), so about 12 puzzles a minute. The page asks before it is closed or reloaded while sending. The dialog says how long a sync takes, then **Sync** starts it in the background; what was sent stays sent, and syncing again sends the remainder. Code: `src/ogs/share.ts` (pure), `OgsShare.tsx`; tests
`tests/ogs/share.test.ts`, `tests/web/ogs-share.web.ts`.

## Background work

Syncing a collection and importing from OGS run in the background, one at a time (`src/ui/useOgsTask.ts`, held by `useOgsUi` in `App`, so it goes on while the player moves between screens). An indicator is stuck to the top right of every screen (`OgsTaskBadge.tsx`): an up arrow for a sync, a down arrow for an import, in a circle that fills slowly as the requests go (it creeps towards the next step over the pace of one request, so it never looks stuck). A tick, a stop sign or a "!" replaces the arrow when it ends. Tapping it opens `OgsTaskStatus.tsx`: progress and time left (with the hover explanation of why it is slow), **Stop** (after the request in flight), and when it is over the result and the collection's link; **Done** forgets it. A second task cannot start while one runs. The page asks before closing or reloading while a task runs. Importing is `downloadFromOgs` (`src/ogs/download.ts`, pure; test `tests/ogs/download.test.ts`); it adds nothing if stopped.

Checked against the live server (2026-12-16): a private collection that already existed was made public by sharing into it
(`PATCH` with `private: false`), a player with no sign-in could then read and import it (before, OGS answered 404), and sharing
again sent nothing.

Two-way sync is not built: OGS lets only a collection's owner change it, so the other player could not write back.
