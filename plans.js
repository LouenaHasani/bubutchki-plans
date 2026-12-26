/* Bubutchki's Day Planner: all content lives in this file.

   PLACES is the library of everything the quiz can suggest. Every day (plan) uses it, so a place
   added once is available for every future day whenever it is open.
   - slots: when it can happen (brunch, lunch, afternoon, evening). at: the usual time for each slot.
     A list of times, e.g. ["13:30", "16:30"], means fixed sessions: the day uses the first one that fits.
   - tags: what it is good for. It scores the answer points times its own tag points.
     Use a negative number for things it is bad at. slotTags: other tags for one slot, e.g.
     {evening: {...}}, when a place means something else at that time of day.
   - open: when it is open. Leave out anything that doesn't apply.
       dates:    periods it runs at all, as "MM-DD" (every year) or "YYYY-MM-DD" (one year only)
       days:     weekdays it opens: mon tue wed thu fri sat sun
       alsoOn:   extra dates outside those weekdays.  closedOn: dates it is closed
       hours:    opening and closing time per weekday, "other" for the rest. A closing time after
                 midnight (e.g. "02:00") works. A place is only suggested if its time falls inside.
                 A date as the key ("12-24") gives that day its own hours.
       break:    ["12:30", "14:00"] for a place that's closed over midday: nobody starts there in between. It can
                 depend on the weekday, like the hours: {wed: [...], other: [...]}, with null for a day without one.
       periods:  other days and hours for part of the season, e.g. school holidays. Each has dates,
                 and its own days and hours. Without days it is open every day of that period.
   - facts: short lines on the card. A line that only holds for part of the year is written as
     {t: "the line", dates: [["11-16", "12-22"]]} and only shows on days inside those dates.
   - link: an extra link on the card, as {href, text}.
   - needsShow: true for a place that only makes sense while it has an exhibition (the Kunsthalle).
     Exhibitions and closures that change through the year live in live.js, which is checked every week.
   - stay: roughly how many minutes you spend there (120 if left out). The next stop has to start
     after that plus travel time, so a day never overlaps.
   - about: true means the time is flexible. It is shown as "about" and moves later if the stop
     before runs long. Without it, the time is fixed (a booking, a start time).
   - kind: places of the same kind never appear twice in one day (e.g. two markets). A place that is two things
     at once can have a list, e.g. kind: ["market", "ice"] keeps it apart from other markets and other rinks.
   - needs: only appears after another place the same day.
   - last: {evening: "22:30"} for a latest start of its own in that slot, other than the slot's until. Dinner has to
     start by nine, but a film can still wait.
   - fed: true for a trip that comes with lunch, because there's a restaurant up there.
   - same: the id of the same place under another name, like a restaurant for lunch that's also there for dinner. Nobody
     gets both in one day. forLunch, below the places, makes the ones for lunch.
   - swapOnly: true means it never comes up in the day the quiz picks, only in a change of plans.
     A list of slots, e.g. ["afternoon"], means that only in those slots.
   - film: true shows the film on the card, and a link to the film questions (FILMS, below).
   - maps: the address Google Maps gets for directions. Places at home have none.
   - A fact can be {t, mode: "car" | "transit" | "walk"} to show only for that way of getting around.
   - weather: {at: a spot, ...} for a place that needs the right weather. The forecast (weather.js) decides: on a
     day it doesn't fit, the place isn't offered, and neither is an answer that needs it. The spots are in CITIES.
       cold: 3       it may not get warmer than this during the day (sledding, frozen waterfalls)
       warm: 4       it has to get at least this warm
       snow: 10      at least this much snow in cm, on the ground and new
       clear: true   a clear sky, for the views
       dry: true     no rain and no snow.   rain: 2   no more rain than this, in mm
       wind: 100     no stronger gusts than this, in km/h
       what: "sledding"   how the reason names it, as in "too mild for sledding". A lift starts with "the", like
                     "the gondola", and then the reason for wind is that it may not run
     A fact can have weather too, and then only shows while it fits. There, frost: true means it freezes or snows.
   - notFor: {breakfast: "why not"} for a place that used to come up in that part of the day. On a day it's still planned
     there, the card says why it isn't right for it.
   - eats: true for a café or restaurant you go to for a meal (breakfast, lunch or dinner). When they have food for that
     meal where they're staying, the quiz leaves it out. In a slot without a meal, like cake in the afternoon, it stays.
   - kitchen: true for a meal at home that only comes up when they have food for it. home: true for anything at home.
   - alt: {food: "dinner", pitch: "..."}: another pitch when they have food for dinner.
   - A fact can be {t, eatOut: "dinner"} to show only without food for dinner, or {t, food: "dinner"} only with it.
   - For the trip, the quiz at the very beginning (TRIP below): cost: 3 for a place that costs a lot, left out on a budget.
     age: the youngest who may come or would like it. two: true if it takes at least two. small: true if it's too small for
     five or more. cat: true for something only people with a cat want. bus: the line on how to get there without a car, for
     a place out of town in Aosta; without it, the place only comes up for people with a car.
   - short: its name inside a sentence, as in "about 5 minutes on foot from the gondola", where its full name doesn't fit.
   - onFoot: how many minutes you walk there in one go, for a walk or anything you do on foot. See WALKS below: a walk is
     an hour at most, and a place with more than an hour and a half on foot never comes up. afoot: minutes on foot from
     the middle of Aosta, for a place in town that isn't in the old town.
   - pause: {after, mins, first, then, cafes} for something longer on foot that you can stop halfway, like the detective
     trail: it comes in two halves with a café in between. after: minutes until the break, mins: how long the break is,
     first and then: a line for each half. cafes: [{name, where, maps, t, open}], open like on a place. The first one
     that's open for the whole break is on the card, and when none is, the place doesn't come up. stay is everything
     together, and onFoot the longer half.
   - ll: [latitude, longitude], so the app knows how long the way between two stops takes on foot (Munich), and which
     pharmacy or supermarket is close (errands.js). Close enough is good enough: Google Maps gets the address. A city has one
     too, its middle.
   - routes: {id: {title, from, start, via, path, length, mins}} for a place that depends on the stop before it, like the
     walk. mins is how long the loop takes.
     start and via are what Google Maps gets to draw the loop.
     It only comes up after one of those stops, and the card shows that stop's route. Every route is a loop
     back to where it started, so by car it ends where they parked.
   - needsFree: {site, room, where} for a place with sessions that sell out, such as an escape room. It only comes
     up at start times that slots.json lists as free for that day, from a check in the last three hours. site is
     the page with the free times, room the name it uses there, where the address heading it sits under.

   PAIRS gives a small bonus when two places follow each other, with a line saying why.
   travel: minutes between them, if not the usual 30.

   CITIES holds the quiz for each city: Munich just below, Aosta at the end of the file. There are no set days:
   you pick a city and a date in the app's calendar, answer the city's questions, and the day is planned from
   the places that are open on that date. A city has:
   - places and pairs: its PLACES and PAIRS.   slots: the parts of a day, e.g. brunch, afternoon, evening. until on
     a slot is the latest it can start: planned at noon, the day has no breakfast any more, and at eight no cake.
   - the time they take the quiz counts on the day itself. start on the slot for lunch: from then until its until, the day
     starts with lunch, at home or out. late: true on it means it's only there then (Munich, where a day starts with
     brunch). A question or an answer with until isn't there any more when the day would start later than that, and one with
     from only once it does. noon: true on a question: only when the day starts with lunch. late: {from: "17:00", q: "..."}
     gives a question other words from then on. ate: "lunch" on an answer means they've already had that meal,
     and hadnt: "brunch" hides an answer once they've said so about that one.
   - questions. A question, an answer or a slot with dates only shows on days inside them (the Christmas
     question in winter); not: [...] hides it on those days instead.
   - taste: what you already know you like or don't, counted like a quiz answer before you start.
     needs: "id" (or a list) on an answer hides it on days when none of those places can come up, because of the
     weather, the season or the time. sky: a spot, on a question, lets the forecast answer it for a later day; its
     answers say which sky they mean (sky: "clear", "cloud", "snow" or "rain").
   - trip: {money: 1} on a question: it isn't asked when the trip (TRIP) already says so. A value can be a list.
   - after: "dinner" on a slot: once they have food for dinner, only something at home comes up in it. Whoever goes back to
     where they're staying in the afternoon or evening stays there (settles in planner.js); again: true on a slot is the
     exception, midnight on New Year's Eve.
   - where: how the cards call the place they're staying ("at the flat"). The food they have there is something they say
     themselves for each day; the app never assumes it. For that a slot has meal: the meal that falls into it. The slot
     with kitchen: true (lunch) only exists on days when they have food for it. A question or an answer with
     eatOut: "dinner" is left out when they have food for dinner, one with food: "dinner" only comes up then, and
     alt: {food: "lunch", t: "..."} gives an answer other words. pos: where a question comes in the quiz, if it isn't
     its place in the list. slot: on the day itself, a question isn't asked any more when that part of the day is over.
   - spots: where the forecast is needed, as {id: {name, lat, lon, m}}, m being the height in metres. show: the
     spots whose forecast is shown above the day.
   - bookings: tables you've reserved, by date: {"2027-01-15": {pussers: {slot: "evening", at: "20:15",
     note: "Table booked for 20:15"}}}. A booking fixes the time and shows the note.
   - days: lines and rules for some days, by weekday ("mon"), date in any year ("12-24") or one date
     ("2027-01-15"): about (a line at the top of the quiz), note (a line at the top of the day), from (nothing
     starts before this time) and skip (places left out that day).
   - dates: when the city can be planned at all (Aosta: only while you're there). Without it, any day.
   - travel: the usual minutes between two stops (30 if left out). modes: the ways of getting around it offers.
   New answers go at the end of their question, so answers saved before still line up. An answer with
   last: true is still shown at the bottom of the list (e.g. "Let's not end up in a museum").

   Dates and hours checked in December 2026. Seasonal dates move a little every year, so check them
   again before planning a new season. */

/* Walks stay short, on every day and in every city: at most an hour and a half on foot in one go, and usually less.
     most:  the most minutes on foot in one go. A place with more (onFoot) never comes up. Something longer needs a break
            in the middle (pause), and then each half counts on its own.
     usual: a walk itself takes this long at most, and so does the way to or from a stop together with the walk there.
     way:   the longest way between two stops on foot. In "Walking", a longer one is by public transport or by car. */
window.WALKS = {most: 90, usual: 60, way: 45};

// the Christmas season, for the questions and answers that only make sense then
var WINTER = [["11-15", "01-06"]];

/* TRIP is the quiz at the very beginning, asked once and then found under "About your trip" in the menu. It leaves out what
   doesn't suit the people who are going. Each question: id, q, and its answers with v (what the planner gets), t (the
   answer) and s (a few words for the line "Your trip: ..."; empty if there's nothing to say). when: only ask it with
   these answers to another question. What an answer does is in planner.js (suits, tripTags, walks):
     n:     how many people. Places marked two need at least two, places marked small are too small for five or more.
     kids:  the youngest. age on a place is the youngest who may come.
     money: 1 leaves out places marked cost: 3 and picks what's good value, 3 lets a treat count a little more.
     car:   without one, a place out of town only comes up if a bus goes there (bus: the line about it).
     walk:  1 and 2 make the walks shorter than WALKS.
     cat:   places marked cat: true are only for people with a cat. */
window.TRIP = [
  {id: "n", q: "How many of you are there?", a: [
    {v: 1, t: "Just me", s: "just you"}, {v: 2, t: "Two of us", s: "two of you"},
    {v: 4, t: "Three or four", s: "three or four of you"}, {v: 6, t: "Five or more", s: "five or more of you"}]},
  {id: "kids", q: "How old is the youngest?", when: {n: [2, 4, 6]}, a: [
    {v: "", t: "14 or older", s: ""}, {v: "big", t: "Between 6 and 13", s: "with a child"}, {v: "small", t: "Under 6", s: "with a small child"}]},
  {id: "money", q: "How's the money on this trip?", a: [
    {v: 1, t: "Tight. Keep it cheap.", s: "on a budget"}, {v: 2, t: "Normal, with a treat now and then", s: ""}, {v: 3, t: "Relaxed. It may cost something.", s: "with room for treats"}]},
  {id: "car", q: "Have you got a car with you?", a: [
    {v: true, t: "Yes", s: "with a car"}, {v: false, t: "No", s: "without a car"}]},
  {id: "walk", q: "How much walking is fine?", a: [
    {v: 3, t: "An hour, if there's something to see", s: ""}, {v: 2, t: "Half an hour or so", s: "short walks"}, {v: 1, t: "As little as possible", s: "as little walking as possible"}]},
  {id: "cat", q: "Is a cat coming along?", a: [
    {v: true, t: "Of course", s: "with a cat"}, {v: false, t: "Not this time", s: ""}]}
];

