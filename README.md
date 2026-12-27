# Bubutchki's Day Planner

A quiz that plans a whole day. Each answer adds points to tags, every option scores those points, and the best brunch, afternoon and evening become the itinerary, with the answers behind each pick. In Aosta it reads the weather forecast too, so nobody gets sent sledding in the rain. Bubutchki sits on a red cushion under a glowing string of Christmas lights, and now and then he kneads it. Each answer makes a bulb flash, and one loose bulb flickers now and then (a different one each time the app opens).

It works in any browser and can be added to the home screen like an app. Plans are saved on the phone that made them, and "Share this day" sends one to whoever you like.

- The app: `https://louenahasani.github.io/bubutchki-plans/`. It opens on today's plan if there is one, otherwise on the calendar.
- The calendar: add `#where` to the address, or tap "Pick another day" above the quiz or the day
- One day directly: `#munich-2027-01-15` or `#aosta-2026-12-26` at the end of the address
- The other pages are in the menu at the top right: the translator (`#translate`), your trip (`#trip`), how it works (`#help`), getting the app (`#install`) and the saved answers (`#results`)

## The menu and the tabs

The round button at the top right opens a side bar with every page, the switch for sound and vibration, and the language. The button below it goes straight to the translator. A planned day has three tabs: **Your day**, with only the day itself, **Adjust**, with everything that changes it (how you get around, food, things to do, the search, a change of plans, the quiz again), and **How it works**, with all explanations. The explanations are in `help.js`, so the other pages don't have to explain anything.

## Languages

The app speaks English, German, Italian and French. It starts in the language of the phone, and in the menu you can pick another one. Whoever used it before it had languages keeps English until they pick.

- **How it works:** every text is written in English, in `plans.js`, `live.js`, `app.js` and the other files. `lang/de.js`, `lang/it.js` and `lang/fr.js` hold the same texts in the other languages, as `"the English text": "the same in German"`. `lang.js` puts them in when they show.
- **After changing or adding a text:** give it its line in all three files. `node tools/check.js` lists what's missing, what's left over, and where something in curly brackets like `{name}` got lost.
- **What's on in the museums** (`live.js`) changes every week. A new line there shows in English until it's translated, and the check only mentions it. Whoever updates `live.js` should add the three translations too. The titles of exhibitions stay the way the museum writes them.
- **Another language:** add it to `ALL` in `lang.js`, write `lang/xx.js`, and put the file into `FILES` in `sw.js`. The translator needs `translate/words-xx.js` and a model from English for it (see `translate/README.md`).
- German says du, Italian tu and French vous. The challenges are for everybody together, so they say ihr and voi.

## With a screen reader

Every page starts at its title, and the title says which page it is. A planned day is a list with a heading for each stop, and the heading says when it is and what changed. Buttons that look the same on every card say which stop they belong to, and whatever changes without a new page is announced (`tell` in `app.js`). Everything works with the keyboard, everything you can tap is at least 44 pixels high, and nothing moves for people who turned off motion.

Text is a normal size, 16 pixels on a phone, and doesn't follow the text size set on the phone: that made the planner too big to use. "Larger text" in the menu makes body text a quarter bigger and headings a little bigger, and the phone remembers it (`--fs` and `--hs` in `styles.css`). On a phone the time of each stop sits above its card, so the card has the whole width. Pinch zoom still works for anyone who needs more, but a double tap doesn't zoom (`touch-action: manipulation`), and the search box and the language list never go under 16 pixels, so an iPhone doesn't zoom into them. To check it after a change, turn on VoiceOver on an iPhone (triple click on the side button, if it's set up) and go through a day.

## Your trip

Before anything else the app asks a few questions, once: how many people, the youngest, the money, a car, how much walking, and a cat. They are in `TRIP` in `plans.js`, and later under "About your trip" in the menu. The planner leaves out what doesn't suit the answers (`suits` in `planner.js`):

