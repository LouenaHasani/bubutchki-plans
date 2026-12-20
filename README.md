# Bubutchki's Day Planner

A quiz that plans a whole day. Each answer adds points to tags, every option scores those points, and the best brunch, afternoon and evening become the itinerary, with the answers behind each pick. Bubutchki sits on a red cushion under a glowing string of Christmas lights, and now and then he kneads it. Each answer makes a bulb flash, and one loose bulb flickers now and then (a different one each time the app opens).

It works in any browser and can be added to the home screen like an app. Results are saved on the phone that took the quiz, and the "Send my day to Loi" button shares them.

- The quiz for Sunday, 20 December: `https://louenahasani.github.io/bubutchki-plans/`
- Every day there is a plan for, in Munich and in Aosta: add `#where` to the address, or tap "Pick another day" above the first question
- Saved results on this phone: add `#results` to the address

## Adding things

Everything you see is in `plans.js`.

- **A new place or activity:** add it to `PLACES`. Give it an `id`, its `slots` (brunch, afternoon, evening), the usual time for each slot, text and `tags`. Add `open` if it isn't always open: a season (`dates`), weekdays (`days`) and `hours`. The quiz then only offers it on days and at times when it's open, for every plan. Set `stay` (minutes spent there) so stops never overlap, and `kind` so two of the same thing, like two markets or two ice rinks, never land in one day. A place that is both can have a list, like `["market", "ice"]`.
- **Places with fixed sessions** (like the Eiszauber's time blocks): give the slot a list of start times, e.g. `["13:30", "16:30"]`. The day uses the first one that fits.
- **Special opening hours:** a date as a key in `hours` (`"12-24"`) gives that day its own hours, and `periods` gives other days and hours for part of the season, like school holidays.
- **A place that means something else at night:** `slotTags` gives it other tags in one slot, so evening skating only comes up when he wants lights and noise.
- **Two places that go well together:** add a line to `PAIRS`.
- **A line that only holds part of the year:** write the fact as `{t: "...", dates: [["11-16", "12-22"]]}` and the card only shows it on days inside those dates, like the Christmas market in the Residenz courtyard.
- **A new question:** copy a question block in the plan. Each answer adds points to the tags you list.
- **A new answer:** add it at the end of its question, so answers saved before still line up. `last: true` keeps an answer like "Let's not end up in a museum" at the bottom of the list on screen.
- **A place only for a change of plans:** give it `swapOnly: true`, or a list of slots like `swapOnly: ["afternoon"]`. The quiz never picks it there, but he can swap it in later. "A film at home" works like this: the quiz can pick it for the evening, and in a change of plans he taps "Let's go home and watch a film." to swap it in for the afternoon or the evening.
- **The films:** `FILMS` at the end of plans.js lists the films "A film at home" can suggest. On the day he taps "Help me pick the film" on its card, answers four questions (`FILM_QUIZ`), and Bubutchki suggests the best fit, with "Show me another" for the next ones. Take films out once you've seen them, and add new ones with a line on what they are, how long they run and a few tags. To fix one film for a day instead, add `film: {title: "...", year: 2011, what: "..."}` to the plan.
- **A new day:** copy the whole plan, give it a new `id` and `date`, and open the app with `#` and that id at the end of the address. Use `bookings` for tables you've reserved and `skip` to leave places out.

Seasonal dates (Tollwood, the Christmas markets, the ice rinks) move a little every year, so check them before planning a new season.

## Aosta, 24 December to 1 January

The holiday in Aosta has a day of its own for each date, from Christmas Eve to New Year's Day, next to Munich's Sunday. The app opens on today's day, or the one he picked last, or the next one coming up; "Pick another day" above the first question (or `#where`) lists them all by city, and shows which ones he has already planned.

- **The places** are in `AOSTA` at the end of `plans.js`, with their own `AOSTA_PAIRS`. They work like `PLACES`, with three more fields: `drive` (minutes by car from Aosta, 0 in town) and `side` (west up the valley, east down it, south up a side valley), so the planner knows Courmayeur and Bard are an hour and a half apart; and `once` or `again` for how much a place counts on a second day.
- **A day** is made with `day(...)` in that section: its date, a short line for the list of days, the title, the intro and anything special. `slots` (Christmas Eve has only an afternoon and an evening, New Year's Eve adds Midnight), `from` (nothing starts before 11:30 on New Year's Day), `skip`, `questions` and `note`, the line at the top of his day ("It's Christmas Eve, so restaurants close early...").
- **The days don't repeat each other.** A trip he already has on another day (`once: true`, like the Skyway or a castle) only comes back if his answers really want it. A restaurant counts a little less. The market, a wander and a film at the flat (`again: true`) can come up every day.
- **The questions** are shared, in `Q` in that section. The first one asks what the sky is doing, because the Skyway and the gondola to Pila only make sense on a clear day.
- **Getting around** is by car or on foot. A stop out of town stays "by car" with a Maps link for driving, even when they walk round town.
- **Holiday hours:** what was published in December 2026 is in. Where it wasn't yet (most restaurants on the 24th, 25th and 31st), the note on those days tells him to send the plan so Loi can check and book.

## Museums and what's on

The museums are in `plans.js` like every other place, with `kind: "museum"` so a day never has two. What changes through the year lives in `live.js`:

- **Closures**, like the Neue Pinakothek's renovation. A closed museum is never suggested.
- **Exhibitions**, each with a line on what it is, a tip for him, and tags (clever, mystery, design, art, oldmasters, conceptual, story, playful). While a museum has shows on, the planner picks the one that fits his answers best and adds its tags, so the same museum can be a great match one month and a poor one the next. The card says what's on and when it was checked.

`taste` in the plan holds what Loi knows about him (not into old masters or very conceptual art, loves clever things). It counts like a small quiz answer, so his own answers always win.

To keep it current, ask Claude to check what's on for the day planner, or have a weekly scheduled Claude task do it. Either way it checks the museums' own websites, rewrites `live.js`, runs `node tools/check.js`, and publishes to both branches and the Claude version. If a museum closes after his day was planned, his day keeps the stop and the card tells him to use the signpost.

## The cinnamon roll

Through the day the cinnamon roll next to Bubutchki gets eaten: from 8:00 bites appear in it, from the right, and crumbs gather around his cushion. By 22:00 about half is left; he never finishes it. It goes by the clock, so `?now=2026-12-20T17:00` shows the afternoon. The bites (`BITES`) and crumbs are drawn by `nibble()` in `app.js`.

## Looking for something

On his day there's a search: "Looking for something?". He types a word, like sweet, cake, museum or walk, in English or German, and gets up to five ideas that fit what's left of the day. A place goes into a gap between two stops if it can, so nothing else changes, and comes back off with "Take it off my day". A place from the quiz can also take the place of a stop that hasn't started yet; the rest of the day moves as little as it can, and "Undo this change" puts it back. `EXTRAS` in `plans.js` are short stops only the search offers (the cake places); with `near`, one that's close to the stop before it comes first. `SEARCH_WORDS` lists the words that find each tag. Escape rooms only come up at times that are still free.

## Getting the app

Under the title there's a "Get the app" button until the Day Planner runs as an app. It opens `#install`, with the steps for iPhone (Safari's Share menu, Add to Home Screen) and Android (Chrome's own install button when Chrome offers it, otherwise its menu). The phone he uses comes first. Inside Claude it can't be installed, so there the button opens the Day Planner's own page. The QR code goes straight to `#install`. On an iPhone the app keeps its own answers, apart from Safari's.

## Car, public transport or walking

Above the day there's a choice like in Google Maps: Car, Public transport or Walking. Car comes first, because they usually drive. The day stays the same whichever he picks; each stop then gets a "Getting there" box with the line for that way of getting around and a link that opens the directions in Google Maps. The first stop's directions start from wherever the phone is. The choice is kept per day.

- In `plans.js`, `maps` on a place is the address Google Maps gets. Places at home have none, so they get no link.
- On a pair, `why` is the line for going by car, `transit` for public transport and `walk` for walking. A pair without a line for that way just shows the Maps link.
- A fact with `mode` only shows for that way of getting around, like the U-Bahn stop for Tollwood or where to park for the Krimi-Trail.
- The walk is a loop that starts and ends by the breakfast place, where the car is if they drove: `routes` in its entry has one route per breakfast place, the card shows the right one, and it only comes up after a stop it has a route for. `start` and `via` (at most three points, as many as Google Maps takes on a phone) open the loop in Google Maps on foot. A new breakfast place needs a route there too, or the walk won't follow it.

## Escape rooms and free times

The two escape rooms (`needsFree` in `plans.js`) sell out, so they only come up at start times that are still free. `slots.json` lists the free times per day, and the app fetches it fresh right before it plans a day. It only trusts a check from the last three hours: without one, the escape rooms simply don't come up. On a planned day an hourly scheduled Claude task reads the free times from EscapeGame's schedule page and rewrites `slots.json`. Once his day has an escape room in it, it stays in his day even when the next check shows the time as taken (that's usually Loi's own booking).

## Taking the quiz again on the day

On the day itself, "Take the quiz again" plans only what's still ahead. Stops he has already started stay as they are, nothing new starts in the next 20 minutes, and "Go back to the day before" undoes it. If a booked stop, or an escape room Loi may have booked, drops out, the app tells him to let Loi know. Before the day, "Start over" plans the whole day again.

## Change of plans

Once his day is planned, a signpost button sits at the top next to the bell. He taps it, says how he feels now (the `MOODS` in `plans.js`) and ticks what may change. The planner keeps what still fits and reworks the rest:

- On the day itself, stops that are over stay, and nothing new starts in the past.
- Booked stops stay unless he ticks them. If one drops out, the app tells him to send Loi the new plan so she can cancel it.
- New stops are marked, the reason says which mood led there, and "Undo this change" goes back.
- His day is kept as it was when he finished the quiz, so adding new places later never changes a day he already has.

To try it at another time, add `?now=2026-12-20T15:30` to the address.

After any change, run `node tools/check.js` and edit `VERSION` in `sw.js` so phones load the new version.

New questions go at the end of a plan, so answers saved before still line up. A plan can have up to 30 questions; the light string fits them all.

Sound and vibration are in `feel.js`. Bubutchki's purr is the same real cat recording as in Bubutchki's Kitchen (`purr.mp3`), with a made-up purr if the file can't load. The bell in the top corner turns both off, and tapping Bubutchki makes him purr. Android phones vibrate; on iPhones it's a light tap, and only in Safari.

Plain HTML, CSS and JavaScript, no build step. Fonts: Atkinson Hyperlegible and Fredoka (SIL Open Font License, see `fonts/`).