window.PLACES = [
  // Brunch
  {id: "keko", ll: [48.1264, 11.5850], eats: true, slots: ["brunch"], at: {brunch: "10:00"}, stay: 150, about: true, name: "Turkish brunch at Keko", where: "Mariahilfplatz, Au", maps: "Keko, Mariahilfplatz, München",
   pitch: "A family-run Turkish restaurant since 1989. On weekends the whole table fills with börek, meze, spreads and eggs made to order, and you can keep going back for more.",
   facts: ["All you can eat for €23.90 per person", "Brunch runs 10:00 to 14:00"],
   open: {days: ["sat", "sun"], hours: {other: ["10:00", "14:00"]}},
   tags: {hearty: 3, sharing: 3, value: 3, near: 3, lively: 1, adventurous: 1}},
  {id: "ya", cost: 3, ll: [48.1580, 11.5850], eats: true, slots: ["brunch"], at: {brunch: "11:30"}, stay: 150, name: "Dim sum brunch at Ya", where: "Leopoldstraße 42, Schwabing", maps: "Ya The Mandarin Room, Leopoldstraße 42, München",
   pitch: "A Cantonese dim sum brunch. Nobody queues at a buffet: the kitchen keeps sending small dishes to the table and everyone shares. Many dishes come in a meat and a vegetarian version.",
   facts: ["€49.90 per person, with a glass of Crémant, juice, tea and coffee", "Runs 11:30 to 14:30"],
   open: {days: ["sat", "sun"], hours: {other: ["11:30", "14:30"]}},
   tags: {adventurous: 3, sharing: 3, treat: 2, calm: 1, far: 1}},
  {id: "fraeulein", small: true, ll: [48.1347, 11.5787], eats: true, slots: ["brunch"], at: {brunch: "10:00"}, stay: 90, about: true, name: "Brunch at Café Fräulein", where: "Frauenstraße 11, by the Viktualienmarkt", maps: "Café Fräulein, Frauenstraße 11, München",
   pitch: "The little vintage café with the cinnamon buns. Everything is homemade, breakfast comes on tiered stands, and the buns come from their own bakery.",
   facts: ["Opens at 10:00", "Small, with only a few tables"],
   open: {hours: {other: ["10:00"]}},
   words: ["bakery", "cinnamon buns"],
   tags: {cozy: 3, sweet: 3, calm: 2, central: 3, value: 1, hearty: -1}},
  {id: "puck", ll: [48.1487, 11.5765], eats: true, slots: ["brunch"], at: {brunch: "10:00"}, stay: 90, about: true, name: "Breakfast at Café Puck", where: "Türkenstraße 33, Maxvorstadt", maps: "Café Puck, Türkenstraße 33, München",
   pitch: "A wood-panelled Maxvorstadt classic with a long breakfast menu: Weißwurst with Brezn, the Puck plate of three fried eggs, bacon, Julius Brantner sourdough and fried potatoes, eggs Benedict on weekends, and brioche French toast.",
   facts: ["Open from 9:00, breakfast served until 18:00", "Most breakfasts cost about €8 to €16"],
   open: {hours: {other: ["09:00", "18:00"]}},
   tags: {hearty: 3, classic: 3, cozy: 2, value: 2, central: 3, sweet: 1, calm: 1}},
  {id: "boulangerie", small: true, short: "the Münchner Boulangerie", ll: [48.1607, 11.5722], eats: true, slots: ["brunch"], at: {brunch: "09:30"}, stay: 75, about: true, name: "Breakfast at the Münchner Boulangerie", where: "Bauerstraße 1, Schwabing", maps: "Münchner Boulangerie, Bauerstraße 1, München",
   pitch: "A little Parisian bakery and café: croissants, pains au chocolat and tarts baked in house, with proper coffee. Breakfast the French way.",
   facts: ["Open Sundays 8:00 to 17:00", "It's small, so if every seat is taken, take the croissants along on a walk"],
   // the shop is open until 17:00 at weekends, but breakfast there only makes sense in the morning
   open: {hours: {sat: ["08:00", "12:30"], sun: ["08:00", "12:30"], other: ["07:00", "12:30"]}},
   words: ["bakery", "croissant", "pastry"],
   tags: {sweet: 3, cozy: 3, calm: 2, value: 1, classic: 1, far: 1, hearty: -2}},

  // At home, only on a day when they say they have food for it
  {id: "home-brunch", home: true, kitchen: true, slots: ["brunch"], at: {brunch: "10:00"}, stay: 90, about: true, kind: "kitchen",
   name: "Brunch at home", where: "Home",
   pitch: "Everything good from your own kitchen on the table at once, coffee the way you like it, and nobody waiting for your seats.",
   facts: ["Nothing to book"],
   tags: {cozy: 1, calm: 1, value: 1}},
  {id: "home-lunch", home: true, kitchen: true, slots: ["lunch"], at: {lunch: "12:30"}, stay: 60, about: true, kind: "lunch",
   name: "Lunch at home", where: "Home",
   pitch: "Whatever you've got in the kitchen, at your own table and in your own time. No menu, no bill, and nobody needs the table back.",
   facts: ["Nothing to book"],
   tags: {calm: 1, cozy: 1, value: 1}},
  {id: "home-dinner", home: true, kitchen: true, slots: ["evening"], at: {evening: "18:30"}, stay: 120, about: true, kind: "cooking",
   name: "Dinner at home", where: "Home",
   pitch: "Cook what you've got, put some music on and set the table properly. No booking, no queue, and you can stay in your socks.",
   facts: ["Nothing to book"],
   tags: {cook: 4, homebody: 2, cozy: 2, calm: 1, value: 2, hearty: 1}},
  // with or without food: whoever is back home in the afternoon stays there for the evening
  {id: "home-evening", home: true, slots: ["evening"], at: {evening: "18:30"}, last: {evening: "22:30"}, stay: 150, about: true, kind: "homely",
   name: "An evening in", where: "Home",
   pitch: "Order something in, light a candle and stay where it's warm. A board game, a record, the next chapter of Lupin, whatever you feel like.",
   alt: {food: "dinner", pitch: "Something simple from your own kitchen, a candle on the table, and then a board game, a record or the next chapter of Lupin."},
   facts: ["Nothing to book"],
   tags: {homebody: 3, cozy: 2, calm: 2, value: 1}},

  // Afternoon and evening
  {id: "tollwood", short: "Tollwood", ll: [48.1315, 11.5497], slots: ["afternoon"], at: {afternoon: "14:30"}, stay: 180, about: true, kind: "market", name: "Tollwood winter festival", where: "Theresienwiese", maps: "Tollwood Winterfestival, Theresienwiese, München",
   pitch: "Munich's alternative Christmas market: organic food from all over the world, art and free shows instead of the usual souvenir stalls.",
   facts: ["Free entry, open until 22:30", {t: "U4 or U5 to Theresienwiese", mode: "transit"}],
   // most of it is in tents
   weather: {at: "munich", rain: 10, wind: 75, what: "a festival in tents"},
   open: {dates: [["11-24", "12-23"]], hours: {sat: ["11:00", "22:30"], sun: ["11:00", "22:30"], other: ["14:00", "22:30"]}},
   tags: {lively: 3, alternative: 3, festive: 2, outdoors: 1, hearty: 1, value: 2}},
  {id: "tollwood-summer", short: "Tollwood", ll: [48.1690, 11.5490], slots: ["afternoon", "evening"], at: {afternoon: "15:00", evening: "18:00"}, stay: 180, about: true, kind: "market", name: "Tollwood summer festival", where: "Olympiapark Süd", maps: "Tollwood Sommerfestival, Olympiapark Süd, München",
   pitch: "Tollwood's summer edition in the Olympiapark: the market of ideas, organic food from all over the world, art and open-air concerts.",
   facts: ["Runs for about four weeks between mid-June and mid-July. Check this year's dates on tollwood.de", "The grounds are free, the big concerts need tickets"],
   weather: {at: "munich", rain: 6, wind: 65, what: "a festival in tents"},
   open: {dates: [["06-11", "07-19"]]},
   tags: {lively: 3, alternative: 3, outdoors: 3, music: 2, hearty: 1, value: 2}},
  {id: "tower", short: "the Chinese Tower", ll: [48.1525, 11.5920], slots: ["afternoon"], at: {afternoon: "14:30"}, stay: 120, about: true, kind: "market", name: "Christmas market at the Chinese Tower", where: "Englischer Garten", maps: "Chinesischer Turm, Englischer Garten, München",
   pitch: "A small Christmas market under old trees in the park, with live music played from the tower. Made for a slow winter walk.",
   facts: ["Free entry, open until 20:30"],
   weather: {at: "munich", rain: 3, wind: 60, what: "a market under old trees"},
   open: {dates: [["11-19", "12-23"]], days: ["wed", "thu", "fri", "sat", "sun"], alsoOn: ["12-21", "12-22"],
          hours: {sat: ["11:00", "20:30"], sun: ["11:00", "20:30"], other: ["11:30", "20:30"]}},
   tags: {festive: 3, outdoors: 3, calm: 1, value: 1, classic: 1}},
  {id: "utting", short: "the Alte Utting", ll: [48.1205, 11.5556], slots: ["afternoon", "evening"], at: {afternoon: "16:00", evening: "18:00"}, stay: 150, about: true, kind: "market", name: "Sternenflotte on the Alte Utting", where: "Lagerhausstraße 15, Sendling", maps: "Alte Utting, Lagerhausstraße 15, München",
   pitch: "An old lake steamer parked on a railway bridge. Its Christmas market is art projects instead of stalls, with fire pits, hot drinks, live music and ice stock lanes.",
   facts: ["Free entry, 16:00 to 22:00"],
   weather: {at: "munich", rain: 5},
   open: {dates: [["11-18", "12-23"]], days: ["wed", "thu", "fri", "sat", "sun"], alsoOn: ["12-21", "12-22"], hours: {other: ["16:00", "22:00"]}},
   tags: {alternative: 3, fire: 3, art: 2, games: 2, outdoors: 2, festive: 1, value: 2}},
  {id: "eiszauber", short: "the Eiszauber", ll: [48.1391, 11.5657], slots: ["afternoon", "evening"], at: {afternoon: ["13:30", "16:30"], evening: "19:30"}, stay: 120, kind: "ice", name: "Ice skating at the Eiszauber", where: "Karlsplatz (Stachus)", maps: "Münchner Eiszauber, Karlsplatz, München",
   pitch: "Skating in the middle of the city, under the Christmas lights at the Stachus. Music, huts with Glühwein and Bavarian food around the ice, and a wooden balcony where people watch from above. Lively and busy, the classic Munich Christmas skate.",
   facts: ["Tickets are per session: 13:30 to 16:00 (€10), 16:30 to 19:00 (€12) or 19:30 to 22:00 (€14)", "Sunday evenings are two for one: come as a pair and pay for one", "Skates €8 a pair plus a €50 deposit. Cards only"],
   weather: {at: "munich", rain: 3},
   open: {dates: [["11-13", "01-10"]], closedOn: ["2026-11-15", "2026-11-22"], hours: {other: ["10:30", "22:00"], "12-24": ["10:30", "16:00"], "12-31": ["10:30", "16:00"]}},
   tags: {active: 3, festive: 2, lively: 3, outdoors: 2, games: 1, treat: 1, calm: -2, homebody: -2},
   slotTags: {evening: {lively: 4, festive: 2, active: 1, treat: 1, calm: -2, homebody: -3, wine: -1, cocktails: -1}}},
  {id: "prinze", short: "the Prinzregentenstadion", ll: [48.1390, 11.6050], slots: ["afternoon", "evening"], at: {afternoon: "14:30", evening: "18:00"}, stay: 120, about: true, kind: "ice", name: "Ice skating at the Prinzregentenstadion", where: "Prinzregentenstraße 80, Bogenhausen", maps: "Prinzregentenstadion, Prinzregentenstraße 80, München",
   pitch: "The oldest artificial ice rink in southern Germany, in the open air. The ice is more than twice the size of the Stachus rink and gets smoothed between sessions, so there's room to really skate. Music plays, and after dark the floodlights come on.",
   facts: ["Day ticket €7.20. From 20:00 the evening ticket is €5.60", "Skates for rent at the rink", "Sunday mornings, couples waltz and tango on a corner of the ice, with a free lesson from 10:00 to 11:00", "A kiosk and the restaurant anasa mare are right by the ice", {t: "U4 to Prinzregentenplatz, or tram 17 to Friedensengel", mode: "transit"}],
   link: {href: "https://www.swm.de/baeder/auslastung", text: "See how busy it is right now"},
   weather: {at: "munich", rain: 3},
   open: {dates: [["10-31", "03-01"]], days: ["tue", "wed", "fri", "sat", "sun"],
          hours: {tue: ["09:30", "16:30"], wed: ["09:30", "16:30"], other: ["09:30", "21:30"], "12-24": ["09:30", "14:00"], "12-31": ["09:30", "14:00"], "01-01": ["12:00", "20:00"]},
          periods: [{dates: [["2026-12-24", "2027-01-08"], ["2027-02-08", "2027-02-12"]],
                     hours: {mon: ["09:30", "16:00"], wed: ["09:30", "16:30"], thu: ["09:30", "19:30"], other: ["09:30", "21:30"]}}]},
   tags: {active: 4, outdoors: 2, classic: 2, value: 2, calm: 1, games: 1, homebody: -2},
   slotTags: {evening: {active: 2, calm: 1, classic: 1, homebody: -3, wine: -1, cocktails: -1}}},
  // Museums. What's on and when they're closed for building work is in live.js.
  {id: "deutsches-museum", short: "the Deutsches Museum", ll: [48.1299, 11.5834], slots: ["afternoon"], at: {afternoon: "14:00"}, stay: 150, about: true, kind: "museum", name: "Deutsches Museum", where: "Museumsinsel, by the Isar", maps: "Deutsches Museum, Museumsinsel 1, München",
   pitch: "One of the biggest science and technology museums in the world: planes, ships, a mine, robots, musical instruments and the machines behind everyday things, with plenty to try out yourself.",
   facts: ["€18, last entry 16:30", "Parts are being renovated until 2028, so not every hall is open", {t: "S-Bahn or tram 16 to Isartor", mode: "transit"}],
   open: {hours: {other: ["09:00", "17:00"]}, closedOn: ["01-01", "05-01", "11-01", "12-24", "12-25", "12-31", "2027-02-09", "2027-03-26"]},
   tags: {curious: 3, clever: 4, playful: 2, indoors: 2, lively: 1}},
  {id: "archaeology", short: "the Archäologische Staatssammlung", ll: [48.1450, 11.5910], slots: ["afternoon"], at: {afternoon: "14:30"}, stay: 120, about: true, kind: "museum", name: "Archäologische Staatssammlung", where: "Lerchenfeldstraße 2, by the Englischer Garten", maps: "Archäologische Staatssammlung, Lerchenfeldstraße 2, München",
   pitch: "Bavaria's archaeology museum, reopened in 2024 after eight years of renovation, with finds from the Stone Age onwards.",
   facts: ["Open 10:00 to 17:00, Sundays until 19:00, closed on Mondays"],
   open: {days: ["tue", "wed", "thu", "fri", "sat", "sun"], hours: {sun: ["10:00", "19:00"], other: ["10:00", "17:00"]}, closedOn: ["05-01", "12-24", "12-25", "12-31", "2027-02-09", "2027-03-26"]},
   tags: {curious: 3, story: 2, indoors: 2, calm: 1}},
  {id: "pdm", short: "the Pinakothek der Moderne", ll: [48.1472, 11.5722], slots: ["afternoon"], at: {afternoon: "14:30"}, stay: 120, about: true, kind: "museum", name: "Pinakothek der Moderne", where: "Barer Straße 40, Maxvorstadt", maps: "Pinakothek der Moderne, Barer Straße 40, München",
   pitch: "Four museums under one roof: modern art, drawings and prints, architecture, and Die Neue Sammlung, a design museum full of everyday things, from chairs to cars.",
   facts: ["Sundays €1", "Open 10:00 to 18:00, closed on Mondays"],
   open: {days: ["tue", "wed", "thu", "fri", "sat", "sun"], hours: {other: ["10:00", "18:00"]}, closedOn: ["05-01", "12-24", "12-25", "12-31", "2027-02-09"]},
   tags: {curious: 2, design: 1, art: 1, indoors: 2, value: 2, calm: 1}},
  {id: "kunsthalle", short: "the Kunsthalle", ll: [48.1401, 11.5768], slots: ["afternoon"], at: {afternoon: "14:30"}, stay: 120, about: true, kind: "museum", needsShow: true, name: "Kunsthalle", where: "Theatinerstraße 8, in the Fünf Höfe", maps: "Kunsthalle München, Theatinerstraße 8, München",
   pitch: "An exhibition hall in the middle of the old town with three or four big shows a year, each built around one theme.",
   facts: ["Open every day 10:00 to 20:00"],
   link: {href: "https://www.kunsthalle-muc.de/en/", text: "Tickets and what's on"},
   open: {hours: {other: ["10:00", "20:00"]}},
   tags: {curious: 2, art: 1, indoors: 2, calm: 1, central: 1, adventurous: 1}},
  {id: "alte-pinakothek", short: "the Alte Pinakothek", ll: [48.1483, 11.5700], slots: ["afternoon"], at: {afternoon: "14:30"}, stay: 120, about: true, kind: "museum", name: "Alte Pinakothek", where: "Barer Straße 27, Maxvorstadt", maps: "Alte Pinakothek, Barer Straße 27, München",
   pitch: "One of the great old masters galleries: around 700 paintings from the 14th to the 18th century, with Dürer, Raphael and Rubens, in huge skylit halls. While the Neue Pinakothek is shut, some of its best 19th century paintings hang on the ground floor.",
   facts: ["Sundays €4 until 4 April 2027, with the French exhibition included", "Open 10:00 to 18:00, Tuesdays and Wednesdays until 20:00, closed on Mondays"],
   open: {days: ["tue", "wed", "thu", "fri", "sat", "sun"], hours: {tue: ["10:00", "20:00"], wed: ["10:00", "20:00"], other: ["10:00", "18:00"]}, closedOn: ["05-01", "12-24", "12-25", "12-31", "2027-02-09"]},
   tags: {art: 3, oldmasters: 3, curious: 1, classic: 2, calm: 2, indoors: 2, value: 2}},
  {id: "residenz", short: "the Residenz", ll: [48.1405, 11.5785], slots: ["afternoon"], at: {afternoon: "14:00"}, stay: 150, about: true, kind: "museum", name: "Residenz", where: "Max-Joseph-Platz, Altstadt", maps: "Residenz München, Max-Joseph-Platz 3, München",
   pitch: "Home to Bavaria's dukes, electors and kings for four hundred years, right in the old town. Room after room of palace, from the Antiquarium, a Renaissance hall almost 66 metres long, to a courtyard grotto covered in shells, and the Treasury full of crowns, jewels and goldsmiths' work.",
   facts: ["€10, or €15 with the Treasury",
           "Open 10:00 to 17:00 in winter, 9:00 to 18:00 in summer. Last entry is an hour before closing and some rooms shut earlier, so go early",
           "On Residenzstraße, rub the nose of one of the bronze lions on the way in. Munich says it brings luck",
           {t: "In Advent there's a Christmas market in the Residenz's own Kaiserhof courtyard, open until 21:00", dates: [["11-16", "12-22"]]}],
   open: {hours: {other: ["09:00", "18:00"]}, periods: [{dates: [["10-19", "03-31"]], hours: {other: ["10:00", "17:00"]}}],
          closedOn: ["01-01", "12-24", "12-25", "12-31", "2027-02-09"]},
   tags: {royal: 3, curious: 2, story: 2, classic: 2, design: 1, art: 1, indoors: 2, calm: 1}},
  {id: "nymphenburg", ll: [48.1570, 11.5035], slots: ["afternoon"], at: {afternoon: "13:30"}, stay: 120, about: true, kind: "museum", name: "Royal sleighs at Schloss Nymphenburg", where: "Marstallmuseum, Schloss Nymphenburg", maps: "Marstallmuseum, Schloss Nymphenburg, München",
   pitch: "The Wittelsbachs' summer palace, out west. The palace rooms are mostly rococo halls and portraits, so head for the Marstallmuseum in the south wing: more than forty royal coaches and sleighs. Ludwig II's gala sleigh had a crown and lamps lit by light bulbs, run off a battery hidden in the seat, and it's said to be the first vehicle in Bavaria, maybe in the world, with electric light.",
   facts: ["€8 for the Marstallmuseum and the porcelain museum upstairs. From mid October to March, €16 covers the palace rooms too",
           "Open 10:00 to 16:00 from mid October to March, 9:00 to 18:00 the rest of the year. Last entry is half an hour before closing",
           "The park is free. The little palaces in it are closed from mid October to March",
           "Tram 17 from the Stachus or the Hauptbahnhof to Schloss Nymphenburg"],
   open: {hours: {other: ["09:00", "18:00"]}, periods: [{dates: [["10-16", "03-31"]], hours: {other: ["10:00", "16:00"]}}],
          closedOn: ["01-01", "12-24", "12-25", "12-31", "2027-02-09"]},
   tags: {royal: 3, clever: 2, curious: 2, design: 1, story: 1, classic: 1, calm: 2, indoors: 1, outdoors: 1}},
  // Closed for renovation (see live.js). Check its hours and prices when it reopens.
  {id: "neue-pinakothek", short: "the Neue Pinakothek", ll: [48.1497, 11.5713], slots: ["afternoon"], at: {afternoon: "14:30"}, stay: 120, about: true, kind: "museum", name: "Neue Pinakothek", where: "Barer Straße 29, Maxvorstadt", maps: "Neue Pinakothek, Barer Straße 29, München",
   pitch: "European painting from the late 18th century to the beginnings of modern art, with van Gogh, Gauguin and Cézanne.",
   facts: ["Sundays €1"],
   open: {days: ["tue", "wed", "thu", "fri", "sat", "sun"], hours: {other: ["10:00", "18:00"]}},
   tags: {art: 3, oldmasters: 1, curious: 1, classic: 2, calm: 2, indoors: 2, value: 2}},
  {id: "werksviertel", short: "the Werksviertel", ll: [48.1240, 11.6085], slots: ["afternoon", "evening"], at: {afternoon: "15:00", evening: "17:30"}, stay: 120, about: true, kind: ["market", "ice"], name: "WinterWunderWERK in the Werksviertel", where: "Werksviertel-Mitte, by the Ostbahnhof", maps: "Werksviertel-Mitte, München",
   pitch: "A Christmas market a few stops from home, with ice skating, five covered Eisstock lanes and the Umadum Ferris wheel turning above it all. Best at dusk, when the lights come on.",
   facts: ["Sundays 11:00 to 20:00", {t: "Today is its last day this year", dates: [["2026-12-20", "2026-12-20"]]}],
   weather: {at: "munich", rain: 5},
   open: {dates: [["2026-11-12", "2026-12-20"]], closedOn: ["2026-11-15", "2026-11-18", "2026-11-22"],
          hours: {sat: ["11:00", "22:00"], sun: ["11:00", "20:00"], other: ["16:00", "22:00"]}},
   tags: {festive: 3, near: 2, cozy: 1, lively: 1, games: 1, active: 1, outdoors: 2, value: 1}},
  {id: "bmw-museum", short: "the BMW Museum", ll: [48.1768, 11.5590], slots: ["afternoon"], at: {afternoon: "14:00"}, stay: 150, about: true, kind: "museum", name: "BMW Museum and BMW Welt", where: "Am Olympiapark 2, by the Olympiapark", maps: "BMW Museum, Am Olympiapark 2, München",
   pitch: "A century of cars and motorbikes in a building shaped like a giant bowl, with the design studios' sketches and clay models along the way. BMW Welt next door shows the newest ones and is free.",
   facts: ["€17, last entry 17:30", {t: "U3 to Olympiazentrum", mode: "transit"}],
   open: {days: ["tue", "wed", "thu", "fri", "sat", "sun"], hours: {other: ["10:00", "18:00"]}, closedOn: ["12-24", "12-25", "12-26", "12-31", "01-01"]},
   tags: {curious: 2, design: 3, clever: 2, indoors: 2}},
  {id: "verkehrszentrum", short: "the Verkehrszentrum", ll: [48.1325, 11.5430], slots: ["afternoon"], at: {afternoon: "14:00"}, stay: 120, about: true, kind: "museum", name: "Deutsches Museum Verkehrszentrum", where: "Am Bavariapark 5, by the Theresienwiese", maps: "Deutsches Museum Verkehrszentrum, Am Bavariapark 5, München",
   pitch: "The Deutsches Museum's transport halls: steam locomotives, trams, the first Benz motor car, the teardrop shaped Rumpler car and the BMW record motorbike from 1935, all in three old exhibition halls.",
   facts: ["Open every day 9:00 to 17:00", {t: "U4 or U5 to Schwanthalerhöhe", mode: "transit"}],
   open: {hours: {other: ["09:00", "17:00"]}, closedOn: ["01-01", "05-01", "11-01", "12-24", "12-25", "12-31", "2027-02-09", "2027-03-26"]},
   tags: {curious: 2, clever: 3, playful: 1, indoors: 2, calm: 1}},
  {id: "nap", home: true, slots: ["afternoon"], at: {afternoon: "15:00"}, last: {afternoon: "16:30"}, stay: 180, about: true, name: "Slow afternoon at home", where: "Home",
   pitch: "Head home, put the kettle on and do nothing at all for a while.",
   facts: ["A good moment for the next chapter of Lupin", "Café Fräulein sells its cinnamon buns until 18:00, if you pass the Viktualienmarkt"],
   tags: {homebody: 3, cozy: 2, sweet: 1, calm: 1}},
  // A walk. Every route is a loop that starts and ends by the breakfast place, where the car is if they drove, and the
  // card shows the one for the stop before it. It only comes up after a stop it has a route for.
  {id: "walk", short: "the walk", slots: ["afternoon"], at: {afternoon: "12:00"}, stay: 60, about: true, name: "A walk", where: "A loop from where you had breakfast",
   pitch: "Some fresh air and a long talk. The route is a loop, so it brings you back to where you started.",
   facts: [{t: "It gets dark around 16:30, so it's best before 15:30", dates: [["11-01", "02-28"]]}, {t: "It freezes or snows today, so the paths can be slippery", weather: {at: "munich", frost: true}}],
   weather: {at: "munich", rain: 2, wind: 60, what: "a walk"},
   routes: {
     keko: {title: "Over the Isar and back", from: "Mariahilfplatz", start: "Mariahilfplatz, München", via: ["Deutsches Museum, München", "Corneliusbrücke, München", "Reichenbachbrücke, München"],
       path: "Down to the Isar and north along the river to the Deutsches Museum, across the Museumsinsel and over the Corneliusbrücke, back south along the other bank, and over the Reichenbachbrücke to Mariahilfplatz.",
       length: "About 3 km, 45 minutes, flat all the way", mins: 45},
     fraeulein: {title: "Isar and Gärtnerplatz", from: "the Viktualienmarkt", start: "Viktualienmarkt, München", via: ["Ludwigsbrücke, München", "Corneliusbrücke, München", "Gärtnerplatz, München"],
       path: "Down to the Isar at the Ludwigsbrücke, across the Museumsinsel past the Deutsches Museum, over the Corneliusbrücke, and back up through the Gärtnerplatz to the Viktualienmarkt.",
       length: "About 2.5 km, 40 minutes, flat all the way", mins: 40},
     puck: {title: "Monopteros and the Chinese Tower", from: "Türkenstraße", start: "Türkenstraße 33, München", via: ["Monopteros, Englischer Garten, München", "Chinesischer Turm, Englischer Garten, München"],
       path: "Over Ludwigstraße and along Veterinärstraße into the Englischer Garten, up the little hill to the Monopteros, on to the Chinese Tower and its Christmas market, and back the same way.",
       length: "About 3.5 km, 55 minutes, with one short climb", mins: 55},
     ya: {title: "Round the Kleinhesseloher See", from: "Leopoldstraße", start: "Leopoldstraße 42, München", via: ["Seehaus, Kleinhesseloher See, München"],
       path: "Along Giselastraße into the Englischer Garten, north to the Kleinhesseloher See, once round the lake past the Seehaus, and back the same way.",
       length: "About 3.5 km, 50 minutes, flat all the way", mins: 50},
     boulangerie: {title: "Up the Luitpoldhügel", from: "Bauerstraße", start: "Bauerstraße 1, München", via: ["Luitpoldhügel, Luitpoldpark, München"],
       path: "North through Schwabing West to the Luitpoldpark, up the Luitpoldhügel, a 37 metre hill heaped up from the rubble of bombed Munich, then once round the park and back to Bauerstraße.",
       length: "About 4 km, an hour, with one climb", mins: 60}},
   open: {hours: {other: ["09:00", "20:00"]}, periods: [{dates: [["11-01", "02-28"]], hours: {other: ["09:00", "16:30"]}}]},
   tags: {outdoors: 3, calm: 2, value: 3, active: 1, cozy: 1}},
  // Sledding, only when it's cold and there's enough snow. Two hills, each with an answer of its own in another question:
  // the soundtrack leads to the Olympiaberg, and what comes after eating to the Luitpoldhügel.
  {id: "sled-olympiaberg", short: "the Olympiaberg", ll: [48.1697, 11.5522], slots: ["afternoon"], at: {afternoon: "14:00"}, stay: 90, about: true, kind: "sled",
   name: "Sledding on the Olympiaberg", where: "Olympiapark, by the lake", maps: "Olympiaberg, Olympiapark, München",
   pitch: "Munich's big sledding hill, about 60 m high, with a run of around 150 m that's gentle most of the way down. At the top all of Munich lies in front of you, and on a clear day the Alps behind it.",
   facts: ["Free, but bring your own sled", {t: "U3 to Olympiazentrum, then about 15 minutes on foot through the park", mode: "transit"}, {t: "It gets dark around 16:30, so don't leave it too late", dates: [["11-15", "01-31"]]}],
   weather: {at: "munich", cold: 4, snow: 8, rain: 1, what: "sledding"},
   open: {hours: {other: ["09:00", "19:00"]}, periods: [{dates: [["11-01", "02-15"]], hours: {other: ["09:00", "17:00"]}}]},
   words: ["sled", "sledding", "sledge", "toboggan", "schlitten", "schlittenfahren", "rodeln", "snow", "schnee"],
   tags: {snowhill: 5, views: 1, active: 1, playful: 1, value: 1, homebody: -2}},
  {id: "sled-luitpold", short: "the Luitpoldhügel", ll: [48.1712, 11.5703], slots: ["afternoon"], at: {afternoon: "14:00"}, stay: 75, about: true, kind: "sled",
   name: "Sledding on the Luitpoldhügel", where: "Luitpoldpark, Schwabing", maps: "Luitpoldhügel, Luitpoldpark, München",
   pitch: "The fast one. The hill in the Luitpoldpark is 37 m high and heaped up from the rubble of bombed Munich. Its slope faces north, so the snow lasts longer, and the run of about 100 m is quicker than the one on the Olympiaberg.",
   facts: ["Free, but bring your own sled", {t: "U3 to Scheidplatz, then a few minutes on foot", mode: "transit"}, {t: "It gets dark around 16:30, so don't leave it too late", dates: [["11-15", "01-31"]]}],
   weather: {at: "munich", cold: 4, snow: 8, rain: 1, what: "sledding"},
   open: {hours: {other: ["09:00", "19:00"]}, periods: [{dates: [["11-01", "02-15"]], hours: {other: ["09:00", "17:00"]}}]},
   words: ["sled", "sledding", "sledge", "toboggan", "schlitten", "schlittenfahren", "rodeln", "snow", "schnee"],
   tags: {sled: 5, active: 1, playful: 1, value: 1, homebody: -2}},
  // Puzzles and detective work. The two escape rooms have fixed start times (at), and needsFree says where to see
  // which of them are still free. They only come up at times slots.json lists as free from a recent check.
  // Bookings can only be changed for free up to 48 hours before, so book once the day is planned.
  {id: "sherlock", cost: 3, two: true, age: 8, short: "the Sherlock escape room", ll: [48.1318, 11.5880], slots: ["afternoon"], at: {afternoon: ["13:15", "14:30", "16:15", "17:45"]}, stay: 90, kind: "puzzle",
   needsFree: {site: "https://escapegame-muenchen.de/zeitplan/", room: "Sherlock", where: "Lilienstraße 2"},
   name: "Sherlock escape room", where: "EscapeGame, Lilienstraße 2, by the Ludwigsbrücke", maps: "EscapeGame, Lilienstraße 2, München",
   pitch: "Sherlock Holmes has vanished. You get 60 minutes in his Baker Street study to decode the clues he left behind and solve the case. Tricky rather than scary.",
   facts: ["Book it as soon as the day is planned: changes are only free up to 48 hours before",
     "From €96 for two, played in English or German",
     "The Deutsches Museum and the Isar are right there if you want to stay out afterwards"],
   link: {href: "https://escapegame-muenchen.de/sherlock/", text: "See free times"},
   open: {hours: {sat: ["10:00", "23:00"], sun: ["10:00", "23:00"], other: ["10:00", "22:00"]}},
   tags: {mystery: 4, clever: 1, games: 2, story: 1, indoors: 2, treat: 1, value: -1}},
  {id: "tresor", cost: 3, two: true, age: 8, short: "the Safe Crackers escape room", ll: [48.1520, 11.5735], slots: ["afternoon"], at: {afternoon: ["12:45", "14:15", "15:45", "17:15"]}, stay: 90, kind: "puzzle",
   needsFree: {site: "https://escapegame-muenchen.de/zeitplan/", room: "Die Tresor Knacker", where: "Barer Str. 65"},
   name: "The Safe Crackers escape room", where: "EscapeGame, Barer Straße 65, Maxvorstadt", maps: "EscapeGame, Barer Straße 65, München",
   pitch: "You're a crew after the diamond in a bank vault: get past the cameras and laser beams, crack the safe and get out before the night guard is back. Mechanical locks, number codes and wiring puzzles. Lupin would approve.",
   facts: ["Book it as soon as the day is planned: changes are only free up to 48 hours before",
     "From €96 for two, played in English or German",
     "The Pinakotheken are round the corner if you want to stay out afterwards"],
   link: {href: "https://escapegame-muenchen.de/tresor-knacker/", text: "See free times"},
   open: {hours: {sat: ["10:00", "23:00"], sun: ["10:00", "23:00"], other: ["10:00", "22:00"]}},
   tags: {heist: 4, games: 3, clever: 1, mystery: 1, playful: 1, indoors: 2, treat: 1, value: -1}},
  // Self-guided on the phone, any day and time. Outdoors, so it has to finish before dark. With two to two and a half hours
  // it's too long for one walk (WALKS), so it comes in two halves with a café break (pause). The makers say you can pause
  // whenever you like and carry on later, even on another day: https://krimi-trails.de/faq/
  {id: "krimitrail", age: 8, short: "the detective trail", onFoot: 75, ll: [48.1461, 11.5635], slots: ["afternoon"], at: {afternoon: "12:30"}, stay: 195, about: true, kind: "puzzle",
   name: "Art theft detective trail", where: "Starts at the Propyläen, Königsplatz", maps: "Propyläen, Königsplatz, München",
   pitch: "Drawings meant for an exhibition at the Museum Brandhorst have been stolen. Around Königsplatz you question suspects, check alibis and get new leads from an investigation chat on your phone until you can name the thief.",
   pause: {after: 75, mins: 45,
     first: "Start at the Propyläen. You choose the order of the stops, so take the ones towards the Pinakotheken first. The café is just behind them.",
     then: "Back on the case, for the rest of the stops and the arrest.",
     cafes: [
       {name: "Café Brandhorst", where: "Theresienstraße 35a, in the foyer of the Museum Brandhorst", maps: "Museum Brandhorst, Theresienstraße 35a, München",
        t: "The museum the stolen drawings were meant for. There's homemade cake, coffee and a small lunch menu, and you don't need a museum ticket.",
        open: {days: ["tue", "wed", "thu", "fri", "sat", "sun"], hours: {thu: ["10:00", "20:00"], other: ["10:00", "18:00"]}, closedOn: ["05-01", "12-24", "12-25", "12-31", "2027-02-09"]}},
       {name: "the Katzentempel", where: "Türkenstraße 29, round the corner from the Museum Brandhorst", maps: "Katzentempel, Türkenstraße 29, München",
        t: "A vegan café where six cats live, so there's company with your cake.",
        open: {hours: {fri: ["11:00", "21:00"], sat: ["10:00", "21:00"], sun: ["10:00", "20:00"], other: ["11:00", "20:00"], "12-26": ["10:00", "14:00"], "12-31": ["11:00", "17:00"]}, closedOn: ["12-24", "12-25", "01-01"]}}]},
   facts: ["€39 for two, bought online. No booking and no fixed start time",
     "2 to 2.5 hours plus the break, mostly outside",
     "You can pause at any point and carry on later, even on another day",
     {t: "Its stops are around Königsplatz and the Pinakotheken, so park near Königsplatz and you're never far from the car", mode: "car"},
     {t: "It gets dark around 16:30, so start by 13:15", dates: [["11-01", "02-29"]]},
     {t: "It gets dark early now, so start by 13:45", dates: [["10-16", "10-31"]]},
     "A clue or two may be out of date, and one may need a pub that's open. If something doesn't add up, use the hints in the chat"],
   link: {href: "https://krimi-trails.de/produkt/krimi-trail-muenchen-maxvorstadt/", text: "Get the case"},
   weather: {at: "munich", rain: 1.5, wind: 60, what: "hours outside"},
   // until about sunset
   open: {hours: {other: ["09:00", "20:00"]}, periods: [{dates: [["11-01", "02-29"]], hours: {other: ["09:00", "16:30"]}}, {dates: [["10-16", "10-31"]], hours: {other: ["09:00", "17:00"]}},
     {dates: [["03-01", "03-31"], ["10-01", "10-15"]], hours: {other: ["09:00", "18:00"]}}, {dates: [["04-01", "04-30"], ["09-01", "09-30"]], hours: {other: ["09:00", "19:00"]}}]},
   tags: {mystery: 3, heist: 1, games: 2, story: 1, clever: 1, outdoors: 2, active: 1, value: 1}},
  {id: "vazi", ll: [48.1165, 11.5500], eats: true, slots: ["evening"], at: {evening: "19:00"}, stay: 120, about: true, name: "Georgian dinner at VAZI", where: "Valleystraße 28, Sendling", maps: "VAZI, Valleystraße 28, München",
   pitch: "Khinkali dumplings, cheese-filled khachapuri, grilled skewers and Georgian wine, shared across the table.",
   facts: ["Closed on Mondays", "Georgian cooking uses a lot of coriander, so ask for dishes without it"],
   open: {days: ["tue", "wed", "thu", "fri", "sat", "sun"], hours: {sun: ["12:30", "23:00"], other: ["13:00", "23:00"]}},
   tags: {wine: 3, sharing: 2, adventurous: 2, hearty: 2, cozy: 1}},
  {id: "pussers", age: 16, ll: [48.1384, 11.5800], slots: ["evening"], at: {evening: "20:00"}, last: {evening: "23:30"}, stay: 120, about: true, name: "Cocktails at Pusser's", where: "Falkenturmstraße 9, Altstadt", maps: "Pusser's, Falkenturmstraße 9, München",
   pitch: "Munich's first American cocktail bar, open since 1974. Dark wood, a sailor's bar feel over three floors, and the house drink: the Painkiller, a rum cocktail served in its own cup.",
   facts: ["Opens at 18:00"],
   open: {hours: {other: ["18:00", "02:00"]}},
   tags: {cocktails: 3, classic: 3, treat: 2, cozy: 1, central: 1, lively: 1}},
  // Takumi's chicken and vegan branch moved from the Viktualienmarkt to Buttermelcherstraße 17.
  {id: "takumi", small: true, ll: [48.1310, 11.5765], eats: true, slots: ["evening"], at: {evening: "18:00"}, stay: 90, about: true, name: "Ramen at Takumi", where: "Buttermelcherstraße 17, by the Gärtnerplatz", maps: "Takumi Chicken & Vegan, Buttermelcherstraße 17, München",
   pitch: "Sapporo ramen from Takumi's chicken and vegan kitchen: no pork, a vegan creamy tantan and miso ramen, chicken paitan, and gyoza on the side. Big steaming bowls for a cold night.",
   facts: ["No reservations, so go early to skip the queue", "Closed on Tuesdays. On Sundays it's open until about 21:00",
     "Ask for no coriander if a bowl comes with it"],
   link: {href: "https://www.takumimunich.com/", text: "Takumi's website"},
   open: {days: ["mon", "wed", "thu", "fri", "sat", "sun"], hours: {sun: ["12:00", "21:00"], other: ["12:00", "22:00"]}, break: {sat: null, sun: null, other: ["14:15", "17:30"]}},
   tags: {hearty: 3, cozy: 2, value: 2, adventurous: 1, indoors: 1, calm: 1}},
  // The quiz can pick it for the evening. In the afternoon it only comes up when he swaps it in during a change of plans.
  // Which film is decided on the day, with the film questions below (or set one in the plan).
  {id: "filmnight", home: true, slots: ["afternoon", "evening"], at: {afternoon: "13:00", evening: "18:30"}, last: {evening: "22:30"}, stay: 150, about: true, swapOnly: ["afternoon"], film: true, kind: "film",
   name: "A film at home", where: "Home",
   pitch: "Head home, get the blankets out and put on a film.",
   alt: {food: "dinner", pitch: "Head home, cook what you've got, take the plates to the sofa and put on a film."},
   facts: ["Nothing to book"],
   tags: {film: 3, homebody: 2, cozy: 1, calm: 1},
   slotTags: {evening: {film: 3, homebody: 3, cozy: 2, calm: 1, value: 1}}}
];