- **On a budget**, places with `cost: 3` stay out, good value counts more, and the question about the budget of the day isn't asked.
- **With children**, places with an `age` above the youngest stay out, like the hot pools (14) or the bars. Sleds, castles and games count more.
- **Alone**, places with `two: true` stay out, like the escape rooms, and so does the challenge bag. From five people on, places with `small: true` stay out.
- **Without a car**, a place out of town in Aosta only comes up with a line about the bus (`bus`), there's no car to pick, and nobody asks how far they want to drive.
- **Less walking** makes every walk shorter: half an hour, or as little as possible.
- **Without a cat**, the walk with the cat stays out (`cat: true`).

Days that are planned already stay as they are.

## Planning a day

Pick the city (Munich or Aosta) and the day: Today, Tomorrow, or any day in the month. The quiz for that city comes up, and the day is planned from the answers and from what is open on that date. A day that's already planned opens its plan, and "Start over" under Adjust plans it again. Every date has one plan: a date already planned in the other city asks first, and either opens that plan or plans the date in this city instead. A place already planned for another day in the same city counts less, so the days don't repeat each other. Under the calendar is the list of days coming up, with their stops.

## The time you take the quiz

On the day itself the time counts, in both cities. The page before the questions says it ("It's 13:10, so this plans the day from about 13:30 on.").

- **The questions** are only about what's still ahead. In the evening nobody gets asked about the sky, driving or brunch, and some questions change their words: "It gets dark at five. Then what?" becomes "It's dark outside. Now what?". A question that has only one answer left isn't asked.
- **The day** starts 20 minutes from now at the earliest, and later if it starts with a drive. Places that are closed over midday only come up before or after.
- **Around noon** the day starts with lunch: at home if there's food for it, or out, with a question about what sounds good. In Aosta that's from 11:45, in Munich from 12:00. A trip that comes with lunch, like the Skyway, does without. On any other day lunch out isn't a stop of its own.
- **"We've already had breakfast"** and "We've already eaten" are answers from a certain time on, and then that meal isn't planned any more.
- **Late in the evening** dinner has to start by nine, but a film or a cocktail can still come up. When nothing new starts any more, the app says so and offers tomorrow.

In `plans.js`: `until` and `start` on a slot, `from` and `until` on a question or an answer, `late` for other words, `ate` for a meal they've had, `last` for a place that may start later than its part of the day, `break` in `open` for closed over midday, and `fed` for a trip with lunch. `forLunch` makes the lunch version of a restaurant. `node tools/check.js` plans both cities at every time of the day.

## Things that didn't happen

From the day itself on, every stop has a "We didn't do this" button. A stop marked like that gets a dashed outline and "Didn't happen", and it no longer counts as done, so it can come up again when another day is planned. "We did do it after all" takes the mark back. The marks are kept per day (`skipped` in the app's saved data), show in the shared text and in the list under the calendar, and "Start over" clears them. Days that are already planned keep their stops; a new day, Start over or a change of plans can use the freed places.

## Food where you're staying

"Got food at the flat?" (in Munich "at home") comes before the first question, and on a planned day it's under Adjust. Tap the meals there's food for: breakfast, lunch and dinner in Aosta, brunch and dinner in Munich, where lunch comes in when the day starts around noon. It starts empty for every day, so the app never assumes anything, and it's kept per day (`food` in the app's saved data). On the day itself only the meals still ahead are there.

- **What it does:** cafés and restaurants stay out of a meal there's food for, and it's planned at home instead. Cake in the afternoon and drinks after dinner still come up.
- **The quiz** leaves out the questions and answers about eating out for that meal. With food for dinner it asks how dinner at the flat should be: cooking together, a film on the sofa, or candles.
- **Lunch at the flat** is a stop of its own, on days that leave room for it: after the day out, or before it when the day starts late. On a day away over lunch, that stop's card says to pack it and take it along.
- **An evening out** (the hot pools, the gondola to Pila, cocktails in Munich) can still come up if the answers ask for it. Its card then says to eat back at the flat afterwards, and after that nobody goes out again.
- **Breakfast without food there** has both ways on its card: at the flat, with the supermarket to get it from and when it's open (that morning, or the day before), or out at a café. Whichever isn't the plan has a button. "We'll eat in" puts the shopping into the day too.
- **On a planned day** only that meal changes, everything else stays if it can, and "Undo this change" takes it back. What changed is said right under the choice.
- **The search** still finds restaurants: whoever looks for pizza gets pizza.

