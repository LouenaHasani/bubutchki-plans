/* Things people need to do on the way: a supermarket, a pharmacy, cash, changing money. They tap what they need, before the
   first question or on a planned day under "Adjust", and errands.js puts the closest place that's open when they pass by into
   the day.

   checked: the day the places here were last checked, against the shops' own websites where they have one.
   kinds: what can be needed. id, t: the word on the button, a: how it's called in a sentence, stay: minutes it takes,
     last: true for something you'd rather do at the end (nobody carries the shopping around), search: what Google Maps
     looks for near a stop when there's no place here, words: what people might type into the search.
   cities: for each city
     places: {kind, id, name, where, ll: [latitude, longitude], maps: the address for Google Maps, open, tel, t: a line about it}
       open: the opening hours, one rule after the other, separated by ";". A rule is days and times, like
             "mon-sat 09:00-13:00 15:00-19:00", or "closed". A date counts more than a weekday: "12-25 closed" (every year) or
             "2026-12-31 07:30-19:00". holiday: the city's public holidays (holidays, below). "always" is day and night.
             A day without a rule is closed. Without open, nobody knows the hours, and the card says so.
       ask:  dates like in open on which nobody has published the hours, so the card says to call first.
     usual: the hours that hold for most places of a kind, for a stop without a place from the list nearby
     links: a page that always knows more, like the pharmacies on duty.   none: a line for when nothing's open.
     holidays: the public holidays on which shops are shut.   home: the shops for whoever eats where they're staying, the
       first one that's open comes first.
   Coordinates of the pharmacies in the Aosta valley from OpenStreetMap (https://www.openstreetmap.org/copyright, ODbL). */