/* Lunch out, for a day that starts around noon (the slot for lunch, in CITIES): a restaurant from the list, with what's
   different at lunchtime. */
function forLunch(list, id, x) {
  var o = list.filter(function (p) { return p.id === id; })[0], c = {}, k;
  for (k in o) c[k] = o[k];
  ["slotTags", "last", "notFor", "alt"].forEach(function (y) { delete c[y]; });
  c.id = id + "-lunch"; c.same = id; c.slots = ["lunch"]; c.kind = "lunch"; c.about = true;
  for (k in x) c[k] = x[k];
  list.push(c);
}
forLunch(PLACES, "puck", {name: "A late breakfast at Café Puck", at: {lunch: "12:15"}, stay: 75, tags: {latebreakfast: 3, lunchclassic: 1, hearty: 1, value: 1, central: 1}});
forLunch(PLACES, "takumi", {at: {lunch: "12:15"}, stay: 60, tags: {lunchbowl: 3, hearty: 1, value: 1, calm: 1},
  facts: ["No reservations, so go early to skip the queue", "Lunch until 15:00 on weekdays, all day at weekends, closed on Tuesdays", "Ask for no coriander if a bowl comes with it"]});
forLunch(PLACES, "vazi", {name: "A Georgian lunch at VAZI", at: {lunch: "13:00"}, stay: 90, tags: {lunchshare: 3, sharing: 1, adventurous: 1, hearty: 1},
  facts: ["Opens at 13:00, on Sundays at 12:30, and is closed on Mondays", "Georgian cooking uses a lot of coriander, so ask for dishes without it"]});
PLACES.push({id: "luitpold-lunch", short: "Café Luitpold", ll: [48.1425, 11.5757], eats: true, slots: ["lunch"], at: {lunch: "12:15"}, stay: 75, about: true, kind: "lunch",
  name: "Lunch at Café Luitpold", where: "Brienner Straße 11, by the Odeonsplatz", maps: "Café Luitpold, Brienner Straße 11, München",
  pitch: "Munich's grand old coffee house, open since 1888. There's a lunch menu on weekdays, and every day a long counter of cakes, tortes and pralines from its own confectionery for afterwards.",
  facts: ["They don't take cash, only cards"],
  open: {hours: {sun: ["09:00", "20:00"], mon: ["08:00", "20:00"], other: ["08:00", "22:00"]}},
  tags: {lunchclassic: 3, latebreakfast: 1, classic: 1, sweet: 1, central: 1, indoors: 1}});
// the walk after a late breakfast at Puck is the one from there
PLACES.filter(function (p) { return p.id === "walk"; })[0].routes["puck-lunch"] = PLACES.filter(function (p) { return p.id === "walk"; })[0].routes.puck;

/* Extra stops for the search ("Looking for something?" on the day). The quiz never plans them: when he looks
   for something, one of these can go into a gap in his day, between two stops. Same fields as PLACES, without
   slots and at, plus:
   - words: more words someone might type to find it.
   - same: the PLACES id of the same place, so it isn't offered when that place is already in his day.
   - near: {id: line} for stops it's close to. Right after one of them it comes first, with that line. */
window.EXTRAS = [
  {id: "luitpold", ll: [48.1425, 11.5757], same: "luitpold-lunch", stay: 60, name: "Cake at Café Luitpold", where: "Brienner Straße 11, by the Odeonsplatz", maps: "Café Luitpold, Brienner Straße 11, München",
   pitch: "Munich's grand old coffee house, open since 1888, with a long counter of cakes, tortes and pralines from its own confectionery.",
   facts: ["Open Sundays 9:00 to 20:00", "They don't take cash, only cards"],
   open: {hours: {sun: ["09:00", "20:00"], mon: ["08:00", "20:00"], other: ["08:00", "22:00"]}},
   words: ["cake", "torte", "pralines", "chocolate", "coffee", "kaffee", "kuchen", "coffee house"],
   tags: {sweet: 3, treat: 2, classic: 2, cozy: 2, indoors: 1, central: 1}},
  {id: "rischart", ll: [48.1369, 11.5757], stay: 45, name: "Kaiserschmarrn at Rischart on the Marienplatz", where: "Marienplatz 18, upstairs over the square", maps: "Rischart, Marienplatz 18, München",
   pitch: "Munich's best known bakery café. Upstairs there are tables looking down on the Marienplatz and the Christmas market, with cakes, tortes and Kaiserschmarrn.",
   facts: ["Open Sundays 8:00 to 19:00", "No reservations, so it's first come",
     {t: "The Marienplatz is in the pedestrian zone, so park in the Q-Park at the Schrannenhalle by the Viktualienmarkt", mode: "car"},
     {t: "U3, U6 or any S-Bahn to Marienplatz", mode: "transit"}],
   open: {hours: {other: ["08:00", "19:00"]}},
   words: ["kaiserschmarrn", "cake", "torte", "krapfen", "pastry", "bakery", "coffee", "kuchen"],
   tags: {sweet: 3, treat: 2, classic: 1, lively: 2, central: 2, festive: 1}},
  {id: "freiheit", ll: [48.1620, 11.5865], stay: 60, name: "Cake at Café Münchner Freiheit", where: "Münchner Freiheit 20, Schwabing", maps: "Café Münchner Freiheit, Münchner Freiheit 20, München",
   pitch: "Schwabing's big old Konditorei café, on the square since 1970, over several floors. Cakes, tortes, Krapfen and ice cream from their own bakery; their mango coconut cream torte is the one to try.",
   facts: ["Open every day 8:00 to 18:00", {t: "U3 or U6 to Münchner Freiheit, it's right on the square", mode: "transit"}],
   open: {hours: {other: ["08:00", "18:00"]}},
   near: {ya: "About ten minutes up the Leopoldstraße from Ya, on foot.", puck: "Two U-Bahn stops or a short drive from Café Puck."},
   words: ["cake", "torte", "kuchen", "krapfen", "ice cream", "eis", "konditorei", "coffee", "schwabing"],
   tags: {sweet: 3, treat: 2, classic: 2, cozy: 2, lively: 1}},
  {id: "reitschule", ll: [48.1527, 11.5862], stay: 60, name: "Coffee and cake at Café Reitschule", where: "Königinstraße 34, by the Englischer Garten", maps: "Café Reitschule, Königinstraße 34, München",
   pitch: "A café at the edge of the Englischer Garten, in the same building as the university riding school, so from the right table you watch the horses in the hall. Cakes from their own patisserie.",
   facts: ["Open Sundays 9:00 to 19:00", "There may be a slight smell of horses, depending on where you sit"],
   open: {hours: {sun: ["09:00", "19:00"]}},
   near: {ya: "About ten minutes from Ya on foot, along the Giselastraße to the Englischer Garten.", puck: "A short drive from Café Puck, by the Englischer Garten."},
   words: ["cake", "kuchen", "patisserie", "coffee", "horses", "englischer garten", "schwabing"],
   tags: {sweet: 3, treat: 2, cozy: 2, calm: 2, outdoors: 1}},
  {id: "fraeulein-sweet", ll: [48.1347, 11.5787], same: "fraeulein", stay: 60, name: "Cake at Café Fräulein", where: "Frauenstraße 11, by the Viktualienmarkt", maps: "Café Fräulein, Frauenstraße 11, München",
   pitch: "The little vintage café with the cinnamon buns, and homemade cakes like the Fräulein Blaubeere, a juicy cake with a blueberry cream cheese topping.",
   facts: ["Open Sundays 10:00 to 18:00", "Small, with only a few tables",
     {t: "Park in the Q-Park at the Schrannenhalle by the Viktualienmarkt", mode: "car"},
     {t: "U3, U6 or any S-Bahn to Marienplatz, then a few minutes on foot", mode: "transit"}],
   open: {hours: {sun: ["10:00", "18:00"]}},
   words: ["cake", "kuchen", "cinnamon buns", "zimtschnecken", "blueberry", "cheesecake", "coffee", "viktualienmarkt"],
   tags: {sweet: 3, treat: 2, cozy: 3, central: 2}},
  {id: "boulangerie-sweet", ll: [48.1607, 11.5722], same: "boulangerie", stay: 45, name: "Pastries at the Münchner Boulangerie", where: "Bauerstraße 1, Schwabing", maps: "Münchner Boulangerie, Bauerstraße 1, München",
   pitch: "The little French bakery: pains au chocolat, tarts and croissants baked in house, with proper coffee.",
   facts: ["Open Sundays 8:00 to 17:00", "It's small, so if every seat is taken, take them along"],
   open: {hours: {sun: ["08:00", "17:00"]}},
   words: ["croissant", "pain au chocolat", "tart", "pastry", "bakery", "french", "coffee"],
   tags: {sweet: 3, treat: 1, cozy: 2, calm: 2}}
];

/* What people might type into the search, in English or German, for each tag or kind of thing. A word from a
   group finds the places with that tag, or with these words in their name, description or words. */
window.SEARCH_WORDS = {
  sweet: ["sweet", "sweets", "sugar", "cake", "cakes", "kuchen", "torte", "tart", "dessert", "pastry", "pastries", "chocolate", "schokolade", "croissant", "kaiserschmarrn", "krapfen", "susses", "suss", "treat", "crepe", "waffle", "ice cream", "eis", "gelato", "cookie", "lebkuchen", "candy", "praline"],
  // only the places that really bake their own, not every café with cake
  bakery: ["bakery", "bakeries", "baker", "backerei", "boulangerie", "panetteria", "bread", "brot", "croissant", "cornetto", "brioche"],
  coffee: ["coffee", "kaffee", "cafe", "espresso", "cappuccino", "latte", "tea", "tee"],
  hearty: ["hungry", "food", "eat", "essen", "lunch", "dinner", "meal", "ramen", "noodles", "soup", "hearty", "mittagessen", "abendessen"],
  art: ["art", "kunst", "painting", "paintings", "gallery", "galerie", "exhibition", "ausstellung", "museum", "museen"],
  design: ["design", "architecture", "modern"],
  outdoors: ["outside", "outdoors", "fresh air", "walk", "spazieren", "spaziergang", "stroll", "park", "nature", "draussen"],
  festive: ["christmas", "weihnachten", "xmas", "market", "markt", "christkindl", "gluhwein", "mulled wine", "festive", "advent"],
  mystery: ["mystery", "detective", "krimi", "crime", "sherlock", "puzzle", "riddle", "escape", "escape room", "ratsel"],
  heist: ["heist", "safe", "tresor", "lupin", "thief"],
  active: ["active", "sport", "skate", "skating", "ice skating", "eislaufen", "schlittschuh", "move", "bewegung"],
  homebody: ["home", "couch", "sofa", "nap", "rest", "tired", "sleep", "zuhause", "mude", "ausruhen"],
  film: ["film", "movie", "movies", "cinema", "kino"],
  cocktails: ["drink", "drinks", "cocktail", "cocktails", "bar", "rum", "beer", "bier"],
  wine: ["wine", "wein"],
  music: ["music", "musik", "concert", "konzert", "live music"],
  clever: ["clever", "science", "technik", "technology", "inventions", "engines", "cars", "auto", "bmw", "trains", "machines"]
};