In `plans.js` a slot says which meal falls into it (`meal`), a café or restaurant has `eats: true`, and a meal that needs the food has `kitchen: true`. A question or an answer with `eatOut: "dinner"` goes when there's food for dinner, one with `food: "dinner"` only comes then, and `alt` gives a text other words. A new café or restaurant needs `eats: true`, or it would still come up.

## Evenings

Whoever goes back to where they're staying in the afternoon or the evening stays there: a plan never goes home and then out again. That holds for the quiz, for a change of plans, for food at the flat and for the search (`settles` in `planner.js`). Two exceptions: on New Year's Eve you can go out again for midnight (`again: true` on that slot), and in a change of plans a stop you want to keep stays.

## Things to do on the way

"Anything you need to get done?" comes before the first question and is under Adjust later: a supermarket, a pharmacy, cash, changing money. `errands.js` finds the closest one that's open when you pass by and puts it into the day as a small stop, with the way there, how long it's open, and "Another one" for the next closest. The shopping comes as late as possible, so nobody carries it around. If nothing fits, the day says why, and where to look instead. A word like pharmacy or Supermarkt in the search does the same. Nothing of this needs an AI or the internet.

The places are in `needs.js`, with their opening hours, also on holidays. For Aosta they were checked on 26 December 2026. Near a stop in Munich without a place from the list, the link opens the closest one in Google Maps. To add one, copy a line there; the rules for `open` are at the top of the file. `ll` on the places in `plans.js` says where each stop is.

## Walks

Walks stay short, on every day and in every city: never more than an hour and a half on foot in one go, and usually an hour at most. That counts the walk itself together with the way to it and from it. The limits are `WALKS` in `plans.js`, and `node tools/check.js` stops anything that would break them.

- **A walk** says how long it takes on foot: `onFoot` on a place, `mins` on a loop. An hour is the most. The loops in Munich take 40 to 60 minutes, the old town of Aosta 40, the Ru Souverou with the cat 40.
- **Something longer** needs a break in the middle: `pause` splits it into two halves with a café in between, and each half counts on its own. The detective trail in Munich takes 2 to 2.5 hours, so it's an hour and a quarter at most, then 45 minutes at the Café Brandhorst, then the rest. Its makers say you can pause it whenever you like. The card shows when each half starts and where the break is. `cafes` lists the cafés in order, and the first one that's open for the whole break is taken: on Mondays, when the museum is closed, that's the Katzentempel. If none is open, the trail doesn't come up that day.
- **Without a break** a place with more than an hour and a half on foot never comes up.
- **In "Walking"** the way between two stops is 45 minutes at most. In Munich a longer one is by public transport, worked out from where the places are (`ll`). In Aosta the car comes along for the whole outing when a stop is out of town, or when the way from the flat and a walk would add up to more than an hour.
- **A new walk** needs `onFoot`, and a new place in Munich needs `ll`.

## Adding things

Everything you see is in `plans.js`.

