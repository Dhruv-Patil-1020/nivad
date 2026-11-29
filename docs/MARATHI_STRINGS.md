# Marathi strings

Every row is prefilled from the blueprint §6 and §9 and from the design system §6–7, plus the exact Marathi lines those sections point at (calibration warning, caregiver speech disclosure, unmatched-guess line, meter name, README disclaimer). Reviewed by family: no, on every row. Do not generate clips until this column is reviewed.

| Key | Marathi | English meaning | Where used | Spoken? | Reviewed by family (yes/no) |
|---|---|---|---|---|---|
| prompt.what | काय हवंय? | What do you want? | Communicate, `prompt` | yes | no |
| prompt.start | काय हवंय? — सुरू करा | What do you want? — start | Home primary button | no | no |
| prompt.family | काय हवंय आबा? | What do you want, Aaba? | Family prompt recording; played before the generic prompt when present | yes | no |
| cat.use | वापरायची वस्तू | Things to use | Category scan; level header | yes | no |
| cat.food | खाणं-पिणं | Food and drink | Category scan; level header | yes | no |
| cat.body | शरीर-आराम | Body and comfort | Category scan; level header | yes | no |
| cat.person | माणूस | A person | Category scan; level header | yes | no |
| cat.else | दुसरं काही | Something else | Last option on every page; control bar | yes | no |
| nav.back | मागे | Back | Spoken last on item pages; back control | yes | no |
| confirm.right | बरोबर? | Right? | Read-back, after the item name | yes | no |
| confirm.readback-example | काठी… बरोबर? | Walking stick… right? | Read-back example (`<item>… बरोबर?`) | yes | no |
| confirm.yes | हो | Yes | Confirm button | no | no |
| confirm.no | नाही | No | Reject button | no | no |
| confirm.say-or-press | हो म्हणा किंवा दाबा | Say yes, or press | `confirm.listening` in voice mode | no | no |
| confirm.choose | निवडा | Choose | `confirm.listening` in touch mode | no | no |
| confirm.heard-ha | ‘हा’ ऐकलं — खात्री करा | Heard "हा" — please confirm | `voice-caregiver-confirm` after a sound | no | no |
| stop | थांबा | Stop | Every run state | no | no |
| ok.clip | ठीक आहे | Okay | Short clip on rejection or timeout | yes | no |
| ok.next | ठीक आहे, पुढे पाहू | Okay, let's look further | Rejection / timeout, 800 ms | yes | no |
| paused.ask | पुन्हा सुरू करायचं? | Shall we start again? | `paused` | no | no |
| paused.restart | पुन्हा सुरू करा | Start again | `paused` button; something-else panel | no | no |
| result.ask-again | पुन्हा विचारा | Ask again | Result | no | no |
| result.done | झालं | Done | Result | no | no |
| else.add | नवीन वस्तू जोडा | Add a new item | Something-else panel | no | no |
| else.add-float | + नवीन वस्तू | + new item | Inventory add button | no | no |
| touch.switch | स्पर्श वापरा | Use touch | Error control; noisy-banner action | no | no |
| result.line | आबांनी हे निवडलं | Aaba chose this | Result screen; default `settings.resultLine` | no | no |
| clip.want | हे हवंय | Wants this | Result clip for use and food | yes | no |
| clip.call | यांना बोलवा | Call them | Result clip for person | yes | no |
| clip.say | हे सांगायचंय | Wants to say this | Result clip for body | yes | no |
| listen | ऐकतोय… | Listening… | `scan.listening` | no | no |
| heard | ऐकलं | Heard | Possible-response flash, 400 ms | no | no |
| this | हे? | This? | Possible-selection badge | no | no |
| noisy | आजूबाजूला आवाज आहे | It is noisy around | Sustained noise during scan | no | no |
| noisy.suggest | आजूबाजूला आवाज जास्त आहे. स्पर्शाने निवडू या? | It is very noisy around. Shall we choose by touch? | Banner after three sustained-noise events | no | no |
| wordmark | निवड | Nivad wordmark | Home | no | no |
| person.default | आबा | Aaba (generic Marathi address) | Default person name | no | no |
| nav.inventory | वस्तू | Things | Home, inventory | no | no |
| nav.history | इतिहास | History | Home | no | no |
| nav.settings | सेटिंग्ज | Settings | Home | no | no |
| nav.guess | थेट विचारा | Ask directly | Home, direct guess | no | no |
| mode.voice | आवाजाने निवड | Choosing by voice | Home status, `voice` | no | no |
| mode.voice-care | आवाजाने निवड — खात्री घरच्यांकडून | Choosing by voice — family confirms | Home status, default mode | no | no |
| mode.touch | स्पर्शाने निवड | Choosing by touch | Home status, `touch` | no | no |
| mode.caregiver | घरचे निवड करतात | Family selects | Home status, `caregiver` | no | no |
| mode.calibrated | कॅलिब्रेट केलं | Calibrated | Appended to the home status when calibration exists | no | no |
| footer | संवादासाठी मदत · उपचार नाही | A communication aid · not treatment | Home footer | no | no |
| disclaimer.readme | Nivad संवादासाठी मदत आहे; उपचार नाही. | Nivad is a communication aid, not treatment. | README disclaimer | no | no |
| editor.photo | फोटो | Photo | Item editor | no | no |
| editor.camera | फोटो काढा | Take a photo | Camera file trigger | no | no |
| editor.gallery | गॅलरीमधून | From the gallery | Photo picker | no | no |
| editor.photo-hint | वस्तू फोटोच्या मध्यभागी, साध्या पार्श्वभूमीवर, उजेडात | Object in the centre, on a plain background, in good light | Hint under the photo buttons | no | no |
| editor.no-faces | माणसाचा चेहरा काढू नका. | Do not photograph a person's face. | Hint under the photo buttons | no | no |
| editor.preview | फोटो पूर्वावलोकन | Photo preview | Chosen photo alt text | no | no |
| editor.name | नाव | Name | Item editor | no | no |
| editor.name-mr | नाव (मराठीत) | Name (in Marathi) | Item form label | no | no |
| editor.name-en | English (optional, not spoken) | English helper label, shown in English and not spoken | Item form | no | no |
| editor.name-required | नाव लिहा. | Write the name. | Required label error | no | no |
| editor.speak | बोला | Speak | Name field, only if speech recognition exists | no | no |
| editor.category | प्रकार | Category | Item editor | no | no |
| editor.voice | आवाज | Voice | Item editor | no | no |
| editor.record | रेकॉर्ड करा | Record | Voice recorder | no | no |
| editor.record-limit | जास्तीत जास्त ५ सेकंद | At most 5 seconds | Voice recorder | no | no |
| editor.play | ऐका | Listen | Play a recording in the editor | no | no |
| editor.rerecord | पुन्हा रेकॉर्ड करा | Record again | Voice recorder | no | no |
| editor.mime | फाईल प्रकार | File type | Caregiver MIME detail | no | no |
| editor.save | जतन करा | Save | Item editor and settings | no | no |
| editor.cancel | रद्द करा | Cancel | Editor and confirm dialogs | no | no |
| editor.delete | काढून टाका | Remove | Delete button and confirm | no | no |
| editor.delete-title | ही वस्तू काढून टाकायची? | Remove this item? | Delete confirm dialog | no | no |
| editor.delete-body | फोटो आणि आवाजही जातील. | The photo and the recording go too. | Delete confirm dialog | no | no |
| editor.missing | ही वस्तू सापडली नाही. | This item was not found. | Item editor | no | no |
| inventory.empty | पहिली वस्तू जोडा | Add the first item | Inventory empty state | no | no |
| inventory.play | आवाज ऐका | Play the voice | Inventory speaker button | no | no |
| inventory.edit | बदला | Edit | Inventory row | no | no |
| settings.person | व्यक्तीचं नाव | The person's name | Settings | no | no |
| settings.reset-demo | डेमो डेटा पुन्हा भरा | Fill the demo data again | Settings | no | no |
| settings.reset-title | डेमो डेटा पुन्हा भरायचा? | Fill the demo data again? | Settings confirm dialog | no | no |
| settings.reset-body | तुम्ही जोडलेल्या वस्तू जातील. बियाण्याच्या वस्तू परत येतील. | Items you added will go away. The seed items come back. | Settings confirm dialog | no | no |
| cal.quiet | ३ सेकंद शांत राहा | Stay quiet for 3 seconds | Calibration step 1 | no | no |
| cal.say-ha | ‘हा’ म्हणा | Say "हा" | Calibration step 2 (design wording) | no | no |
| cal.say-ha-plain | हा म्हणा | Say हा | Calibration step 2 (blueprint wording) | no | no |
| cal.ok | आवाज ओळखता येतो | Voice can be recognised | Calibration success | no | no |
| cal.skip | आता नको — स्पर्श वापरा | Not now — use touch | Calibration, always offered | no | no |
| cal.warn | आवाज पुरेसा वेगळा नाही | The voice isn't distinct enough | Calibration when median peak − floor < 10 dB | no | no |
| history.why | का पहिलं? | Why first? | History, top item | no | no |
| history.rejected | नाकारलेले / पुष्टी नाही | Rejected / not confirmed | History, collapsed section | no | no |
| history.why-example | सकाळी 5 वेळा निवडलं | Chosen 5 times in the morning | History explanation example | no | no |
| history.confirmed | आजच्या निवडी | Today's choices | History, confirmed section | no | no |
| history.other | नाही आणि वेळ संपली | No, and time ran out | History, rejected and unanswered | no | no |
| history.empty | अजून निवड नाही | No choice yet | History empty | no | no |
| history.touch | स्पर्श | Touch | History method | no | no |
| history.voice | आवाज | Voice | History method | no | no |
| history.caregiver | घरचे | Family | History method | no | no |
| guess.filter | शोधा | Search | Direct guess filter | no | no |
| settings.result-label | निकालाचं वाक्य | Result sentence | Settings label for `resultLine` | no | no |
| meter.label | आवाजाची पातळी | Sound level | Microphone meter accessible name | no | no |
| debug.title | आवाज तपासणी | Sound check | Settings toggle; `?micdebug=1` page; caregiver only | no | no |
| debug.start | मायक्रोफोन सुरू करा | Start the microphone | `?micdebug=1` | no | no |
| debug.level | पातळी | Level | Debug overlay | no | no |
| debug.floor | तळ | Floor | Debug overlay | no | no |
| debug.threshold | मर्यादा | Threshold | Debug overlay | no | no |
| debug.events | घटना | Events | Debug overlay | no | no |
| mode.explain.voice | दोन वेळा ‘हा’ — निवड आणि खात्री. | Two times "हा" — selection and confirmation. | Settings, voice card | no | no |
| mode.explain.voice-care | ‘हा’ म्हणून निवड. खात्री घरचे करतात. | Choose by saying "हा". The family confirms. | Settings, voice-caregiver-confirm card | no | no |
| mode.explain.touch | बटण दाबून निवड. मायक्रोफोन नाही. | Choose by pressing a button. No microphone. | Settings, touch card | no | no |
| mode.explain.caregiver | घरचे बटण दाबून निवड करतात. | The family chooses by pressing buttons. | Settings, caregiver card | no | no |
| settings.mode | निवड कशी करायची | How to choose | Settings radio group name | no | no |
| settings.listen | ऐकण्याची वेळ | Listening time | Settings slider, 2–8 s | no | no |
| settings.seconds | सेकंद | seconds | Settings slider output | no | no |
| settings.noise | गोंगाट दाबणी | Noise suppression | Settings toggle for the A/B | no | no |
| settings.recalibrate | पुन्हा कॅलिब्रेट करा | Calibrate again | Settings | no | no |
| cal.start | कॅलिब्रेट करा | Calibrate | Calibration start | no | no |
| cal.missed | ‘हा’ ऐकू आला नाही. | "हा" was not heard. | Calibration when three bursts are not detected | no | no |
| err.mic-denied | मायक्रोफोन वापरायची परवानगी नाही. स्पर्शाने निवडा. | There is no permission to use the microphone. Choose by touch. | `error`, permission denied | no | no |
| err.mic-missing | मायक्रोफोन सापडला नाही. | No microphone was found. | `error`, no device | no | no |
| err.mic-busy | मायक्रोफोन वापरता येत नाही. | The microphone could not be used. | Recording, device busy or unreadable (`NotReadableError`) | no | no |
| err.clip | या वस्तूचा आवाज वाजला नाही. | This item's sound did not play. | Caregiver notice when a clip fails; the flow continues | no | no |
| err.no-voice | या वस्तूचा आवाज नाही — रेकॉर्ड करा. | This item has no voice — please record it. | Visual-only fallback; caregiver prompt | no | no |
| badge.no-voice | आवाज नाही | No voice | Inventory badge when an item has no recording and no clip | no | no |
| voice.family | घरचा आवाज | Family voice | Inventory badge when a family recording is stored | no | no |
| voice.computer | संगणक आवाज | Computer voice | Inventory badge when a generated clip exists | no | no |
| prompt.record | प्रश्न घरच्या आवाजात रेकॉर्ड करा | Record the question in a family voice | Settings, prompt recording | no | no |
| err.offline | इंटरनेट नाही — बोलून शोधणं बंद आहे. | No internet — spoken search is off. | Offline; caregiver speech recognition only | no | no |
| err.storage | माहिती साठवता आली नाही. | The information could not be stored. | Save failed (storage blocked or full) | no | no |
| err.photo | फोटो उघडता आला नाही. पुन्हा प्रयत्न करा. | The photo could not be opened. Try again. | Photo picker | no | no |
| speech.google | ही सुविधा Google ची ऑनलाइन सेवा वापरते | This feature uses Google's online service | Caregiver speech recognition (P2) | no | no |
| guess.miss | सापडलं नाही | Not found | Spoken guess matches no inventory item | no | no |
| seed.use.stick | काठी | Walking stick | Seed item, use, `stick.jpg` | yes | no |
| seed.use.specs | चष्मा | Spectacles | Seed item, use, `specs.jpg` | yes | no |
| seed.use.remote | रिमोट | TV remote | Seed item, use, `remote.jpg` | yes | no |
| seed.use.phone | फोन | Phone | Seed item, use, `phone.jpg` | yes | no |
| seed.use.radio | रेडिओ | Radio | Seed item, use, `radio.jpg` | yes | no |
| seed.food.water | पाणी | Water | Seed item, food, `water.jpg` | yes | no |
| seed.food.tea | चहा | Tea | Seed item, food, `tea.jpg` | yes | no |
| seed.food.meal | जेवण | Meal | Seed item, food, `meal.jpg` | yes | no |
| seed.food.fruit | फळं | Fruit | Seed item, food, `fruit.jpg` | yes | no |
| seed.body.hurts | दुखतंय | It hurts | Seed item, body | yes | no |
| seed.body.turn | कूस बदलायची | Turn over | Seed item, body | yes | no |
| seed.body.bathroom | बाथरूम | Bathroom | Seed item, body | yes | no |
| seed.body.cold | थंडी वाजते | Feeling cold | Seed item, body | yes | no |
| seed.body.hot | गरम होतंय | Feeling hot | Seed item, body | yes | no |
| seed.body.sleep | झोपायचंय | Want to sleep | Seed item, body | yes | no |
| seed.person.son | मुलगा | Son | Seed item, person; icon avatar, no photo of a real face | yes | no |
| seed.person.daughter-in-law | सून | Daughter-in-law | Seed item, person; icon avatar | yes | no |
| seed.person.grandson | नातू | Grandson | Seed item, person; icon avatar | yes | no |
| seed.person.doctor | डॉक्टर | Doctor | Seed item, person; icon avatar | yes | no |