window.PAIRS = [
  {a: "ya", b: "tower", bonus: 2, why: "The Englischer Garten is a few minutes' drive from Leopoldstraße.", transit: "Leopoldstraße is a short walk from the Englischer Garten.", walk: "Leopoldstraße is a short walk from the Englischer Garten."},
  {a: "puck", b: "tower", bonus: 1, why: "The Englischer Garten is a few minutes' drive from Türkenstraße.", transit: "Türkenstraße is a short walk from the Englischer Garten.", walk: "Türkenstraße is a short walk from the Englischer Garten."},
  {a: "keko", b: "tollwood", bonus: 1, why: "It's a short drive from the Au to the Theresienwiese.", transit: "It's a short ride from the Au to the Theresienwiese."},
  {a: "fraeulein", b: "tollwood", bonus: 1, why: "It's a short drive from the Viktualienmarkt to the Theresienwiese.", transit: "It's a short ride from the Viktualienmarkt to the Theresienwiese."},
  {a: "tollwood", b: "pussers", bonus: 1, why: "Eat at Tollwood's food stalls first. The old town is a short drive away.", transit: "Eat at Tollwood's food stalls first. The old town is a short U-Bahn ride away."},
  {a: "utting", b: "vazi", bonus: 2, travel: 10, why: "VAZI is just round the corner from the ship.", transit: "VAZI is a short walk from the ship.", walk: "VAZI is a short walk from the ship."},
  {a: "tollwood", b: "vazi", bonus: 1, why: "Sendling is close to the Theresienwiese.", transit: "Sendling is close to the Theresienwiese."},
  {a: "fraeulein", b: "eiszauber", bonus: 1, travel: 15, why: "The Stachus is a few minutes' drive from the Viktualienmarkt.", transit: "The Stachus is a ten-minute walk from the Viktualienmarkt.", walk: "The Stachus is a ten-minute walk from the Viktualienmarkt."},
  {a: "tollwood", b: "eiszauber", bonus: 1, travel: 20, why: "The Stachus is a few minutes' drive from the Theresienwiese.", transit: "The Stachus is two U-Bahn stops from the Theresienwiese."},
  {a: "eiszauber", b: "pussers", bonus: 1, travel: 20, why: "Pusser's is a short drive from the Stachus, round the lit-up old town.", transit: "Pusser's is a short walk from the Stachus through the lit-up old town.", walk: "Pusser's is a short walk from the Stachus through the lit-up old town."},
  {a: "prinze", b: "pussers", bonus: 1, travel: 25, why: "Prinzregentenstraße takes you straight into the old town, and Pusser's is a warm place to thaw out.", transit: "The U4 gets you from Prinzregentenplatz to the old town in a few minutes, and Pusser's is a warm place to thaw out."},
  {a: "puck", b: "pdm", bonus: 2, travel: 10, why: "The Pinakotheken are just round the corner from Türkenstraße.", transit: "The Pinakotheken are a few minutes' walk from Türkenstraße.", walk: "The Pinakotheken are a few minutes' walk from Türkenstraße."},
  {a: "puck", b: "alte-pinakothek", bonus: 2, travel: 10, why: "The Pinakotheken are just round the corner from Türkenstraße.", transit: "The Pinakotheken are a few minutes' walk from Türkenstraße.", walk: "The Pinakotheken are a few minutes' walk from Türkenstraße."},
  {a: "puck", b: "neue-pinakothek", bonus: 2, travel: 10, why: "The Pinakotheken are just round the corner from Türkenstraße.", transit: "The Pinakotheken are a few minutes' walk from Türkenstraße.", walk: "The Pinakotheken are a few minutes' walk from Türkenstraße."},
  {a: "keko", b: "deutsches-museum", bonus: 2, travel: 15, why: "The Museumsinsel is just round the corner from Mariahilfplatz.", transit: "The Museumsinsel is a short walk from Mariahilfplatz.", walk: "The Museumsinsel is a short walk from Mariahilfplatz."},
  {a: "fraeulein", b: "kunsthalle", bonus: 1, travel: 15, why: "The Kunsthalle is only a few streets from the Viktualienmarkt.", transit: "The Kunsthalle is a short walk from the Viktualienmarkt.", walk: "The Kunsthalle is a short walk from the Viktualienmarkt."},
  {a: "ya", b: "archaeology", bonus: 1, travel: 25, why: "It's a short drive from Schwabing to the bottom of the Englischer Garten.", transit: "It's a short ride from Schwabing to the bottom of the Englischer Garten."},
  {a: "kunsthalle", b: "pussers", bonus: 1, travel: 10, why: "Pusser's is only a few streets from the Kunsthalle.", transit: "Pusser's is a ten-minute walk from the Kunsthalle.", walk: "Pusser's is a ten-minute walk from the Kunsthalle."},
  {a: "kunsthalle", b: "eiszauber", bonus: 1, travel: 15, why: "The Stachus is only a few streets from the Kunsthalle.", transit: "The Stachus is a short walk from the Kunsthalle.", walk: "The Stachus is a short walk from the Kunsthalle."},
  {a: "deutsches-museum", b: "pussers", bonus: 1, travel: 20, why: "Pusser's is a short drive from the Museumsinsel, through the Isartor.", transit: "Pusser's is about 20 minutes on foot from the Museumsinsel, through the Isartor.", walk: "Pusser's is about 20 minutes on foot from the Museumsinsel, through the Isartor."},
  {a: "archaeology", b: "pussers", bonus: 1, travel: 20, why: "Pusser's is a short drive away, past the Hofgarten.", transit: "Pusser's is about 20 minutes on foot, past the Hofgarten.", walk: "Pusser's is about 20 minutes on foot, past the Hofgarten."},
  {a: "ya", b: "residenz", bonus: 1, travel: 20, why: "Leopoldstraße and Ludwigstraße take you straight down to Odeonsplatz, next to the Residenz.", transit: "The U3 and U6 run from Leopoldstraße straight down to Odeonsplatz, next to the Residenz."},
  {a: "fraeulein", b: "residenz", bonus: 1, travel: 15, why: "The Residenz is only a few streets from the Viktualienmarkt.", transit: "The Residenz is a ten-minute walk from the Viktualienmarkt.", walk: "The Residenz is a ten-minute walk from the Viktualienmarkt."},
  {a: "residenz", b: "pussers", bonus: 1, travel: 10, why: "Pusser's is just round the corner from the Residenz.", transit: "Pusser's is a five-minute walk from the Residenz.", walk: "Pusser's is a five-minute walk from the Residenz."},
  {a: "residenz", b: "eiszauber", bonus: 1, travel: 20, why: "The Stachus is a short drive from the Residenz.", transit: "The Stachus is a 15-minute walk from the Residenz through the old town.", walk: "The Stachus is a 15-minute walk from the Residenz through the old town."},
  {a: "keko", b: "sherlock", bonus: 2, travel: 15, why: "Lilienstraße is just round the corner from Mariahilfplatz.", transit: "Lilienstraße is a ten-minute walk from Mariahilfplatz.", walk: "Lilienstraße is a ten-minute walk from Mariahilfplatz."},
  {a: "fraeulein", b: "sherlock", bonus: 1, travel: 20, why: "Lilienstraße is a short drive from the Viktualienmarkt, over the Ludwigsbrücke.", transit: "Lilienstraße is a 15-minute walk from the Viktualienmarkt, over the Ludwigsbrücke.", walk: "Lilienstraße is a 15-minute walk from the Viktualienmarkt, over the Ludwigsbrücke."},
  {a: "sherlock", b: "pussers", bonus: 1, travel: 20, why: "Pusser's is a short drive away, over the Ludwigsbrücke and through the Isartor.", transit: "Pusser's is about 20 minutes on foot, over the Ludwigsbrücke and through the Isartor.", walk: "Pusser's is about 20 minutes on foot, over the Ludwigsbrücke and through the Isartor."},
  {a: "puck", b: "tresor", bonus: 2, travel: 10, why: "Barer Straße is just round the corner from Türkenstraße.", transit: "Barer Straße is a few minutes' walk from Türkenstraße.", walk: "Barer Straße is a few minutes' walk from Türkenstraße."},
  {a: "ya", b: "tresor", bonus: 1, travel: 25, why: "It's a short drive from Leopoldstraße down to Barer Straße.", transit: "The U3 and U6 take you from Leopoldstraße to Universität, a short walk from Barer Straße."},
  {a: "tresor", b: "pussers", bonus: 1, travel: 25, why: "Pusser's is a short drive away, down Ludwigstraße.", transit: "Two U-Bahn stops from Universität to Odeonsplatz, then a short walk to Pusser's."},
  {a: "puck", b: "krimitrail", bonus: 2, travel: 15, why: "Königsplatz is just round the corner from Türkenstraße.", transit: "Königsplatz is a short walk from Türkenstraße.", walk: "Königsplatz is a short walk from Türkenstraße."},
  {a: "krimitrail", b: "pussers", bonus: 1, travel: 25, why: "Pusser's is a short drive away, along Brienner Straße.", transit: "Pusser's is about 25 minutes on foot along Brienner Straße, past Odeonsplatz.", walk: "Pusser's is about 25 minutes on foot along Brienner Straße, past Odeonsplatz."},
  {a: "keko", b: "walk", bonus: 0, travel: 5, why: "The loop starts right where you parked.", transit: "The loop starts right outside.", walk: "The loop starts right outside."},
  {a: "fraeulein", b: "walk", bonus: 0, travel: 5, why: "The loop starts right where you parked.", transit: "The loop starts right outside.", walk: "The loop starts right outside."},
  {a: "puck", b: "walk", bonus: 0, travel: 5, why: "The loop starts right where you parked.", transit: "The loop starts right outside.", walk: "The loop starts right outside."},
  {a: "ya", b: "walk", bonus: 0, travel: 5, why: "The loop starts right where you parked.", transit: "The loop starts right outside.", walk: "The loop starts right outside."},
  {a: "boulangerie", b: "walk", bonus: 0, travel: 5, why: "The loop starts right where you parked.", transit: "The loop starts right outside.", walk: "The loop starts right outside."},
  {a: "boulangerie", b: "tresor", bonus: 1, travel: 15, why: "Barer Straße is a short drive from Bauerstraße."},
  {a: "boulangerie", b: "tower", bonus: 1, travel: 20, why: "The Englischer Garten is a short drive from Schwabing West."},
  {a: "deutsches-museum", b: "takumi", bonus: 1, travel: 15, why: "The Gärtnerplatz is just over the Corneliusbrücke from the Museumsinsel.", transit: "The Gärtnerplatz is a short walk over the Corneliusbrücke.", walk: "The Gärtnerplatz is a short walk over the Corneliusbrücke."},
  {a: "sherlock", b: "takumi", bonus: 1, travel: 15, why: "The Gärtnerplatz is a short drive from Lilienstraße, over the Corneliusbrücke.", transit: "The Gärtnerplatz is about 15 minutes on foot, over the Isar.", walk: "The Gärtnerplatz is about 15 minutes on foot, over the Isar."},
  {a: "kunsthalle", b: "takumi", bonus: 1, travel: 15, why: "The Gärtnerplatz is a short drive from the Kunsthalle.", transit: "The Gärtnerplatz is about 15 minutes on foot from the Kunsthalle, past the Viktualienmarkt.", walk: "The Gärtnerplatz is about 15 minutes on foot from the Kunsthalle, past the Viktualienmarkt."},
  {a: "werksviertel", b: "filmnight", bonus: 1, travel: 20, why: "Home is only a few minutes from the Ostbahnhof.", transit: "Home is only a few stops from the Ostbahnhof."},
  {a: "werksviertel", b: "pussers", bonus: 0, travel: 25, why: "The old town is a short drive from the Ostbahnhof.", transit: "The S-Bahn gets you from the Ostbahnhof into the old town in a few minutes."},
  {a: "luitpold-lunch", b: "kunsthalle", bonus: 1, travel: 10, why: "The Kunsthalle is just round the corner from the Odeonsplatz.", transit: "The Kunsthalle is just round the corner from the Odeonsplatz.", walk: "The Kunsthalle is just round the corner from the Odeonsplatz."},
  {a: "luitpold-lunch", b: "residenz", bonus: 1, travel: 10, why: "The Residenz is just across the Odeonsplatz.", transit: "The Residenz is just across the Odeonsplatz.", walk: "The Residenz is just across the Odeonsplatz."},
  {a: "takumi-lunch", b: "deutsches-museum", bonus: 1, travel: 15, why: "The Museumsinsel is just over the Corneliusbrücke.", transit: "The Museumsinsel is a short walk over the Corneliusbrücke.", walk: "The Museumsinsel is a short walk over the Corneliusbrücke."}
];
// what's round the corner from Puck in the morning still is at noon
PAIRS.filter(function (p) { return p.a === "puck"; }).forEach(function (p) { var c = {}; for (var k in p) c[k] = p[k]; c.a = "puck-lunch"; PAIRS.push(c); });

/* MOODS are the answers for a change of plans. He taps the signpost at the top of his day, says how he
   feels now, and the planner reworks the stops that are still ahead. A mood counts three times as much
   as a quiz answer, because how he feels now matters most. fresh: true means find different places. */
window.MOODS = [
  {id: "cold", t: "I'm cold. Somewhere warm, please.", tags: {outdoors: -3, indoors: 2, cozy: 2, homebody: 1}},
  {id: "tired", t: "I'm tired. Let's slow down.", tags: {calm: 3, homebody: 2, cozy: 1, active: -3, lively: -2}},
  {id: "energy", t: "I've got energy to burn.", tags: {active: 3, games: 2, outdoors: 1, lively: 1, homebody: -3}},
  {id: "hungry", t: "I'm hungry again.", tags: {hearty: 3, sharing: 2}},
  {id: "festive", t: "More Christmas, please.", tags: {festive: 3}, dates: WINTER},
  {id: "film", t: "Let's go home and watch a film.", tags: {film: 6, homebody: 1}},
  {id: "else", t: "Just something different.", tags: {}, fresh: true}
];

window.CITIES = {munich: {
  name: "Munich", where: "at home", tongue: "de", ll: [48.1372, 11.5756],
  places: window.PLACES, pairs: window.PAIRS,
  slots: [{id: "brunch", label: "Brunch", until: "11:45", meal: "brunch"},
          // only when the day starts around noon, or when they've had breakfast already
          {id: "lunch", label: "Lunch", start: "12:00", until: "14:30", late: true, meal: "lunch", kitchen: true},
          {id: "afternoon", label: "Afternoon", until: "17:45"}, {id: "evening", label: "Evening", until: "21:00", meal: "dinner"}],
  taste: {oldmasters: -1, conceptual: -1, clever: 1},
  spots: {munich: {name: "Munich", lat: 48.137, lon: 11.575, m: 520}}, show: ["munich"],
  bookings: {"2026-12-20": {pussers: {slot: "evening", at: "20:15", note: "Table booked for 20:15"}}},

  questions: [
    {q: "How hungry are you this morning?", eatOut: "brunch", slot: "brunch", a: [
      {t: "Starving. Bring all the food.", tags: {hearty: 3, value: 1}},
      {t: "Hungry, but make it special.", tags: {adventurous: 2, treat: 2}},
      {t: "Coffee first, then we'll see.", tags: {cozy: 2, calm: 1, sweet: 1}},
      {t: "I could live on cake today.", tags: {sweet: 3, cozy: 1}},
      {t: "We've already had breakfast.", from: "09:00", ate: "brunch", last: true}]},
    {q: "Pick a table.", eatOut: "brunch", slot: "brunch", a: [
      {t: "Lots of small plates in the middle", tags: {sharing: 3}},
      {t: "A buffet I can keep going back to", tags: {hearty: 2, festive: 1}},
      {t: "A corner table in a café with history", tags: {cozy: 3, calm: 1, classic: 2}},
      {t: "Something I've never eaten before", tags: {adventurous: 3}}]},
    {q: "Pick the soundtrack for the day.", late: {from: "17:00", q: "Pick the soundtrack for tonight."}, a: [
      {t: "A crackling fire", tags: {fire: 3, outdoors: 1}},
      {t: "The buzz of a busy market", tags: {lively: 3}},
      {t: "Christmas songs, all of them", tags: {festive: 3}, dates: WINTER},
      {t: "Quiet. Just us talking.", tags: {calm: 3, cozy: 1}},
      {t: "Snow crunching, and a sled coming down a hill", needs: "sled-olympiaberg", tags: {snowhill: 9, outdoors: 1}}]},
    {q: "How much Christmas can you take?", dates: WINTER, a: [
      {t: "Bring on all of it.", tags: {festive: 3}},
      {t: "Some, but nothing tacky", tags: {alternative: 2, art: 1, festive: 1}},
      {t: "Not much. I'm here for the food.", tags: {hearty: 1, sharing: 1, adventurous: 1}}]},
    {q: "After eating, you want to...", slot: "afternoon", a: [
      {t: "Walk it off outside", tags: {outdoors: 3}},
      {t: "Look at something interesting", tags: {curious: 3, art: 1}},
      {t: "Play something", tags: {games: 3, lively: 1}},
      {t: "Lie down somewhere warm", tags: {homebody: 3, cozy: 1}},
      {t: "Get moving. Properly.", tags: {active: 4, outdoors: 1}},
      {t: "Race each other down a hill in the snow", needs: "sled-luitpold", tags: {sled: 9, active: 1}}]},
    {q: "How should the day end?", slot: "evening", a: [
      {t: "Dinner out with a glass of wine", eatOut: "dinner", until: "21:00", tags: {wine: 3, sharing: 1}},
      {t: "A proper cocktail somewhere classic", tags: {cocktails: 3, classic: 1, treat: 1}},
      {t: "Outside by a fire, late", until: "20:00", tags: {fire: 3, alternative: 1}},
      {t: "On the couch with a good film", tags: {homebody: 3, cozy: 1, film: 2}},
      {t: "Right in the middle of the lights and noise", until: "20:00", tags: {lively: 2, festive: 1}},
      {t: "Cooking together at home", food: "dinner", until: "21:00", tags: {cook: 6, cozy: 1}}]},
    {q: "Budget mood?", trip: {money: 1}, a: [
      {t: "Keep it sensible", tags: {value: 3}},
      {t: "Treat us.", tags: {treat: 3}},
      {t: "Whatever, surprise me", tags: {adventurous: 1, treat: 1}}]},
    {q: "How far would you go for a good brunch?", eatOut: "brunch", slot: "brunch", a: [
      {t: "Across the whole city", tags: {far: 2, adventurous: 1}},
      {t: "Somewhere central is fine", tags: {central: 2}},
      {t: "As close to home as possible", tags: {near: 3}}]},
    {q: "If we end up in a museum, what should be in it?", slot: "afternoon", until: "16:00", a: [
      {t: "Machines I can figure out", tags: {clever: 3, playful: 1}},
      {t: "An old mystery someone finally cracked", tags: {mystery: 3, story: 1}},
      {t: "Clever design I'd actually use", tags: {design: 3, clever: 1}},
      {t: "The big famous paintings", tags: {art: 3, oldmasters: 2}},
      {t: "Something strange I've never seen before", tags: {conceptual: 2, art: 1, adventurous: 1}},
      {t: "Let's not end up in a museum", tags: {curious: -3, outdoors: 1}, last: true},
      {t: "Somewhere a real king lived", tags: {royal: 3, story: 1}}]},
    {q: "Pick your hero for the day.", until: "18:00", a: [
      {t: "Sherlock Holmes", tags: {mystery: 4, clever: 1}},
      {t: "Arsène Lupin", tags: {heist: 5, clever: 1, classic: 1}},
      {t: "Kevin from Home Alone", tags: {homebody: 2, festive: 2, film: 1}},
      {t: "Nobody. Today I'm the hero.", tags: {adventurous: 2, active: 1}}]},
    // for a later day the forecast answers this one; on the day itself what he sees counts more
    {q: "Look outside. What's the sky doing?", sky: "munich", pos: -1, until: "16:15", a: [
      {t: "Blue, or nearly", sky: "clear", tags: {outdoors: 2, views: 1}},
      {t: "It's snowing.", sky: "snow", tags: {cozy: 1, outdoors: 1}},
      {t: "Grey, but dry", sky: "cloud", tags: {curious: 1}},
      {t: "It's raining.", sky: "rain", tags: {indoors: 2, cozy: 1, outdoors: -3}},
      {t: "No idea. We're still in bed.", until: "12:00", last: true, tags: {homebody: 1, calm: 1}}]},
    {q: "What sounds good for lunch?", eatOut: "lunch", noon: true, pos: 1.5, a: [
      {t: "A big steaming bowl of something", tags: {lunchbowl: 5}},
      {t: "Lots of dishes to share", tags: {lunchshare: 5}},
      {t: "A grand old coffee house", tags: {lunchclassic: 5}},
      {t: "Breakfast, just later", hadnt: "brunch", tags: {latebreakfast: 5}},
      {t: "We've already eaten.", from: "12:45", ate: "lunch", last: true}]}
  ],
  days: {
    mon: {about: "On Mondays many museums are closed, but the Deutsches Museum, the Kunsthalle and the Residenz are open."},
    sun: {about: "On Sundays the shops are shut, but the Pinakotheken cost next to nothing."},
    "12-24": {about: "Christmas Eve: the museums are closed, and the shops shut at 14:00.",
              note: "It's Christmas Eve, so many restaurants close in the afternoon. Call before you go, or eat at home."},
    "12-25": {about: "Christmas Day: shops and most museums are closed, but the ice rinks are open.",
              note: "It's Christmas Day, so some cafés and restaurants are closed. Call before you go."},
    "12-26": {about: "The second day of Christmas: shops are shut, but most museums are open again.",
              note: "It's a public holiday, so some cafés and restaurants are closed. Call before you go."},
    "12-31": {about: "New Year's Eve: most museums are closed, and shops and ice rinks shut early.",
              note: "It's New Year's Eve, so many restaurants serve a set menu and need booking well ahead."},
    "01-01": {about: "New Year's Day. Sleep in: nothing starts before 11:00. Shops and many museums are closed.", from: "11:00",
              note: "It's New Year's Day, so some cafés and restaurants are closed. Call before you go."}
  }
}};
// the other public holidays in Munich, the ones that move for the next years
["01-06", "05-01", "08-15", "10-03", "11-01", "2027-03-26", "2027-03-29", "2027-05-06", "2027-05-17", "2027-05-27", "2028-04-14", "2028-04-17", "2028-05-25", "2028-06-05", "2028-06-15"].forEach(function (d) {
  CITIES.munich.days[d] = {about: "It's a public holiday, so the shops are shut.", note: "It's a public holiday, so some cafés and restaurants are closed. Call before you go."};
});

/* FILMS are the films "A film at home" can suggest. Each has: title, year, mins (how long it runs), what (one
   line for him), and tags for what it's like. Films under 100 minutes count as short and from 125 minutes as
   long, so the "How awake are you?" answers work on their own.
   Tags: festive (3 Christmas, 1 wintry), funny, warm, mystery, clever, exciting, machines (inventions and how
   things work), design (beautifully designed), animated, classic (an old classic).
   Take a film out once you've seen it together. Left out on purpose: films already planned for another
   day, films you've seen (It's a Wonderful Life, The Shop Around the Corner, the Paddington films), Elf,
   Love Actually and anything by Agatha Christie (not your kind of film), anything Harry Potter, and anything scary, dark or violent: the
   feeling to go for is It's a Wonderful Life, Home Alone and Klaus.
   FILM_QUIZ: the questions he answers to pick one. taste counts like an answer before he starts. */