- **A new place or activity:** add it to `PLACES`. Give it an `id`, its `slots` (brunch, lunch, afternoon, evening), the usual time for each slot, text and `tags`. Add `open` if it isn't always open: a season (`dates`), weekdays (`days`) and `hours`. The quiz then only offers it on days and at times when it's open, for every plan. Set `stay` (minutes spent there) so stops never overlap, and `kind` so two of the same thing, like two markets or two ice rinks, never land in one day. A place that is both can have a list, like `["market", "ice"]`.
- **Places with fixed sessions** (like the Eiszauber's time blocks): give the slot a list of start times, e.g. `["13:30", "16:30"]`. The day uses the first one that fits.
- **Special opening hours:** a date as a key in `hours` (`"12-24"`) gives that day its own hours, and `periods` gives other days and hours for part of the season, like school holidays.
- **A place that means something else at night:** `slotTags` gives it other tags in one slot, so evening skating only comes up when the answers want lights and noise.
- **A café or restaurant:** add `eats: true`, so it stays out of a meal there's food for at home. See "Food where you're staying" above.
- **A place that needs the right weather:** give it `weather`, like `{at: "courmayeur", cold: 3, snow: 10, what: "sledding"}`. See "The weather" below.
- **An answer about one place:** give it `needs: "ao-flassin"`, and it's only offered on days when that place can come up.
- **Two places that go well together:** add a line to `PAIRS`.
- **A line that only holds part of the year:** write the fact as `{t: "...", dates: [["11-16", "12-22"]]}` and the card only shows it on days inside those dates, like the Christmas market in the Residenz courtyard. `weather` works on a fact too, like the line about slippery paving when it freezes.
- **A new question:** copy a question block in the city's `questions` (Munich's are in `CITIES` in plans.js). Each answer adds points to the tags you list. Give a question or an answer `dates` to show it only part of the year, like the Christmas question.
- **A new answer:** add it at the end of its question, so answers saved before still line up. `last: true` keeps an answer like "Let's not end up in a museum" at the bottom of the list on screen.
- **A place only for a change of plans:** give it `swapOnly: true`, or a list of slots like `swapOnly: ["afternoon"]`. The quiz never picks it there, but it can be swapped in later. "A film at home" works like this: the quiz can pick it for the evening, and in a change of plans, tap "Let's go home and watch a film." to swap it in for the afternoon or the evening.
- **The films:** `FILMS` at the end of plans.js lists the films "A film at home" can suggest. On the day, tap "Help me pick the film" on its card, answers four questions (`FILM_QUIZ`), and Bubutchki suggests the best fit, with "Show me another" for the next ones. Take films out once you've seen them, and add new ones with a line on what they are, how long they run and a few tags. To fix one film for a day instead, add `film: {title: "...", year: 2011, what: "..."}` to the plan.
- **A table you've booked:** add it to the city's `bookings` under its date, like `"2027-01-15": {pussers: {slot: "evening", at: "20:15", note: "Table booked for 20:15"}}`. That day the place comes at that time with the note.
- **A line for some days:** the city's `days` (both cities have some, for Mondays and holidays) takes a weekday (`mon`), a date in any year (`12-24`) or one date, with `about` (a line in the quiz intro), `note` (a line on top of the day), `from` (nothing starts earlier) and `skip` (places left out).
- **A latest start:** `until` on a slot is the latest it can begin. See "The time you take the quiz" above.

Seasonal dates (Tollwood, the Christmas markets, the ice rinks) move a little every year, so check them before planning a new season.

## Aosta, 24 December to 1 January

Aosta can be planned for the days you're there, from Christmas Eve to New Year's Day (`dates` in `CITIES.aosta`). The calendar starts on Aosta while you're there.

