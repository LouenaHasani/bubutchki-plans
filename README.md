# Bubutchki's Day Planner

A quiz that plans a whole day. Each answer adds points to tags, every option scores those points, and the best brunch, afternoon and evening become the itinerary, with the answers behind each pick. Bubutchki watches from under a string of Christmas lights that lights up one bulb per answer.

It works in any browser and can be added to the home screen like an app. Results are saved on the phone that took the quiz, and the "Send my day to Loi" button shares them.

- The quiz for Sunday, 20 December: `https://louenahasani.github.io/bubutchki-plans/`
- Saved results on this phone: add `#results` to the address

## Adding things

Everything you see is in `plans.js`.

- **A new place or activity:** add it to `PLACES`. Give it an `id`, its `slots` (brunch, afternoon, evening), the usual time for each slot, text and `tags`. Add `open` if it isn't always open: a season (`dates`), weekdays (`days`) and `hours`. The quiz then only offers it on days and at times when it's open, for every plan. Set `stay` (minutes spent there) so stops never overlap, and `kind` so two of the same thing, like two markets, never land in one day.
- **Two places that go well together:** add a line to `PAIRS`.
- **A new question:** copy a question block in the plan. Each answer adds points to the tags you list.
- **A new day:** copy the whole plan, give it a new `id` and `date`, and open the app with `#` and that id at the end of the address. Use `bookings` for tables you've reserved and `skip` to leave places out.

Seasonal dates (Tollwood, the Christmas markets) move a little every year, so check them before planning a new season.

After any change, edit `VERSION` in `sw.js` so phones load the new version.

Sound and vibration are in `feel.js`. The bell in the top corner turns both off, and tapping Bubutchki makes her purr. Android phones vibrate; on iPhones it's a light tap, and only in Safari.

Plain HTML, CSS and JavaScript, no build step. Fonts: Atkinson Hyperlegible and Fredoka (SIL Open Font License, see `fonts/`).
