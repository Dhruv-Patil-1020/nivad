# Field protocol — 2026-12-09

STATUS: PENDING FIELDWORK / REAL-DEVICE RUNS — NO RESULTS YET

Scaffold for a real session. No participant has been recorded here.

## Who is in the room

| Role | What they do |
|---|---|
| participant_code | Anonymized code, assigned on the day. No name. |
| caregiver | Sits beside them and is the only person who presses हो. |
| observer | Writes notes. Does not operate the phone for the participant. |

## Before the first task

1. Confirm consent status in `consent-status.md`. Stop if it is blank.
2. Phone in the mode the protocol names for that task. Record the mode in `matched-task-results.csv`.
3. Note the device only as an anonymized model string.

## Task row

One row per attempt in `matched-task-results.csv`. One effort row in `caregiver-effort.csv`. Failures go in `failure-register.md`. Observer prose goes in `observer-notes.md`. Limits of the day go in `limitations.md`.

## After the session

Leave every file that was not filled still empty. Do not backfill a result.
