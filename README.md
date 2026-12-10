# Bubutchki's Day Planner

A quiz that plans a whole day. Each answer adds points to tags, every option scores those points, and the best brunch, afternoon and evening become the itinerary, with the answers behind each pick. Bubutchki watches from under a string of Christmas lights that lights up one bulb per answer.

It works in any browser and can be added to the home screen like an app. Results are saved on the phone that took the quiz, and the "Send my day to Loi" button shares them.

- The quiz for Sunday, 20 December: `https://louenahasani.github.io/bubutchki-plans/`
- Saved results on this phone: add `#results` to the address

## Adding things

Everything you see is in `plans.js`.

- **A new place or activity:** add it to `PLACES`. Give it an `id`, its `slots` (brunch, afternoon, evening), the usual time for each slot, text and `tags`. Add `open` if it isn't always open: a season (`dates`), weekdays (`days`) and `hours`. The quiz then only offers it on days and at times when it's open, for every plan. Set `stay` (minutes spent there) so stops never overlap, and `kind` so two of the same thing, like two markets or two ice rinks, never land in one day.
- **Places with fixed sessions** (like the Eiszauber's time blocks): give the slot a list of start times, e.g. `["13:30", "16:30"]`. The day uses the first one that fits.
- **Special opening hours:** a date as a key in `hours` (`"12-24"`) gives that day its own hours, and `periods` gives other days and hours for part of the season, like school holidays.
- **A place that means something else at night:** `slotTags` gives it other tags in one slot, so evening skating only comes up when he wants lights and noise.
- **Two places that go well together:** add a line to `PAIRS`.
- **A new question:** copy a question block in the plan. Each answer adds points to the tags you list.
- **A new day:** copy the whole plan, give it a new `id` and `date`, and open the app with `#` and that id at the end of the address. Use `bookings` for tables you've reserved and `skip` to leave places out.

Seasonal dates (Tollwood, the Christmas markets, the ice rinks) move a little every year, so check them before planning a new season.

## Change of plans

Once his day is planned, a signpost button sits at the top next to the bell. He taps it, says how he feels now (the `MOODS` in `plans.js`) and ticks what may change. The planner keeps what still fits and reworks the rest:

- On the day itself, stops that are over stay, and nothing new starts in the past.
- Booked stops stay unless he ticks them. If one drops out, the app tells him to send Loi the new plan so she can cancel it.
- New stops are marked, the reason says which mood led there, and "Undo this change" goes back.
- His day is kept as it was when he finished the quiz, so adding new places later never changes a day he already has.

To try it at another time, add `?now=2026-12-20T15:30` to the address.

After any change, edit `VERSION` in `sw.js` so phones load the new version.

Sound and vibration are in `feel.js`. The bell in the top corner turns both off, and tapping Bubutchki makes her purr. Android phones vibrate; on iPhones it's a light tap, and only in Safari.

Plain HTML, CSS and JavaScript, no build step. Fonts: Atkinson Hyperlegible and Fredoka (SIL Open Font License, see `fonts/`).
