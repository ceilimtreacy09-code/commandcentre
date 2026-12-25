# Command Centre 2.0

A personal discipline dashboard where **the home is the interface**. Each part of the day is a room, shown as a photoreal isometric render. Tap an object in the room and the camera zooms in and opens that tool.

Owner: Ceilim (CJ). Call him "Sir". Be direct, keep explanations short, push back when something is a bad idea.

## Stack

- Plain HTML, CSS and JavaScript. **No framework, no build step.** Open `index.html` to run it.
- Deploys as a static site (Vercel or GitHub Pages).
- Data lives in `localStorage` under the key `cc.rooms.v1`. Export / Import buttons save and restore it as JSON. Nothing is sent anywhere.

## Files

```
index.html          public homepage (hero, residence map, a day in the house, pricing, about)
wellness.html       The Wellness Centre landing page (light default, own theme toggle)
paywall.html        membership / checkout page. Edit `window.CC_CHECKOUT` at the top: plan IDs and checkout links from Whop, prices, trial days
signout.html        signs the browser out (Supabase local sign-out), says records stay on this device; linked as "Sign out" in the app corner
signin.html         sign-in page on Supabase Auth (`window.CC_AUTH`): email + password, magic link, Google, forgot/reset password. `?next=page.html` returns there after sign-in, or use without an account
legal.html          terms of use + privacy policy (preview wording; update before checkout opens)
cookies.html        what's stored in the browser and why; no cookies of our own, no banner needed
app.html            the app shell, members only: js/access.js checks sign-in + memberships, then loads js/app.js with window.CC_ACCESS = command | wellness | combined
supabase/           migrations, config.toml and the whop-webhook Edge Function (already applied to the live project)
images/site/        photoreal renders for the website (exterior, residence cutaway, foyer, kitchen, gym, bedroom)
css/styles.css      all styles (design tokens at the top)
js/app.js           everything else: data, rooms, hotspots, views, events
images/rooms/       <room>.webp (1254×1254) and <room>-thumb.webp (240×240)
```

## How `js/app.js` is organised

- `TARGET` — daily targets (kcal, protein, water, sleep, savings goal).
- `ROOMS` — the six rooms in order: kitchen, gym, bedroom, office, trading, hallway.
- `SPOTS` — hotspots per room. `x` / `y` are **percentages of the image**, so they hold at any size.
- `HANDLED` — the rule for when each room is "handled" today. This drives the lights (dimmed vs full brightness), the room tag and the score in the top bar.
- `LIVE` — the one live number shown under each room in the dock.
- `V` — views. Every room id and every hotspot id has an entry with `html()` and an optional `wire()` that hooks up its events after render.
- `pill()` / `wirePill()` — the dot-pill slider. Every slider uses it.

### Adding a hotspot
1. Add `{ id, x, y, label }` to the room in `SPOTS`.
2. Add a view with the same `id` to `V`.

### Adding a room
1. Generate the image with the same style as the others (see `docs/room-image-brief.md`), save as `images/rooms/<id>.webp` plus a 240px `<id>-thumb.webp`.
2. Add it to `ROOMS`, `SPOTS`, `HANDLED`, `LIVE` and give it an overview view in `V`.

## Rooms and their objects