- **The places** are in `AOSTA` at the end of `plans.js`, with their own `AOSTA_PAIRS`. They work like `PLACES`, with three more fields: `drive` (minutes by car from Aosta, 0 in town) and `side` (west up the valley, east down it, south up a side valley, north towards the Great St Bernard), so the planner knows Courmayeur and Bard are an hour and a half apart; and `once` or `again` for how much a place counts on a second day.
- **The holidays** are in `days`: a line for Christmas Eve, Christmas Day, Santo Stefano, Mondays (castles closed), New Year's Eve (with a Midnight stop and a question about it) and New Year's Day (nothing before 11:30), and a note on top of the day where restaurants need booking.
- **The days don't repeat each other.** A trip already planned for another day (`once: true`, like the Skyway or a castle) only comes back if the answers really want it. A restaurant counts a little less. The market, a wander and a film at the flat (`again: true`) can come up every day.
- **A day has five stops:** breakfast, the day out, the afternoon, the evening, and after dinner (on New Year's Eve, midnight instead). With food for lunch at the flat there can be a sixth. Started around noon, it has lunch instead of breakfast: Praetoria, Nando, Bataclan, Ad Forum or Quot. Breakfast can be at the flat, a slow morning until lunch, a pastry bar (Mafrica, Bovio), a café (de l'Arc, Portofino, du Théâtre) or a long late breakfast at Quot, which is the closest Aosta gets to brunch. The day out can also be a long lunch in town at Trattoria Praetoria. After dinner is a cocktail at 101bar, gin at Il Baretto, a last drink at Ad Forum, or bed. A café at breakfast means no second café in the afternoon. Caffè Nazionale is only for the afternoon, for coffee and cake: it's known for its handmade sweets, not a bakery and not a breakfast place.
- **Food and drink:** dinners with good vegetarian food (Cibo, all vegetarian; Sapori di Casa with its vegan menu of valley dishes; Ad Forum with marked vegan dishes, in the Roman forum), the cheese tasting at ErbaVoglio's Antica Latteria, and wine at Cabernet Voltaire or the Grosjean winery.
- **Sledding** comes in two versions, each with its own answer in its own question. "A long lunch in deep snow, at the foot of Mont Blanc" (Pick a picture for today) leads to Dolonne by Courmayeur, with the gondola up to lunch. "Sledding. Again, and again, and again." (Ten year old you gets one wish today) leads to Flassin near the Great St Bernard, the one for real sledding. Neither comes up without its answer, and both only on a cold day with snow. The small fun park at Pila is a line on the Stella di Pila card, on days cold enough for it.
- **The wishes:** the same last question also has the free carriage ride in Saint-Vincent and an evening up in Pila, because the gondola runs until 23:30 from 26 December to 5 January.
- **With the cat:** the walk along the Ru Souverou above Quart, about 40 minutes on a wide, almost flat farm track, with a turn whenever you like. It comes up when the answer is the cat on a lead.
- **The hot pools** at QC Terme come up as a day out, an afternoon or an evening.
- **The questions** are in `Q` in that section. On the day itself the first one asks what the sky is doing, because the Skyway and the gondola to Pila only make sense on a clear day. New questions go at the end of the list, which is why the wish comes last.
- **Getting around** is by car or on foot. A stop out of town stays "by car" with a Maps link for driving, even when they walk round town, and so do the ways before and after it.
- **The flat** (`home` in `CITIES.aosta`, and `home: true` on the stops there) is 2 km above the old town: about 25 minutes down on foot, 30 back up, 10 by car. The planner counts 25 minutes between the flat and town. The first stop in town says how far it is and where to park, since the old town is closed to traffic; a place with its own car park (`park`, like the gondola) says that instead. A stop at the flat after town says how far back it is, and so does the last stop of the day in town. The address itself is not in the files, because the site is public: Google Maps starts from the phone.
- **Holiday hours:** what was published in December 2026 is in. Where it wasn't yet (most restaurants on the 24th, 25th and 31st), the note on those days says to book ahead.

## The weather

Some things only make sense in the right weather, so the planner reads the forecast (`weather.js`), in Aosta and in Munich.

- **What a place needs** is in its `weather` in `plans.js`: `cold` (no warmer than this by day), `warm`, `snow` (cm on the ground and new), `clear` (for the views), `dry`, `rain` (no more than this, in mm) and `wind` (no stronger gusts, in km/h). `at` is the spot the forecast is for. The spots, with their height, are in the city's `spots`, because Pila at 1,800 m has different weather from the old town.
- **On a day it doesn't fit,** the place isn't offered, and neither is an answer that leads to it (`needs`). Above the day, and under the first question, "places left out because of the weather" folds out with the reason for each. The search says so too.
- **The two sledding places** need 3° or colder, at least 10 cm of snow and no real rain. The frozen waterfalls need 2° or colder, the Skyway and the Stella di Pila a clear sky and not too much wind, the walk with the cat a dry, mild day without strong wind.
- **In Munich** the markets, the ice rinks, the walk and the detective trail stay out when it rains too much for them or the wind is too strong. Sledding comes up at 4° or colder with at least 8 cm of snow, on two hills with an answer each: "Snow crunching, and a sled coming down a hill" (Pick the soundtrack for the day) leads to the Olympiaberg, and "Race each other down a hill in the snow" (After eating, you want to) to the Luitpoldhügel.
- **The question about the sky** is only asked on the day itself, and then what he sees outside beats the forecast. For a later day the forecast answers it.
- **If the forecast turns** after a day is planned, the stop stays and its card says what changed, with the signpost to swap it.
- **Without a forecast** nobody knows if it's cold enough, so anything that needs cold, snow or a clear sky stays out.
- **Where it comes from:** Open-Meteo.com, free and without a key. The app gets a fresh forecast when it opens, when it comes back to the front and right before it plans a day, at most every 45 minutes, and keeps the last one on the phone. The Claude version can't read other websites, so it uses the one saved in `forecast.js` and says from when it is. A spot that isn't in there yet has no forecast in the Claude version. `node tools/forecast.js` writes a new one. Their licence (CC BY 4.0) asks for the credit in the footer and above the day.