window.FILMS = [
  {id: "klaus", title: "Klaus", year: 2019, mins: 96,
   what: "A lazy postman sent to a frozen island befriends a lonely toymaker, and between them they end up inventing Christmas. Hand drawn and beautiful.",
   tags: {festive: 3, warm: 3, funny: 2, animated: 3, design: 2, exciting: 1}},
  {id: "tokyo-godfathers", title: "Tokyo Godfathers", year: 2003, mins: 92,
   what: "Three homeless friends find a baby abandoned on Christmas Eve and search snowy Tokyo for her parents. Animated, funny and full of coincidences.",
   tags: {festive: 3, warm: 3, funny: 2, mystery: 1, animated: 3}},
  {id: "jingle-jangle", title: "Jingle Jangle: A Christmas Journey", year: 2020, mins: 122,
   what: "A toymaker whose best invention was stolen by his apprentice gets his spark back when his clever granddaughter turns up. A musical full of clockwork toys.",
   tags: {festive: 3, machines: 3, design: 2, warm: 2}},
  {id: "miracle-34th-street", title: "Miracle on 34th Street", year: 1947, mins: 96,
   what: "A department store Santa says he really is Santa Claus, and it ends up in court. Black and white.",
   tags: {festive: 3, warm: 2, funny: 2, classic: 3, clever: 1}},
  {id: "man-who-invented-christmas", title: "The Man Who Invented Christmas", year: 2017, mins: 104,
   what: "Charles Dickens is broke and has six weeks to write A Christmas Carol, while Scrooge keeps turning up in his study to argue.",
   tags: {festive: 3, warm: 2, clever: 1, funny: 1}},
  {id: "bishops-wife", title: "The Bishop's Wife", year: 1947, mins: 109,
   what: "A bishop prays for help with his cathedral, and an angel played by Cary Grant turns up and charms everyone, the bishop's wife included. Black and white.",
   tags: {festive: 3, warm: 3, funny: 2, classic: 3}},
  {id: "scrooge-1951", title: "Scrooge", year: 1951, mins: 86,
   what: "A Christmas Carol with Alastair Sim, often called the best Scrooge on film. Black and white.",
   tags: {festive: 3, warm: 2, classic: 3}},
  {id: "white-christmas", title: "White Christmas", year: 1954, mins: 120,
   what: "Two singing stars put on a Christmas show to save their old army general's ski lodge in Vermont, where it just won't snow. Bing Crosby, songs and dancing.",
   tags: {festive: 3, warm: 3, funny: 1, classic: 2}},
  {id: "polar-express", title: "The Polar Express", year: 2004, mins: 100,
   what: "On Christmas Eve a boy who's starting to doubt Santa gets on a steam train that stops outside his house, bound for the North Pole.",
   tags: {festive: 3, warm: 2, exciting: 2, machines: 2, animated: 3}},
  {id: "christmas-chronicles", title: "The Christmas Chronicles", year: 2018, mins: 104,
   what: "Two kids try to catch Santa on camera, crash his sleigh, and have one night to help him save Christmas. Kurt Russell is a very cool Santa.",
   tags: {festive: 3, funny: 2, exciting: 2, warm: 2}},
  {id: "muppet-christmas-carol", title: "The Muppet Christmas Carol", year: 1992, mins: 85,
   what: "Dickens' ghost story told by the Muppets, with Michael Caine playing Scrooge completely straight.",
   tags: {festive: 3, funny: 2, warm: 2, classic: 1}},
  {id: "arthur-christmas", title: "Arthur Christmas", year: 2011, mins: 97,
   what: "Santa's high tech delivery operation misses one child, so his clumsy younger son sets off in an old sleigh to put it right.",
   tags: {festive: 3, funny: 3, machines: 2, animated: 3, warm: 1, exciting: 2}},
  {id: "holdovers", title: "The Holdovers", year: 2023, mins: 133,
   what: "A grumpy teacher is stuck at his boarding school over Christmas 1970 with one student and the cook. Funny and bittersweet.",
   tags: {festive: 2, warm: 3, funny: 1}},
  {id: "hugo", title: "Hugo", year: 2011, mins: 126,
   what: "A boy who secretly keeps the clocks running in a Paris station tries to fix a broken clockwork man, and finds a mystery about a forgotten film pioneer.",
   tags: {machines: 3, mystery: 2, design: 2, warm: 2, festive: 1}},
  {id: "knives-out", title: "Knives Out", year: 2019, mins: 130,
   what: "A famous crime writer is found dead after his birthday party, and everyone in his awful family has a motive.",
   tags: {mystery: 3, clever: 3, funny: 2}},
  {id: "back-to-the-future", title: "Back to the Future", year: 1985, mins: 116,
   what: "A teenager lands in 1955 in a scientist's time machine and has to make sure his parents still fall in love.",
   tags: {machines: 3, funny: 2, exciting: 2, clever: 1}},
  {id: "grand-budapest", title: "The Grand Budapest Hotel", year: 2014, mins: 99,
   what: "A hotel concierge and his lobby boy get caught up in a stolen painting and a murder, up in the snowy mountains. Every shot looks designed.",
   tags: {design: 3, funny: 3, mystery: 1, festive: 1}},
  {id: "vengeance-most-fowl", title: "Wallace & Gromit: Vengeance Most Fowl", year: 2024, mins: 79,
   what: "Wallace invents a smart garden gnome, and an old enemy, the penguin, has plans for it.",
   tags: {machines: 3, funny: 3, animated: 3, clever: 1}},
  {id: "apollo-13", title: "Apollo 13", year: 1995, mins: 140,
   what: "An oxygen tank explodes on the way to the moon, and engineers on the ground have to work out how to bring three astronauts home.",
   tags: {clever: 3, exciting: 3, machines: 2}},
];

window.FILM_QUIZ = {
  taste: {clever: 1},
  questions: [
    {q: "What kind of film night is it?", a: [
      {t: "Christmas, all the way", tags: {festive: 3}},
      {t: "Wintry is enough", tags: {festive: 1}},
      {t: "No Christmas for once", tags: {festive: -2}}]},
    {q: "What should the film do?", a: [
      {t: "Make me laugh", tags: {funny: 3}},
      {t: "Keep me guessing", tags: {mystery: 3, clever: 1}},
      {t: "Take me on an adventure", tags: {exciting: 3}},
      {t: "Warm my heart", tags: {warm: 3}},
      {t: "Show me how something works", tags: {machines: 3, clever: 1}}]},
    {q: "How awake are you?", a: [
      {t: "Wide awake. Long and twisty is fine.", tags: {long: 1, clever: 1}},
      {t: "Awake enough for a normal film", tags: {long: -1}},
      {t: "Half asleep. Keep it short.", tags: {short: 3, long: -3}}]},
    {q: "Pick a look.", a: [
      {t: "Drawn or stop motion", tags: {animated: 3}},
      {t: "An old classic", tags: {classic: 3}},
      {t: "Something beautifully designed", tags: {design: 3}},
      {t: "Don't care. Just a good story.", tags: {}}]}
  ]
};

/* CHALLENGES fill the little bag on each stop, like the city challenge date: he taps it and draws one.
   A stop draws from its own place first, then its kind (museum, market, ice, puzzle, film), then its time of
   day, then the ones that fit anywhere. Add or remove lines freely. A plan with challenges: false has no bag. */
window.CHALLENGES = {
  place: {
    pussers: ["Order each other's drink using only the menu descriptions, then guess what's in it.",
      "Toast to something that went wrong this year and turned out fine."],
    vazi: ["Order one dish neither of you can pronounce, and ask for it without coriander."],
    takumi: ["Each of you orders the other's bowl. No vetoes.", "Guess what's in the other one's broth from one spoonful."],
    boulangerie: ["Each of you picks a pastry for the other. The other guesses what it is from the first bite."],
    "home-brunch": ["Each of you makes one plate for the other. No peeking until it's on the table."],
    "home-dinner": ["One of you cooks, the other may only say yes, chef. Swap after ten minutes.",
      "Name tonight's dinner and announce it like the head waiter of a grand hotel."],
    walk: ["Plan your dream house out loud, room by room, until you're back where you started.",
      "Each of you hums a song that fits this walk. The other has to guess it."],
    nap: ["Read the next chapter of Lupin aloud, taking turns every page.",
      "Do one page of the puzzle book together. Only one of you holds the pen."],
    utting: ["Find a spot by the fire and tell each other your best memory from this year."],
    werksviertel: ["Ride the Ferris wheel and take turns pointing out places in Munich that are part of your story together.",
      "Whoever loses the first round of Eisstock tells the other a memory of the two of you they've never said out loud."],
    tollwood: ["Find a spot by a fire and tell each other your best memory from this year.",
      "Buy the other a treat without saying what it is. They have to guess it by taste."]
  },
  kind: {
    museum: ["Lupin challenge: pick the one thing you'd steal from here and plan the heist out loud. The other one has to find the flaw.",
      "Pick one object and invent the secret story behind it. The best story wins the first drink tonight.",
      "Give each other a one minute tour of one room as the world's most confident guide. Facts optional."],
    market: ["Buy the other a treat under €5 without saying what it is. They have to guess it by taste.",
      "Stand still, close your eyes and name everything you can smell. Most smells wins."],
    ice: ["Hold hands for a whole lap. If one falls, both fall.",
      "Invent a figure skating move, give it a name and try it once."],
    puzzle: ["Before you start, each of you bets on who cracks the last puzzle. The loser buys the first drink tonight.",
      "Holmes and Watson rule: whoever has an idea has to explain it out loud before trying it.",
      "Afterwards, each of you names the moment the other was cleverest."],
    film: ["Call the twist before it happens. A point for every one you get right.",
      "Pick the snacks for each other, without asking."]
  },
  slot: {
    brunch: ["Each of you picks one thing for the other to try. No swapping.",
      "Guess what the other will order before they say it. A wrong guess pays a compliment.",
      "Tell the story of how you met, but from the other one's side."],
    evening: ["Tell each other the best moment of today, then the funniest."]
  },
  any: ["Give each other a new nickname for the rest of the day. No vetoes.",
    "Each of you tells the other something small you've never mentioned before.",
    "Holmes rule: work out one thing about the other's week that they haven't told you. A right guess wins.",
    "Agree on a secret code word. The first one to slip it into a sentence with a stranger wins.",
    "Say three things from this year you're proud of the other for.",
    "Each of you predicts how tonight ends. Save it in your notes and compare at bedtime.",
    "For the next hour the word actually is banned. Whoever slips owes the other a compliment.",
    "Plan your next trip together in five minutes flat, out loud and without phones.",
    "Ask each other what a perfectly lazy Sunday would look like. Both answer properly."]
};


/* ======================================================================================================
   AOSTA: Christmas and New Year 2026 in Aosta, from Thursday 24 December 2026 to Friday 1 January 2027.
   Munich stays as it is. Each Aosta day is its own plan (below), and he picks the day at #where in the app.

   AOSTA is the places library for these days, with the same fields as PLACES, plus:
   - drive: minutes by car from Aosta (0 for places in town), and side: which way it lies, up the valley (west),
     down it (east), up a side valley (south) or towards the Great St Bernard (north). The planner works out the drive between two stops from these,
     so a day never has Courmayeur at 15:00 and Bard at 15:30. A pair's travel still wins.
   The day out (slot "out") is the morning's trip. Its time is when you get there, so leave Aosta earlier by the
   drive. Restaurants are flexible (about), because nothing is booked: book once the day is planned.
   A place already planned for another Aosta day counts less, so the days don't repeat each other:
   - once: true for a trip you'd only make once on the holiday (the Skyway, a castle). It only comes back if
     the answers really want it.
   - again: true for something that's fine to do every day (the market, a film at the flat). It doesn't count less.
   Anything else (a restaurant, the wine bar) counts a little less.
   Holiday hours were checked in December 2026 where they were published. Where they weren't yet, the day's
   note says to book ahead. The Aosta quiz is in CITIES.aosta, below. */

