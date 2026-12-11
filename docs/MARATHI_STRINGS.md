# Marathi strings

The table started from the original copy list, including the calibration warning, the caregiver speech disclosure, the unmatched-guess line, the meter name, and the README disclaimer. Reviewed on 29 Nov 2026 by a Marathi-speaking family member, who confirmed the wording and the spoken lines as they stood that day. Re-review any string that changes, and regenerate its clip.

On 8 Dec 2026 the shipped strings in `src/domain/strings.mr.ts` are ahead of some rows below. The live scan labels are **तातडीचं**, **आज**, **काही ऐकलं का?**, **शरीर**, **गरजा**, and **माणूस**. `cat.use` and `cat.food` are retired labels; their mp3s remain. The code value of `cat.body` is **शरीर**, not the **शरीर-आराम** in the row below. `confirm.say-or-press` is **खात्रीसाठी हो दाबा**. `confirm.heard-ha` is **दुसरा हा: नाकारलं — खात्रीसाठी हो दाबा**. Those newer lines are not marked reviewed in this table.

| Key | Marathi | English meaning | Where used | Spoken? | Reviewed by family (yes/no) |
|---|---|---|---|---|---|
| prompt.what | काय हवंय? | What do you want? | Communicate, `prompt` | yes | yes (maintainer, 29 Nov 2026) |
| prompt.start | सगळं विचारा — सुरू करा | Ask about everything — start | Home primary button | no | pending (maintainer): English gloss updated 30 Nov 2026 to match the current Marathi |
| prompt.family | काय हवंय आबा? | What do you want, Aaba? | Family prompt recording; played before the generic prompt when present | yes | yes (maintainer, 29 Nov 2026) |
| cat.use | वापरायची वस्तू | Things to use | Category scan; level header | yes | yes (maintainer, 29 Nov 2026) |
| cat.food | खाणं-पिणं | Food and drink | Category scan; level header | yes | yes (maintainer, 29 Nov 2026) |
| cat.body | शरीर-आराम | Body and comfort | Category scan; level header | yes | yes (maintainer, 29 Nov 2026) |
| cat.person | माणूस | A person | Category scan; level header | yes | yes (maintainer, 29 Nov 2026) |
| cat.else | दुसरं काही | Something else | Last option on every page; control bar | yes | yes (maintainer, 29 Nov 2026) |
| nav.back | मागे | Back | Spoken last on item pages; back control | yes | yes (maintainer, 29 Nov 2026) |
| confirm.right | बरोबर? | Right? | Read-back, after the item name | yes | yes (maintainer, 29 Nov 2026) |
| confirm.readback-example | काठी… बरोबर? | Walking stick… right? | Read-back example (`<item>… बरोबर?`) | yes | yes (maintainer, 29 Nov 2026) |
| confirm.yes | हो | Yes | Confirm button | no | yes (maintainer, 29 Nov 2026) |
| confirm.no | नाही | No | Reject button | no | yes (maintainer, 29 Nov 2026) |
| confirm.say-or-press | हो म्हणा किंवा दाबा | Say yes, or press | `confirm.listening` in voice mode | no | yes (maintainer, 29 Nov 2026) |
| confirm.choose | निवडा | Choose | `confirm.listening` in touch mode | no | yes (maintainer, 29 Nov 2026) |
| confirm.heard-ha | ‘हा’ ऐकलं — खात्री करा | Heard "हा" — please confirm | `voice-caregiver-confirm` after a sound | no | yes (maintainer, 29 Nov 2026) |
| stop | थांबा | Stop | Every run state | no | yes (maintainer, 29 Nov 2026) |
| ok.clip | ठीक आहे | Okay | Short clip on rejection or timeout | yes | yes (maintainer, 29 Nov 2026) |
| ok.next | ठीक आहे, पुढे पाहू | Okay, let's look further | Rejection / timeout, 800 ms | yes | yes (maintainer, 29 Nov 2026) |
| paused.ask | पुन्हा सुरू करायचं? | Shall we start again? | `paused` | no | yes (maintainer, 29 Nov 2026) |
| paused.restart | पुन्हा सुरू करा | Start again | `paused` button; something-else panel | no | yes (maintainer, 29 Nov 2026) |
| result.ask-again | पुन्हा विचारा | Ask again | Result | no | yes (maintainer, 29 Nov 2026) |
| result.done | झालं | Done | Result | no | yes (maintainer, 29 Nov 2026) |
| else.add | नवीन वस्तू जोडा | Add a new item | Something-else panel | no | yes (maintainer, 29 Nov 2026) |
| else.add-float | + नवीन वस्तू | + new item | Inventory add button | no | yes (maintainer, 29 Nov 2026) |
| touch.switch | स्पर्श वापरा | Use touch | Error control; noisy-banner action | no | yes (maintainer, 29 Nov 2026) |
| result.line | आबांनी हे निवडलं | Aaba chose this | Result screen; default `settings.resultLine` | no | yes (maintainer, 29 Nov 2026) |
| clip.want | हे हवंय | Wants this | Result clip for use and food | yes | yes (maintainer, 29 Nov 2026) |
| clip.call | यांना बोलवा | Call them | Result clip for person | yes | yes (maintainer, 29 Nov 2026) |
| clip.say | हे सांगायचंय | Wants to say this | Result clip for body | yes | yes (maintainer, 29 Nov 2026) |
| listen | ऐकतोय… | Listening… | `scan.listening` | no | yes (maintainer, 29 Nov 2026) |
| voice.again | आवाज पुन्हा वापरा | Use voice again | Home button after a microphone refusal moved this tab to touch | no | pending (maintainer) |
| voice.speaking | बोलतोय… | Speaking… | Item voice stage while a clip plays | no | yes (maintainer, 30 Nov 2026) |
| result.told | घरच्यांना कळवलं | The family has been told | Result banner after a confirmed choice | no | yes (maintainer, 30 Nov 2026) |
| heard | ऐकलं | Heard | Possible-response flash, 400 ms | no | yes (maintainer, 29 Nov 2026) |
| this | हे? | This? | Possible-selection badge | no | yes (maintainer, 29 Nov 2026) |
| noisy | आजूबाजूला आवाज आहे | It is noisy around | Sustained noise during scan | no | yes (maintainer, 29 Nov 2026) |
| filter.unavailable | आजूबाजूचा गोंगाट गाळता येत नाही. स्पर्शाने निवडा. | The room noise cannot be filtered. Choose by touch. | Banner when the noise model cannot run | no | no |
| filter.loading | आवाज गाळणी तयार होत आहे… तोपर्यंत स्पर्शाने निवडता येईल | The sound filter is getting ready… until then you can choose by touch | One line while YAMNet is loading on a voice run | no | pending family review |
| noisy.suggest | आजूबाजूला आवाज जास्त आहे. स्पर्शाने निवडू या? | It is very noisy around. Shall we choose by touch? | Banner after three sustained-noise events | no | yes (maintainer, 29 Nov 2026) |
| wordmark | निवड | Nivad wordmark | Home | no | yes (maintainer, 29 Nov 2026) |
| person.default | आबा | Aaba (generic Marathi address) | Default person name | no | yes (maintainer, 29 Nov 2026) |
| nav.inventory | पर्याय | Choices | Home link to the full list | no | pending family review |
| nav.history | इतिहास | History | Home | no | yes (maintainer, 29 Nov 2026) |
| nav.settings | सेटिंग्ज | Settings | Home | no | yes (maintainer, 29 Nov 2026) |
| nav.guess | थेट विचारा | Ask directly | Home, direct guess | no | yes (maintainer, 29 Nov 2026) |
| mode.voice | आवाजाने निवड | Choosing by voice | Home status, `voice` | no | yes (maintainer, 29 Nov 2026) |
| mode.voice-care | आवाजाने निवड — खात्री घरच्यांकडून | Choosing by voice — family confirms | Home status, default mode | no | yes (maintainer, 29 Nov 2026) |
| mode.touch | स्पर्शाने निवड | Choosing by touch | Home status, `touch` | no | yes (maintainer, 29 Nov 2026) |
| mode.caregiver | घरचे निवड करतात | Family selects | Home status, `caregiver` | no | yes (maintainer, 29 Nov 2026) |
| mode.calibrated | कॅलिब्रेट केलं | Calibrated | Appended to the home status when calibration exists | no | yes (maintainer, 29 Nov 2026) |
| footer | संवादासाठी मदत · उपचार नाही | A communication aid · not treatment | Home footer | no | yes (maintainer, 29 Nov 2026) |
| disclaimer.readme | Nivad संवादासाठी मदत आहे; उपचार नाही. | Nivad is a communication aid, not treatment. | README disclaimer | no | yes (maintainer, 29 Nov 2026) |
| editor.photo | फोटो | Photo | Item editor | no | yes (maintainer, 29 Nov 2026) |
| editor.camera | फोटो काढा | Take a photo | Camera file trigger | no | yes (maintainer, 29 Nov 2026) |
| editor.gallery | गॅलरीमधून | From the gallery | Photo picker | no | yes (maintainer, 29 Nov 2026) |
| editor.photo-hint | वस्तू फोटोच्या मध्यभागी, साध्या पार्श्वभूमीवर, उजेडात | Object in the centre, on a plain background, in good light | Hint under the photo buttons | no | yes (maintainer, 29 Nov 2026) |
| editor.no-faces | माणसाचा चेहरा काढू नका. | Do not photograph a person's face. | Hint under the photo buttons | no | yes (maintainer, 29 Nov 2026) |
| editor.preview | फोटो पूर्वावलोकन | Photo preview | Chosen photo alt text | no | yes (maintainer, 29 Nov 2026) |
| editor.name | नाव | Name | Item editor | no | yes (maintainer, 29 Nov 2026) |
| editor.name-mr | नाव (मराठीत) | Name (in Marathi) | Item form label | no | yes (maintainer, 29 Nov 2026) |
| editor.name-en | English (optional, not spoken) | English helper label, shown in English and not spoken | Item form | no | yes (maintainer, 29 Nov 2026) |
| editor.name-required | नाव लिहा. | Write the name. | Required label error | no | yes (maintainer, 29 Nov 2026) |
| editor.speak | बोला | Speak | Name field, only if speech recognition exists | no | yes (maintainer, 29 Nov 2026) |
| editor.category | प्रकार | Category | Item editor | no | yes (maintainer, 29 Nov 2026) |
| editor.voice | आवाज | Voice | Item editor | no | yes (maintainer, 29 Nov 2026) |
| editor.record | रेकॉर्ड करा | Record | Voice recorder | no | yes (maintainer, 29 Nov 2026) |
| editor.record-limit | जास्तीत जास्त ५ सेकंद | At most 5 seconds | Voice recorder | no | yes (maintainer, 29 Nov 2026) |
| editor.play | ऐका | Listen | Play a recording in the editor | no | yes (maintainer, 29 Nov 2026) |
| editor.rerecord | पुन्हा रेकॉर्ड करा | Record again | Voice recorder | no | yes (maintainer, 29 Nov 2026) |
| editor.mime | फाईल प्रकार | File type | Caregiver MIME detail | no | yes (maintainer, 29 Nov 2026) |
| editor.save | जतन करा | Save | Item editor and settings | no | yes (maintainer, 29 Nov 2026) |
| editor.cancel | रद्द करा | Cancel | Editor and confirm dialogs | no | yes (maintainer, 29 Nov 2026) |
| editor.delete | काढून टाका | Remove | Delete button and confirm | no | yes (maintainer, 29 Nov 2026) |
| editor.delete-title | ही वस्तू काढून टाकायची? | Remove this item? | Delete confirm dialog | no | yes (maintainer, 29 Nov 2026) |
| editor.delete-body | फोटो आणि आवाजही जातील. | The photo and the recording go too. | Delete confirm dialog | no | yes (maintainer, 29 Nov 2026) |
| editor.missing | ही वस्तू सापडली नाही. | This item was not found. | Item editor | no | yes (maintainer, 29 Nov 2026) |
| inventory.title | सगळे पर्याय | All the choices | Inventory screen heading | no | pending family review |
| inventory.move-up | वर न्या | Move up | Reorder control, spoken name | no | pending family review |
| inventory.move-down | खाली न्या | Move down | Reorder control, spoken name | no | pending family review |
| inventory.empty | पहिली वस्तू जोडा | Add the first item | Inventory empty state | no | yes (maintainer, 29 Nov 2026) |
| inventory.play | आवाज ऐका | Play the voice | Inventory speaker button | no | yes (maintainer, 29 Nov 2026) |
| inventory.edit | बदला | Edit | Inventory row | no | yes (maintainer, 29 Nov 2026) |
| settings.person | व्यक्तीचं नाव | The person's name | Settings | no | yes (maintainer, 29 Nov 2026) |
| settings.reset-demo | डेमो डेटा पुन्हा भरा | Fill the demo data again | Settings | no | yes (maintainer, 29 Nov 2026) |
| settings.reset-title | डेमो डेटा पुन्हा भरायचा? | Fill the demo data again? | Settings confirm dialog | no | yes (maintainer, 29 Nov 2026) |
| settings.reset-body | तुम्ही जोडलेल्या वस्तू जातील. बियाण्याच्या वस्तू परत येतील. | Items you added will go away. The seed items come back. | Settings confirm dialog | no | yes (maintainer, 29 Nov 2026) |
| cal.quiet | ३ सेकंद शांत राहा | Stay quiet for 3 seconds | Calibration step 1 | no | yes (maintainer, 29 Nov 2026) |
| cal.say-ha | ‘हा’ म्हणा | Say "हा" | Calibration step 2 (design wording) | no | yes (maintainer, 29 Nov 2026) |
| cal.say-ha-plain | हा म्हणा | Say हा | Calibration step 2 | no | yes (maintainer, 29 Nov 2026) |
| cal.ok | आवाज ओळखता येतो | Voice can be recognised | Calibration success | no | yes (maintainer, 29 Nov 2026) |
| cal.skip | आता नको — स्पर्श वापरा | Not now — use touch | Calibration, always offered | no | yes (maintainer, 29 Nov 2026) |
| cal.warn | आवाज पुरेसा वेगळा नाही | The voice isn't distinct enough | Calibration when median peak − floor < 10 dB | no | yes (maintainer, 29 Nov 2026) |
| history.why | का पहिलं? | Why first? | History, top item | no | yes (maintainer, 29 Nov 2026) |
| history.rejected | नाकारलेले / पुष्टी नाही | Rejected / not confirmed | History, collapsed section | no | yes (maintainer, 29 Nov 2026) |
| history.why-example | सकाळी 5 वेळा निवडलं | Chosen 5 times in the morning | History explanation example | no | yes (maintainer, 29 Nov 2026) |
| history.confirmed | आजच्या निवडी | Today's choices | History, confirmed section | no | yes (maintainer, 29 Nov 2026) |
| history.other | नाही आणि वेळ संपली | No, and time ran out | History, rejected and unanswered | no | yes (maintainer, 29 Nov 2026) |
| history.empty | अजून निवड नाही | No choice yet | History empty | no | yes (maintainer, 29 Nov 2026) |
| history.touch | स्पर्श | Touch | History method | no | yes (maintainer, 29 Nov 2026) |
| history.voice | आवाज | Voice | History method | no | yes (maintainer, 29 Nov 2026) |
| history.caregiver | घरचे | Family | History method | no | yes (maintainer, 29 Nov 2026) |
| guess.filter | शोधा | Search | Direct guess filter | no | yes (maintainer, 29 Nov 2026) |
| settings.result-label | निकालाचं वाक्य | Result sentence | Settings label for `resultLine` | no | yes (maintainer, 29 Nov 2026) |
| meter.label | आवाजाची पातळी | Sound level | Microphone meter accessible name | no | yes (maintainer, 29 Nov 2026) |
| debug.title | आवाज तपासणी | Sound check | Settings toggle; `?micdebug=1` page; caregiver only | no | yes (maintainer, 29 Nov 2026) |
| debug.start | मायक्रोफोन सुरू करा | Start the microphone | `?micdebug=1` | no | yes (maintainer, 29 Nov 2026) |
| debug.level | पातळी | Level | Debug overlay | no | yes (maintainer, 29 Nov 2026) |
| debug.floor | तळ | Floor | Debug overlay | no | yes (maintainer, 29 Nov 2026) |
| debug.threshold | मर्यादा | Threshold | Debug overlay | no | yes (maintainer, 29 Nov 2026) |
| debug.events | घटना | Events | Debug overlay | no | yes (maintainer, 29 Nov 2026) |
| mode.explain.voice | दोन वेळा ‘हा’ — निवड आणि खात्री. | Two times "हा" — selection and confirmation. | Settings, voice card | no | yes (maintainer, 29 Nov 2026) |
| mode.explain.voice-care | ‘हा’ म्हणून निवड. ‘बरोबर?’ वर आवाज आला की थांबतं. | Choose by saying "हा". A sound on "बरोबर?" stops the list. | Settings, voice-caregiver-confirm card | no | wording changed 30 Nov 2026; needs a re-read |
| mode.explain.touch | बटण दाबून निवड. मायक्रोफोन नाही. | Choose by pressing a button. No microphone. | Settings, touch card | no | yes (maintainer, 29 Nov 2026) |
| mode.explain.caregiver | घरचे बटण दाबून निवड करतात. | The family chooses by pressing buttons. | Settings, caregiver card | no | yes (maintainer, 29 Nov 2026) |
| settings.mode | निवड कशी करायची | How to choose | Settings radio group name | no | yes (maintainer, 29 Nov 2026) |
| settings.listen | ऐकण्याची वेळ | Listening time | Settings slider, 2–8 s | no | yes (maintainer, 29 Nov 2026) |
| settings.seconds | सेकंद | seconds | Settings slider output | no | yes (maintainer, 29 Nov 2026) |
| settings.noise | गोंगाट दाबणी | Noise suppression | Settings toggle for the A/B | no | yes (maintainer, 29 Nov 2026) |
| settings.recalibrate | पुन्हा कॅलिब्रेट करा | Calibrate again | Settings | no | yes (maintainer, 29 Nov 2026) |
| cal.start | कॅलिब्रेट करा | Calibrate | Calibration start | no | yes (maintainer, 29 Nov 2026) |
| cal.missed | ‘हा’ ऐकू आला नाही. | "हा" was not heard. | Calibration when three bursts are not detected | no | yes (maintainer, 29 Nov 2026) |
| err.mic-denied | मायक्रोफोन वापरायची परवानगी नाही. स्पर्शाने निवडा. | There is no permission to use the microphone. Choose by touch. | `error`, permission denied | no | yes (maintainer, 29 Nov 2026) |
| err.mic-missing | मायक्रोफोन सापडला नाही. | No microphone was found. | `error`, no device | no | yes (maintainer, 29 Nov 2026) |
| err.mic-busy | मायक्रोफोन वापरता येत नाही. | The microphone could not be used. | Recording, device busy or unreadable (`NotReadableError`) | no | yes (maintainer, 29 Nov 2026) |
| err.clip | या वस्तूचा आवाज वाजला नाही. | This item's sound did not play. | Caregiver notice when a clip fails; the flow continues | no | yes (maintainer, 29 Nov 2026) |
| err.no-voice | या वस्तूचा आवाज नाही — रेकॉर्ड करा. | This item has no voice — please record it. | Visual-only fallback; caregiver prompt | no | yes (maintainer, 29 Nov 2026) |
| badge.no-voice | आवाज नाही | No voice | Inventory badge when an item has no recording and no clip | no | yes (maintainer, 29 Nov 2026) |
| voice.family | घरचा आवाज | Family voice | Inventory badge when a family recording is stored | no | yes (maintainer, 29 Nov 2026) |
| voice.computer | संगणक आवाज | Computer voice | Inventory badge when a generated clip exists | no | yes (maintainer, 29 Nov 2026) |
| prompt.record | प्रश्न घरच्या आवाजात रेकॉर्ड करा | Record the question in a family voice | Settings, prompt recording | no | yes (maintainer, 29 Nov 2026) |
| err.offline | इंटरनेट नाही — बोलून शोधणं बंद आहे. | No internet — spoken search is off. | Offline; caregiver speech recognition only | no | yes (maintainer, 29 Nov 2026) |
| err.storage | माहिती साठवता आली नाही. | The information could not be stored. | Save failed (storage blocked or full) | no | yes (maintainer, 29 Nov 2026) |
| err.photo | फोटो उघडता आला नाही. पुन्हा प्रयत्न करा. | The photo could not be opened. Try again. | Photo picker | no | yes (maintainer, 29 Nov 2026) |
| speech.google | ही सुविधा Google ची ऑनलाइन सेवा वापरते | This feature uses Google's online service | Caregiver speech recognition (P2) | no | yes (maintainer, 29 Nov 2026) |
| guess.miss | सापडलं नाही | Not found | Spoken guess matches no inventory item | no | yes (maintainer, 29 Nov 2026) |
| seed.use.stick | काठी | Walking stick | Seed item, use, `stick.jpg` | yes | yes (maintainer, 29 Nov 2026) |
| seed.use.specs | चष्मा | Spectacles | Seed item, use, `specs.jpg` | yes | yes (maintainer, 29 Nov 2026) |
| seed.use.remote | रिमोट | TV remote | Seed item, use, `remote.jpg` | yes | yes (maintainer, 29 Nov 2026) |
| seed.use.phone | फोन | Phone | Seed item, use, `phone.jpg` | yes | yes (maintainer, 29 Nov 2026) |
| seed.use.radio | रेडिओ | Radio | Seed item, use, `radio.jpg` | yes | yes (maintainer, 29 Nov 2026) |
| seed.food.water | पाणी | Water | Seed item, food, `water.jpg` | yes | yes (maintainer, 29 Nov 2026) |
| seed.food.tea | चहा | Tea | Seed item, food, `tea.jpg` | yes | yes (maintainer, 29 Nov 2026) |
| seed.food.meal | जेवण | Meal | Seed item, food, `meal.jpg` | yes | yes (maintainer, 29 Nov 2026) |
| seed.food.fruit | फळं | Fruit | Seed item, food, `fruit.jpg` | yes | yes (maintainer, 29 Nov 2026) |
| seed.body.hurts | दुखतंय | It hurts | Seed item, body, `hurts.jpg` | yes | yes (maintainer, 29 Nov 2026) |
| seed.body.turn | कूस बदलायची | Turn over | Seed item, body, `turn.jpg` | yes | yes (maintainer, 29 Nov 2026) |
| seed.body.bathroom | बाथरूम | Bathroom | Seed item, body, `bathroom.jpg` | yes | yes (maintainer, 29 Nov 2026) |
| seed.body.cold | थंडी वाजते | Feeling cold | Seed item, body, `cold.jpg` | yes | yes (maintainer, 29 Nov 2026) |
| seed.body.hot | गरम होतंय | Feeling hot | Seed item, body, `hot.jpg` | yes | yes (maintainer, 29 Nov 2026) |
| seed.body.sleep | झोपायचंय | Want to sleep | Seed item, body, `sleep.jpg` | yes | yes (maintainer, 29 Nov 2026) |
| seed.person.son | मुलगा | Son | Seed item, person; icon avatar, no photo of a real face | yes | yes (maintainer, 29 Nov 2026) |
| seed.person.daughter-in-law | सून | Daughter-in-law | Seed item, person; icon avatar | yes | yes (maintainer, 29 Nov 2026) |
| seed.person.grandson | नातू | Grandson | Seed item, person; icon avatar | yes | yes (maintainer, 29 Nov 2026) |
| seed.person.doctor | डॉक्टर | Doctor | Seed item, person, `doctor.jpg` | yes | yes (maintainer, 29 Nov 2026) |
| debug.yamnet | वरचे प्रकार | Top classes | Audio debug overlay | no | no |
| debug.personal | साम्य | Similarity | Audio debug overlay | no | no |
| debug.latency | वेळ | Latency | Audio debug overlay | no | no |
| debug.fsm | स्थिती | State | Audio debug overlay | no | no |
| debug.verdict | निर्णय | Verdict | Audio debug overlay | no | no |
| debug.calibrate | ३ सेकंद खोली | 3 second room check | Audio debug overlay | no | no |
| debug.unavailable | उपलब्ध नाही | Unavailable | Audio debug overlay | no | no |
| enroll.title | आबाचा हा नोंदवा | Save Aaba's हा | Enrollment | no | no |
| enroll.start | नोंद सुरू करा | Start enrollment | Enrollment | no | no |
| enroll.say | हळू हा म्हणा | Say हा, unhurried | Enrollment | no | no |
| enroll.deleteLast | शेवटचा हा काढा | Remove the last हा | Enrollment | no | no |
| enroll.add5 | अजून ५ जोडा | Add five more | Enrollment | no | no |
| enroll.done | झालं | Done | Enrollment | no | no |
| enroll.tap | स्पर्शाने निवड | Choose by touch | Enrollment escape | no | no |
| enroll.need | ५ हा नोंदवा | Save five हा | Home pill | no | no |
| enroll.home | हा नोंद | हा enrollment | Home pill | no | no |
| enroll.clear | नोंद पुसून टाका | Clear enrollment | Enrollment | no | no |
| settings.enroll | आबाचा हा नोंदवा | Save Aaba's हा | Settings | no | no |
| settings.yamnet | खोकला आणि टीव्ही वेगळे करा | Separate cough and TV | Settings | no | no |
| settings.personal | नोंदलेला हा तपासा | Check the saved हा | Settings | no | no |
| settings.callbell.voiceHold | लांब हावर तातडीचं | Call bell on a long हा | Settings. Off unless a caregiver opts in. | no | pending family review |
| settings.callbell.voiceHoldHint | ऐच्छिक. फक्त शांत खोलीसाठी. टीव्ही चालू असेल तर बंद ठेवा. | Optional. Only for a quiet room. Leave it off when the TV is on. | Settings, under the voice-hold switch | no | pending family review |
| settings.result-hint | नाव बदलल्यावर हे वाक्य सुचवलं जातं. हवं असल्यास स्वतः लिहा. | When the name changes, this sentence is suggested. Write your own if you want. | Settings, result sentence | no | pending family review |
| badDay.toggle | कठीण दिवस | A difficult day | Home and Settings toggle. The English “Bad-Day Mode” suffix was removed. | no | pending family review |
| ui.wispr | Wispr Flow — बाहेरचं धोरण | Wispr Flow — its own policy. Names the third-party voice keyboard. Does not say the keyboard audio stays on the phone. | Today drawer | no | pending family review |
| today.drawer | आजच्या गोष्टी | Today's things | Home button and drawer title. The “/ Today” suffix was removed. | no | pending family review |
| today.tab | आज | Today | Today drawer tab. The “(Today)” suffix was removed. | no | pending family review |
| heard.tab | काही ऐकलं का? | Did you hear something? | Today drawer tab. The English gloss was removed. | no | pending family review |
| today.privacy | तुमचा आवाज फक्त या फोनवरच जतन होतो. | Your voice is saved only on this phone. | Today drawer. Names the on-phone recording. Does not name Wispr Flow. | no | pending family review |
| settings.colophon | Wispr Flow ने बोलून घडवलेलं · फोनवर पूर्णपणे ऑफलाइन चालतं. | Shaped by speaking with Wispr Flow. It runs fully offline on the phone. | Settings footer. Builder attribution, not a runtime Wispr call. | no | pending family review |
| settings.backup.heading | बॅकअप | Backup | Settings | no | pending family review |
| settings.backup.hint | ही फाईल या फोनवर राहते. ती कुठे पाठवली जात नाही. | This file stays on this phone. It is not sent anywhere. | Settings, under the backup heading | no | pending family review |
| settings.backup.privacy | JSON बॅकअप एन्क्रिप्ट केलेला नाही. त्यात स्थानिक रेकॉर्डिंग आणि फोटो आहेत. काळजीवाहकाने तो खाजगी ठेवावा. | The JSON backup is not encrypted. It contains local recordings and photos. The caregiver should keep it private. | Settings, above the backup export button | no | pending family review |
| settings.backup.export | बॅकअप जतन करा | Save a backup | Settings | no | pending family review |
| settings.backup.import | बॅकअप परत आणा | Bring a backup back | Settings. The file input is not a second named control. | no | pending family review |
| settings.backup.saved | बॅकअप जतन झाला. | The backup was saved. | Settings status | no | pending family review |
| settings.backup.restored | बॅकअप परत आला. | The backup was restored. | Settings status | no | pending family review |
| settings.backup.failed | बॅकअप वाचता आला नाही. आधीची माहिती तशीच आहे. | The backup could not be read. The information already here is unchanged. | Settings error | no | pending family review |
| settings.backup.retry | दुसरी फाईल निवडा. | Choose another file. | Settings error, next step | no | pending family review |
| settings.traces.heading | तपास नोंदी | Check notes | Settings diagnostics | no | pending family review |
| settings.traces.hint | या नोंदींमध्ये आवाज नाही आणि नाव नाही. | These notes have no audio and no name. | Settings diagnostics | no | pending family review |
| settings.traces.export | नोंदी जतन करा | Save the notes | Settings, and the audio-check panel when that panel is on | no | pending family review |
| settings.traces.saved | नोंदी जतन झाल्या. | The notes were saved. | Settings status | no | pending family review |
| settings.traces.clear | नोंदी पुसून टाका | Erase the notes | Settings | no | pending family review |
| settings.traces.cleared | नोंदी पुसल्या. | The notes were erased. | Settings status | no | pending family review |
| settings.traces.empty | अजून नोंद नाही. | No note yet. | Settings, when the trace table is empty | no | pending family review |
| traces.completed | पूर्ण | Completed | Trace summary | no | pending family review |
| traces.p50 | मध्य | Middle (p50) | Trace summary | no | pending family review |
| traces.p95 | ९५% | 95% | Trace summary | no | pending family review |
| traces.incomplete | अपूर्ण | Incomplete | Trace summary | no | pending family review |
| traces.timeout | वेळ संपली | Time ran out | Trace summary | no | pending family review |
| traces.ms | मि.से. | ms | Trace summary | no | pending family review |
