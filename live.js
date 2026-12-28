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
  checked: "2026-12-28",
  places: {
    "kunsthalle": {shows: [
      {title: "Barcelona moderna. From Gaudí to Picasso", from: "2026-10-23", to: "2027-02-21",
       what: "About 160 paintings, prints, furniture and architecture models from Barcelona between 1880 and 1914, from Gaudí to the young Picasso.",
       tip: "More story than theory: a whole city reinventing itself, with furniture and building models next to the paintings.",
       tags: {art: 3, design: 3, story: 3}},
      {title: "Herlinde Koelbl. Points of View", from: "2027-03-12", to: "2027-08-29",
       what: "Five decades of photographs by Herlinde Koelbl, from The German Living Room to Traces of Power and Targets, shown with her interviews and some pictures never published before.",
       tip: "Head for Traces of Power: she photographed the same people in power, Angela Merkel among them, every year for eight years to see what power did to them.",
       tags: {story: 3, art: 2}}]},
    "pdm": {shows: [
      {title: "Robotic Worlds", from: "2025-11-28", to: "2027-11-28",
       what: "Die Neue Sammlung looks at robots and robotics through design.",
       tip: "Head for the design museum, Die Neue Sammlung, rather than the paintings. Its new permanent room, Aesthetics of Technology, has robot arms, circuit boards and even a quantum computer.",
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
       what: "The modern art collection in a new hang across 27 rooms upstairs, now from Picasso, Matisse and Beckmann to Bacon, Richter and Warhol.",
       tags: {art: 3, conceptual: 1}},
      {title: "Between and Beyond", from: "2026-07-03", to: "2027-08-15",
       what: "Art since 1960 about in-between spaces and transitions.",
       tags: {art: 2, conceptual: 3}},
      {title: "The Night Touches the Earth", from: "2026-10-09", to: "2027-02-21",
       what: "Fritz Winter's abstract pictures from the 1930s and 1940s.",
       tags: {art: 3, conceptual: 2}},
      {title: "Conny Maier. Searching for Paradise", from: "2026-10-21", to: "2027-01-17",
       what: "Paintings, drawings, collages and wall paintings by Conny Maier, full of plants and nature after old botanical pictures, with a round room tiled in blue and white.",
       tags: {art: 3}},
      {title: "Frederick Ebenezer Okai. Butterfly I", from: "2026-10-28", to: "2027-01-31",
       what: "A single installation in the design museum, in which the butterfly stands for change, identity and belonging.",
       tip: "It's one piece, so it's a quick stop on the way round Die Neue Sammlung.",
       tags: {art: 2, conceptual: 2}},
      {title: "Zu Gast am Bauhaus. Florence Henri and Alfred Ehrhardt", from: "2026-12-11", to: "2027-04-25",
       what: "Photographs by Florence Henri and Alfred Ehrhardt, both guest students at the Bauhaus, who turned its ideas of space, rhythm, form and contrast into pictures.",
       tags: {art: 2, design: 2}},
      {title: "Marcel Odenbach. when false tongues sting me", from: "2026-12-11", to: "2028-11-26",
       what: "Marcel Odenbach's room on antisemitism and remembrance, with a big collage, a sound piece, old family papers and an empty frame for a Picasso the museum can't show right now.",
       tags: {art: 2, story: 2, conceptual: 2}},
      {title: "Raku X Wols. Les choses concrètes sont secondaires", from: "2027-01-29", to: "2027-05-23",
       what: "The Staatliche Graphische Sammlung sets abstract drypoint etchings by Wols beside tea bowls by the Japanese potter Raku Jikinyū.",
       tags: {art: 2, conceptual: 2, design: 1}}]},
    "archaeology": {shows: [
      {title: "Stonehenge. Ancient mysteries, new discoveries", from: "2026-09-18", to: "2027-08-29",
       what: "About 600 finds, replicas and immersive installations on the stone circle, the people who built it and what new research says it was for.",
       tip: "On Sundays one €9 ticket covers the exhibition and the museum.",
       tags: {mystery: 3, story: 2, clever: 1}}]},
    "neue-pinakothek": {closed: [
      {from: "2019-01-01", to: "", why: "The Neue Pinakothek is closed for renovation. Reopening is planned for 2029."}]},
    "alte-pinakothek": {shows: [
      {title: "From Turner to van Gogh. Masterpieces from the Neue Pinakothek", from: "2024-12-18", to: "2027-12-31",
       what: "The highlights of the closed Neue Pinakothek: 19th century paintings by Turner, Caspar David Friedrich, Manet, Monet, Cézanne and van Gogh.",
       tip: "Head here rather than the old masters upstairs. It's in the east wing of the ground floor.",
       tags: {art: 3, oldmasters: 1}},
      {title: "‘The Land of Cockaigne’ by Pieter Bruegel the Elder and Its Acquisition History", from: "2026-09-29", to: "2027-01-31",
       what: "Bruegel's Land of Cockaigne from 1567 and how it reached Munich: looted from Prague by Swedish troops, lost for centuries, then bought at a Berlin auction in 1917 with help from Jewish patrons.",
       tip: "It's a small show around one painting in Cabinet 7, so it's a quick stop. Look for the roast pig walking past with a knife already stuck in it.",
       tags: {story: 3, oldmasters: 2}},
      {title: "Images of People. Portrait and Genre Photographs from the Dietmar Siegert Collection", from: "2026-10-13", to: "2027-01-31",
       what: "About fifty early photographs from the 19th century: small portrait cards and posed pictures of everyday people in Italy.",
       tags: {art: 2, story: 1}},
      {title: "Liaisons françaises. French Art in Bavaria from Claude Lorrain to François Boucher", from: "2026-11-26", to: "2027-04-04",
       what: "French painting in Bavaria from Claude Lorrain and Poussin to Boucher, with about 50 artists in 13 chapters and loans from Germany and abroad.",
       tags: {oldmasters: 3, art: 2, story: 1}}]},
    "deutsches-museum": {},
    "residenz": {},
    "nymphenburg": {},
    "bmw-museum": {},
    "verkehrszentrum": {},
    "ao-roman": {},
    "ao-megalith": {},
    "ao-bard": {shows: [
      {title: "Michael Yamashita. Sulle tracce di Marco Polo", from: "2026-11-20", to: "2027-02-28",
       what: "88 photographs by Michael Yamashita, who followed Marco Polo's route through Italy, Turkey, Iran, Afghanistan, Myanmar, China and India, with a few old objects alongside.",
       tip: "Look for the old pieces among the photos: an armillary sphere, an English globe, a copy of Marco Polo's will and an early Italian edition of his book.",
       tags: {story: 3, art: 1}},
      {title: "Franco Moschino. Ceci n'est pas une exposition", from: "2026-10-31", to: "2027-03-29",
       what: "More than 200 photographs, original clothes, shop windows and ad campaigns of the irreverent Italian fashion designer Franco Moschino, in six rooms in the fort's old cellars.",
       tags: {design: 3, playful: 2, story: 1}},
      {title: "The Comedy Wildlife", from: "2026-11-28", to: "2027-03-07",
       what: "79 prize winning photos from the Comedy Wildlife Photography Awards, animals caught at their funniest, in ten sections in the Opera Mortai.",
       tags: {playful: 3, art: 1}},
      {title: "Michelangelo's Risen Christ", from: "2026-12-04", to: "2027-03-29",
       what: "Michelangelo's first marble Risen Christ, which he left unfinished in 1514, on loan from a church in Bassano Romano and shown on its own in the fort's chapel.",
       tip: "Look for the dark vein in the marble on his face. It's why Michelangelo stopped and carved a second one instead.",
       tags: {oldmasters: 3, story: 1}}]}
  }
};