window.AOSTA = [
  // Breakfast
  {id: "ao-breakfast", home: true, again: true, slots: ["breakfast"], at: {breakfast: "09:00"}, stay: 45, about: true, kind: "breakfast", drive: 0,
   name: "Breakfast at the flat", where: "Where you're staying",
   pitch: "Coffee from the moka pot, bread and jam, and the day ahead over a second cup.",
   facts: ["Nothing to book"],
   tags: {pyjamas: 4, homebody: 1, calm: 1, value: 2}},
  // lunch and dinner at the flat, only on a day when they say they have food for it
  {id: "ao-lunch", home: true, kitchen: true, again: true, slots: ["lunch"], at: {lunch: "12:30"}, stay: 60, about: true, kind: "kitchen", drive: 0,
   name: "Lunch at the flat", where: "Where you're staying",
   pitch: "Whatever you've got in the kitchen, at your own table and in your own time. No menu, no bill, and nobody needs the table back.",
   facts: ["Nothing to book"],
   tags: {calm: 1, cozy: 1, value: 1}},
  {id: "ao-dinner", home: true, kitchen: true, again: true, slots: ["evening"], at: {evening: "19:00"}, stay: 105, about: true, kind: "cooking", drive: 0,
   name: "Dinner at the flat", where: "Where you're staying",
   pitch: "Cook what you've got, put some music on and set the table properly. No booking, no parking, and you can stay in your socks.",
   facts: ["Nothing to book"],
   tags: {cook: 4, homebody: 2, cozy: 2, calm: 2, value: 2, hearty: 1}},
  {id: "ao-slow", home: true, again: true, slots: ["breakfast"], at: {breakfast: "09:00"}, stay: 180, about: true, kind: "home", drive: 0,
   name: "A slow morning", where: "Where you're staying",
   pitch: "No alarm and no plans until lunch. Sleep in, have breakfast whenever, read the next chapter of Lupin together, or do a page of the puzzle book.",
   facts: ["Nothing to book"],
   open: {hours: {other: ["07:00", "14:30"]}},
   tags: {sleepin: 4, homebody: 2, calm: 2, cozy: 1, active: -2}},
  {id: "ao-mafrica", ll: [45.7367, 7.3185], eats: true, slots: ["breakfast", "afternoon"], at: {breakfast: "09:00", afternoon: "16:00"}, stay: 45, about: true, kind: "cafe", drive: 0,
   name: "Pasticceria Mafrica", where: "Via de Tillier 38, in the old town", maps: "Pasticceria Mafrica, Via Jean Baptiste de Tillier 38, Aosta",
   pitch: "A family pastry shop and bar in the middle of the old town, one of the four bars in Aosta that Gambero Rosso says not to miss. Strong espresso, butter croissants, krapfen, kipferl and pain au chocolat, and upstairs a little room with a big window onto the mountains. Across the street, at number 31, the same family has a chocolate shop and gelateria.",
   facts: ["Two Torte, the second highest mark, in Gambero Rosso's guide to Italy's pastry shops", "Its holiday opening hours weren't published, so check before you go"],
   words: ["bakery", "pastry", "croissant", "krapfen"],
   tags: {coffee: 4, sweet: 2, classic: 2, views: 1, town: 1},
   slotTags: {afternoon: {sweet: 4, cozy: 2, treat: 1, classic: 1, views: 1, town: 2, indoors: 1}}},
  {id: "ao-bovio", ll: [45.7376, 7.3212], eats: true, slots: ["breakfast", "afternoon"], at: {breakfast: "09:00", afternoon: "16:00"}, stay: 45, about: true, kind: "cafe", drive: 0,
   name: "La Pâtisserie Bovio", where: "Piazza Chanoux 34, the main square", maps: "La Pâtisserie Bovio, Piazza Émile Chanoux 34, Aosta",
   pitch: "Bakers in Aosta since 1927. Their bar and pastry shop on the main square does breakfast looking out at the Christmas market, and in the afternoon hot chocolate and ice cream.",
   facts: ["Vegan croissants and plant milk too", "Another of the four bars in Aosta that Gambero Rosso says not to miss", "Its holiday opening hours weren't published, so check before you go"],
   words: ["bakery", "bakers", "pastry", "croissant"],
   tags: {coffee: 4, classic: 2, sweet: 1, veggie: 1, festive: 1, town: 1},
   slotTags: {afternoon: {sweet: 4, cozy: 2, classic: 1, festive: 1, veggie: 1, town: 2, indoors: 1}}},
  {id: "ao-quot", short: "Quot", ll: [45.7373, 7.3206], eats: true, slots: ["breakfast"], at: {breakfast: "10:00"}, stay: 75, about: true, kind: "cafe", drive: 0,
   name: "A late breakfast at Quot", where: "Piazza Chanoux 12, the main square", maps: "Quot Café Green Bar, Piazza Émile Chanoux 12, Aosta",
   pitch: "The closest Aosta gets to brunch. A café bar on the main square with a green menu: vegetarian sandwiches, quinoa salads and fresh pasta as well as coffee and pastries, so a slow breakfast can turn into an early lunch.",
   facts: ["Plenty of vegetarian dishes", "Closed on Thursdays, according to the tourist board"],
   open: {days: ["mon", "tue", "wed", "fri", "sat", "sun"], hours: {sun: ["08:00", "23:59"], other: ["07:30", "23:59"]}},
   tags: {brunch: 4, veggie: 2, calm: 1, town: 1}},
  {id: "ao-arc", small: true, ll: [45.7386, 7.3262], eats: true, slots: ["breakfast", "afternoon"], at: {breakfast: "09:00", afternoon: "16:00"}, stay: 45, about: true, kind: "cafe", drive: 0,
   name: "Café de l'Arc", where: "Via Sant'Anselmo 130, by the Arco d'Augusto", maps: "Café de l'Arc, Via Sant'Anselmo 130, Aosta",
   pitch: "A little café beside the Roman arch, at the far end of the old town's main street. A good place to start or end a wander.",
   facts: ["Usually open from 7:30, closed on Thursdays", "Its holiday opening hours weren't published, so call first: +39 375 774 0780"],
   open: {days: ["mon", "tue", "wed", "fri", "sat", "sun"], hours: {other: ["07:30", "21:00"]}},
   tags: {coffee: 3, wander: 1, calm: 1, value: 1, town: 1},
   slotTags: {afternoon: {sweet: 2, wander: 1, calm: 1, value: 1, town: 2, indoors: 1}}},
  {id: "ao-portofino", ll: [45.7380, 7.3233], eats: true, slots: ["breakfast", "afternoon"], at: {breakfast: "09:30", afternoon: "16:00"}, stay: 45, about: true, kind: "cafe", drive: 0,
   name: "Portofino Boutique Café", where: "Via Sant'Anselmo 6b, by the Porta Praetoria", maps: "Portofino Boutique Café, Via Sant'Anselmo 6b, Aosta",
   pitch: "A café joined to a clothes boutique, right by the Roman gate. It opens a little later than the others, so it suits a slow start.",
   facts: ["Usually open from 9:00, closed on Mondays", "Its holiday opening hours weren't published, so call first: +39 0165 040405"],
   open: {days: ["tue", "wed", "thu", "fri", "sat", "sun"], hours: {other: ["09:00", "21:00"]}},
   tags: {coffee: 3, calm: 1, treat: 1, town: 1},
   slotTags: {afternoon: {sweet: 2, treat: 1, calm: 1, town: 2, indoors: 1}}},
  {id: "ao-cafe-theatre", small: true, ll: [45.7382, 7.3210], eats: true, slots: ["breakfast", "afternoon"], at: {breakfast: "09:00", afternoon: "16:00"}, stay: 45, about: true, kind: "cafe", drive: 0,
   name: "Café du Théâtre", where: "Rue Xavier de Maistre 11, in the old town", maps: "Café du Théâtre, Rue Xavier de Maistre 11, Aosta",
   pitch: "A small coffee bar in the old town, a minute or two from Piazza Chanoux.",
   facts: ["Closed on Christmas Day", {t: "Only open from 14:30 to 20:00 today", dates: [["12-26", "12-26"]]}, {t: "Open 10:00 to 17:00 today", dates: [["2026-12-27", "2026-12-27"]]},
     {t: "Open 8:00 to 20:00 today", dates: [["2026-12-28", "2026-12-30"]]}, {t: "Its hours over New Year weren't published, so call first", dates: [["12-31", "01-01"]]}, "Phone: +39 327 662 6500"],
   open: {closedOn: ["12-25"], hours: {sun: ["10:00", "17:00"], other: ["08:00", "20:00"], "12-24": ["08:00", "17:00"], "12-26": ["14:30", "20:00"]}},
   tags: {coffee: 3, classic: 1, calm: 1, town: 1},
   slotTags: {afternoon: {sweet: 2, classic: 1, calm: 1, town: 2, indoors: 1}}},

  // The day out
  {id: "ao-skyway", cost: 3, short: "the Skyway", bus: "Buses run from Aosta's bus station to Courmayeur. The cable car is 4 km further, by local bus or taxi.", ll: [45.8141, 6.9567], once: true, slots: ["out"], at: {out: "10:00"}, stay: 270, fed: true, about: true, kind: "mountain", drive: 45, side: "west",
   name: "Skyway Monte Bianco", where: "Pontal d'Entrèves, just past Courmayeur", maps: "Skyway Monte Bianco, Strada Statale 26 dir 48, Courmayeur",
   pitch: "Up Mont Blanc in cable cars whose cabins turn a full circle on the way, from 1,300 m to the crystal shaped station at Punta Helbronner, 3,466 m up. From the round terrace at the top you look straight at the Dente del Gigante, the Grandes Jorasses and the highest peaks of the western Alps. Up there are a bar, a crystal exhibition and Europe's highest bookshop.",
   facts: ["About 45 minutes' drive from Aosta",
     {t: "Return to the top €60 each online, about €5 more at the ticket office. The last round trip starts at 14:30", dates: [["2026-12-24", "2026-12-26"]]},
     {t: "Return to the top €64 each online, about €5 more at the ticket office. The last round trip starts at 15:30", dates: [["2026-12-27", "2027-01-06"]]},
     "Book a departure time online and be there 15 minutes before", "Only worth it on a clear day, and strong wind can stop it, so look at the webcams on montebianco.com before you leave",
     "It's much colder at the top than in the valley, so bring warm layers"],
   weather: {at: "montblanc", clear: true, wind: 100, what: "the cable car"},
   open: {dates: [["2026-12-05", "2027-04-18"]], hours: {sat: ["08:30", "16:30"], sun: ["08:30", "16:30"], other: ["08:30", "15:30"]},
          periods: [{dates: [["2026-12-27", "2027-01-06"]], hours: {other: ["08:30", "16:30"]}}]},
   tags: {clear: 4, views: 4, adventurous: 2, treat: 2, clever: 1, outdoors: 1, active: 1, drive: 2, homebody: -3}},
  {id: "ao-pila", short: "the gondola", ll: [45.7318, 7.3215], once: true, slots: ["out"], at: {out: "10:00"}, stay: 240, fed: true, about: true, kind: ["mountain", "gondola"], drive: 0,
   name: "Up to the Stella di Pila by gondola", where: "The gondola leaves from Aosta itself", maps: "Telecabina Aosta Pila, Aosta",
   park: "Park for free in the big car park at the gondola station, behind the railway station.",
   pitch: "No driving today. A gondola takes you from Aosta up to Pila in 18 minutes, and since last winter a second one carries on to the Stella di Pila at 2,723 m, on the ridge towards the Cogne valley. Lunch up top with the whole valley below you, a short walk in the snow at Pila, then float back down into town.",
   facts: ["Two gondolas, about half an hour from town to the top", "There's a gondola only ticket for people who don't ski. Last winter it came with a three course lunch at the bistro up top",
     "The one from Aosta runs 8:15 to 17:30, and until 23:30 from 26 December to 5 January. The upper one runs 8:45 to 16:45, so go up in the morning",
     "Wind can stop them, so check they're running: +39 0165 521148", "Bring warm layers and shoes with good grip",
     "There were 20 to 50 cm of snow on 24 December, so it can be patchy down at the village and better up top",
     {t: "Behind the station at Pila is Fun Park Chacard, with short runs for sleds and tubes. Open 9:30 to 16:45, €16 each with the tubes, and sleds are a rental on top", weather: {at: "pila", cold: 3, snow: 10, rain: 2}}],
   weather: {at: "pila", clear: true, wind: 70, what: "the gondola"},
   open: {dates: [["2026-12-04", "2027-05-02"]], hours: {other: ["08:15", "16:45"]}},
   tags: {views: 3, clear: 3, snow: 2, outdoors: 2, town: 2, adventurous: 1, treat: 1, value: 1, homebody: -2}},
  // Two sledding days. Each has its own answer in its own question: the picture of lunch in the snow leads to
  // Dolonne, the ten year old's wish to Flassin. Both only come up when it's cold enough and there's snow.
  {id: "ao-dolonne", short: "Dolonne", bus: "Buses run from Aosta's bus station to Courmayeur, and Dolonne is about 20 minutes from there on foot.", ll: [45.7905, 6.9625], slots: ["out"], at: {out: "10:30"}, stay: 210, fed: true, about: true, kind: ["sled", "mountain"], drive: 40, side: "west",
   name: "Sleds and lunch in the snow at Dolonne", where: "Dolonne, on the edge of Courmayeur", maps: "Telecabina Dolonne, Strada Dolonne La Villette 1b, Courmayeur",
   pitch: "Everything in one spot at the foot of Mont Blanc. Slide down the bob and tube runs at Fun Park Dolonne and let the moving carpet bring you back up. Then take the gondola from right next door up to Plan Chécrouit, at 1,704 m, where the snow is deeper and there are bars and restaurants for a long lunch. On a clear day Mont Blanc is right in front of you.",
   facts: ["About 40 minutes' drive from Aosta", "Park under cover at the gondola, €2.50 an hour",
     "The fun park is a family one, so expect short runs. Usually open 9:00 to 16:30, but call before you leave: +39 366 2686776",
     "The gondola runs 8:25 to 17:00 over the holidays. A return trip on foot is €22 each",
     "The ski area had 60 to 120 cm of snow on 24 December. Dolonne itself is much lower, at about 1,200 m, so it has less"],
   weather: {at: "courmayeur", cold: 3, snow: 10, rain: 2, what: "sledding"},
   open: {dates: [["2026-12-25", "2027-01-10"]], hours: {other: ["09:00", "16:30"]}},
   words: ["sled", "sledding", "sledging", "sledge", "toboggan", "tubing", "bob", "schlitten", "rodeln", "snow", "schnee", "gondola"],
   tags: {blanc: 5, sled: 1, views: 1, snow: 1, outdoors: 1, treat: 1, drive: 1, homebody: -2}},
  {id: "ao-flassin", ll: [45.8215, 7.2075], slots: ["out", "afternoon"], at: {out: "10:30", afternoon: "13:30"}, stay: 150, fed: true, about: true, kind: "sled", drive: 25, side: "north",
   name: "Sledding at Flassin", where: "Flassin, Saint-Oyen, towards the Great St Bernard", maps: "Snow Park Flassin, Saint-Oyen",
   pitch: "The one for real sledding. A big snow park below the Great St Bernard with a 300 m sled run, more runs for bobs, tubes and snow bikes, and moving carpets that take you back up, for adults as much as for children. The cross-country hut next door has a bar and restaurant to thaw out in.",
   facts: ["About 25 minutes' drive from Aosta, and you park right in front", "€16 each, open 10:00 to 16:30. In quieter weeks it's closed on Mondays and Tuesdays",
     "It was due to open at Christmas, but no date was published, so call before you leave: +39 0165 524299",
     "The cross-country trails there have been open since 23 December, and Crévacol, the ski area up the road, had 40 to 85 cm of snow on the 24th",
     "The long icy run beside it is a race track and only open with an instructor"],
   weather: {at: "flassin", cold: 3, snow: 10, rain: 2, what: "sledding"},
   open: {dates: [["2026-12-25", "2027-03-29"]], hours: {other: ["10:00", "16:30"]}},
   tags: {sled: 5, active: 1, snow: 1, outdoors: 1, value: 1, drive: 1, homebody: -2}},
  {id: "ao-lillaz", short: "the waterfalls of Lillaz", bus: "Buses run from Aosta to Cogne. Lillaz is 3 km further, by local bus or along the flat valley floor on foot.", ll: [45.5935, 7.3895], onFoot: 40, once: true, slots: ["out"], at: {out: "10:30"}, stay: 210, fed: true, about: true, kind: "nature", drive: 45, side: "south",
   name: "The frozen waterfalls of Lillaz, and Cogne", where: "Lillaz, 3 km past Cogne, in the Gran Paradiso", maps: "Cascate di Lillaz, Cogne",
   pitch: "Up a quiet side valley into the Gran Paradiso national park. From the hamlet of Lillaz an easy path leads to waterfalls that freeze into walls of blue ice in winter. Afterwards, lunch in Cogne, a mountain village around a huge meadow facing the Gran Paradiso peaks.",
   facts: ["About 45 minutes' drive from Aosta, the last part up a winding mountain road", "An easy walk, about 20 minutes each way between the car park at Lillaz and the foot of the falls",
     "The path can be icy, so wear shoes with good grip", "It's dark by about 17:00, so go in the morning", "Free"],
   // the falls only freeze when it stays cold
   weather: {at: "cogne", cold: 2, rain: 1, what: "frozen waterfalls"},
   // daylight: the walk and lunch have to fit before it gets dark
   open: {hours: {other: ["09:00", "16:30"]}},
   tags: {nature: 4, outdoors: 3, calm: 2, snow: 2, value: 3, views: 2, clear: 1, active: 1, drive: 2, homebody: -2}},
  {id: "ao-qcterme", cost: 3, age: 14, bus: "The buses from Aosta's bus station to Courmayeur stop in Pré-Saint-Didier, near the baths.", ll: [45.7620, 6.9845], once: true, slots: ["out", "afternoon", "evening"], at: {out: "10:30", afternoon: "15:30", evening: "18:30"}, stay: 180, about: true, kind: "spa", drive: 35, side: "west",
   name: "Hot pools at QC Terme Pré-Saint-Didier", where: "Pré-Saint-Didier, below Courmayeur", maps: "QC Terme Pré-Saint-Didier, Allée des Thermes, Pré-Saint-Didier",
   pitch: "A thermal spa in an old bath house at the foot of Mont Blanc. The best part is outside: steaming hot pools in the snow with the mountains all round. Inside there are saunas, steam rooms, waterfalls and quiet rooms to lie down in, about 40 things to try in all.",
   facts: ["About 35 minutes' drive from Aosta", "Day entry from about €65 each, less in the evening. Book ahead, it sells out over the holidays",
     "Bathrobe, towel and slippers are included, and an aperitivo in the evening", "Only for 14 and over",
     {t: "On New Year's Eve it closes at 21:00", dates: [["12-31", "12-31"]]}],
   open: {hours: {other: ["09:00", "22:00"], "12-31": ["09:00", "21:00"]}},
   tags: {spa: 4, calm: 3, treat: 2, cozy: 2, snow: 2, indoors: 1, near: 1, drive: 1, active: -1},
   slotTags: {evening: {spa: 4, calm: 3, treat: 3, cozy: 3, snow: 2, wine: 1, near: 1, drive: 1, homebody: -1}}},
  {id: "ao-fenis", ll: [45.7367, 7.4931], once: true, slots: ["out", "afternoon"], at: {out: "10:30", afternoon: "14:30"}, stay: 75, about: true, kind: "castle", drive: 20, side: "east",
   name: "Fénis Castle", where: "Fénis, down the valley", maps: "Castello di Fénis, Fénis",
   pitch: "The fairy tale castle of the valley: towers, two rings of battlements, and a courtyard with wooden balconies where painted wise men hold up scrolls of advice in old French. The Challant family built it as their showpiece in the 1300s.",
   facts: ["About 20 minutes' drive from Aosta", "Guided visits only, every half hour, €10 each. The last one starts half an hour before closing", "Open 10:00 to 13:00 and 14:00 to 17:00, closed on Mondays"],
   open: {days: ["tue", "wed", "thu", "fri", "sat", "sun"], hours: {other: ["10:00", "17:00"]}, break: ["12:45", "14:00"], closedOn: ["12-25", "01-01"]},
   tags: {castle: 4, story: 3, curious: 2, mystery: 1, indoors: 1, near: 2, value: 1, drive: 1}},
  {id: "ao-issogne", ll: [45.6545, 7.6862], once: true, slots: ["out", "afternoon"], at: {out: "10:30", afternoon: "14:00"}, stay: 75, about: true, kind: "castle", drive: 40, side: "east",
   name: "Issogne Castle", where: "Issogne, ten minutes from Bard", maps: "Castello di Issogne, Issogne",
   pitch: "Less fortress, more Renaissance home. Under the arches of the courtyard, paintings from around 1500 show everyday life in the valley: a market, a tailor, an apothecary, a baker and the guard room. In the middle stands an iron fountain shaped like a pomegranate tree.",
   facts: ["About 40 minutes' drive from Aosta, ten minutes from the Forte di Bard", "Guided visits every half hour, €10 each", "Open 10:00 to 13:00 and 14:00 to 17:00, closed on Mondays"],
   open: {days: ["tue", "wed", "thu", "fri", "sat", "sun"], hours: {other: ["10:00", "17:00"]}, break: ["12:15", "14:00"], closedOn: ["12-25", "01-01"]},
   tags: {castle: 4, story: 3, curious: 3, clever: 1, indoors: 1, drive: 2}},
  {id: "ao-sarre", short: "the hunting lodge at Sarre", ll: [45.7168, 7.2593], once: true, slots: ["out", "afternoon"], at: {out: "10:30", afternoon: "14:30"}, stay: 75, about: true, kind: "castle", drive: 10, side: "west",
   name: "The royal hunting lodge at Sarre", where: "Sarre, just west of Aosta", maps: "Castello Reale di Sarre, Sarre",
   pitch: "The Savoy kings came to the valley to hunt ibex, and this was their lodge. One gallery is lined with hundreds of ibex and chamois horns, and upstairs are the royal rooms.",
   facts: ["Ten minutes' drive from Aosta", "€8 each, with guided visits every half hour", "Open 10:00 to 13:00 and 14:00 to 17:00, closed on Mondays"],
   open: {days: ["tue", "wed", "thu", "fri", "sat", "sun"], hours: {other: ["10:00", "17:00"]}, break: ["12:15", "14:00"], closedOn: ["12-25", "01-01"]},
   tags: {royal: 3, castle: 3, story: 2, curious: 1, indoors: 1, near: 3}},
  {id: "ao-aymavilles", ll: [45.7012, 7.2488], once: true, slots: ["out", "afternoon"], at: {out: "10:30", afternoon: "14:30"}, stay: 75, about: true, kind: "castle", drive: 10, side: "south",
   name: "Aymavilles Castle", where: "Aymavilles, where the road to Cogne starts", maps: "Castello di Aymavilles, Aymavilles",
   pitch: "A white castle on a hill of vineyards: a medieval fortress with four round towers that the Challant family turned into an elegant home in the 1700s, with balustrades and balconies. It reopened in 2022 after 18 years of restoration. Inside are 18 rooms on four floors with the collections of the Académie Saint-Anselme, the valley's old learned society, and round it a terraced park.",
   facts: ["Ten minutes' drive from Aosta", "€10 each, and you go round on your own. Allow about an hour", "Open 10:00 to 18:00, closed on Mondays"],
   open: {days: ["tue", "wed", "thu", "fri", "sat", "sun"], hours: {other: ["10:00", "18:00"]}, closedOn: ["12-25", "01-01"]},
   tags: {castle: 4, story: 2, curious: 2, views: 1, near: 3, indoors: 1}},
  {id: "ao-catwalk", cat: true, short: "the walk with the cat", ll: [45.7475, 7.4060], onFoot: 40, slots: ["out", "afternoon"], at: {out: "11:00", afternoon: "13:30"}, stay: 75, about: true, kind: "walk", drive: 15, side: "east",
   name: "A walk with the cat along the Ru Souverou", where: "Quart, from the monastery car park", maps: "Monastero Mater Misericordiae, Quart",
   pitch: "Above Quart an old irrigation channel, a ru, runs along the hillside, and the wide farm track beside it climbs only 40 m in all. It's quiet, there's something to sniff at every step and the whole valley lies below, so the cat can walk on the lead while it's curious and ride in the backpack when it's had enough. It starts at the Carmelite monastery, and you turn round whenever you like.",
   facts: ["About 15 minutes' drive from Aosta", "About 40 minutes on foot: 20 out, then turn round. The cat decides how fast. The whole track would be 3.5 km there and back, about an hour",
     "Easy, on a wide farm track, and walkable all year", "Free",
     "Go around midday, when it's warmest. If there's snow or ice, the backpack does the walking",
     "Other walkers may have dogs, so keep the backpack ready"],
   weather: {at: "aosta", warm: 4, dry: true, wind: 50, what: "a walk with the cat"},
   open: {hours: {other: ["10:00", "16:00"]}},
   tags: {cat: 4, outdoors: 1, calm: 1, nature: 1, value: 1, near: 1}},

  // In town, morning or afternoon
  {id: "ao-praetoria", ll: [45.7380, 7.3235], eats: true, slots: ["out"], at: {out: "12:00"}, stay: 105, about: true, kind: "dinner", drive: 0,
   name: "A long lunch at Trattoria Praetoria", where: "Via Sant'Anselmo 9, by the Porta Praetoria", maps: "Trattoria Praetoria, Via Sant'Anselmo 9, Aosta",
   pitch: "Old stone vaults right beside the Roman gate, and food from the valley since 1989: raclette, polenta baked with fontina, fontina fondue and filled crêpes. You walk there through the old town.",
   facts: ["Without meat there's the fontina fondue, the polenta with fontina and the classic raclette. The cooking is traditional, so ask what else they have", "Lunch 12:00 to 14:30. Call to book: +39 347 295 1337",
     {t: "It's the one place in town that has confirmed Christmas lunch", dates: [["12-25", "12-25"]]}, {t: "Its hours for the rest of the holidays weren't published, so ask when you call", dates: [["12-26", "01-06"]]},
     {t: "The middle of the old town is for walking, so park at the edge", mode: "car"}],
   open: {days: ["mon", "tue", "wed", "fri", "sat", "sun"], hours: {other: ["12:00", "14:30"]}},
   tags: {lunch: 5, town: 2, classic: 1, cozy: 1, calm: 1, indoors: 1}},
  {id: "ao-roman", short: "Roman Aosta", ll: [45.7385, 7.3180], once: true, slots: ["out", "afternoon"], at: {out: "11:00", afternoon: "14:30"}, stay: 105, about: true, kind: "museum", drive: 0,
   name: "Roman Aosta underground", where: "The cathedral square and Piazza Roncas", maps: "Criptoportico forense, Aosta",
   pitch: "Aosta was a Roman town, and some of it is still down below. Under the cathedral square runs the Criptoportico, a long, dim, vaulted gallery 2,000 years old, and nobody knows for sure what it was for. Five minutes away the archaeology museum, the MAR, shows how the town was laid out, with the foundations of a Roman gate in its basement.",
   facts: ["One €5 ticket gets you into both, and into the church of San Lorenzo", "The Roman theatre is closed for works, so you only see that from the street", "The Criptoportico is open 10:00 to 13:00 and 14:00 to 17:00, the museum until 18:00",
     "The MAR was one of the first museums here with a route for blind visitors: Braille panels, a guide path in the floor, magnifying glasses and copies of finds to touch"],
   open: {hours: {other: ["10:00", "17:00"]}, break: ["12:30", "14:00"], closedOn: ["12-25", "01-01"]},
   tags: {mystery: 3, curious: 3, story: 2, clever: 1, indoors: 2, calm: 1, value: 3, town: 2}},
  {id: "ao-megalith", short: "the MegaMuseo", ll: [45.7392, 7.2990], afoot: 25, once: true, slots: ["out", "afternoon"], at: {out: "10:30", afternoon: "14:30"}, stay: 90, about: true, kind: "museum", drive: 0,
   name: "The MegaMuseo, the megalithic site of Saint-Martin-de-Corléans", where: "The west side of Aosta",
   park: "There's a free car park at Saint-Martin-de-Corléans.", maps: "Area megalitica, Corso Saint-Martin-de-Corléans, Aosta",
   pitch: "Found by chance in 1969, when diggers started on a block of flats: a sacred site used for thousands of years, from more than 5,000 years ago. Under one huge roof, with 500 lights that go from dawn to dusk to night, are standing stones carved as people with belts, necklaces and daggers, stone tombs, and the furrows a plough left in the ground more than 6,300 years ago.",
   facts: ["€7 each. Open 10:00 to 18:00, closed on Mondays. Last entry an hour and a half before closing", "Ten minutes by car from the centre, or about 25 minutes on foot",
     "Tactile models and Braille texts, for visitors who can't see", {t: "It opens at 13:00 today", dates: [["01-01", "01-01"]]}],
   open: {days: ["tue", "wed", "thu", "fri", "sat", "sun"], hours: {other: ["10:00", "18:00"], "01-01": ["13:00", "18:00"]}, closedOn: ["12-25"]},
   tags: {mystery: 4, curious: 3, clever: 1, story: 1, indoors: 2, calm: 1, town: 1}},
  {id: "ao-wander", short: "the old town", ll: [45.7386, 7.3268], onFoot: 40, again: true, slots: ["out", "afternoon"], at: {out: "11:00", afternoon: "15:30"}, stay: 60, about: true, kind: "wander", drive: 0,
   name: "A wander through the old town", where: "Starting at the Arco d'Augusto", maps: "Arco d'Augusto, Aosta",
   pitch: "Through the Roman arch of Augustus and the double Porta Praetoria gate, along the pedestrian Via Sant'Anselmo and Via de Tillier with their little shops, cafés and delis, past the 22 m high wall of the Roman theatre to Sant'Orso, whose cloister has carved capitals telling Bible stories, and on to the cathedral. Just past the arch, the Roman bridge Pont de Pierre now crosses dry ground, because the river moved. No plan, just looking in windows.",
   facts: ["Free. All of it is about 40 minutes on foot, with cafés to sit down in the whole way, and you can stop wherever you like", "The Roman theatre is closed for works, so you see it from the street", "After dark the Roman ruins are lit up, so they're worth passing again in the evening",
     {t: "It freezes or snows today, so the old paving can be slippery", weather: {at: "aosta", frost: true}},
     {t: "Most shops are shut today, so it's a walk for the streets and the lights, not the shops", dates: [["12-25", "12-26"], ["01-01", "01-01"]]},
     {t: "The middle of the old town is for walking, so park at the edge", mode: "car"}],
   weather: {at: "aosta", rain: 4},
   tags: {wander: 4, calm: 2, outdoors: 2, value: 3, town: 3, story: 1, festive: 1, curious: 1}},

  // Afternoon
  {id: "ao-bard", short: "the Forte di Bard", ll: [45.6087, 7.7447], once: true, slots: ["afternoon"], at: {afternoon: "14:30"}, stay: 195, about: true, kind: "museum", drive: 45, side: "east",
   name: "Forte di Bard", where: "Bard, at the bottom of the valley", maps: "Forte di Bard, Bard",
   pitch: "A fortress on a rock that closes off the valley. In 1800 the old fort held Napoleon's army up for two weeks, so he had it torn down; this one was built in its place in the 1830s. Inside are the Museo delle Alpi, the old prisons and a museum of forts and frontiers. Until New Year's Eve, after dark the parade ground turns into a 360 degree light and sound show.",
   facts: ["About 45 minutes' drive from Aosta, down the valley", "Glass lifts take you up from the village, so there's no steep climb",
     "€15 each for the fort and up to three exhibitions, €24 for everything",
     {t: "The light show, Alice in ChristmasLand this year, starts at 17:30 and is included in the ticket", dates: [["11-27", "12-31"]]},
     {t: "Open every day over the holidays, 10:00 to 20:00", dates: [["12-26", "12-30"], ["01-02", "01-06"]]},
     {t: "It closes at 18:00 today", dates: [["12-24", "12-24"], ["12-31", "12-31"]]},
     {t: "It opens at 14:00 today", dates: [["01-01", "01-01"]]}],
   open: {days: ["tue", "wed", "thu", "fri", "sat", "sun"], closedOn: ["12-25"],
          hours: {sat: ["10:00", "19:00"], sun: ["10:00", "19:00"], other: ["10:00", "18:00"], "12-31": ["10:00", "18:00"], "01-01": ["14:00", "20:00"]},
          periods: [{dates: [["12-26", "01-06"]], hours: {other: ["10:00", "20:00"]}}]},
   tags: {lights: 3, heist: 3, festive: 2, story: 2, clever: 2, curious: 2, castle: 1, views: 1, indoors: 1, drive: 2}},
  {id: "ao-courmayeur", short: "Via Roma in Courmayeur", bus: "Buses run from Aosta's bus station to Courmayeur.", ll: [45.7925, 6.9695], onFoot: 30, once: true, slots: ["afternoon"], at: {afternoon: "15:00"}, stay: 75, about: true, kind: "wander", drive: 40, side: "west",
   name: "A stroll down Via Roma in Courmayeur", where: "Courmayeur", maps: "Via Roma, Courmayeur",
   pitch: "Courmayeur's pedestrian main street, with old stone houses, mountain shops, cafés and pastry shops, and Mont Blanc filling the end of the view.",
   facts: ["About 40 minutes' drive from Aosta, five minutes from the Skyway", "It's a short stroll: the street is only a few hundred metres long, with cafés to sit down in"],
   weather: {at: "courmayeur", rain: 2},
   tags: {wander: 3, views: 2, festive: 1, sweet: 1, treat: 1, lively: 1, clear: 1, drive: 1}},
  {id: "ao-carriage", short: "the carriage ride", ll: [45.7503, 7.6440], slots: ["afternoon"], at: {afternoon: "16:00"}, stay: 60, about: true, kind: "carriage", drive: 30, side: "east",
   name: "A carriage ride through Saint-Vincent", where: "From the Grand Hôtel Billia, Saint-Vincent", maps: "Grand Hôtel Billia, Viale Piemonte 72, Saint-Vincent",
   pitch: "A carriage with real horses that sets off from the grand old hotel on the edge of town, goes round through the streets of Saint-Vincent and brings you back. It gets dark while it's running, so you see the Christmas lights from up there.",
   facts: ["About 30 minutes' drive from Aosta, down the valley", "Free, 15:30 to 19:00, repeated until 6 January", "It's a loop that starts and ends at the Grand Hôtel Billia"],
   weather: {at: "aosta", rain: 1},
   open: {dates: [["2026-12-25", "2027-01-06"]], hours: {other: ["15:30", "19:00"]}},
   tags: {carriage: 5, festive: 1, lights: 1, calm: 1, value: 1, outdoors: 1, drive: 1}},
  {id: "ao-market", short: "the Marché Vert Noël", ll: [45.7375, 7.3206], again: true, slots: ["afternoon"], at: {afternoon: "16:00"}, stay: 90, about: true, kind: "market", drive: 0,
   name: "Marché Vert Noël", where: "Piazza Chanoux, the main square", maps: "Piazza Émile Chanoux, Aosta",
   pitch: "Aosta's Christmas market turns the main square into an alpine village of wooden chalets under the big tree: wood carvers turning logs into figures, fontina and mountain cheeses, pastries, and something hot to drink.",
   facts: ["Free, every day 10:00 to 20:00", "In past years the Alpini poured vin brulé and apple juice for a donation to charity",
     "There's an outdoor ice rink a few minutes away in Piazza Narbonne until 10 January, €12 each", {t: "On Christmas Day it opens at 15:00", dates: [["12-25", "12-25"]]}, {t: "On New Year's Day it opens at 11:00", dates: [["01-01", "01-01"]]},
     {t: "The middle of the old town is for walking, so park at the edge", mode: "car"}],
   weather: {at: "aosta", rain: 8},
   open: {dates: [["2026-11-21", "2027-01-06"]], hours: {other: ["10:00", "20:00"], "12-25": ["15:00", "20:00"], "01-01": ["11:00", "20:00"]}},
   tags: {festive: 4, lights: 2, lively: 2, outdoors: 2, value: 2, town: 2, sweet: 1, wander: 1, snow: 1}},
  // been there: an afternoon place for coffee and something sweet, not a bakery and not for breakfast
  {id: "ao-nazionale", ll: [45.7373, 7.3203], slots: ["afternoon"], at: {afternoon: "15:30"}, stay: 60, about: true, kind: "cafe", drive: 0,
   name: "Coffee and cake at Caffè Nazionale", where: "Piazza Chanoux 9", maps: "Paolo Griffa al Caffè Nazionale, Piazza Chanoux 9, Aosta",
   pitch: "Aosta's grand old café on the main square, brought back to life in 2022 by the chef and pastry chef Paolo Griffa. It's one for the afternoon: a coffee or a hot chocolate with cream, and something from a counter full of handmade sweets, little tarts and cakes for one. Come for those rather than for bread or breakfast.",
   facts: ["Top marks in Gambero Rosso's guide to Italy's bars", "Usually open until 21:00, on Tuesdays until 20:30",
     {t: "Open on Christmas Day too, until 20:30", dates: [["12-25", "12-25"]]},
     {t: "Usually closed on Wednesdays, but open today", dates: [["2026-12-30", "2026-12-30"]]}, "Phone: +39 0165 525356"],
   open: {days: ["mon", "tue", "thu", "fri", "sat", "sun"], alsoOn: ["2026-12-30"],
          hours: {tue: ["07:30", "20:30"], sat: ["08:00", "21:00"], sun: ["08:00", "21:00"], other: ["07:30", "21:00"], "12-25": ["07:30", "20:30"], "2026-12-30": ["08:00", "21:00"]}},
   words: ["coffee", "cake", "sweets", "hot chocolate", "tart", "kuchen"],
   notFor: {breakfast: "It's more of an afternoon place, for coffee and cake rather than breakfast."},
   tags: {sweet: 5, treat: 2, cozy: 2, classic: 2, town: 2, calm: 1, indoors: 1}},
  {id: "ao-erbavoglio", ll: [45.7384, 7.3187], slots: ["afternoon"], at: {afternoon: "15:30"}, last: {afternoon: "17:30"}, stay: 60, about: true, kind: "cheese", drive: 0,
   name: "Cheese tasting at ErbaVoglio's Antica Latteria", where: "Rue Monseigneur de Sales 14, on the corner of the cathedral square", maps: "ErbaVoglio Antica Latteria, Via Monsignor de Sales 14, Aosta",
   pitch: "An old dairy shop by the cathedral with the last cheese ageing cellar left in Aosta. Its owner, Stefano Lunardi, knows his cheeses and his mountain herbs, and the shop sells the alpine fontinas that win the valley's yearly Modon d'Or prize. Book a tasting and try fontina young and well aged, side by side.",
   facts: ["Book the tasting ahead: +39 0165 31187 or info@erbavoglio.food", "Prices and opening hours weren't published, so ask when you book"],
   open: {closedOn: ["12-25", "12-26", "01-01"]},
   tags: {cheese: 4, fondue: 1, curious: 2, classic: 1, treat: 1, town: 2, indoors: 1}},
  {id: "ao-grosjean", age: 16, ll: [45.7440, 7.3760], slots: ["afternoon"], at: {afternoon: "14:30"}, stay: 120, about: true, kind: "wine", drive: 15, side: "east",
   name: "Wine tasting at Grosjean Vins", where: "Ollignan, above Quart", maps: "Grosjean Vins, Quart",
   pitch: "A family winery on the slopes above Quart, started by grandfather Dauphin Grosjean in 1968 and organic since 2011. A walk through the cellar, then the valley's own grapes in the heated tasting room: Fumin, Cornalin and Prëmetta, with cheese and cured meats to go with them.",
   facts: ["About 15 minutes' drive from Aosta", "Three wines from about €28 each, five from about €38", "Monday to Saturday, booked at least a day ahead on their website or by WhatsApp on +39 379 1289169",
     "Whoever drives only sips"],
   open: {days: ["mon", "tue", "wed", "thu", "fri", "sat"], hours: {other: ["14:00", "18:00"]}, closedOn: ["12-25", "12-26", "01-01"]},
   tags: {wine: 3, curious: 2, story: 1, treat: 1, near: 2, indoors: 1}},
  {id: "ao-voltaire", age: 16, small: true, ll: [45.7362, 7.3170], eats: true, slots: ["afternoon", "evening"], at: {afternoon: "18:00", evening: "19:30"}, stay: 90, about: true, kind: "wine", drive: 0,
   name: "Wine at Cabernet Voltaire", where: "Via Trottechien 14b, at the edge of the old town", maps: "Cabernet Voltaire, Via Trottechien 14b, Aosta",
   pitch: "A small wine bar and shop for wines with character: small growers from the valley and good French and Italian bottles, lots of them by the glass, with plates of cheese and small dishes to go with them.",
   facts: ["Open in the evenings until 22:00, closed on Sundays", "Vegetarian friendly", "Takes bookings"],
   open: {days: ["mon", "tue", "wed", "thu", "fri", "sat"], hours: {other: ["18:00", "22:00"]}, closedOn: ["12-25", "12-26", "01-01"]},
   tags: {wine: 4, cozy: 2, calm: 2, sharing: 1, treat: 1, town: 2},
   slotTags: {evening: {wine: 4, sharing: 2, cozy: 2, calm: 2, veggie: 1, town: 2, hearty: -1}}},
  {id: "ao-rest", short: "the flat", home: true, again: true, slots: ["afternoon"], at: {afternoon: "16:00"}, stay: 120, about: true, kind: "home", drive: 0,
   name: "Back to the flat for a rest", where: "Where you're staying",
   pitch: "Feet up, a nap, or a chapter of Lupin before the evening.",
   facts: ["Nothing to book"],
   tags: {homebody: 3, calm: 3, cozy: 2, active: -2}},

  // Evening
  {id: "ao-cibo", ll: [45.7367, 7.3184], eats: true, slots: ["evening"], at: {evening: "19:30"}, stay: 105, about: true, kind: "dinner", drive: 0,
   name: "Dinner at Cibo", where: "Via de Tillier 40, just off Piazza Chanoux", maps: "Cibo, Via de Tillier 40, Aosta",
   pitch: "Aosta's vegetarian and vegan restaurant, in the old town: inventive plates from local, seasonal produce. Everything on the menu is meat free, and it shows how far vegetables can go.",
   facts: ["Book ahead", "Closed on Sunday evenings and Mondays"],
   open: {days: ["tue", "wed", "thu", "fri", "sat"], hours: {other: ["19:30", "22:00"]}},
   tags: {veggie: 4, adventurous: 2, calm: 2, cozy: 1, indoors: 1, town: 2}},
  {id: "ao-sapori", ll: [45.7374, 7.3182], eats: true, slots: ["evening"], at: {evening: "19:30"}, stay: 105, about: true, kind: "dinner", drive: 0,
   name: "Valley food without meat at Sapori di Casa", where: "Via Marché-Vaudan 15, old town", maps: "Sapori di Casa, Via Marché-Vaudan 15, Aosta",
   pitch: "A cosy, good value trattoria with a separate vegan menu over several courses, so the valley's dishes come without meat: chestnut gnocchi with a mushroom sauce, polenta with porcini, a chickpea cream to start and a warm cake to finish.",
   facts: ["Ask for the vegan menu and say clearly what you want: diners have had dishes mixed up", "Closed on Tuesdays", "Book ahead"],
   open: {days: ["mon", "wed", "thu", "fri", "sat", "sun"], hours: {other: ["19:00", "22:00"]}},
   tags: {veggie: 3, classic: 2, hearty: 2, cozy: 2, value: 2, town: 2}},
  {id: "ao-forum", cost: 3, short: "Ad Forum", ll: [45.7383, 7.3188], eats: true, slots: ["evening", "late"], at: {evening: "19:30", late: "21:30"}, stay: 105, about: true, kind: "forum", drive: 0,
   name: "Ad Forum, in the old Roman forum", where: "Via Monsignor de Sales 11, by the cathedral", maps: "Ad Forum, Via Monsignor de Sales 11, Aosta",
   pitch: "A restaurant, wine bar and cocktail bar that rises out of the ruins of the Roman forum, with a garden ringed by old monuments and the mountains behind. The cooking is from the valley, gnocchi is the house dish, and the vegan and vegetarian dishes are clearly marked. It's also a good place for a last cocktail or a glass of wine from the valley.",
   facts: ["Several clearly marked vegan dishes, with seitan and tempeh", "Most dishes about €20 to €30", "Closed on Mondays", "Book ahead for dinner"],
   open: {days: ["tue", "wed", "thu", "fri", "sat", "sun"], hours: {other: ["19:00", "23:59"]}},
   tags: {veggie: 2, story: 3, treat: 2, wine: 1, cozy: 1, town: 2},
   slotTags: {late: {cocktails: 3, wine: 2, story: 1, cozy: 1, town: 1}}},
  {id: "ao-nando", ll: [45.7385, 7.3255], eats: true, slots: ["evening"], at: {evening: "19:30"}, stay: 105, about: true, kind: "dinner", drive: 0,
   name: "Fondue at Osteria da Nando", where: "Via Sant'Anselmo 99, old town", maps: "Osteria da Nando, Via Sant'Anselmo 99, Aosta",
   pitch: "The same family has run it since 1957, in the pedestrian heart of the old town. Food from the valley: cheese fondue, polenta, cured meats with fontina, fondue bourguignonne, and rothia for dessert, a white wine custard over spiced bread.",
   facts: ["The cheese fondue and the polenta are vegetarian, so it works without meat too", "More than 100 wines from the valley, many by the glass", "Book ahead. Closed on Tuesdays"],
   open: {days: ["mon", "wed", "thu", "fri", "sat", "sun"], hours: {other: ["19:15", "21:30"]}},
   tags: {fondue: 4, classic: 3, hearty: 3, cozy: 2, sharing: 1, wine: 1, town: 2}},
  {id: "ao-bataclan", ll: [45.7387, 7.3270], eats: true, slots: ["evening"], at: {evening: "19:30"}, stay: 105, about: true, kind: "dinner", drive: 0,
   name: "Pizza at Bataclan", where: "Piazza Arco d'Augusto 15", maps: "Bataclan, Piazza Arco d'Augusto 15, Aosta",
   pitch: "A big, lively restaurant and pizzeria by the Roman arch, with music, wooden beams and, at Christmas, baubles hanging all over the ceiling. Pizza, pasta and Italian classics, with plenty without meat.",
   facts: ["Most dishes €20 to €30", "Vegetarian and vegan dishes on the menu", "Book ahead, it gets busy", {t: "There's a car park close by", mode: "car"}],
   open: {hours: {other: ["19:00", "23:59"]}},
   tags: {pizza: 4, lively: 3, hearty: 2, value: 2, music: 1, sharing: 1, veggie: 1, town: 2}},
  {id: "ao-pila-night", short: "the gondola", ll: [45.7318, 7.3215], slots: ["evening"], at: {evening: "18:30"}, stay: 150, about: true, kind: "gondola", drive: 0,
   name: "An evening up in Pila by gondola", where: "The gondola leaves from Aosta itself", maps: "Telecabina Aosta Pila, Aosta",
   park: "Park for free in the big car park at the gondola station, behind the railway station.",
   pitch: "This winter, as a trial, the gondola runs into the night. In 18 minutes you're up at 1,800 m, for dinner or a drink in the snow, and later you float back down towards the lights of Aosta.",
   facts: ["€8 return in the evening, until 5 January", "Last ride 23:30, up and down", "Not every restaurant up there opens in the evening, so look at pila.it and book first",
     "A free shuttle bus runs between the station and the old town while the evening rides are on", "Wind can stop it, so check it's running: +39 0165 521148",
     {t: "Tonight is Pila's New Year party, with a Radio Deejay tour stop, so expect a crowd", dates: [["2026-12-30", "2026-12-30"]]}],
   weather: {at: "pila", rain: 1, wind: 70, what: "the gondola"},
   open: {dates: [["2026-12-26", "2027-01-05"]], hours: {other: ["08:15", "23:30"]}},
   tags: {nightride: 5, lights: 1, adventurous: 1, views: 1, town: 1, homebody: -2}},
  {id: "ao-film", home: true, again: true, slots: ["evening"], at: {evening: "20:00"}, last: {evening: "22:30"}, stay: 150, about: true, kind: "film", film: true, drive: 0,
   name: "A film night at the flat", where: "Where you're staying",
   pitch: "Takeaway or something good from a deli, the sofa, a blanket and a film.",
   alt: {food: "dinner", pitch: "Dinner from your own kitchen, the sofa, a blanket and a film."},
   facts: ["Nothing to book", {t: "Shops are shut today, so get the food in the day before", eatOut: "dinner", dates: [["12-25", "12-25"], ["01-01", "01-01"]]}, {t: "Most shops are shut today. The Conad by the airport in Saint-Christophe is open until 20:00", eatOut: "dinner", dates: [["2026-12-26", "2026-12-26"]]}],
   tags: {film: 3, homebody: 3, cozy: 2, calm: 2, value: 2}},

  {id: "ao-evening", home: true, again: true, slots: ["evening"], at: {evening: "19:30"}, last: {evening: "22:30"}, stay: 120, about: true, kind: "homely", drive: 0,
   name: "An evening in at the flat", where: "Where you're staying",
   pitch: "Takeaway or something good from a deli, a candle on the table, and then the puzzle book or a game. Nobody has to be anywhere.",
   alt: {food: "dinner", pitch: "Something simple from your own kitchen, a candle on the table, and then the puzzle book or a game. Nobody has to be anywhere."},
   facts: ["Nothing to book", {t: "Shops are shut today, so get the food in the day before", eatOut: "dinner", dates: [["12-25", "12-25"], ["01-01", "01-01"]]}, {t: "Most shops are shut today. The Conad by the airport in Saint-Christophe is open until 20:00", eatOut: "dinner", dates: [["2026-12-26", "2026-12-26"]]}],
   tags: {homebody: 3, cozy: 2, calm: 2, value: 1}},

  // After dinner
  {id: "ao-101bar", age: 16, ll: [45.7364, 7.3168], slots: ["late"], at: {late: "21:30"}, stay: 60, about: true, kind: "bar", drive: 0,
   name: "Cocktails at 101bar", where: "Via Édouard Aubert, in the old town", maps: "101bar, Via Edouard Aubert, Aosta",
   pitch: "A cocktail bar in the middle of the old town with good music, low lights and a certificate of excellence from the Italian Barista Federation. Ask for a gin and tonic with Gin-Up, a gin made for the bar that you only get here.",
   facts: ["Open every evening until 2:00", "Cocktails about €9 to €22"],
   open: {hours: {other: ["16:00", "02:00"]}},
   tags: {cocktails: 4, gin: 2, lively: 2, music: 1, town: 1}},
  {id: "ao-baretto", age: 16, small: true, ll: [45.7390, 7.3245], slots: ["late"], at: {late: "21:30"}, stay: 60, about: true, kind: "bar", drive: 0,
   name: "Gin at Il Baretto di Sant'Orso", where: "Via Sant'Orso 1A, by the church of Sant'Orso", maps: "Il Baretto di Sant'Orso, Via Sant'Orso 1, Aosta",
   pitch: "A little gin bar in the old Sant'Orso quarter, with friendly hosts and careful drinks. Try the wasabi gin with ginger beer.",
   facts: ["Its opening hours weren't published, so check it's open before you go"],
   tags: {gin: 4, cocktails: 2, cozy: 2, calm: 1, town: 1}},
  {id: "ao-bed", home: true, again: true, slots: ["late"], at: {late: "21:30"}, stay: 30, about: true, kind: "bed", drive: 0,
   name: "Off to bed", where: "Where you're staying",
   pitch: "Nothing more tonight. A cup of tea, a chapter of Lupin, and sleep.",
   facts: ["Nothing to book"],
   tags: {bed: 4, homebody: 1, calm: 1}},

  // Midnight, on New Year's Eve
  {id: "ao-nye-town", short: "the party in Aosta", ll: [45.7362, 7.3200], again: true, slots: ["midnight"], at: {midnight: "22:30"}, stay: 150, about: true, kind: "nye", drive: 0,
   name: "New Year's Eve party in Aosta", where: "In town, the place is announced in December", maps: "Jardin de l'Autonomie, Aosta",
   pitch: "Aosta sees the new year in outside, with a free party: live music, a crowd and the countdown at midnight. In 2024 it was in the Jardin de l'Autonomie, in front of the new university, because the market fills Piazza Chanoux.",
   facts: ["Free, no booking", "In 2024 it ran from 22:00 to 2:00. This year's programme is on the town's website and on lovevda.it"],
   weather: {at: "aosta", rain: 8},
   open: {dates: [["12-31", "12-31"]]},
   tags: {party: 4, lively: 3, festive: 2, value: 2, town: 2}},
  {id: "ao-nye-courmayeur", ll: [45.7925, 6.9695], again: true, slots: ["midnight"], at: {midnight: "22:30"}, stay: 120, about: true, kind: "nye", drive: 40, side: "west",
   name: "New Year's Eve in Courmayeur", where: "Jardin de l'Ange, Courmayeur", maps: "Jardin de l'Ange, Courmayeur",
   pitch: "Courmayeur sees 2027 in on the square at the Jardin de l'Ange, with a DJ from 22:00 and the countdown to midnight under Mont Blanc.",
   facts: ["Free", "It's 40 minutes back to Aosta, so whoever drives skips the bubbles"],
   weather: {at: "courmayeur", rain: 8},
   open: {dates: [["12-31", "12-31"]]},
   tags: {party: 3, lively: 2, adventurous: 2, festive: 1, views: 1, drive: 2}},
  {id: "ao-nye-flat", home: true, again: true, slots: ["midnight"], at: {midnight: "23:00"}, stay: 90, about: true, kind: "nye", drive: 0,
   name: "Midnight at the flat", where: "Where you're staying",
   pitch: "A bottle of Blanc de Morgex, the valley's own sparkling white from vineyards at the foot of Mont Blanc, and whatever fireworks the town sets off.",
   facts: ["Nothing to book", "Buy the bottle in the days before"],
   open: {dates: [["12-31", "12-31"]]},
   tags: {homebody: 3, cozy: 3, calm: 2, wine: 1}}
];

