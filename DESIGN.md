# WASAT design spec (read all of it before building)

A design prototype for team SYNTRA. Arabic, right-to-left, fictional data only. Users: a child aged 7–12, a parent, a family counsellor. The child never has to choose between their parents; the interface must never take a side.

## The idea: one lantern
Everything happens in one miniature world at dusk. Two houses, **equal in size, warmth, detail and screen area**, stand either side of a round clearing: "the middle" (وسط). On the clearing sits a **lantern**, the child's voice. Each feeling the child picks becomes a light inside it, and mixed feelings glow together. The child decides where the lantern goes. When it arrives, that house's window lights up. When an answer comes back, it is dawn. The counsellor's place is a big sheltering tree with a bench behind the clearing.

**The word opens the page.** «وَسَط» is made of light (HTML text, cream to lantern gold) in a purple dusk, over both homes and the tree. Its long stroke lies between the two houses and carries «مكان للطفل بين بيتين», and it stretches as the visitor starts to scroll. The eight feelings are played on the child's own screen: the buttons are plain HTML (`components/feelings/FeelingRing.tsx`); the engine reads where each one is (`spots` in `bus.ts`) and draws a living light there. Without 3D or with motion off, drawn faces stay in the same places.

**Two flights carry the meaning.** First the letter: an empty ruled sheet folds into a small envelope and drops through the open top of the lantern, the lantern pulses once and the lid shuts. Then the lantern: it flies to the one place the child chose. Nothing else in the app flies there. The flying letter is always **empty**; the child's words never leave the panel.

**Time together** (step 3 of the team plan). «أبغى أجلس مع ماما ولّا بابا» takes the letter's own path: with whom, what they would like to do, review, send. That parent sets one of the offered times and may move it; the child sees it and may call it off. It is a `Message` with `kind: "time"`, so the letter's privacy and danger rules hold for it. The parent has no button to refuse, is told a cancelled request needs no explaining, and is never told why a time is taken. Times sit in `togetherSlots`.

**One evening, only forwards.** The sky runs dusk → blue hour → night → dawn and never back, whichever way the child or parent moves. Each role has its own clock, so one parent can never read from the sky what the other has done. A new day may begin (dawn runs on to the next dusk); it never rewinds. Only the home film follows the scroll both ways.

The lantern is the single memorable element. Everything else stays quiet. No other glowing gimmicks, floating icons, particles for decoration, glass panels, gradients on buttons, pill badges, eyebrow labels, all-caps, arrows glued to button text, or cards inside cards.

Neutrality rules
- Mum's house is blue `#4F8FE8`, Dad's is coral `#FF8270` (brand logo). These two colours are used ONLY for the houses and the recipient marker. Never for actions, status, or an interface theme.
- Pointing at a choice lights that house's window; both answer with exactly the same strength. For the counsellor the lantern itself brightens under the tree.
- Every picture of one house has an exact mirror for the other (tests/shots.test.ts proves it).
- Actions use lantern amber. Errors have their own red plus an icon and words.
- Whenever both parents are offered as choices, buttons are identical in size and style. Order: Mum on the right of the 3D world's screen = NO; follow the logo: Mum's house is on the LEFT of the picture, Dad's on the RIGHT. Choice buttons sit in the same left/right order as the houses.