window.NEEDS = {
  checked: "2026-12-26",
  kinds: [
    {id: "food", t: "Supermarket", a: "a supermarket", stay: 20, last: true, search: "supermarket",
     words: ["supermarket", "supermarkt", "groceries", "grocery", "shopping", "einkaufen", "einkauf", "lebensmittel", "supermercato", "spesa", "supermarche", "courses", "conad", "carrefour", "edeka", "rewe", "lidl"]},
    {id: "pharmacy", t: "Pharmacy", a: "a pharmacy", stay: 10, search: "pharmacy",
     words: ["pharmacy", "chemist", "drugstore", "medicine", "painkillers", "plasters", "apotheke", "medikament", "medikamente", "farmacia", "pharmacie"]},
    {id: "cash", t: "Cash", a: "a cash machine", stay: 5, search: "ATM",
     words: ["cash", "atm", "cash machine", "money", "geld", "geldautomat", "bargeld", "bancomat", "contanti", "distributeur", "bank", "banca"]},
    {id: "change", t: "Change money", a: "a place to change money", stay: 15, search: "currency exchange",
     words: ["exchange", "currency", "change money", "geldwechsel", "wechselstube", "wechseln", "cambio", "valuta", "bureau de change"]}
  ],
  cities: {
    aosta: {
      home: ["carrefour-express", "carrefour-festaz", "cidac", "conad-airport"],
      places: [
        {kind: "food", id: "carrefour-festaz", name: "Carrefour Market", where: "Via Festaz 10, at the edge of the old town", ll: [45.7366, 7.3232], maps: "Carrefour Market, Via Festaz 10, Aosta",
         open: "mon-sat 07:00-20:30; sun 08:00-20:00", ask: "12-25; 12-26; 12-31; 01-01", tel: "+39 0165 35757"},
        {kind: "food", id: "carrefour-express", name: "Carrefour Express", where: "Corso XXVI Febbraio 10", ll: [45.7405, 7.3275], maps: "Carrefour Express, Corso XXVI Febbraio 10, Aosta",
         open: "mon-sat 08:00-19:30", ask: "12-25; 12-26; 12-31; 01-01", tel: "+39 0165 517741"},
        {kind: "food", id: "cidac", name: "Gros Cidac", where: "Via Paravera 4, by the gondola to Pila", ll: [45.7319, 7.3179], maps: "Gros Cidac, Via Paravera 4, Aosta",
         open: "mon-sun 07:30-20:30; 12-24 07:30-19:30; 12-25 closed; 12-26 closed; 12-31 07:30-19:00; 01-01 closed", tel: "+39 0165 237611",
         t: "A big supermarket with its own car park."},
        {kind: "food", id: "conad-airport", name: "Conad by the airport", where: "Les \u00celes 10, Saint-Christophe", ll: [45.7365, 7.3655], maps: "Conad, Localit\u00e0 Les Iles 10, Saint-Christophe",
         open: "mon-sun 08:00-20:00; 12-25 closed; 12-31 08:00-18:00; 01-01 closed", tel: "+39 0165 516433", t: "With its own car park. It opens on Santo Stefano and on 6 January too."},
        {kind: "food", id: "carrefour-courmayeur", name: "Carrefour Express", where: "Via Circonvallazione 33, Courmayeur", ll: [45.7905, 6.9715], maps: "Carrefour Express, Via Circonvallazione 33, Courmayeur",
         open: "mon-sun 07:00-13:00 15:30-19:30", ask: "12-24; 12-25; 12-26; 12-31; 01-01"},
        {kind: "food", id: "carrefour-etroubles", name: "Carrefour Express", where: "Rue Chevri\u00e8res 1, \u00c9troubles", ll: [45.8205, 7.2305], maps: "Carrefour Express, Rue Chevrieres 1, Etroubles",
         open: "mon-sat 08:00-13:00 16:00-19:00; sun 08:00-13:00", ask: "12-24; 12-25; 12-26; 12-31; 01-01"},

        {kind: "pharmacy", id: "comunale-4", name: "Farmacia Comunale 4", where: "Via Carlo Alberto Dalla Chiesa 13, by the Gros Cidac", ll: [45.7313, 7.3182], maps: "Farmacia Comunale 4, Via Carlo Alberto dalla Chiesa 13, Aosta",
         open: "mon-sun 07:30-20:30; 12-24 07:30-19:30; 12-25 closed; 12-26 closed; 12-31 07:30-19:00; 01-01 closed", tel: "+39 0165 32545", t: "The one that's open on Sundays and over lunch too."},
        {kind: "pharmacy", id: "centrale", name: "Farmacia Centrale", where: "Piazza Chanoux 35, the main square", ll: [45.7375, 7.3213], maps: "Farmacia Centrale, Piazza Chanoux 35, Aosta",
         open: "mon-fri 08:30-13:00 15:00-19:30; holiday closed", ask: "12-24; 12-31", tel: "+39 0165 262205"},
        {kind: "pharmacy", id: "comunale-1", name: "Farmacia Comunale 1", where: "Corso Battaglione Aosta 59", ll: [45.7344, 7.3106], maps: "Farmacia Comunale 1, Corso Battaglione Aosta 59, Aosta",
         open: "mon-fri 09:00-13:00 15:00-19:00; holiday closed; 2026-12-26 09:00-13:00 15:00-19:00", tel: "+39 0165 262316"},
        {kind: "pharmacy", id: "comunale-3", name: "Farmacia Comunale 3", where: "Viale Conte Crotti 18", ll: [45.7342, 7.3017], maps: "Farmacia Comunale 3, Viale Conte Crotti 18, Aosta",
         open: "mon-sat 09:00-13:00 15:00-19:00; holiday closed", tel: "+39 0165 553839"},
        {kind: "pharmacy", id: "chabod", name: "Farmacia Dr. Max", where: "Viale Federico Chabod 22, north of the old town", ll: [45.7414, 7.3209], maps: "Farmacia Dr. Max, Viale Federico Chabod 22, Aosta",
         open: "mon-sat 09:00-13:00 15:00-19:00; holiday closed", ask: "12-24; 12-31", tel: "+39 0165 31379"},
        {kind: "pharmacy", id: "comunale-2", name: "Farmacia Comunale 2", where: "Corso Ivrea 50", ll: [45.7391, 7.3320], maps: "Farmacia Comunale 2, Corso Ivrea 50, Aosta",
         open: "mon-fri 09:00-13:00 15:00-19:00; holiday closed", tel: "+39 0165 40626"},
        {kind: "pharmacy", id: "courmayeur", name: "Farmacia Monte Bianco", where: "Via Circonvallazione 69, Courmayeur", ll: [45.7915, 6.9705], maps: "Farmacia Monte Bianco, Via Circonvallazione 69, Courmayeur", tel: "+39 0165 842047"},
        {kind: "pharmacy", id: "cogne", name: "Farmacia di Cogne", where: "Rue Bourgeois 40, Cogne", ll: [45.6085, 7.3555], maps: "Farmacia di Cogne, Rue Bourgeois 40, Cogne", tel: "+39 0165 74401"},
        {kind: "pharmacy", id: "etroubles", name: "Farmacia Mion", where: "Via Deffeyes 33, \u00c9troubles", ll: [45.8210, 7.2300], maps: "Farmacia, Via Deffeyes 33, Etroubles", tel: "+39 0165 78488"},
        {kind: "pharmacy", id: "saint-vincent", name: "Farmacia Repetto", where: "Piazza della Chiesa 13, Saint-Vincent", ll: [45.7500, 7.6470], maps: "Farmacia Repetto, Piazza della Chiesa 13, Saint-Vincent"},
        {kind: "pharmacy", id: "hone", name: "Farmacia San Giorgio", where: "Piazza Jacob Gossweiler 1, H\u00f4ne, below the fort", ll: [45.6115, 7.7320], maps: "Farmacia San Giorgio, Piazza Jacob Gossweiler 1, Hone", tel: "+39 0125 803375"},

        {kind: "cash", id: "bper", name: "Cash machine at BPER Banca", where: "Piazza Chanoux 49, the main square", ll: [45.7374, 7.3200], maps: "BPER Banca, Piazza Chanoux 49, Aosta", open: "always"},
        {kind: "cash", id: "bcc-arco", name: "Cash machine at BCC Valdostana", where: "Piazza Arco d'Augusto 10, by the Roman arch", ll: [45.7386, 7.3265], maps: "BCC Valdostana, Piazza Arco d'Augusto 10, Aosta", open: "always"},
        {kind: "cash", id: "asti-courmayeur", name: "Cash machine at Banca di Asti", where: "Via Circonvallazione 84, Courmayeur", ll: [45.7920, 6.9700], maps: "Banca di Asti, Via Circonvallazione 84, Courmayeur", open: "always"},
        {kind: "cash", id: "intesa-cogne", name: "Cash machine at Intesa Sanpaolo", where: "Via Grappein 39, Cogne", ll: [45.6083, 7.3560], maps: "Intesa Sanpaolo, Via Grappein 39, Cogne", open: "always"},
        {kind: "cash", id: "intesa-saint-vincent", name: "Cash machine at Intesa Sanpaolo", where: "Via Emilio Chanoux 88, Saint-Vincent", ll: [45.7497, 7.6465], maps: "Intesa Sanpaolo, Via Emilio Chanoux 88, Saint-Vincent", open: "always"},

        {kind: "change", id: "poste-ribitel", name: "The main post office", where: "Via Ribitel 1, in the old town", ll: [45.7386, 7.3207], maps: "Poste Italiane, Via Ribitel 1, Aosta",
         open: "mon-fri 08:20-19:05; sat 08:20-12:35; holiday closed; 12-24 closed; 12-31 closed",
         t: "Aosta has no exchange office that we know of. Some post offices change dollars, pounds, Swiss francs and yen for a fee, so ask here first. Taking euros out of a cash machine is usually quicker."}
      ],
      holidays: ["12-08", "12-25", "12-26", "01-01", "01-06", "04-25", "05-01", "06-02", "08-15", "11-01", "2027-03-28", "2027-03-29"],
      usual: {},
      links: {pharmacy: {href: "https://www.ausl.vda.it/farmacie/farmacie-aperte", t: "The pharmacies in the valley that are open right now"}},
      none: {food: "Shops are shut that day or at that time, so get what you need the day before.", pharmacy: "On Sundays, on holidays and at night the pharmacies take turns.", change: "Take euros out of a cash machine instead. Your bank tells you what that costs."}
    },
    munich: {
      home: [],
      places: [
        {kind: "food", id: "edeka-hbf", name: "Edeka in the Hauptbahnhof", where: "Hauptbahnhof, downstairs", ll: [48.1402, 11.5595], maps: "Edeka Ernst, Hauptbahnhof, M\u00fcnchen",
         open: "mon-sun 08:00-23:00; holiday 08:00-23:00", t: "Open on Sundays and holidays too, because it's in the station. That's why it costs a little more."},
        {kind: "food", id: "edeka-ost", name: "Edeka in the Ostbahnhof", where: "Orleansplatz 10, in the Ostbahnhof", ll: [48.1274, 11.6040], maps: "Edeka Ernst, Ostbahnhof, M\u00fcnchen",
         open: "mon-sun 08:00-23:00; holiday 08:00-23:00", t: "Open on Sundays and holidays too, because it's in the station. That's why it costs a little more."},
        {kind: "food", id: "rewe-sendlinger", name: "Rewe", where: "Sendlinger Stra\u00dfe 46, in the old town", ll: [48.1348, 11.5688], maps: "REWE, Sendlinger Stra\u00dfe 46, M\u00fcnchen",
         open: "mon-sat 07:00-20:00; holiday closed; 12-24 07:00-14:00; 12-31 07:00-14:00"},
        {kind: "pharmacy", id: "ludwigs", name: "Internationale Ludwigs-Apotheke", where: "Neuhauser Stra\u00dfe 11, between Marienplatz and Stachus", ll: [48.1386, 11.5700], maps: "Internationale Ludwigs-Apotheke, Neuhauser Stra\u00dfe 11, M\u00fcnchen",
         open: "mon-sat 09:00-20:00; holiday closed", ask: "12-24; 12-31"},
        {kind: "pharmacy", id: "hbf-apotheke", name: "Internationale Hauptbahnhof Apotheke", where: "Bayerstra\u00dfe 27, opposite the Hauptbahnhof", ll: [48.1388, 11.5580], maps: "Internationale Hauptbahnhof Apotheke, Bayerstra\u00dfe 27, M\u00fcnchen",
         open: "mon-sat 08:00-20:00; holiday closed", ask: "12-24; 12-31", tel: "+49 89 59989040"},
        {kind: "change", id: "ria-hbf", name: "Currency exchange in the Hauptbahnhof", where: "Hauptbahnhof, on the S-Bahn level", ll: [48.1403, 11.5600], maps: "Ria Money Transfer, Hauptbahnhof, M\u00fcnchen",
         open: "mon-fri 08:00-20:00; sat 09:00-19:00; sun 10:00-18:00", ask: "12-24; 12-25; 12-26; 12-31; 01-01; 01-06"}
      ],
      holidays: ["12-25", "12-26", "01-01", "01-06", "05-01", "08-15", "10-03", "11-01", "2027-03-26", "2027-03-29", "2027-05-06", "2027-05-17", "2027-05-27", "2028-04-14", "2028-04-17", "2028-05-25", "2028-06-05", "2028-06-15"],
      // in Munich there's a supermarket, a pharmacy and a cash machine near almost every stop, so Google Maps finds the closest
      usual: {food: "mon-sat 08:00-20:00; holiday closed; 12-24 08:00-14:00; 12-31 08:00-14:00", pharmacy: "mon-fri 09:00-18:00; sat 09:00-13:00; holiday closed; 12-24 09:00-12:00; 12-31 09:00-12:00", cash: "always"},
      links: {pharmacy: {href: "https://www.aponet.de/notdienstsuche/80331-M%C3%BCnchen", t: "The pharmacies on duty tonight and on Sundays"}},
      none: {food: "Shops are shut that day or at that time.", pharmacy: "On Sundays, on holidays and at night the pharmacies take turns."}
    }
  }
};