## Museums and what's on

The museums are in `plans.js` like every other place, with `kind: "museum"` so a day never has two. What changes through the year lives in `live.js`:

- **Closures**, like the Neue Pinakothek's renovation. A closed museum is never suggested.
- **Exhibitions**, each with a line on what it is, a tip, and tags (clever, mystery, design, art, oldmasters, conceptual, story, playful). While a museum has shows on, the planner picks the one that fits the answers best and adds its tags, so the same museum can be a great match one month and a poor one the next. The card says what's on and when it was checked.

`taste` in each city holds what you already know you like (in Munich: not old masters or very conceptual art, clever things yes). It counts like a small quiz answer, so the answers on the day always win.

To keep it current, ask Claude to check what's on for the day planner, or have a weekly scheduled Claude task do it. Either way it checks the museums' own websites, rewrites `live.js`, puts the new lines into `lang/`, runs `node tools/check.js`, and publishes to both branches and the Claude version. If a museum closes after a day was planned, the day keeps the stop and the card says to use the signpost.

## The cinnamon roll

Through the day the cinnamon roll next to Bubutchki gets eaten: from 8:00 bites appear in it, from the right, and crumbs gather around his cushion. By 22:00 about half is left; he never finishes it. It goes by the clock, so `?now=2026-12-20T17:00` shows the afternoon. The bites (`BITES`) and crumbs are drawn by `nibble()` in `app.js`.

## Looking for something

Under Adjust there's a search: "Looking for something?". Type a word, like sweet, cake, museum or walk, in any language of the app, and get up to five ideas that fit what's left of the day. A place goes into a gap between two stops if it can, so nothing else changes, and comes back off with "Take it off my day". A place from the quiz can also take the place of a stop that hasn't started yet; the rest of the day moves as little as it can, and "Undo this change" puts it back. `EXTRAS` in `plans.js` are short stops only the search offers (the cake places); with `near`, one that's close to the stop before it comes first. `SEARCH_WORDS` lists the words that find each tag. Escape rooms only come up at times that are still free.

## What does it say?

The button with the little text in a frame, below the menu, opens the translator (`#translate`), and so does the menu. Point the camera at a menu, a sign or a notice in Italian, French or German, and what it says in the language of the app stands in the picture, right where the original was, and follows it when the phone moves. "Hold the picture" stops it to read in peace, and a photo works as well. Below the picture is everything as text, dishes with their price and a word about what's in them. "Read it to me" says it aloud, and "Ask Claude about it" hands the photo to the Claude app.

It all happens on the phone (`translate.js` and the folder `translate`, which has its own README). The first time it downloads what it needs, about 37 MB for the first language and 24 MB for another one. In an app that isn't in English it's 24 MB more, because everything goes through English first, and English signs can be translated too. After that it works without internet, and pictures never leave the phone unless you send one on. An iPhone needs iOS 16.4 or newer.

Inside Claude there's no live camera, so there a photo goes to Claude, who puts it into the language of the app, and you can go on asking about it.

A restaurant in Aosta has a "Translate the menu" link on its card. For that, a city in `plans.js` says which language it speaks (`tongue`), which is also the one the translator offers first there.

