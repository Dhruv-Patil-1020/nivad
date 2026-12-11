# Wispr Flow Build Traces — Nivad (निवड)

Spoken, not typed. Dictated with Wispr Flow.

> **Honesty note.** Sprint A and Sprint B prompts were dictated with Wispr Flow while the build was moving fast. Those transcripts were not saved. There is no recording to paste, and this file will not invent one. Starting the evening of 10 Dec 2026, every micro-patch dictated into Cursor is logged here: the raw spoken intent, what the diff actually did, and what the checks printed. If a command was not run, the entry says so.

## Trace #001 · 2026-12-10 17:51 IST · Honest colophon, Wispr off the drawer

**What I actually said into the mic (raw dictated intent):**
Start the Wispr Flow trace from this evening, because the earlier Sprint A and B dictation was never saved. Take the Wispr name off the Today drawer so it does not look like a runtime call, say the voice stays on this phone, and put the real builder line on the Settings footer.

**Why my thumb refused to type this:**
A Devanagari colophon, after the room test, is exactly the sentence your thumb will mangle and then pretend it meant.

**What Cursor actually changed on disk:**
- `docs/WISPR_FLOW_TRACES.md` — this log. Sprint A/B stay blank on purpose. There is still no transcript for them.
- `src/domain/strings.mr.ts` — `today.privacy` is now `तुमचा आवाज फक्त या फोनवरच जतन होतो.` Added `settings.colophon`: `Wispr Flow ने बोलून घडवलेलं · फोनवर पूर्णपणे ऑफलाइन चालतं.`
- `src/ui/components/TodayDrawer.tsx` — no JSX edit. The drawer already printed `today.privacy`. There was no separate Wispr badge in the component. `ui.wispr` is still in the string file and is not rendered. The unused `.today-wispr` CSS was left alone.
- `src/ui/screens/Settings.tsx` — a footer under the settings column with that colophon. The medical line in the shell footer is unchanged.
- `src/ui/components/TodayDrawer.test.tsx` — expects the on-phone voice line and rejects the word Wispr. `tests/e2e/a11y.spec.ts` expects that line and zero Wispr matches in the drawer. `tests/e2e/layout.spec.ts` only checks that the new line is visible. Those three were the assertions still tied to the old drawer sentence.
- `docs/MARATHI_STRINGS.md` — the review row for `today.privacy`, plus a row for `settings.colophon`. The stale `ui.wispr` row was not rewritten; that string is still unused and still does not say Wispr.
- `.cursor/rules/wispr-flow-traces.mdc` — later micro-patches append the next numbered trace in this same shape.
- Audio, acoustic gates, and the rest of the tests were not touched. README still describes the older drawer disclaimer and was not edited.

**Reality check (tests & invariants):**
10 Dec 2026, 17:52 IST. `npx tsc --noEmit` exited 0. `npm test` (vitest 5.1.2): 326 passed, 68 files, 0 failed. `npm run verify:clips`: PASS, `files=70 orphans=0 categories=8 seeds=35 answerBacks=4`. `npm run build` ran `tsc` again, then Vite, then `check-dist-invariants` (`check-dist: ok`). A second `node scripts/check-dist-invariants.mjs` printed the same ok: `dist_bytes=35644619`, `precache_files=172`, `precache_entries=172`, `precache_duplicate_urls=0`, `precache_mp3s=70`, `portraits=0`, both `yamnet.tflite` and `audio_wasm_internal.wasm` precached. Playwright was not run. A preview of this build showed the drawer line under रेकॉर्ड करा, with no Wispr on that drawer, and the Settings footer under डेमो डेटा पुन्हा भरा. The shell line संवादासाठी मदत · उपचार नाही is still under it.

> *Spoken, not typed. Dictated with Wispr Flow.*

## Trace #002 · 2026-12-10 18:37 IST · First clip was the quiet one

**What I actually said into the mic (raw dictated intent):**
Opening any category, or starting a scan, stays silent on the first `mr_lim_M` clip and only starts talking from the second item. Unlock the audio in the tap itself, stop the screen-open from cancelling item 0, and if the browser still blocks it, say so in Marathi instead of skipping ahead.

**Why my thumb refused to type this:**
The first phrase is the one the room is waiting on, and after the phone eats काठी your thumb will not volunteer to type it again.

**What Cursor actually changed on disk:**
- `src/audio/output/player.ts` — `unlock()` now calls `AudioContext.resume()` in that same turn even when the state has not flipped to `suspended` yet, then starts a one-sample buffer and a silent `HTMLAudioElement.play()`. A clip that never starts, or a resume the browser refuses, rejects. It is no longer reported as a finished clip.
- `src/hooks/useFlowRunner.ts` — opening a category no longer restarts the run just because a new object landed in the effect's dependency list. The mount cleanup still bumps the generation immediately, but it does not `stop()` the player in that same turn. A newer run, including StrictMode's second mount, keeps item 0. A real unmount still stops.
- `src/ui/screens/Home.tsx` — pointer-down on the start button, the category tiles, today's question, and today's list calls `unlockAudio()` before the click. `begin()` still unlocks first, then primes the mic, then changes screen.
- `src/ui/screens/BedsideFlow.tsx` — the failure line is a status, so आवाज वाजला नाही… is announced on the item card. ↻ पुन्हा ऐका still replays that same item.
- `src/audio/output/voiceChain.ts` — read, not edited. A missing clip is still unavailable. The device voice is still not used.
- `src/audio/output/player.unlock.test.ts` — new. Resume and the silent element play happen synchronously, a cancelled fetch is not a finished clip, and a refused resume is `NotAllowedError`.
- `src/hooks/useFlowRunner.firstClip.test.tsx` — new. Opening गरजा under StrictMode plays index 0, `/audio/mr/item_stick.mp3` (the bundled `mr_lim_M` काठी), and does not stop it before it starts. A blocked resume stays on that item with the Marathi cue, and replay asks for the same file. `speechSynthesis.speak` stayed at 0.
- `src/ui/screens/Home.test.tsx` — the category tap and the start button unlock before the screen changes.
- थांबा, the 499/500/501 ms gates, and the no-OS-voice path were not rewritten.

