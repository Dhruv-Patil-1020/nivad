# Session handoff

Copied from `playbook/SESSION_HANDOFF.md` in Stage 0. A new session resumes from this file plus `git log`.

## Current state

- **Updated:** 2026-11-28 22:21 IST by session: build
- **Current stage:** 0, status PASS
- **Last passing gate:** G0 (E1, E2, E3, E4, E5)
- **Last commit:** `chore: stage 0 environment and project memory` (this file is in that commit; hash from `git log -1 --format=%H`)
- **Branch:** `main`
- **Remote:** none yet, visibility not published

## Evidence for the last gate

| Criterion | Command / test | Result (exact numbers) |
|---|---|---|
| E1 | `node -v`; `npm -v`; `docker --version`; `docker compose version`; `docker info`; `gh --version`; `gh auth status`; `ffmpeg -version \| head -1`; `ls "/Applications/Google Chrome.app"`; Chrome `--version` | `v26.8.2`; `12.1.0`; `Docker version 29.8.1, build 4a63305`; `Docker Compose version v5.5.1`; daemon running, Server Version `29.8.1` (Containers: 3, Running: 0); `gh version 2.103.2 (2026-10-23)`; active account `Dhruv-Patil-1020`; `ffmpeg version 9.0.2 Copyright (c) 2000-2026 the FFmpeg developers`; `Contents`; `Google Chrome 158.0.8127.37` |
| E2 | `curl -sI https://registry.npmjs.org \| head -1`; `npm view` version, licence, engines | `HTTP/2 200`. Every listed package matches `playbook/TOOL_AND_LICENCE_AUDIT.md`. Difference record: `docs/DECISIONS.md` D15 (no version or licence change). Peers accept Vite 8.4.0, React 19.3.1, Vitest 5.1.2 |
| E3 | `git init -b main`; `git check-ignore -v playbook/00_START_HERE.md assets-incoming docs/PROJECT_BRIEF.md` | Repo created on `main`. Output: `.gitignore:6:playbook/	playbook/00_START_HERE.md` and `.gitignore:7:assets-incoming/	assets-incoming`. No line for `docs/PROJECT_BRIEF.md`. `git check-ignore -q -- .env.example` exit 1 |
| E4 | `ls -1 docs` | Eight memory files plus `AUDIO_TEST_LOG.md` and `MARATHI_STRINGS.md` |
| E5 | `pwd`; `git status --porcelain --ignored=matching` | `/Users/dhruvpatil/Projects/nivad`. Untracked: `.gitignore`, `docs/`. Ignored: `assets-incoming/`, `playbook/`. Playbook not edited |

## Tests actually run this stage

- Vitest: n/a (no app yet)
- Playwright: n/a (no app yet)
- typecheck: n/a (no app yet)
- Inspect commands run 2026-11-28 22:09–22:21 IST: `pwd`, `ls -la`, `ls playbook`, `git status` (not a repository yet), `node -v`, `npm -v`, `docker --version`, `docker compose version`, `docker info`, `gh --version`, `gh auth status`, `ffmpeg -version | head -1`, `uv --version` → `uv 0.12.13 (0ebbd9274 2026-09-10 aarch64-apple-darwin)`, `python3.13 --version` → `Python 3.13.18`, `ls "/Applications/Google Chrome.app"`, Chrome `--version`, `curl -sI https://registry.npmjs.org | head -1`, the `npm view` loop and peer-dependency queries, `ls`/`find` of `assets-incoming` (directory absent, no images)
- Manual checks done by Dhruv: none this stage

## Known defects (not fixed)

| ID | Description | Severity | Workaround | Planned fix |
|---|---|---|---|---|
| — | none known | — | — | — |

## Decisions made this stage

- D1–D14, the blueprint stack, adopted unchanged, because the registry re-check matched the audit (also in `docs/DECISIONS.md`)
- D15, no package version or licence change, because `npm view` on 2026-11-28 matched `playbook/TOOL_AND_LICENCE_AUDIT.md`

## Next tasks (in order)

1. Stage 1 foundation (F1–F6): app shell, tokens, Home, Docker on port 3000. Start only after G0 is PASS.
2. Family review of `docs/MARATHI_STRINGS.md` (parallel; every row is still "no").
3. Object photos into `assets-incoming/` (parallel).

## Waiting on Dhruv

- 8–12 object photos in `assets-incoming/`. At inspect the directory did not exist (`ls: assets-incoming: No such file or directory`). It is created and empty; `find` listed no files.
- Review of `docs/MARATHI_STRINGS.md`. All rows are Reviewed: no.
- Docker Desktop is already running (`docker info` Server 29.8.1). Nothing to start for the daemon.

## Do not touch

- `playbook/` (read-only reference)
- Anything outside `~/Projects/nivad`
