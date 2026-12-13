# Wispr Flow during development

During the build sprint, we used Wispr Flow to dictate prompts and draft documentation directly in the IDE.

**Record keeping.** We entered the dictated prompts and session transcripts directly in the IDE without archiving them separately. We have no verbatim prompt logs to share in this repository.

**Runtime.** Wispr Flow was a development tool only. After the initial download, Nivad’s communication pipeline runs entirely on-device and offline. It uses [local audio gating](../src/hooks/useVocalSwitch.ts) and, with the sound filter enabled, [on-device YAMNet](../src/audio/input/yamnetClassifier.ts). The pipeline calls no cloud APIs at runtime.
