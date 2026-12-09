/* Bubutchki's Day Planner: all content lives in this file.

   A plan is one day. Each plan has:
   - questions: each answer adds points to tags (any word works as a tag, e.g. hearty, cozy, festive)
   - options: places and activities. "slots" says when an option can happen (brunch, afternoon, evening),
     "tags" says what it is good for. An option scores the answer points times its own tag points.
     Use a negative number for things an option is bad at.
     "needs" means it only appears after another option the same day (e.g. the Bergson galleries).
     "about": true shows the time as approximate.
   - pairs: a small bonus when two options follow each other, with a line saying why.

   The quiz picks the combination of one option per slot with the highest total.
   To add a new day, copy a whole plan, give it a new id, and open the app with #thatid at the end of the address. */

window.PLANS = [{
  id: "dec20",
  day: "Sunday, 20 December",
  title: "How should Sunday go?",
  intro: "Loi found a few ways to spend Sunday, 20 December. Answer eight questions and your answers pick the day.",
  slots: [{id: "brunch", label: "Brunch"}, {id: "afternoon", label: "Afternoon"}, {id: "evening", label: "Evening"}],

  questions: [
    {q: "Sunday morning. How hungry are you?", a: [
      {t: "Starving. Bring all the food.", tags: {hearty: 3, value: 1}},
      {t: "Hungry, but make it special.", tags: {adventurous: 2, treat: 2}},
      {t: "Coffee first, then we'll see.", tags: {cozy: 2, calm: 1, sweet: 1}},
      {t: "I could live on cake today.", tags: {sweet: 3, cozy: 1}}]},
    {q: "Pick a table.", a: [
      {t: "Lots of small plates in the middle", tags: {sharing: 3}},
      {t: "A buffet I can keep going back to", tags: {hearty: 2, festive: 1}},
      {t: "A corner table in a café with history", tags: {cozy: 3, calm: 1, classic: 2}},
      {t: "Something I've never eaten before", tags: {adventurous: 3}}]},
    {q: "Pick the soundtrack for the day.", a: [
      {t: "A crackling fire", tags: {fire: 3, outdoors: 1}},
      {t: "The buzz of a busy market", tags: {lively: 3}},
      {t: "Christmas songs, all of them", tags: {festive: 3}},
      {t: "Quiet. Just us talking.", tags: {calm: 3, cozy: 1}}]},
    {q: "How much Christmas can you take?", a: [
      {t: "Bring on all of it.", tags: {festive: 3}},
      {t: "Some, but nothing tacky", tags: {alternative: 2, art: 1, festive: 1}},
      {t: "Not much. I'm here for the food.", tags: {hearty: 1, sharing: 1, adventurous: 1}}]},
    {q: "After eating, you want to...", a: [
      {t: "Walk it off outside", tags: {outdoors: 3}},
      {t: "Look at something interesting", tags: {art: 3}},
      {t: "Play something", tags: {games: 3, lively: 1}},
      {t: "Lie down somewhere warm", tags: {homebody: 3, cozy: 1}}]},
    {q: "How should the day end?", a: [
      {t: "Dinner out with a glass of wine", tags: {wine: 3, sharing: 1}},
      {t: "Outside by a fire, late", tags: {fire: 3, alternative: 1}},
      {t: "On the couch with a Christmas film", tags: {homebody: 3, festive: 1, cozy: 1}},
      {t: "Right in the middle of the lights and noise", tags: {lively: 2, festive: 1}}]},
    {q: "Budget mood?", a: [
      {t: "Keep it sensible", tags: {value: 3}},
      {t: "It's Advent. Treat us.", tags: {treat: 3}},
      {t: "Whatever, surprise me", tags: {adventurous: 1, treat: 1}}]},
    {q: "How far would you go for a good brunch?", a: [
      {t: "Across the whole city", tags: {far: 2, adventurous: 1}},
      {t: "Somewhere central is fine", tags: {central: 2}},
      {t: "As close to home as possible", tags: {near: 3}}]}
  ],

  options: [
    {id: "keko", slots: ["brunch"], at: {brunch: "10:00"}, name: "Turkish brunch at Keko", where: "Mariahilfplatz, Au",
     pitch: "A family-run Turkish restaurant since 1989. On weekends the whole table fills with börek, meze, spreads and eggs made to order, and you can keep going back for more.",
     facts: ["All you can eat for €23.90 per person", "Brunch runs 10:00 to 14:00"],
     tags: {hearty: 3, sharing: 3, value: 3, near: 3, lively: 1, adventurous: 1}},
    {id: "ya", slots: ["brunch"], at: {brunch: "11:30"}, name: "Dim sum brunch at Ya", where: "Leopoldstraße 42, Schwabing",
     pitch: "A Cantonese dim sum brunch. Nobody queues at a buffet: the kitchen keeps sending small dishes to the table and everyone shares. Many dishes come in a meat and a vegetarian version.",
     facts: ["€49.90 per person, with a glass of Crémant, juice, tea and coffee", "Runs 11:30 to 14:30"],
     tags: {adventurous: 3, sharing: 3, treat: 2, calm: 1, far: 1}},
    {id: "bergson", slots: ["brunch"], at: {brunch: "10:00"}, name: "Advent brunch at the Bergson", where: "Bergson Kunstkraftwerk, Aubing",
     pitch: "A big Advent brunch in an old power station that is now an arts venue: eggs made fresh, warm bread and pastries, Weißwurst, cheese, and Christmas cookies to finish.",
     facts: ["€59 per person, hot drinks and juice included", "Starts at 10:00 or 11:00 and runs until 15:00"],
     tags: {festive: 3, art: 2, hearty: 2, treat: 1, far: 3, near: -2, value: -1}},
    {id: "fraeulein", slots: ["brunch"], at: {brunch: "10:00"}, name: "Brunch at Café Fräulein", where: "Frauenstraße 11, by the Viktualienmarkt",
     pitch: "The little vintage café with the cinnamon buns. Everything is homemade, breakfast comes on tiered stands, and the buns come from their own bakery.",
     facts: ["Opens at 10:00", "Small, with only a few tables"],
     tags: {cozy: 3, sweet: 3, calm: 2, central: 3, value: 1, hearty: -1}},
    {id: "puck", slots: ["brunch"], at: {brunch: "10:00"}, name: "Breakfast at Café Puck", where: "Türkenstraße 33, Maxvorstadt",
     pitch: "A wood-panelled Maxvorstadt classic with a long breakfast menu: Weißwurst with Brezn, the Puck plate of three fried eggs, bacon, Julius Brantner sourdough and fried potatoes, eggs Benedict on weekends, and brioche French toast.",
     facts: ["Open from 9:00, breakfast served until 18:00", "Most breakfasts cost about €8 to €16"],
     tags: {hearty: 3, classic: 3, cozy: 2, value: 2, central: 3, sweet: 1, calm: 1}},
    {id: "tollwood", slots: ["afternoon", "evening"], at: {afternoon: "14:30", evening: "18:00"}, about: true, name: "Tollwood winter festival", where: "Theresienwiese",
     pitch: "Munich's alternative Christmas market: organic food, art and free shows instead of the usual souvenir stalls.",
     facts: ["Free entry, open until 22:30", "U4 or U5 to Theresienwiese"],
     tags: {lively: 3, alternative: 3, festive: 2, outdoors: 1, hearty: 1, value: 2}},
    {id: "tower", slots: ["afternoon"], at: {afternoon: "14:30"}, about: true, name: "Christmas market at the Chinese Tower", where: "Englischer Garten",
     pitch: "A small Christmas market under old trees in the park, with live music played from the tower. Made for a slow winter walk.",
     facts: ["Free entry, open until 20:00"],
     tags: {festive: 3, outdoors: 3, calm: 1, value: 1, classic: 1}},
    {id: "utting", slots: ["afternoon", "evening"], at: {afternoon: "16:00", evening: "18:00"}, name: "Sternenflotte on the Alte Utting", where: "Lagerhausstraße 15, Sendling",
     pitch: "An old lake steamer parked on a railway bridge. Its Christmas market is art projects instead of stalls, with fire pits, hot drinks, live music and ice stock lanes.",
     facts: ["Free entry, 16:00 to 22:00"],
     tags: {alternative: 3, fire: 3, art: 2, games: 2, outdoors: 2, festive: 1, value: 2}},
    {id: "galleries", slots: ["afternoon"], needs: "bergson", at: {afternoon: "15:00"}, about: true, name: "Galleries at the Bergson", where: "Bergson Kunstkraftwerk",
     pitch: "Stay after brunch and wander through the exhibitions in the old power station.",
     facts: ["Free once you've had brunch"],
     tags: {art: 3, calm: 2, value: 2}},
    {id: "nap", slots: ["afternoon"], at: {afternoon: "15:00"}, about: true, name: "Slow afternoon at home", where: "Home",
     pitch: "Head home, put the kettle on and do nothing at all for a while.",
     facts: ["Café Fräulein sells its cinnamon buns until 18:00, if you pass the Viktualienmarkt"],
     tags: {homebody: 3, cozy: 2, sweet: 1, calm: 1}},
    {id: "vazi", slots: ["evening"], at: {evening: "19:00"}, name: "Georgian dinner at VAZI", where: "Valleystraße 28, Sendling",
     pitch: "Khinkali dumplings, cheese-filled khachapuri, grilled skewers and Georgian wine, shared across the table.",
     facts: ["Open Sundays from 12:30", "Georgian cooking uses a lot of coriander, so ask for dishes without it"],
     tags: {wine: 3, sharing: 2, adventurous: 2, hearty: 2, cozy: 1}},
    {id: "homealone", slots: ["evening"], at: {evening: "19:00"}, about: true, name: "Home Alone night", where: "Home",
     pitch: "Takeaway, blankets and this year's Home Alone.",
     facts: ["Nothing to book"],
     tags: {homebody: 3, cozy: 2, festive: 1, calm: 1, value: 1}}
  ],

  pairs: [
    {a: "bergson", b: "galleries", bonus: 3, why: "The galleries are free once you've had brunch."},
    {a: "ya", b: "tower", bonus: 2, why: "Leopoldstraße is a short walk from the Englischer Garten."},
    {a: "puck", b: "tower", bonus: 1, why: "Türkenstraße is a short walk from the Englischer Garten."},
    {a: "keko", b: "tollwood", bonus: 1, why: "It's a short ride from the Au to the Theresienwiese."},
    {a: "fraeulein", b: "tollwood", bonus: 1, why: "It's a short ride from the Viktualienmarkt to the Theresienwiese."},
    {a: "utting", b: "vazi", bonus: 2, why: "VAZI is a short walk from the ship."},
    {a: "tollwood", b: "vazi", bonus: 1, why: "Sendling is close to the Theresienwiese."}
  ]
}];