// lunch out, for a day that starts around noon
forLunch(AOSTA, "ao-praetoria", {name: "Lunch at Trattoria Praetoria", at: {lunch: "12:15"}, stay: 75, tags: {lunchvalley: 3, town: 1, classic: 1, cozy: 1, calm: 1, indoors: 1}});
forLunch(AOSTA, "ao-nando", {name: "Lunch at Osteria da Nando", at: {lunch: "12:15"}, stay: 60, tags: {lunchvalley: 3, town: 1, classic: 1, hearty: 1, cozy: 1},
  facts: ["The cheese fondue and the polenta are vegetarian, so it works without meat too", "Lunch 12:15 to 14:00, but not on Tuesdays and Wednesdays"],
  open: {days: ["mon", "thu", "fri", "sat", "sun"], hours: {other: ["12:15", "14:00"]}, closedOn: ["12-25"]}});
forLunch(AOSTA, "ao-bataclan", {name: "Lunch at Bataclan", at: {lunch: "12:15"}, stay: 75, tags: {lunchpizza: 3, lunchgreen: 1, lively: 1, hearty: 1, value: 1, town: 1},
  facts: ["Vegetarian and vegan dishes on the menu", "Lunch 12:00 to 14:30", {t: "There's a car park close by", mode: "car"}],
  open: {hours: {other: ["12:00", "14:30"]}, closedOn: ["12-25"]}});
forLunch(AOSTA, "ao-forum", {name: "Lunch at Ad Forum, in the old Roman forum", at: {lunch: "12:30"}, stay: 75, tags: {lunchspecial: 3, lunchgreen: 1, lunchvalley: 1, story: 1, treat: 1, town: 1},
  facts: ["Several clearly marked vegan dishes, with seitan and tempeh", "Most dishes about €20 to €30", "Closed on Mondays"],
  open: {days: ["tue", "wed", "thu", "fri", "sat", "sun"], hours: {other: ["12:00", "23:59"]}, closedOn: ["12-25"]}});
forLunch(AOSTA, "ao-quot", {name: "Lunch at Quot", at: {lunch: "12:30"}, stay: 60, tags: {lunchgreen: 3, lunchpizza: 1, veggie: 1, calm: 1, value: 1, town: 1},
  pitch: "A café bar on the main square with a green menu: vegetarian sandwiches, quinoa salads and fresh pasta. Quick, light and right in the middle of everything.",
  open: {days: ["mon", "tue", "wed", "fri", "sat", "sun"], hours: {other: ["11:30", "23:59"]}, closedOn: ["12-25"]}});