## Tokens (app/globals.css is the source of truth)
night `#1C1442`, night-2 `#2A2050` (brand), paper `#FFF6E6`, ink `#241B47`, amber `#FFC857`, amber-ink (text on amber) `#2A1C00`, mum, dad, leaf `#23694B` (success), danger `#B3261E` on paper.
Also: paper-2 `#F8EAD2`, ink-2 `#5A5078`, line `#8D83A8` (edges of controls), rule `#E6D6BB` (hairlines only), alert `#FBE3DC` (ground of an open alert), stone `#EAD9BF` / stone-edge `#B79A7C` (the gate's paving stones), amber-edge `#C98A1B` and choice-edge `#D9C6A6` (lower edges of pressable clay), and `--lamp`, the average colour of the chosen feelings, which tints the panel's paper a little.
**Clay edges**: buttons and choices on the panel have a solid lower edge that shortens when pressed. Only there: the counsellor's tool, the top buttons and links stay flat.
Type: **Readex Pro** (brand face), one variable family, 300–700. Child body 20px+, adult body 17px, nothing under 14px. Arabic needs line-height ≥ 1.6 for body, ≥ 1.25 for headings, and NEVER letter-spacing. No italics.
Motion for UI: 150/200/300ms, transform and opacity only, ease-out in, ease-in out. Camera moves are the cinematic exception: 1.4–2.6 s, eased, interruptible. When the panel changes height only its paper stretches; the words keep to its edges (`components/ui/glide.ts`). People are never scaled: they stand ready before the camera arrives and fade where they are (dithered) when it leaves.

## Layout
- `.stage` is the fixed full-screen canvas behind everything (z 0). Text never sits directly on a busy part of the picture.
- Wide (≥ 900px): the panel is at the inline start (RIGHT in RTL), vertically centred. The 3D subject is framed in the remaining left area by the engine (610px are left free). The child's feelings screen uses the whole window.
- Narrow: the panel is a sheet at the bottom, max 62svh, scrolls inside itself, the subject is framed in the upper 38%. Primary action is always visible without scrolling at 390×844 and 360×640.
- Panels differ by role. **Child**: no card; the evening sky grows solid night behind the words (bottom sheet on phones), and only handwritten things (the letter, the secret pictures) are paper. **Parent**: a cream sheet, 24px radius (28px top corners on narrow). No blur. One panel at a time.
- Windows ≤ 520px high: words and actions scroll together. ≤ 400px: the whole panel scrolls. On the held screen the three numbers stand side by side right under the heading at ≤ 600px, so 911 is always in view.
- Targets ≥ 48px (child ≥ 56px). Visible focus ring: 3px, offset 3px, ink on paper / amber on night.
- Use logical CSS properties. No horizontal scroll at 320px. Works at 200% zoom.

## Child journey (`/child`) — one decision per screen
Order and Arabic copy (Saudi, simple, gender-neutral where possible, short). Improve wording only if clearly better.
1. **Threshold**: «هذا فانوسك» / «كل شعور تختاره يصير نور داخله، وأنت تقرر وين يروح.» Then the privacy promise, visible, not hidden behind a link: «كلامك هنا خاص فيك. لا ماما ولا بابا يشوفونه إلا إذا أرسلته أنت.» and «إذا أرسلت كلام فيه خطر عليك، ممكن يقرأه المرشد بدلهم ويساعدك. للمساعدة الحين: 116111.» Button «يلا نبدأ».
2. **Story** (4 beats): Sara had a lovely day with her father, came home, and wonders: should I tell Mum? The last beat has three equal choices, no right answer: «تحكي لماما», «تحتفظ فيه لنفسها», «تحكي لشخص ثاني ترتاح له». Each has its own short, warm, non-judging ending. Then «وأنت، كيف تحس اليوم؟».
3. **Feelings**: 8 toggle buttons (aria-pressed) with face + word, choose one or more; summary line spoken politely: «فرح وشوق مع بعض. عادي تحس بأكثر من شعور.» Continue needs at least one; if none, explain on press, do not disable.
4. **Support**: «وش يساعدك الحين؟» → «أكتب رسالة لماما», «أكتب رسالة لبابا», «أطلب لقاء المرشد», «يكفي اليوم». The last is a real, dignified ending. If a request is active, show its status and a way to cancel instead of a second request.
5. **Write**: textarea, sentence starters that insert text, counter only near the limit (400), draft kept if they go back.
6. **Review**: the full text exactly as it will arrive, «لماما», «ما راح نرسل اختياراتك من القصة ولا مشاعرك.» Three clear actions: «أرسل الرسالة» (primary), «أعدّل», «ألغي». Nothing is sent before this press.
7. **Travel** (letter 0.8 s, lantern 2 s; skipped without 3D or with reduced motion) → **Sent**: «وصلت رسالتك لماما.» Status in words. Never pressure about "read, no answer": show «قرأتها ماما» with «الكبار أحياناً ياخذون وقت.»
8. **Held** (risk): calm, never alarming, no red. «شكراً إنك قلت لنا.» «هذا الكلام مهم، ووصل للمرشد عشان يساعدك. ما أرسلناه لماما ولا بابا.» Official numbers as tap-to-call links: «مساندة الطفل 116111» (كل يوم من 7 الصباح إلى 11 الليل), «بلاغات العنف الأسري 1919» (24 hours), «الطوارئ 911». The same screen shows if a meeting note raises risk (then it says the request arrived too).
9. **Inbox/reply**: the child can open «رسائلي»: list of their own messages with status and replies. A reply puts the world at dawn.
Always available: **«إخفاء»** (hide), also while the letter flies: nothing in flight may stay. One press replaces everything, including the document title, with a neutral star screen. Coming back needs the 3-picture code the child sets at the threshold (from 6 pictures; can be skipped: then a press returns). No content remains in the DOM while hidden. After 3 wrong tries just say «جرّب مرة ثانية» — no lockout. Forgotten code: «أبدأ من جديد» clears the child's in-progress draft and returns to the threshold without showing past messages until… (prototype: it hides «رسائلي» for the session).
If sending fails: keep the text, say what happened and offer «أحاول مرة ثانية».

## Parent (`/parent`)
Demo switch at sign-in: «دخول ماما» / «دخول بابا» (equal, house order). Inbox: only messages sent to them. Never mention, count or hint at the other parent's messages. Empty: «ما وصلتك رسائل. أي رسالة من ليان بتطلع لك هنا.».
Reading a message marks it read. Reply flow: write → «راجع ردّي» → analysis result in place: their wording, category in words, reason, suggested alternative → «أستخدم الاقتراح» (fills the field, still editable), «أعدّل ردّي», «أرسل ردّي مثل ما هو» — sending the original is always allowed and never shamed. No send button appears or reacts for 600 ms after the buttons change, so a double tap never sends an unread reply. When fine: say so and send. AI down: «الاقتراحات ما تشتغل الحين، وتقدر ترسل ردّك مثل ما هو.» Label the analysis honestly: «تحليل تجريبي في هذا النموذج».
Tone: coach, never judge.

## Counsellor (`/counsellor`)
Overview: an open alert leads (red ground, the child's name largest, one amber action). Below it a board with one column per open stage, each card showing its next step, then the coming working days across the full width.
A calm daytime work tool. **No 3D canvas.** Paper background, ink text, dense but clear, fast. Desktop-first list + detail (URL keeps selection `?r=`), works on phones as list → detail. Alerts first, clearly separated from requests; open alert shows the held text, and closing needs a written reason. Requests: status in words, next action as one primary button per state, scheduling from offered slots, cancel appointment returns to «قيد المراجعة» and says so, close with follow-up note. Explain once: «إجابات القصة والمشاعر خاصة بالطفل، وما تطلع هنا.» States: loading, empty, error, ready.
Statuses: جديد، قيد المراجعة، موعد محدد، تم اللقاء، مغلق، ألغاه الطفل.

## Home (`/`)
A scroll film in the same world (real-time 3D, `scene.direct({shot:"film", progress})`), 6 screens of words, sticky stage. «ادخل التطبيق» is there from the first frame and jumps to the doors. Words sit low like film captions, over one fixed shade. The first screen is the word and «مكان للطفل بين بيتين». Then five plain lines, in the order a user meets them: the two homes, choosing a feeling, telling Mum or Dad, help for the parents' reply, the danger alert. The camera arcs equally to both sides; the child stands by the lantern; at dawn both parents come to the middle, the same distance from the child. Then the camera comes down to the family and the three doors stand over that live picture («من أي باب؟»): «أنا طفل», «أنا أم أو أب», «أنا مرشد أسري», with a quieter link to `/live` below them. Until the 3D is ready, or without it, the doors bring their own morning in CSS. The place in the film is kept when the window changes size.

**The picture** (`components/scene/post.ts`): the world is drawn in linear HDR, then goes through a lens: depth of field, bloom, sun shafts, one film curve, a light vignette and fine grain. The sun is low and behind the scene. Dark leaves near the lens frame some shots and move out for the title and the close shot. Slow computers drop resolution first, then the depth of field.
Drawn pictures: `components/scene/poster-*.webp` is the film's first frame, and `components/home/doors/*.webp` are three views of the same world. After any change to models, light, shaders or cameras, run `node tests/poster/build.mjs` and `DOORS=1 node tests/poster/look.mjs <any folder>` from `wasat/` (no server needed). `node tests/poster/look.mjs <folder> 1440 900 film:0,film:0.5` shows any moment quickly.

## Live (`/live`)
The real child, parent and counsellor pages side by side in frames, for the pitch. Frames in one tab share sessionStorage, and the store listens to its `storage` event, so what one screen does shows in the others. A line at the top says what just arrived, and the screen it reached is lit. The parent's frame is loaded once: a message to the other parent changes `?as=` in it with `history.replaceState`, which `useSearchParams` follows. While the lantern flies on the child's screen (`FLIGHT` in `Journey.tsx`, read through `window.wasatFlight`) the same small envelope crosses from the child's frame to the parent's, alike for Mum and Dad, and the line, the lit frame and the new row in the list wait for it to land. Only what is shown waits, never the data. With reduced or paused motion, or without 3D, nothing waits and there is no envelope. The counsellor's alert never waits and never has one. Checked by `tests/e2e/live.mjs`.

## Language
Every Arabic word is Saudi dialect, never Levantine or Egyptian: كلّم (not احكي), الحين, وش, ليه, خلّنا, للحين, مثل. Short and plain enough for a child of seven.

## Engineering rules
- Next.js App Router, TypeScript strict, Tailwind v4 + `app/globals.css`. No new dependencies.
- Data only through `lib/store/store.ts` hooks and `api`. Children, parents and counsellor components never import another role's hook. Do not edit `lib/domain/*`, `lib/store/*`, `components/scene/bus.ts` or `components/ui/*` without saying so in your report.
- Screens talk to 3D only through `scene.direct()`. `clock` says whose evening it is (`child`, `parents`, `mum`, `dad`); the hour `tod` is worked out from it and cannot be set. `scene.newEvening(clock)` starts it over. `lanternAt` gives the lantern's place on screen (middle, open rim, lid, width) to the letter.
- What must be known before the first paint of `/child` (hidden, or not on the first screen) is set by the small script in `app/layout.tsx`.
- Checks: `tests/e2e/journey.mjs` (both sizes), `tests/e2e/axe.mjs` (also measures words lying on the picture), `tests/speed.mjs` (load, and slow frames in the film).
- The app must be fully usable when WebGL is missing: the CSS fallback is a still picture.
- Dates: `Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", …)`; compute on the client only (no hydration mismatch).
- Async: double presses do nothing extra; every action has pending, success and error; focus moves to the new heading on each step (`tabIndex={-1}`), and results are announced in a polite live region.
- Native `<dialog>` for modals. Browser Back moves one step back in the child journey, not out of the app.
- Demo controls live only in `components/ui/DemoPanel.tsx`, visually separate and labelled «أدوات العرض».