## Getting the app

"Get the app" is in the menu and under the calendar until the Day Planner runs as an app. It opens `#install`, with the steps for iPhone (Safari's Share menu, Add to Home Screen) and Android (Chrome's own install button when Chrome offers it, otherwise its menu). The steps for the phone you're on come first. Inside Claude it can't be installed, so there the button opens the Day Planner's own page. The QR code goes straight to `#install`. On an iPhone the app keeps its own answers, apart from Safari's.

## Car, public transport or walking

Under Adjust there's a choice like in Google Maps: Car, Public transport or Walking. Car comes first, because they usually drive; without a car on the trip it isn't there. The day stays the same whichever you pick; each stop then gets a "Getting there" box with the line for that way of getting around and a link that opens the directions in Google Maps. The first stop's directions start from wherever the phone is. The choice is kept per day.

- In `plans.js`, `maps` on a place is the address Google Maps gets. Places at home have none, so they get no link.
- On a pair, `why` is the line for going by car, `transit` for public transport and `walk` for walking. A pair without a line for that way just shows the Maps link.
- A fact with `mode` only shows for that way of getting around, like the U-Bahn stop for Tollwood or where to park for the Krimi-Trail.
- The walk is a loop that starts and ends by the breakfast place, where the car is if they drove: `routes` in its entry has one route per breakfast place, the card shows the right one, and it only comes up after a stop it has a route for. `start` and `via` (at most three points, as many as Google Maps takes on a phone) open the loop in Google Maps on foot. A new breakfast place needs a route there too, or the walk won't follow it.

## Escape rooms and free times

The two escape rooms (`needsFree` in `plans.js`) sell out, so they only come up at start times that are still free. `slots.json` lists the free times per day, and the app fetches it fresh right before it plans a day. It only trusts a check from the last three hours: without one, the escape rooms simply don't come up. On a planned day an hourly scheduled Claude task can read the free times from EscapeGame's schedule page and rewrites `slots.json`. Once a day has an escape room in it, it stays even when the next check shows the time as taken (that's usually your own booking). The check only ran on 20 December 2026; for another day, ask Claude to set it up again for that date.

## Taking the quiz again on the day

On the day itself, "Take the quiz again" under Adjust plans only what's still ahead. Stops already started stay as they are, nothing new starts in the next 20 minutes, and "Go back to the day before" undoes it. If a booked stop or an escape room drops out, the app says to cancel the booking. Before the day, "Start over" plans the whole day again.

## Change of plans

Once a day is planned, a signpost button sits at the top next to the menu. Tap it, say how you feel now (the `MOODS` in `plans.js`) and tick what may change. The planner keeps what still fits and reworks the rest:

- On the day itself, stops that are over stay, and nothing new starts in the past. A day planned after noon has no breakfast, and a change doesn't add one.
- Booked stops stay unless you tick them. If one drops out, the app says to cancel the booking.
- New stops are marked, the reason says which mood led there, and "Undo this change" goes back.
- A day is kept as it was when the quiz was finished, so adding new places later never changes a day that's already planned.

To try it at another time, add `?now=2026-12-20T15:30` to the address.

After any change, run `node tools/check.js` and edit `VERSION` in `sw.js` so phones load the new version.

New questions go at the end of a plan, so answers saved before still line up. `pos: 5.5` on a question still asks it between the sixth and the seventh. A question with `slot` isn't asked any more on the day itself once that part of the day is over, like the one about the morning, and one with `until` not after that time. A plan can have up to 30 questions; the light string fits them all.

Sound and vibration are in `feel.js`. Bubutchki's purr is the same real cat recording as in Bubutchki's Kitchen (`purr.mp3`), with a made-up purr if the file can't load. A switch in the menu turns both off, and tapping Bubutchki makes him purr. Android phones vibrate; on iPhones it's a light tap, and only in Safari.

Plain HTML, CSS and JavaScript, no build step. Fonts: Atkinson Hyperlegible and Fredoka (SIL Open Font License, see `fonts/`).