- **Kitchen (Nutrition):** Fridge (inventory with use-by dates, shopping list, frequent foods) · Counter (meal log with kcal/protein/carbs/fat, saved meals, editable targets) · Glass (water quick-add, slider, target) · Cookbook shelf (recipes with serving scaling, weekly meal-prep planner).
- **Gym (Performance):** Bench (workout builder: exercises, sets × reps × kg, rest timer, exercise library) · Dumbbell rack (PRs and progressive overload per lift) · Pull-up bar (sets, best) · Board (weekly plan with rest days, volume and consistency, benchmarks) · Shoes (runs, pace, records, weekly km) · Mat (measurements and trend; photos later).
- **Bedroom, Office, Trading room, Hallway:** first versions; next to be deepened.
- **Two centres, one switch** in the top bar: Command (the six rooms, dark) and Wellness (separate, light, no scores). `S.mode`. URL `#wellness` opens it.
- **05 Study (Journal)** replaced the trading room (Dec 2026): notebook = write today, clock = evening reflection, screens = look back/search. Data `S.journal`. Trading code is still in `V` but unused; pricing now has no Trader plan.
- **Wellness Centre (optional, free, behind explicit consent):** sections in the dock: Check-in, Energy, Nourish (food log, 10 easy comfort meals with recipes, week plan, adds ingredients to the fridge shopping list), Cycle, Care, Calm, Journal, Insights, Comfort.
- Previously described as room 07: body map (front/back; front view is mirrored), 9 symptom sliders, flare mode (hides scores, pauses streaks, shows comfort plan, move commitments to tomorrow), energy pacing (spoon-style units), cycle and menopause tracking, medication log, side effects, appointments, doctor questions, copyable 14-day report, breathing, relaxation timer, gentle movement, insights (correlations only), privacy (copy data, permanent delete, scores off). All data in `S.well`.
- Wellbeing rules: never diagnose, prescribe, suggest doses or medication changes, or claim to prevent or cure flares. Insights always say correlation, not cause. Never assume hormones cause a symptom. Rest is never shown as failure.
- Wellbeing stage: lounge photo before consent, body map after. Comfort settings: screen brightness (Normal/Softer/Softest) and reduce motion, stored in `S.well.soft` / `S.well.calm`. Medication has start/stop dates (treatment history); 'Due' shows once the time passes (browsers can't notify when closed).
- Homepage has a Wellbeing section (images/site/wellbeing-*.webp).
- A planned **Rest** day counts as handled for the gym. Never design anything that rewards training through pain or skipping recovery.

## Design rules — do not break these

- **Two colours only:** near-black `#171716` and warm stone `#ECE9E2`. All greys are one mixed into the other with `color-mix`. The room images bring the only other tones (oak, jute).
- **No accent colours, no gradients, no glow, no neon, no glassmorphism, no stacked shadows.** If it looks like an AI landing page, it's wrong.
- Dark mode is the default; light mode swaps the two colours.
- One typeface: **Geist**. Numbers use **Geist Mono** with tabular figures.
- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64, 96 px.
- Labels are small uppercase, letter-spaced, separated by ` · `.
- No emoji, no fake names, no sample data. Empty states are short and honest.
- Motion is calm: fades only. **Nothing moves on hover, nothing loops, no pulsing rings** (the founder found it shaky; it defeats the Wellness Centre). No camera zoom in the Wellness Centre. Always respect `prefers-reduced-motion`.
- Images are separate files. **Never embed images as base64.**

## Working agreements

- Keep it dependency-free unless there's a strong reason.
- Test every change at 1440px and 390px wide, in dark and light mode.
- Logins and payment live outside the app (signin.html, paywall.html, Whop). Don't add bank connections inside the app. External tools (Revolut, Stripe, TradingView) are plain links that open in a new tab.
- Keep the room images untouched; fix image problems by regenerating them, not with CSS filters.

## Known to-dos

- Kitchen image has warmer walls than the other five. Regenerate it to match the gym.
- Office laptop and trading monitors show small logos. Regenerate without them.
- Progress photos (needs IndexedDB, never localStorage).
- Mirror and treadmill objects need a regenerated gym image if wanted; currently Mat = progress, Shoes = running.
- Sign-in, payments and cancellation are handled by Whop (decided Dec 2026). Pricing (founder's mockup, Dec 2026; Command €5.99/mo or €57.50/yr from 20 Dec 2026; Trading Centre add-on for Command only, +€4.00/mo (Command + Trading = €9.99/mo, €95.90/yr), shown as coming soon until the trading room is built; all set in js/plans.js; Wellness Centre €4.99/mo or €47.90/yr from 20 Dec 2026): Combined €8.99/mo or €86.30/yr from 20 Dec 2026, kept cheap on purpose for people on tight budgets (yearly = 20% off). 7-day trial on monthly plans. Never change prices without the founder.
- Remaining pages from the full brief: product, journal, changelog, roadmap, help, contact, status, privacy, terms, cookies.

## Dec 2026 additions
- Wellness spaces (dock): Sanctuary (check-in, body map, flare), Recovery Suite (energy pacing), Movement Studio (gentle stretches + log), Wellness Kitchen (food log, 10 meals, week plan), Consultation Room (meds, appointments, questions, report), Garden Retreat (breathing, relaxation timer), plus Cycle, Journal, Insights, Comfort.
- First visit to the app shows a chooser: Command Centre or The Wellness Centre. `S.chosen`.
- Light/dark: Command uses `S.theme` (default dark), Wellness uses `S.wtheme` (default light). Toggle in the top bar works in both. Site pages have their own toggle.
- Export / Import live in a small bottom-right corner control, not the top bar.
- The wellness brief mentions the founder's mother. Don't put her or her health on any public page unless the founder says so.
- One-click "Simple view / Retreat view" button in the top bar and sidebar footer (W.simple). Sidebar grouped: Spaces, Your records, footer with Flare mode, Simple view, Settings. Sanctuary sliders grouped: Body, Energy and mind, Sleep and digestion.
- Wellness dashboard ("retreat" layout, default): left sidebar like the founder's mockup, Home = the Wellness hall image (images/site/wellness-hall.webp, cropped from the mockup so no fake UI remains) with six clickable arches, a Welcome card with today's status, and five quick tiles. Comfort → "Simple layout" switches back to the bottom dock. Phones always use the dock.
- Space images: Sanctuary body map; Recovery Suite = wellbeing-suite; Movement = spa; Kitchen = wellbeing-kitchen; Consultation = entry; Garden = wellbeing-garden.
- Light/dark is a sliding switch (sun/moon) in the app top bar and on both site pages.
- Wellness spaces have their own hotspots (`WSPOTS`): tap an object, the image zooms and the matching tool opens or starts (e.g. garden candle starts breathing, kitchen fridge opens the food log).
- The hall previews each space in the welcome card on hover and zooms into the arch on click.
- Customisation (Settings → Make it yours, `W.cust`): name in the welcome, which space to open on, which spaces show (hidden ones leave the sidebar, dock and hall), and up to five home shortcuts. Hidden spaces still appear in the hall picture because the arches are part of the image.
- Name: **The Wellness Centre** (not "Command Centre Wellness"). Logos in images/brand/: Command Centre (new logo, 25 Dec 2026): cc-lockup (full logo), cc-word (lettering only, site headers) and cc-peak (mountain, app bar and favicons), each an SVG in white with an -onlight black version. The gold CC files are retired. Wellness: wellness-centre-logo (bronze lotus on stone) and wc-icon / wc-mark.
- Paywall (Dec 2026): all "Start free trial / Get started" buttons go to paywall.html, not the old Whop storefront. With a Whop plan ID set, checkout embeds on the page (Whop loader); with only a checkout link, it opens that; with neither, the trial button opens app.html (never the old whop.site storefront). The app itself is not locked: real gating needs Whop sign-in plus a small server.
- Auth (Dec 2026): Supabase project "Command Centre" (ref zbkzdaiemtmusvbqzckd, eu-west-1), separate from Sassy's. Table public.profiles (id, full_name) with RLS, filled by a trigger on sign-up. Whop still handles payments. The app is not yet locked behind sign-in, and app data is still localStorage, not synced.
- Membership page (paywall.html) rebuilt from the founder's mockup: three plans (Command, Combined featured in ivory, Wellness), monthly/yearly toggle, assurance strip, comparison table, FAQ, checkout dialog with order summary. Six Whop plan IDs go in `CC_CHECKOUT.plans`. `?plan=command|combined|wellness&period=yearly` opens checkout directly. Features listed are only ones that exist (no device sync, no family sharing).
- Membership page now matches the founder's mockup exactly in look (gold #D9C39A hairlines and ticks, cream #F1E9DA, green #1F2D23 Combined button, Sign In + Get Started in the nav, card photos cropped from the mockup as images/site/plan-*.webp). This page is the one exception to the two-colour rule, by the founder's choice. Feature lines that the app can't do yet (device sync, family sharing, files) are swapped for real ones.
- Paywall on the app (Dec 2026): app.html is members only. Not signed in → signin.html?next=…; signed in without an active row in public.memberships → paywall.html?locked=1. Plan decides access: command or wellness members can't switch centres; combined can. Checkout asks people to create an account first and to use the same email at Whop. The check runs in the browser (data is local anyway); harden later.
- Whop → Supabase: Edge Function whop-webhook (verify_jwt off, checks Whop's signature with secret WHOP_WEBHOOK_SECRET, or ?token=) upserts memberships by email. Fill public.whop_plans with each Whop plan ID → plan. Unknown plans are NOT granted (since Dec 2026): the row is saved inactive with note 'needs plan: …' until the plan ID is added. Founder row (note = 'founder') is never changed by the webhook.

## Notes (Dec 2026)
- Saved records are per signed-in account: localStorage `cc.rooms.v1.user.<supabase uid>` (access.js sets `window.CC_UID`). The old browser-wide key `cc.rooms.v1` is never auto-attached; app.js offers Download / Move into this account / Hide.
- Records live in this browser only. They do not sync between devices and are not server storage.
- Office demo on index.html uses sessionStorage `cc.demo.office.v1` only. No sign-in, no network.
- Plan config lives in js/plans.js (shared by index.html and paywall.html). Checkout stays off until a planId or link is filled in; while off, prices show as a preview and no trial is offered.
- Plan rule in use: Command = rooms only, Wellness = Wellness only, Combined = both. Founder to confirm.
- Private access (signin.html): tap the Command Centre logo (top left) five times quickly; one tap still goes home to open a code popup. Supabase emails a one-time sign-in link each time (signInWithOtp, redirect to app.html). Templates cannot be edited without custom SMTP, so emails carry a link; the code box still works if templates later include {{ .Token }}. Site URL and redirect URLs point at the GitHub Pages site (set Dec 2026). Access still needs an active row in public.memberships.
- Tables public.secret_access and public.secret_access_attempts were dropped (Dec 2026, migration 20261223153000).
- legal.html / cookies.html (css/legal.css) added Dec 2026 and linked from every page footer. If anything new is stored in the browser or a new outside service is added, update cookies.html and the privacy section.
- Flare-up log (Dec 2026, branch wellness-flare-log): Sanctuary page leads with "Log a flare-up" / "Log energy" (W.flares, W.energyLog). Every field optional, time saved automatically and editable, approximate times (overnight/morning/afternoon/evening). Body map and a labelled list both pick areas. Missing entries are never read as zero pain, missed doses or good days. Old daily sliders stay as an optional check-in.
- GP summary: Care tab (or the log) → Preview GP summary → Day/Week/Month/Year, choose sections, Download PDF. PDF is built on the device by js/pdf.js (no dependency, nothing sent). The required disclaimer sits beside the tracker and on the summary/PDF.
- Sign-up confirmation by code (Dec 2026): after Create account, or a sign-in blocked by "email not confirmed", signin.html opens the code box (window.CC_CODE) and verifies with verifyOtp type 'signup'; "Send a new email" uses auth.resend. The private popup uses type 'email'. Emails go through Brevo SMTP (custom SMTP set in Supabase, Dec 2026). Confirm signup and Magic Link templates should include {{ .Token }}.
- Try every room (Dec 2026): homepage section #try, a horizontal scroll row (arrows, swipe, keyboard) of 7 rooms incl. the Wellness Centre. Each has a 2-minute trial dialog (js/tryrooms.js) with made-up entries in sessionStorage cc.demo.rooms.v1; when time's up it offers membership, another room or start again. The original Office demo button still works.
- tutorial.html: 9-step guide (try a room, account + code, centres, rooms, Wellness, records/backups, sign out, membership). The homepage offers it once per browser (localStorage cc.site.tourOffered). Nav has "Try a room" and "Tutorial".
- Billing periods (Dec 2026): weekly, monthly, yearly (save 20%), 2 years (save 30%), set in js/plans.js `periods` and per-plan prices. Weekly: Command €1.49, Wellness €1.29, Combined €2.29. 2 years: €99.90 / €83.90 / €149.90. Each period needs its own Whop plan ID.
- Wellness readability (Dec 2026, branch wellness-readability): WDESC gives each space a one-line job, shown in the sidebar, dock, a key under the hall image, Simple view and Settings. Stronger --muted/--faint and larger secondary text inside body.wellmode only. Simple view (W.simple) now has its own Home with big buttons and an "All rooms" list, and hides the room picture except the Sanctuary body map. Body map shows "Tap where you’re experiencing pain.", front/back note and the selected areas in words. Settings → "Your records and backups" explains browser-only storage, loss risks, Export/Restore, and keeping the file private. A short optional intro (wIntro, W.introSeen) shows once after turning Wellness on; "Show the introduction again" in Settings.
- Command Simple view (Dec 2026, branch command-simple): after sign-in the Command Centre opens on a "Get started." home (cSimpleHome) with seven big buttons (log food, water, workout, money, journal, habits, sleep) that jump straight to that room's tool, plus an "All rooms" list. On for everyone unless switched off (S.csimple === false). Toggle: "Full view / Simple view" in the top bar on desktop; on phones a button in the panel. The room picture is hidden on the Get started home (body.cnomap).
- Wellness dock tidied: Home + the six spaces show; Cycle, Journal, Insights and Comfort sit behind a "More" button (OPEN.wmore), which opens by itself when you're in one of them.
- Simple-view homes redesigned from the founder's two mockups (Dec 2026, branch simple-redesign). Command "Get started.": kicker, seven cards (icon | divider | title + line), progress bar, desk photo (images/site/simple-command.webp, cropped from his mockup), six room cards with thumbs. Wellness "Take your time.": six cards (sage icon tile, chevron): flare-up, energy, medication, Breathe (Wellness has no water tool, so it isn't faked), easy meals, GP summary; armchair photo (images/site/simple-wellness.webp); "The Wellness Centre Rooms" row of six, the other four as links; flare mode as a quiet link. Gold #C4A27A and sage #5F7A55 are his choice, used only on these two homes (body.shomeon). Dock and room picture are hidden on both homes to keep them calm.
- Dec 2026 (branch wellness-brand): top bar shows the centre you're in (WC logo + "The Wellness Centre" in Wellness, CC + "Command Centre" in Command; also tab title and favicon). On the Simple-view homes the top bar follows the mockups: logo | divider | name; Command has the Command/Wellness switch centred; Wellness has Home · My logs ▾ · Rooms ▾ · Resources ▾ · Command Centre ↗ (renderSnav, <details> menus); both have a "Full view" toggle switch and the sun/moon switch. Command cards grouped: Body (food, water, workout, sleep) and Mind & money (money, journal, habits). Wellness simple home: Cycle, Journal, Insights, Comfort and Retreat view are cards, not links; rooms row uses the mockup's icons. Wellness full-view home: the hall picture is replaced by six separate photo cards (.wrooms), one per space.
- Top bar tidy (Dec 2026, branch topbar-tidy): in Simple view both centres share one quiet nav, centred: Home · Logs ▾ · Rooms ▾ | the other centre ↗ (renderSnav, body.snavon). It stays while you're inside a tool, so Home is always one tap away. The Command/Wellness pill and the score are hidden in Simple view (the ↗ link switches centre). Phones keep the pill and light/dark only.
- Top navigation from the founder's reference (Dec 2026, branch nav-reference), in both centres and both views: brand left; Home · Logs ▾ · Rooms ▾ | Command|Wellness sliding segmented control centred (navParts/renderSnav); Simple|Full segmented (#nright, data-view) and two plain theme icons right. Active item in --nacc (gold #D6BC7E Command, sage #A9C8A0 Wellness). Below 1180px a compact menu (.mnav) holds Home, Logs, Rooms, both switches and Export/Import/Sign out; the floating corner is hidden on phones. Old layoutBtn, crumb, score and the old pill are hidden but kept for their code paths.
- Also: Easy meals opens the meals tab directly (data-wmeals). Phones hide the room label over the body map so it no longer covers the instructions. paywall.html shows one banner at a time, dismissible.
- Wellness extras (Dec 2026, branch wellness-extras, from the founder's list): Settings → Make it yours has a name field with a Save button (name shows in "Take your time, <name>." and the retreat welcome), Font (Geist, Easy read = Atkinson Hyperlegible, Serif = Lora, Rounded = Nunito; loaded from jsDelivr only when picked) and Background tints (Default, Sand, Sage, Blush, Lavender, Sky) via applyLook(), Wellness only (W.cust.font, W.cust.bg). New spaces: Pamper (PAMPER tips, "Add to my list", W.pamper) and Notepad (W.notes: title, text, autosave, Save, Done, delete with confirm, search over 3 notes). Every Wellness page and room has a Back button (WHIST history, wBack closes an open form first) and a gentle slide, off with reduced motion or Calm. Click-audit of every Wellness button: no errors, all respond.
- Your own background picture (Dec 2026, branch wellness-photo-bg): Settings → Background → "Your picture" opens a file picker; the image is shrunk to 1920px JPEG and kept in IndexedDB `cc.wellness` (store `files`, key `bg.<uid>`), never localStorage, never uploaded, not in Export. Picture strength Soft/Medium/Strong = page-colour wash 82/66/45% (html[data-wbg=photo][data-wbgs]). Change picture / Remove. Wellness only; top bar stays solid. cookies.html lists it. Tint selectors now skip data-wbg="" and "photo".
- Redesign for review (Dec 2026, branch redesign-review, based on wellness-photo-bg; NOT live): founder's three mockups. Serif display type Lora (app) / Instrument Serif (site), brass (--acc-fill #7C6846, --acc-ink) for Command and sage (#5C7856) for Wellness, used for active states and accents. Top bar: logo | name, Home · Logs · Rooms (underline for active, no carets, no arrows), Command|Wellness and Simple|Full segmented, plain sun/moon. Simple homes rebuilt as .home2 (cmd: Body / Mind & money cards with icon | divider, real progress, desk photo, All rooms strip; wel: six cards, flare link, armchair photo, room strip); records links moved into the page footer (.h2foot) on these homes. Settings grouped into expandable sections (Look and feel, Home and spaces, Records and backups, Privacy); Consultation Room grouped into Medication, Appointments and questions, GP summary (xsec(), state in OPEN.sg). Landing pages: hero with a real HTML dashboard preview and a room photo strip; nav decluttered; pricing shows "Billed every …" per period (prices unchanged). Fixes: menus close when Easy meals / a switch is picked; Back from a form opened on Home returns Home; handlers using $$('[data-soft]'), [data-wbg], [data-wbgs] also caught <html> (re-rendered the page on every click in Settings) — now button-only; horizontal overflow fixed on index (try-room cards), wellness (logo) and paywall (billing switch) at 390px.
- Drill test + fixes (Dec 2026, branch drill-fixes): text contrast raised to WCAG AA everywhere (app --muted 70% / --faint 63%, Wellness 78/68, site pages 72/64; accent fills brass #6E5B3C, sage #4A6444 so white text passes). Sign-in tabs have role="tab"; inputs typed; dialogs named (index trial "Try a room", paywall "Checkout", coTitle defaults "Your plan"); medication time input labelled; inline <style> blocks moved into <head> on index, wellness and paywall. axe-core: 0 serious/critical issues on every page; html-validate: clean. whop-webhook v3 deployed (unknown plans no longer default to Combined; typed). Leaked-password protection needs the Supabase Pro plan.
- Cookbook high-protein meals (Dec 2026, branch logo-fix): Kitchen → Cookbook opens on a "High protein" tab with 18 meals (6 breakfast, 6 lunch, 6 dinner; six marked "Popular online", our own versions of dishes trending in Instagram meal-prep posts, no creator recipes copied), high protein, low fat, carb-dense. MEALBOOK + NUT (per-100 g values) and macrosOf() work macros out from the ingredients, so the servings slider scales everything. "Log one serving" adds it to today's meal log; "Add to my recipes" copies it into S.recipes so the meal-prep planner can use it. Logo marks: cc-mark / cc-mark-onlight / wc-mark / wc-mark-ondark (cut-outs of the logo squares), picked by theme via MARK(); the Simple|Full switch sets the view directly (data-view) instead of toggling.
- Wellness additions (Dec 2026, branch wellness-more): sidebar regrouped (Rooms · Your records · For you; the description shows only under the room you're in; quiet flare row with a sage dot when on; Simple + Settings side by side). One-tap day check-in (Good day / So-so / Hard day, W.mood) on the Simple home, retreat welcome card and Sanctuary; counted in Insights, unlogged days never counted. Water space (W.water per day, W.waterGoal, undo, no failure wording). Bad day plan space (W.plan: helps, who, meals, kind), autosaves; turning on flare mode opens it if it has content. Flare-up form tags (FTAGS: weather, poor sleep, overdid it, stress) in Insights and the GP summary, always "what tends to come together, not causes". Appointments take an optional time and "Add to calendar" downloads an .ics with reminders (day before, plus 1 h before if timed). Journal voice notes: MediaRecorder, 5-minute cap, blobs in IndexedDB cc.wellness/files key voice.<uid>.<id>, not in Export, two-tap delete. Bigger text (W.big → html.bigtext, zoom 1.15 on #panel/#whome), in Settings and the Simple home footer. wellness.html has a plain FAQ (#faq) and a "Try it for two minutes" link.
- Command additions (Dec 2026, branch command-more): Cookbook → Meal prep has "Add this week’s ingredients to the shopping list" (sums the same item+unit, skips items already on the open list). Weekly report view `weekly` (Office button, Command Simple home button; last 7 days of training, food, water, sleep, money, journal, habits; only logged days counted; Copy as text). Progress photos on the Gym mat: shrunk to 1920px JPEG, IndexedDB cc.wellness/files key photo.<uid>.<id>, meta S.photos, first-vs-latest compare, two-tap delete, not in Export. Bedroom: bed/wake times (hours worked out), bedtime spread over 7 nights, own wind-down checklist (S.wind, S.windDone). Office: monthly budget (S.budget) with spent/left. Fix: the Wellness bad day plan used data-plan, which the global change handler also wrote into S.plan; now data-bplan.
- Tidy pass (Dec 2026, branch tidy-all): Wellness full-view home puts Welcome + check-in + shortcuts first and the six room cards after under a "Rooms" label (2 columns on phones; the thumbnail dock is hidden on the phone home since the cards are the menu). Check-in buttons never wrap and are compact in side panels. Command Simple home: "This week" is a card, so Mind & money is a 2×2 grid like Body; room names in the All rooms strip no longer cut off on phones. Homepage tour offer is a small corner card (d.show(), not a modal over the hero). Old name "Command Centre Wellness" removed from the GP note and PDF footer.
