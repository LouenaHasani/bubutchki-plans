/* What's on: exhibitions and closures for the places in plans.js. They change through the year, so they get
   checked against the museums' own websites and this file is rewritten: ask Claude to check what's on for the
   day planner, or let a weekly scheduled Claude task do it. After any change, run: node tools/check.js

   checked: the day everything here was last checked. Museum cards show it.
   places: one entry per place id from plans.js.
     closed: [{from, to, why}] times a place is shut, e.g. for building work. Dates as "YYYY-MM-DD". Leave
             "to" empty while no end date is known. The planner never suggests a place while it is closed.
     shows:  [{title, from, to, what, tip, tags}] exhibitions.
             what: one line on what it is.  tip: one line for him, e.g. which part to head for.
             tags: what the show is about, from 1 to 3, using these words:
               art         paintings, sculpture and other visual art
               oldmasters  classical painting and sculpture (not really his thing)
               conceptual  abstract or very conceptual art (he finds that too meta)
               design      design, architecture, everyday objects
               clever      inventions, science, machines, how things work
               mystery     riddles, unsolved questions, detective work
               story       a clear story or history to follow
               playful     hands-on, interactive or funny
             While shows are on, the planner picks the one that fits his answers best, adds its tags to the
             museum's own tags, and the card says what's on. A place with needsShow (the Kunsthalle) is only
             suggested while it has a show. */
window.LIVE = {
  checked: "2026-12-10",
  places: {
    "kunsthalle": {shows: [
      {title: "Barcelona moderna. From Gaudí to Picasso", from: "2026-10-23", to: "2027-02-21",
       what: "About 160 paintings, prints, furniture and architecture models from Barcelona between 1880 and 1914, from Gaudí to the young Picasso.",
       tip: "More story than theory: a whole city reinventing itself, with furniture and building models next to the paintings.",
       tags: {art: 3, design: 2, story: 2}}]},
    "pdm": {shows: [
      {title: "Robotic Worlds", from: "2025-11-28", to: "2027-11-28",
       what: "Die Neue Sammlung looks at robots and robotics through design.",
       tip: "Head for the design museum, Die Neue Sammlung, rather than the paintings.",
       tags: {design: 2, clever: 3, playful: 1}},
      {title: "100 Years, 100 Objects", from: "2025-05-22", to: "2027-05-30",
       what: "Die Neue Sammlung turns 100 and tells its story through 100 objects.",
       tags: {design: 3, story: 2}},
      {title: "Design of the Unusual", from: "2026-07-17", to: "2027-10-10",
       what: "Unconventional work by the Dutch designer duo Klarenbeek & Dros.",
       tags: {design: 3, clever: 1}},
      {title: "Design for All", from: "2026-12-04", to: "2028-11-26",
       what: "Die Neue Sammlung's first show on inclusive design: things made to work for everyone.",
       tags: {design: 3, clever: 1}},
      {title: "Air Conditioned", from: "2026-11-19", to: "2027-05-23",
       what: "The Architekturmuseum on buildings between comfort and climate change.",
       tags: {design: 2, clever: 1, story: 1}},
      {title: "Can You Imagine?", from: "2026-07-03", to: "2029-12-31",
       what: "The modern art collection, shown in two parts.",
       tags: {art: 3, conceptual: 1}},
      {title: "Between and Beyond", from: "2026-07-03", to: "2027-08-15",
       what: "Art since 1960 about in-between spaces and transitions.",
       tags: {art: 2, conceptual: 3}},
      {title: "The Night Touches the Earth", from: "2026-10-09", to: "2027-02-21",
       what: "Fritz Winter's abstract pictures from the 1930s and 1940s.",
       tags: {art: 3, conceptual: 2}}]},
    "archaeology": {shows: [
      {title: "Stonehenge. Ancient mysteries, new discoveries", from: "2026-09-18", to: "2027-08-28",
       what: "About 600 finds, replicas and immersive installations on the stone circle, the people who built it and what new research says it was for.",
       tip: "On Sundays one €9 ticket covers the exhibition and the museum.",
       tags: {mystery: 3, story: 2, clever: 1}}]},
    "neue-pinakothek": {closed: [
      {from: "2019-01-01", to: "", why: "The Neue Pinakothek is closed for renovation. Reopening is planned for 2029."}]},
    "alte-pinakothek": {},
    "deutsches-museum": {},
    "residenz": {},
    "nymphenburg": {}
  }
};
