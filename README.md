# Bubutchki's Day Planner

A quiz that plans a whole day. Each answer adds points to tags, every option scores those points, and the best brunch, afternoon and evening become the itinerary, with the answers behind each pick. Bubutchki watches from under a string of Christmas lights that lights up one bulb per answer.

It works in any browser and can be added to the home screen like an app. Results are saved on the phone that took the quiz, and the "Send my day to Loi" button shares them.

- The quiz for Sunday, 20 December: `https://louenahasani.github.io/bubutchki-plans/`
- Saved results on this phone: add `#results` to the address

## Adding things

Everything you see is in `plans.js`.

- **A new place or activity:** copy an option block, give it a new `id`, set its `slots` (brunch, afternoon, evening), times, text and `tags`.
- **A new question:** copy a question block. Each answer adds points to the tags you list.
- **A new day:** copy the whole plan, give it a new `id`, and open the app with `#` and that id at the end of the address.

After any change, edit `VERSION` in `sw.js` so phones load the new version.

Plain HTML, CSS and JavaScript, no build step. Fonts: Atkinson Hyperlegible and Fredoka (SIL Open Font License, see `fonts/`).