window.AOSTA_PAIRS = [
  {a: "ao-skyway", b: "ao-qcterme", bonus: 3, travel: 15, why: "Pré-Saint-Didier is on the way back, ten minutes from the cable car. Hot pools after the glacier."},
  {a: "ao-skyway", b: "ao-courmayeur", bonus: 2, travel: 10, why: "Courmayeur is five minutes back down the road from the cable car."},
  {a: "ao-courmayeur", b: "ao-qcterme", bonus: 1, travel: 10, why: "Pré-Saint-Didier is five minutes down the road from Courmayeur."},
  {a: "ao-qcterme", b: "ao-courmayeur", bonus: 1, travel: 10, why: "Courmayeur is five minutes up the road from the pools."},
  {a: "ao-dolonne", b: "ao-qcterme", bonus: 2, travel: 15, why: "Pré-Saint-Didier is ten minutes down the road. Hot pools after the snow."},
  {a: "ao-dolonne", b: "ao-courmayeur", bonus: 2, travel: 10, why: "Dolonne is only a kilometre from the middle of Courmayeur."},
  {a: "ao-issogne", b: "ao-bard", bonus: 3, travel: 15, why: "The Forte di Bard is ten minutes down the road from Issogne."},
  {a: "ao-fenis", b: "ao-bard", bonus: 1, travel: 35, why: "Bard is further down the same valley, about half an hour on."},
  {a: "ao-arc", b: "ao-wander", bonus: 1, travel: 5, why: "The walk starts at the arch, right outside.", walk: "The walk starts at the arch, right outside."},
  {a: "ao-portofino", b: "ao-praetoria", bonus: 1, travel: 5, why: "It's a few doors along the same street.", walk: "It's a few doors along the same street."},
  {a: "ao-praetoria", b: "ao-wander", bonus: 1, travel: 5, why: "The old town is all round it, and the arch is at the other end of the street.", walk: "The old town is all round it, and the arch is at the other end of the street."},
  {a: "ao-praetoria", b: "ao-market", bonus: 1, travel: 10, why: "Piazza Chanoux is a few minutes' walk through the Roman gate.", walk: "Piazza Chanoux is a few minutes' walk through the Roman gate."},
  {a: "ao-roman", b: "ao-nazionale", bonus: 1, travel: 5, why: "Piazza Chanoux is round the corner from the museum.", walk: "Piazza Chanoux is round the corner from the museum."},
  {a: "ao-market", b: "ao-cibo", bonus: 1, travel: 5, why: "Via de Tillier runs off Piazza Chanoux, a minute from the market.", walk: "Via de Tillier runs off Piazza Chanoux, a minute from the market."},
  {a: "ao-market", b: "ao-nando", bonus: 1, travel: 10, why: "Via Sant'Anselmo is a few minutes' walk from the square.", walk: "Via Sant'Anselmo is a few minutes' walk from the square."},
  {a: "ao-nazionale", b: "ao-cibo", bonus: 1, travel: 5, why: "Via de Tillier runs off Piazza Chanoux, a minute away.", walk: "Via de Tillier runs off Piazza Chanoux, a minute away."},
  {a: "ao-voltaire", b: "ao-cibo", bonus: 1, travel: 10, why: "A short walk into the old town.", walk: "A short walk into the old town."},
  {a: "ao-roman", b: "ao-erbavoglio", bonus: 2, travel: 5, why: "The Criptoportico is under the cathedral square, and the cheese cellar is on its corner.", walk: "The Criptoportico is under the cathedral square, and the cheese cellar is on its corner."},
  {a: "ao-erbavoglio", b: "ao-forum", bonus: 1, travel: 5, why: "Ad Forum is a few doors along the same street.", walk: "Ad Forum is a few doors along the same street."},
  {a: "ao-bovio", b: "ao-market", bonus: 1, travel: 5, why: "The market is right outside.", walk: "The market is right outside."},
  {a: "ao-market", b: "ao-sapori", bonus: 1, travel: 10, why: "A few minutes' walk from the square.", walk: "A few minutes' walk from the square."}
];

(function () {
  // the Aosta quiz. A question with dates only comes up on those days.
  var Q = {
    // for a later day the forecast answers this one (sky); on the day itself what he sees beats the forecast
    sky: {q: "Look outside. What's the sky doing?", sky: "aosta", until: "16:15", a: [
      {t: "Clear blue. You can see the peaks.", sky: "clear", tags: {clear: 4, views: 2, outdoors: 1}},
      {t: "It's snowing.", sky: "snow", tags: {snow: 3, cozy: 1, clear: -2}},
      {t: "Grey, with low cloud", sky: "cloud", tags: {clear: -4, indoors: 2, cozy: 1}},
      {t: "No idea. We're still in bed.", until: "12:00", last: true, tags: {homebody: 2, calm: 1}},
      {t: "It's raining.", sky: "rain", tags: {clear: -4, indoors: 2, cozy: 1, outdoors: -2}}]},
    morning: {q: "How should the morning start?", slot: "breakfast", a: [
      {t: "Cappuccino and a cornetto at a real pastry bar", eatOut: "breakfast", tags: {coffee: 4, classic: 1}},
      {t: "A long, late breakfast that turns into lunch", eatOut: "breakfast", tags: {brunch: 4}},
      {t: "Breakfast in pyjamas", tags: {pyjamas: 4, value: 1}},
      {t: "It shouldn't. Let us sleep.", tags: {sleepin: 4, active: -1}},
      {t: "We've already had breakfast.", from: "09:00", ate: "breakfast", last: true}]},
    drive: {q: "How far do you want to drive today?", trip: {car: false}, until: "17:00", a: [
      {t: "Not at all. Aosta is enough.", tags: {town: 3, drive: -3}},
      {t: "Half an hour, tops", tags: {near: 2, drive: -1}},
      {t: "An hour is fine for something great", tags: {drive: 2, adventurous: 1}}]},
    view: {q: "Pick a picture for today.", slot: "out", until: "15:30", a: [
      {t: "Standing above a glacier", needs: "ao-skyway", tags: {views: 3, adventurous: 2}},
      {t: "Steam rising off a hot pool in the snow", needs: "ao-qcterme", tags: {spa: 4, calm: 1, treat: 1}},
      {t: "An old castle full of secrets", tags: {castle: 3, story: 2, curious: 1}},
      {t: "A frozen waterfall in a quiet valley", needs: "ao-lillaz", tags: {nature: 3, outdoors: 2, calm: 1}},
      {t: "Cobbled streets and shop windows", tags: {wander: 3, town: 2}},
      {t: "The cat on a lead, sniffing a mountain path", needs: "ao-catwalk", tags: {cat: 5, outdoors: 1, calm: 1}},
      {t: "A long lunch in deep snow, at the foot of Mont Blanc", alt: {food: "lunch", t: "A packed lunch in deep snow, at the foot of Mont Blanc"}, needs: "ao-dolonne", tags: {blanc: 9, snow: 1, views: 1}}]},
    dusk: {q: "It gets dark at five. Then what?", slot: "afternoon", late: {from: "17:00", q: "It's dark outside. Now what?"}, a: [
      {t: "Lights, a market and something warm in a cup", tags: {festive: 3, lights: 2, lively: 1}},
      {t: "Cake. Proper cake.", tags: {sweet: 3, cozy: 1}},
      {t: "Something clever to figure out", until: "16:15", tags: {clever: 2, mystery: 2, curious: 1}},
      {t: "A glass of something good", tags: {wine: 3, calm: 1}},
      {t: "Cheese, from an old ageing cellar", needs: "ao-erbavoglio", tags: {cheese: 4, curious: 1}},
      {t: "Feet up at the flat", tags: {homebody: 3, calm: 1}}]},
    dinner: {q: "And dinner?", eatOut: "dinner", slot: "evening", until: "21:00", a: [
      {t: "Fondue. We're in the Alps.", needs: "ao-nando", tags: {fondue: 4, classic: 1}},
      {t: "Pizza in a loud, happy room", tags: {pizza: 3, lively: 2, value: 1}},
      {t: "A menu full of vegetarian dishes", tags: {veggie: 4, adventurous: 1}},
      {t: "The valley's own food, without the meat", tags: {veggie: 2, classic: 2, hearty: 1}},
      {t: "Wine first, then food to go with it", tags: {wine: 3, sharing: 1}},
      {t: "Takeaway on the sofa with a film", tags: {film: 3, homebody: 2}},
      {t: "We've already eaten.", from: "19:00", ate: "dinner", last: true}]},
    after: {q: "And after dinner?", eatOut: "dinner", slot: "late", trip: {kids: ["big", "small"]}, not: [["12-31", "12-31"]], a: [
      {t: "A cocktail in a proper bar", tags: {cocktails: 4, lively: 1}},
      {t: "A gin and tonic somewhere small", needs: "ao-baretto", tags: {gin: 4, cozy: 1}},
      {t: "Bed.", tags: {bed: 4}}]},
    energy: {q: "How much energy have you got today?", late: {from: "15:00", q: "How much energy have you got left?"}, until: "20:00", not: [["01-01", "01-01"]], a: [
      {t: "Loads. Let's do a lot.", tags: {active: 2, adventurous: 1, homebody: -2}},
      {t: "Medium. A good day, no rush.", tags: {calm: 1}},
      {t: "Not much. Holidays are for going slow.", tags: {calm: 3, homebody: 1, active: -2}},
      {t: "Just enough to walk to a long lunch", needs: "ao-praetoria", tags: {lunch: 7, calm: 1}}]},
    late: {q: "How late was last night?", dates: [["01-01", "01-01"]], until: "16:00", a: [
      {t: "Early night. I'm fresh.", tags: {active: 2, adventurous: 1}},
      {t: "Late, but I'm fine.", tags: {calm: 1}},
      {t: "Very late. Be gentle with me.", tags: {calm: 3, homebody: 2, active: -2}}]},
    hero: {q: "Pick your hero for the day.", until: "18:00", a: [
      {t: "Sherlock Holmes", tags: {mystery: 3, clever: 1}},
      {t: "Arsène Lupin", tags: {heist: 3, story: 1, treat: 1}},
      {t: "Kevin from Home Alone", tags: {homebody: 2, festive: 2, film: 1}},
      {t: "A mountain guide", tags: {views: 2, outdoors: 2, nature: 1}}]},
    midnight: {q: "How should the year end?", slot: "midnight", dates: [["12-31", "12-31"]], a: [
      {t: "In a square full of people, counting down", tags: {party: 4, lively: 2}},
      {t: "Just us and a bottle of bubbles", tags: {homebody: 3, cozy: 2, calm: 1}},
      {t: "Up in the mountains, with a DJ", tags: {party: 3, adventurous: 1, drive: 2}}]},
    wish: {q: "Ten year old you gets one wish today.", a: [
      {t: "Sledding. Again, and again, and again.", needs: "ao-flassin", tags: {sled: 9, active: 1}},
      {t: "A ride in a carriage with real horses", needs: "ao-carriage", tags: {carriage: 7}},
      {t: "Up a mountain in the dark", needs: "ao-pila-night", tags: {nightride: 7}},
      {t: "A secret tunnel under the town", until: "15:15", tags: {mystery: 2, curious: 2}},
      {t: "The biggest cake in the window", until: "18:30", tags: {sweet: 3}},
      {t: "Pyjamas all day", until: "12:00", tags: {homebody: 2, pyjamas: 1, calm: 1}},
      {t: "Pyjamas, as soon as possible", from: "12:15", tags: {homebody: 2, calm: 1}}]},
    // instead of "And dinner?" when they have food for dinner. It comes at the same point in the quiz (pos)
    flatDinner: {q: "Dinner's at the flat. How should it be?", food: "dinner", slot: "evening", until: "21:00", pos: 5.5, a: [
      {t: "Cooking together, with music on", tags: {cook: 6, cozy: 1}},
      {t: "On the sofa, with a film", tags: {film: 6, homebody: 2}},
      {t: "Candles, the good plates and no hurry", tags: {cook: 6, calm: 2}},
      {t: "We've already eaten.", from: "19:00", ate: "dinner", last: true}]},
    // only on the day itself, when they take the quiz around noon
    lunch: {q: "What sounds good for lunch?", eatOut: "lunch", noon: true, pos: 1.5, a: [
      {t: "Something from the valley, with melted cheese", tags: {lunchvalley: 5}},
      {t: "Pizza or a plate of pasta", tags: {lunchpizza: 5}},
      {t: "Something light, without meat", tags: {lunchgreen: 5}},
      {t: "Somewhere special", tags: {lunchspecial: 5}},
      {t: "We've already eaten.", from: "12:45", ate: "lunch", last: true}]}
  };
  var book = "Book ahead.";
  window.CITIES.aosta = {
    name: "Aosta", tongue: "it", ll: [45.7375, 7.3205],
    // you're there from Christmas Eve to New Year's Day
    dates: [["2026-12-24", "2027-01-01"]],
    places: window.AOSTA, pairs: window.AOSTA_PAIRS, travel: 15, modes: ["car", "walk"], where: "at the flat",
    // the flat: 2 km above the old town, about 25 minutes down on foot, 30 back up, 10 by car. The address
    // stays out of this file, because the site is public; Google Maps starts from the phone anyway.
    home: {travel: 25, walk: 25, up: 30, car: 10,
      park: "The old town is closed to traffic, so park in Piazza Plouves by the Roman theatre, or in a blue space (meter or the EasyPark app)."},
    slots: [{id: "breakfast", label: "Breakfast", until: "11:45", meal: "breakfast"}, {id: "out", label: "Day out", until: "15:30", meal: "lunch"},
            // at the flat, before or after the day out, on days when they have food for lunch. When the day starts around noon
            // it can be out, too
            {id: "lunch", label: "Lunch", start: "11:45", until: "14:15", meal: "lunch", kitchen: true},
            {id: "afternoon", label: "Afternoon", until: "18:30"}, {id: "evening", label: "Evening", until: "21:00", meal: "dinner"},
            {id: "late", label: "After dinner", until: "23:30", after: "dinner", not: [["12-31", "12-31"]]}, {id: "midnight", label: "Midnight", until: "23:15", again: true, dates: [["12-31", "12-31"]]}],
    taste: {clever: 1},
    // where the forecast is needed, and what's shown above the day
    spots: {
      aosta: {name: "Aosta", lat: 45.737, lon: 7.315, m: 583},
      pila: {name: "Pila", lat: 45.683, lon: 7.31, m: 1800},
      courmayeur: {name: "Courmayeur", lat: 45.786, lon: 6.963, m: 1210},
      flassin: {name: "Saint-Oyen", lat: 45.818, lon: 7.203, m: 1375},
      cogne: {name: "Cogne", lat: 45.595, lon: 7.39, m: 1610},
      montblanc: {name: "the Mont Blanc massif", lat: 45.845, lon: 6.935, m: 3466}
    },
    show: ["aosta", "courmayeur"],
    questions: [Q.sky, Q.morning, Q.drive, Q.view, Q.dusk, Q.dinner, Q.after, Q.energy, Q.late, Q.hero, Q.midnight, Q.wish, Q.flatDinner, Q.lunch],
    days: {
      mon: {about: "On Mondays the castles and the megalithic site are closed, but Roman Aosta is open every day."},
      "12-24": {about: "Christmas Eve.", note: "It's Christmas Eve, so many restaurants close early or only serve a set menu. " + book},
      "12-25": {about: "Christmas Day: museums, castles and the fort are closed and the market only opens at 15:00, but the mountains and the hot pools don't take the day off.",
                note: "It's Christmas Day. Trattoria Praetoria serves lunch from 12:00 to 14:30, but no restaurant could be confirmed for dinner, so call before you go or eat at the flat."},
      "12-26": {about: "Santo Stefano, a holiday in Italy too: most shops stay shut, but the castles, the museums and the fort are open.",
                note: "Santo Stefano is a holiday, so some restaurants are closed. " + book},
      "12-31": {about: "New Year's Eve. The fort closes at 18:00 and the hot pools at 21:00, and one question is how you want to see the new year in.",
                note: "It's New Year's Eve, so restaurants serve a set menu and need booking well ahead."},
      "01-01": {about: "New Year's Day. Sleep in: nothing starts before 11:30, and museums and castles are closed.", from: "11:30",
                note: "It's New Year's Day, so some restaurants are closed. " + book}
    }
  };

  // more words for the search, for the kinds of things Aosta has
  var W = window.SEARCH_WORDS || (window.SEARCH_WORDS = {});
  W.castle = ["castle", "castles", "castello", "burg", "schloss", "fortress", "fort", "festung"];
  W.spa = ["spa", "thermal", "terme", "therme", "pool", "pools", "sauna", "bath", "baths", "relax", "wellness"];
  W.views = ["mountain", "mountains", "berg", "berge", "view", "views", "aussicht", "glacier", "cable car", "seilbahn", "gondola", "mont blanc"];
  W.fondue = ["fondue", "cheese", "kase", "polenta", "fontina", "raclette"];
  W.pizza = ["pizza", "pasta", "italian"];
  W.veggie = ["vegetarian", "vegan", "vegetarisch", "veggie"];
  W.coffee = (W.coffee || []).concat(["breakfast", "fruhstuck", "cornetto", "croissant", "pastry bar", "pasticceria"]);
  W.brunch = ["brunch", "late breakfast", "savoury", "salads"];
  W.cocktails = (W.cocktails || []).concat(["aperitivo", "spritz", "nightcap", "after dinner"]);
  W.gin = ["gin", "gin tonic", "tonic"];
  W.cat = ["cat", "cats", "katze", "kitty", "leash", "lead", "leine", "backpack", "rucksack", "pet"];
  W.cheese = ["cheese", "kase", "fontina", "tasting", "cellar", "keller", "dairy", "latteria"];
  W.nature = ["waterfall", "waterfalls", "wasserfall", "nature", "snow", "schnee", "hike", "wandern"];
  W.sled = ["sled", "sleds", "sledding", "sledge", "sledging", "toboggan", "tobogganing", "tube", "tubing", "bob", "schlitten", "schlittenfahren", "rodeln", "slittino"];
  W.carriage = ["carriage", "horse", "horses", "kutsche", "kutschfahrt", "pferd", "pferde", "carrozza"];
  W.lunch = ["lunch", "mittagessen", "trattoria", "raclette", "pranzo"];
  W.nightride = ["gondola", "gondel", "seilbahn", "evening ride"];

  // the challenge bag in Aosta
  var C = window.CHALLENGES;
  if (C) {
    var place = C.place || (C.place = {}), kind = C.kind || (C.kind = {}), slot = C.slot || (C.slot = {});
    place["ao-skyway"] = ["At the top, each of you picks a peak and invents the story of the first person who climbed it. The best story wins lunch.",
      "Find the bookshop up there and pick a book for the other without saying why. Explain at dinner."];
    place["ao-bard"] = ["Lupin challenge: plan how you'd get into the fort without a ticket. The other one has to find the flaw.",
      "During the light show, each of you picks the moment you'd want to step into. Compare on the drive back."];
    place["ao-qcterme"] = ["No phones until the last pool. Whoever reaches for theirs first buys the aperitivo.",
      "In the warmest pool, plan your perfect day in the valley for next winter."];
    place["ao-roman"] = ["Holmes challenge: decide what the Criptoportico was really for, using only what you can see. Then read what the experts think."];
    place["ao-megalith"] = ["Holmes challenge: work out what the carved stones were for before you read a single sign. The best theory wins."];
    place["ao-nando"] = ["Order one thing neither of you has heard of, and only ask what it is after the first bite."];
    place["ao-market"] = ["Find the oddest thing for sale and work out who would buy it."];
    place["ao-catwalk"] = ["Let the cat choose the way at every fork, and see where you end up.",
      "Take turns saying out loud what the cat is thinking. The other one has to keep a straight face."];
    place["ao-dolonne"] = ["Race each other on the tubes. Whoever loses picks the winner's dessert at lunch.",
      "Up at Plan Chécrouit, each of you names the mountains in front of you. Invented names count double."];
    place["ao-carriage"] = ["You're two strangers in 1908 on the way to the grand hotel. Stay in character until the carriage stops."];
    place["ao-pila-night"] = ["On the way down, each of you finds one light in the valley and tells the story of who's sitting under it."];
    place["ao-praetoria"] = ["No phones on the table until the coffee. Whoever reaches first pays for dessert."];
    place["ao-erbavoglio"] = ["Taste the young and the old fontina with your eyes closed and guess which is which.",
      "Each of you picks the cheese the other would be, and says why."];
    place["ao-sapori"] = ["If they bring caffè alla valdostana, the carved wooden cup with several spouts, pass it round and don't put it down until it's empty."];
    place["ao-forum"] = ["Find one Roman stone in the room and invent who walked past it 2,000 years ago."];
    place["ao-lunch"] = ["Make something out of exactly three things from the kitchen. The other one picks the three.",
      "Whoever says the word tired first washes up."];
    place["ao-dinner"] = ["One of you cooks, the other may only say yes, chef. Swap after ten minutes.",
      "Name tonight's dinner and announce it like the head waiter of a grand hotel."];
    place["ao-nye-flat"] = ["Each of you writes three predictions for 2027 on your phone. Read them next New Year's Eve."];
    kind.castle = ["Choose the room you'd live in and sell it to the other like an estate agent.",
      "Find the oddest face in the paintings and give it a name and a life story."];
    kind.mountain = ["Take one photo each of the same view. The other one picks the winner."];
    kind.sled = ["Best of three runs. The loser buys the hot chocolate.",
      "One run together. Decide who steers before you sit down, and no swapping."];
    kind.nature = ["Walk five minutes without talking, then each say three things you heard."];
    kind.wander = ["Each of you picks one shop window and chooses a present from it for the other. No buying, just choosing."];
    kind.nye = ["At midnight, each of you says one wish for the other for 2027, out loud."];
    kind.cafe = ["Each of you picks a pastry for the other. The other guesses what's in it from the first bite."];
    kind.bar = ["Order for each other from the menu, without looking at the prices.",
      "Invent a cocktail named after today. The other one has to say what's in it."];
    kind.wine = ["Each of you describes the wine in three words without using a single wine word. The other guesses which glass it is."];
    kind.dinner = ["Guess what the other will order before they say it. A wrong guess pays a compliment."];
    slot.out = ["On the drive, take turns picking songs. The other has to find one thing they like about each.",
      "Tell the story of the trip so far from the other one's side."];
    slot.midnight = ["Say one thing from 2026 you want to keep and one you're happy to leave behind."];
  }
})();