**Reality check (tests & invariants):**
10 Dec 2026, 18:37 IST. `npx tsc --noEmit` exited 0. `npm test` (vitest 5.1.2): 332 passed, 70 files, 0 failed. jsdom printed `Not implemented: HTMLMediaElement's play()` twice and the run still passed. `npm run build` ran `tsc` again, then Vite, then `check-dist-invariants` (`check-dist: ok`). A second `node scripts/check-dist-invariants.mjs` printed the same ok: `dist_bytes=35646169`, `precache_files=172`, `precache_entries=172`, `precache_duplicate_urls=0`, `precache_mp3s=70`, `portraits=0`, both `yamnet.tflite` and `audio_wasm_internal.wasm` precached. `npm run verify:clips` was not run. Playwright was not run. An Android phone was not in the room, so the gesture itself was not heard.

> *Spoken, not typed. Dictated with Wispr Flow.*

## Trace #003 · 2026-12-10 19:12 IST · पर्याय, and the arrows that boss the scan

**What I actually said into the mic (raw dictated intent):**
Rename the full list from वस्तू to पर्याय, with सगळे पर्याय on the screen itself, and put ↑ / ↓ on every category row so the bedside scan speaks that saved order next time. Leave the Dexie table names alone.

**Why my thumb refused to type this:**
Once the phone has already decided the son-phrase goes first, thumb-typing a new order is how you invent a second, worse one.

**What Cursor actually changed on disk:**
- `src/domain/strings.mr.ts` — the home control `nav.inventory` is `पर्याय`. The screen heading is `inventory.title`: `सगळे पर्याय`. The arrow names are `वर न्या` and `खाली न्या`. Phrases like नवीन वस्तू and ही वस्तू काढून टाकायची stayed.
- `docs/MARATHI_STRINGS.md` — those four rows. Settings has no separate list link; the home button was the one that said वस्तू.
- `src/ui/screens/Inventory.tsx` — heading सगळे पर्याय. Each row keeps the 52×52 thumb, the label, the voice line, and बदला, and gains ↑ / ↓. The first row in a category cannot go up. The last cannot go down.
- `src/styles/global.css` — the row is a three-column grid so the arrows sit beside the name and बदला wraps under it. Arrow targets are 44×44.
- `src/ui/navigation.ts` — the inventory screen title is सगळे पर्याय. The home button still reads पर्याय.
- `src/domain/types.ts` — optional `sortOrder`. `defaultOrder` is still the v3 field.
- `src/storage/items.ts` — `moveItem` writes `sortOrder` 0..n for that category and does not rewrite `defaultOrder`.
- `src/storage/backup.ts` — export and import keep `sortOrder` when it is a finite number. A file without it still imports. Backup schema stays 1. `src/storage/db.ts` was not edited, so Dexie stays v3.
- `src/domain/domains.ts` — `displayOrder` uses `sortOrder` when it is there, and the old lead list otherwise.
- `src/domain/flow/options.ts` — a category that has been moved is scanned in that saved order, ahead of confirm counts. Untouched categories still rank the way they did. `src/domain/flow/selectors.ts` was read and not edited. `currentOption` already speaks whatever that page put at index 0.
- `src/ui/screens/DirectGuess.tsx` — थेट विचारा follows the same category order, then the saved row order.
- `src/domain/flow/categoryOrder.test.ts` — new. Moving the daughter phrase above the son phrase inside माझी माणसं sticks in Dexie, leaves `defaultOrder` alone, and she is the first thing the scan speaks even though the son was just confirmed.
- `src/App.test.tsx`, `tests/e2e/a11y.spec.ts`, `tests/e2e/home.spec.ts`, `tests/e2e/backup.spec.ts`, `tests/e2e/inventory.spec.ts` — the home control they click is now पर्याय.
- Acoustic gates, audio unlock, and the precache were not edited in this patch. `player.ts` and `useFlowRunner.ts` still have the earlier first-clip edits sitting in the working tree.

**Reality check (tests & invariants):**
10 Dec 2026, 19:10 IST. `npx tsc --noEmit` exited 0. `npm test` (vitest 5.1.2): 333 passed, 71 files, 0 failed. jsdom printed `Not implemented: HTMLMediaElement's play()` twice and the run still passed. `npm run verify:clips`: PASS, `files=70 orphans=0 categories=8 seeds=35 answerBacks=4`. `npm run build` ran `tsc` again, then Vite, then `check-dist-invariants` (`check-dist: ok`). A second `node scripts/check-dist-invariants.mjs` printed the same ok: `dist_bytes=35648533`, `precache_files=172`, `precache_entries=172`, `precache_duplicate_urls=0`, `precache_bytes=35620110`, `precache_mp3s=70`, `precache_illustrations=24`, `remote_fonts_cdn_icons=0`, `portraits=0`, both `yamnet.tflite` and `audio_wasm_internal.wasm` precached. Playwright was not run. On the dev server, 390×844 and 412×915 had no horizontal overflow, the thumbs stayed 52×52, and the arrows measured 44×44. Moving the first माझी माणसं row down put मला माझ्या मुलीशी बोलायचंय. at the top. The next scan was already on her, with the son queued as पुढे. थेट विचारा listed her first too. An Android phone was not in the room.

> *Spoken, not typed. Dictated with Wispr Flow.*
