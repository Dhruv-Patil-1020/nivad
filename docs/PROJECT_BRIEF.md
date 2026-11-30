# Nivad project brief

Nivad (निवड) is a Marathi-first communication aid. The person it is for understands speech but cannot say what he wants. He can answer with "हा" or another short sound, and he can signal that he wants something. A family member taps "सगळं विचारा — सुरू करा". Nivad speaks the categories one at a time in Marathi — वापरायची वस्तू, खाणं-पिणं, शरीर-आराम, माणूस, and दुसरं काही — then the items, with photos of his own belongings. He answers in the listening window with a sound, or by touch.

A sound is only a possible selection. Nivad reads it back ("काठी… बरोबर?"). Only a second sound (voice mode), a touch on हो, or a caregiver check confirms it. Silence is never a confirmation. The result screen shows the photo and "आबांनी हे निवडलं". "दुसरं काही" and "थांबा" are always available. थांबा stops the audio and disarms the microphone.

A family member adds items by photographing them, giving a name, choosing a category, and recording the name in their own voice. Confirmed choices are counted on this device, by time of day, so later runs can put likely items first. Nivad is a communication aid, not therapy. It is not for medical decisions, and a confirmed choice is "निवडलं" (chose), never consent.

"Aaba" (आबा) is only the default Marathi form of address. The name and the result sentence are settings. This brief records no age, no diagnosis, and no medical history.

## What this build keeps

The core is a person-initiated "what do you want?" funnel. One sound is not intent. A second sound after read-back, or a touch, or a caregiver tap, confirms. A sustained sound, such as a television or someone talking, is rejected by a maximum-duration rule. Fixed Marathi speech is generated offline and stored as files, so the running app is a static site. New items use the family's own recording. A direct caregiver guess is a touch quick-list. Spoken labels are a later, clearly labelled option. The result shows the photo, the item's label, and the gender-neutral line "आबांनी हे निवडलं", and it speaks the item clip plus a category clip ("हे हवंय", "यांना बोलवा", or "हे सांगायचंय"). Ordering by time of day stays, and the reason for an item's place has to be explainable.

## Where speech is in the task

The person completes the choice with his own sound. Nivad speaks every category and item in Marathi, in a family member's recorded voice or a prepared Marathi clip, so the flow does not depend on reading. A family member builds the vocabulary by speaking. The switch detects sound, not words. That is deliberate: trying to recognise one unclear syllable would make the core fragile.

## Theme

The theme is everyday access. Nivad is not care delivery. The footer says "संवादासाठी मदत · उपचार नाही" (a communication aid, not treatment).
