/**
 * What money goes on, in two levels: Food & Drinks, and Swiggy in it. The keys of both are stored
 * with each expense, so renaming one needs a migration. Icons are names in `public/categories.svg`.
 * After using a new one, run `bun run icons`.
 */
interface Sub {
  /** Only brands have one. Everything else takes the color of its main category. */
  color?: string;
  /** Missing for a brand whose logo we don't have. It shows its first letter. */
  icon?: string;
  label: string;
  /** Set for a name that also means something else. It then counts only alone or near one of these. */
  near?: string;
  /** Other names it goes by, for `guessPlace`. The label is always one. */
  words?: string;
}

interface Main {
  color: string;
  icon: string;
  label: string;
  subs: Record<string, Sub>;
  words?: string;
}

const sub = (label: string, icon: string, words?: string, near?: string): Sub => ({
  icon,
  label,
  near,
  words,
});

const brand = (
  label: string,
  color: string,
  { logo, near, words }: { logo?: string; near?: string; words?: string } = {},
): Sub => ({ color, icon: logo, label, near, words });

const LOAN = "emi, loan, installment, instalment";
const POLICY = "insurance, policy, premium, lic";
const WALLET = "wallet, topup, top, recharge, load, add";
const KIDS = "kid, child, children, baby, son, daughter";
const PETS = "pet, dog, cat, puppy, kitten, billi";
const WORK = "business, office, shop, company, client, staff";
const CARD = "bill, due, emi, repayment, payment, card, pay later, credit";
const PLAN = "subscription, plan, premium, pro, renewal, membership, monthly, yearly";

const LIST = {
  food: {
    color: "#a9bbf5",
    icon: "fork-knife",
    label: "Food & Drinks",
    subs: {
      "eating-out": sub(
        "Eating out",
        "chef-hat",
        "restaurant, dining, dining out, fine dining, dhaba, cafe, canteen, mess, buffet, thali, biryani, dosa, dominos, barbeque nation, haldiram",
      ),
      takeaway: sub("Takeaway", "tote", "take away, take out, food delivery, parcel food"),
      tea: sub(
        "Tea & coffee",
        "coffee",
        "tea, chai, coffee, starbucks, chaayos, cafe coffee day, blue tokai, third wave",
      ),
      "fast-food": sub(
        "Fast food",
        "hamburger",
        "burger, pizza, pizza slice, fries, kfc, mcdonald, mcdonalds, burger king, pizza hut, subway sandwich, noodles, sandwich, momo, wrap",
      ),
      "street-food": sub(
        "Street food",
        "storefront",
        "chaat, pani puri, golgappa, samosa, vada pav, pav bhaji, kebab",
      ),
      snacks: sub("Snacks", "popcorn", "snack, chips, maggi, namkeen, biscuit, popcorn"),
      breakfast: sub("Breakfast", "egg", "brunch, nashta, idli, poha, paratha"),
      lunch: sub("Lunch", "bowl-food"),
      dinner: sub("Dinner", "bowl-steam", "supper"),
      swiggy: brand("Swiggy", "#fc8019", { logo: "brand-swiggy", words: "swiggy dineout" }),
      zomato: brand("Zomato", "#e23744", { logo: "brand-zomato", words: "zomato gold" }),
      sweets: sub(
        "Sweet treat",
        "cookie",
        "sweets, mithai, dessert, chocolate, chocolate bar, donut, pastry, waffle, apple pie, gulab jamun",
      ),
      "ice-cream": sub("Ice cream", "ice-cream", "icecream, gelato, kulfi, faluda, sundae"),
      liquor: sub(
        "Liquor",
        "beer-stein",
        "alcohol, beer, wine, whisky, whiskey, vodka, rum, daaru, bar, pub, cocktail, booze",
      ),
      beverages: sub(
        "Beverages",
        "pint-glass",
        "drinks, juice, soda, coke, lassi, shake, smoothie, water bottle, cold drink, coconut water",
      ),
      tiffin: sub("Tiffin", "package", "dabba, tiffin service"),
    },
    words: "food, meal, food and drink, food and drinks",
  },
  transport: {
    color: "#ffc091",
    icon: "car",
    label: "Transport",
    subs: {
      uber: brand("Uber", "#000000", { logo: "brand-uber", words: "uber cab, uber auto" }),
      ola: brand("Ola", "#d3db29", {
        near: "cab, auto, bike, ride, trip, taxi, airport, station, home, office, money",
        words: "ola to, ola from, ola cab, ola auto, olacabs",
      }),
      rapido: brand("Rapido", "#f9c935"),
      "namma-yatri": brand("Namma Yatri", "#fcc32c", { words: "nammayatri" }),
      auto: sub("Auto", "van", "rickshaw, autorickshaw, auto rickshaw, tuk tuk, e rickshaw"),
      cab: sub("Cab", "taxi", "taxi, airport taxi, cab ride, blusmart, indrive"),
      train: sub("Train", "train", "railway, local train, train ticket, tatkal"),
      irctc: brand("IRCTC", "#213d77"),
      metro: sub("Metro", "train-simple", "metro card, metro recharge, dmrc, monorail"),
      bus: sub("Bus", "bus", "redbus, bus ticket, volvo"),
      bike: sub("Bike", "motorcycle", "scooter, scooty, bicycle, cycle, yulu, bike rental"),
      fuel: sub("Fuel", "gas-pump", "petrol, diesel, cng, petrol pump, gas station, gasoline"),
      ev: sub("EV charge", "charging-station", "ev charging, ev, charging station"),
      flights: sub(
        "Flights",
        "airplane-tilt",
        "flight, plane, airline, airfare, air ticket, indigo flight, air india, akasa, spicejet, vistara",
      ),
      parking: sub("Parking", "letter-circle-p", "valet"),
      fastag: sub("FASTag", "barcode", "fast tag"),
      tolls: sub("Tolls", "barricade", "toll, toll plaza, toll tax"),
      lounge: sub("Lounge", "armchair", "airport lounge"),
      fine: sub("Fine", "police-car", "traffic fine, challan, traffic challan, penalty"),
    },
    words: "transportation, commute, car, travel card, car rental, conveyance",
  },
  shopping: {
    color: "#f0b6da",
    icon: "shopping-bag",
    label: "Shopping",
    subs: {
      amazon: brand("Amazon", "#ff9900", { logo: "amazon-logo" }),
      flipkart: brand("Flipkart", "#2874f0"),
      myntra: brand("Myntra", "#ff3f6c"),
      meesho: brand("Meesho", "#9f2089"),
      nykaa: brand("Nykaa", "#e80071"),
      clothes: sub(
        "Clothes",
        "t-shirt",
        "clothing, cloth, shirt, t shirt, tshirt, jeans, dress, saree, kurta, jacket, zara, zudio, uniqlo, h m",
      ),
      footwear: sub("Footwear", "sneaker", "shoe, sneaker, sandal, slipper, chappal, heels, bata"),
      electronics: sub(
        "Electronics",
        "headphones",
        "gadget, laptop, new phone, phone case, charger, earphone, headphone, camera, croma, mobile phone",
      ),
      festival: sub("Festival", "sparkle", "diwali, holi, rakhi, christmas, eidi, eid, crackers"),
      luggage: sub("Luggage", "suitcase-rolling", "suitcase, backpack, bag"),
      "video-games": sub("Video games", "game-controller", "video game, game, steam"),
      books: sub("Books", "book-open", "book, novel, kindle"),
      plants: sub("Plants", "potted-plant", "plant, nursery plant, gardening"),
      jewellery: sub(
        "Jewellery",
        "diamond",
        "jewelry, jewellery, ring, necklace, bangles, tanishq",
      ),
      furniture: sub("Furniture", "couch", "sofa, table, chair, bed, mattress, ikea, pepperfry"),
      appliances: sub(
        "Appliances",
        "washing-machine",
        "appliance, fridge, refrigerator, microwave, air conditioner, geyser, mixer, tv",
      ),
      utensils: sub("Utensils", "cooking-pot", "utensil, crockery, cooker, pan, cutlery"),
      vehicle: sub("Vehicle", "car-profile", "new car, new bike, new scooter"),
      cosmetics: sub("Cosmetics", "hair-dryer", "makeup, lipstick, perfume, skincare"),
      toys: sub("Toys", "lego", "toy, lego"),
      stationery: sub("Stationery", "pencil-simple", "stationary, pen, notebook"),
      glasses: sub("Glasses", "sunglasses", "spectacles, specs, sunglasses, lenskart, lens"),
      devotional: sub("Devotional", "flower-lotus", "pooja items, puja items, agarbatti"),
    },
    words: "mall, purchase, decathlon",
  },
  groceries: {
    color: "#f5aaa3",
    icon: "basket",
    label: "Groceries",
    subs: {
      staples: sub(
        "Staples",
        "grains",
        "rice, atta, flour, dal, oil, sugar, spices, masala, ration",
      ),
      vegetables: sub("Vegetables", "carrot", "veggies, sabzi, sabji, onion, potato, tomato"),
      fruits: sub("Fruits", "orange-slice", "fruit, mango, banana"),
      meat: sub("Meat", "fish", "chicken, mutton, fish, prawns, licious, freshtohome"),
      eggs: sub("Eggs", "egg-crack", "egg, anda"),
      bakery: sub("Bakery", "bread", "bread, bun, cake, pav"),
      dairy: sub("Dairy", "cheese", "milk, doodh, curd, dahi, paneer, butter, ghee, cheese, amul"),
      zepto: brand("Zepto", "#950edb", { words: "zepto cafe" }),
      blinkit: brand("Blinkit", "#f8cb46", { words: "grofers" }),
      bigbasket: brand("BigBasket", "#a5cd39", {
        logo: "brand-bigbasket",
        words: "big basket, bbnow, bb now",
      }),
      instamart: brand("Instamart", "#fc8019", { words: "swiggy instamart" }),
      jiomart: brand("JioMart", "#0078ad", { words: "jio mart" }),
      dmart: brand("DMart", "#118c4f", { words: "d mart" }),
    },
    words: "grocery, grocer, supermarket, kirana, reliance fresh, reliance smart, more supermarket",
  },
  home: {
    color: "#c9b8e8",
    icon: "house",
    label: "Home",
    subs: {
      essentials: sub("Essentials", "lightbulb", "household supplies, bulb, battery, bucket"),
      toiletries: sub("Toiletries", "toilet-paper", "soap, shampoo, toothpaste, tissue"),
      decor: sub("Decor", "lamp", "decoration, curtains, painting frame, home decor"),
      cleaning: sub("Cleaning", "broom", "detergent, broom, mop, deep cleaning, urban company"),
      upkeep: sub("Upkeep", "wrench", "home repair, hardware store"),
      painting: sub("Painting", "paint-roller", "paint, painter, whitewash"),
      renovation: sub("Renovation", "hammer", "interior, tiles, modular kitchen"),
      "pest-control": sub("Pest control", "bug", "cockroach, termite, mosquito"),
      construction: sub("Construction", "crane", "cement, bricks"),
    },
    words: "household, house, flat",
  },
  fun: {
    color: "#9fdcd0",
    icon: "confetti",
    label: "Entertainment",
    subs: {
      movies: sub("Movies", "film-slate", "movie, cinema, film, movie ticket, pvr, inox"),
      shows: sub(
        "Shows",
        "mask-happy",
        "theatre, theater, standup, stand up, comedy show, play, circus",
      ),
      concerts: sub("Concerts", "microphone-stage", "concert, gig, music festival"),
      bowling: sub("Bowling", "bowling-ball", "arcade, smaaash"),
      museum: sub("Museum", "bank", "museum ticket, exhibition, gallery, monument"),
      "amusement-park": sub(
        "Amusement park",
        "ticket",
        "water park, theme park, wonderla, imagica",
      ),
      district: brand("District", "#5b2be0", {
        near: "movie, ticket, event, booking, concert, show, app, zomato, dining, film",
        words: "zomato district, district app, district by zomato",
      }),
      bookmyshow: brand("BookMyShow", "#c4242b", {
        logo: "brand-bookmyshow",
        words: "book my show, bms",
      }),
    },
    words: "fun, music, sport, entertainment, outing, karaoke, club, clubbing",
  },
  events: {
    color: "#ecaef2",
    icon: "calendar-star",
    label: "Events",
    subs: {
      party: sub("Party", "balloon", "birthday, birthday cake, anniversary, farewell, house party"),
      spiritual: sub(
        "Spiritual",
        "hands-praying",
        "pooja, puja, temple, mosque, church, gurudwara, prasad",
      ),
      wedding: sub("Wedding", "heart", "shaadi, marriage, sangeet, mehendi, reception"),
    },
    words: "event, celebration, conference",
  },
  travel: {
    color: "#a6dcf0",
    icon: "globe-hemisphere-east",
    label: "Travel",
    subs: {
      activities: sub(
        "Activities",
        "parachute",
        "activity, sightseeing, scuba, trek, trekking, rafting, paragliding, safari, entry ticket, boat ride, tour",
      ),
      camping: sub("Camping", "tent", "camp, tent"),
      hotel: sub("Hotel", "bed", "resort, homestay, guest house, stay, lodge, room booking, taj"),
      commute: sub("Commute", "map-pin-line", undefined, "trip, travel, holiday, vacation"),
      meals: sub("Meals", "fork-knife", undefined, "trip, travel, holiday, vacation"),
      visa: sub("Visa fees", "identification-card", "visa, passport"),
      hostel: sub("Hostel", "backpack", "zostel, dorm"),
      airbnb: brand("Airbnb", "#ff5a5f", { logo: "brand-airbnb" }),
      oyo: brand("OYO", "#ee2e24", { logo: "brand-oyo", words: "oyo rooms" }),
      makemytrip: brand("MakeMyTrip", "#eb2026", { words: "make my trip, mmt, goibibo" }),
      souvenirs: sub("Souvenirs", "handbag", "souvenir, fridge magnet, postcard"),
      sim: sub("SIM card", "sim-card", "esim, sim, roaming"),
    },
    words: "trip, vacation, holiday, tourism",
  },
  medical: {
    color: "#ff9f97",
    icon: "first-aid-kit",
    label: "Medical",
    subs: {
      medicines: sub(
        "Medicines",
        "pill",
        "medicine, pharmacy, chemist, tablets, apollo pharmacy, pharmeasy, 1mg, netmeds",
      ),
      hospital: sub("Hospital", "hospital", "surgery, operation, ambulance"),
      clinic: sub("Clinic", "stethoscope", "doctor, consultation, physiotherapy, practo"),
      dentist: sub("Dentist", "tooth", "dental, braces, root canal"),
      "lab-test": sub(
        "Lab test",
        "test-tube",
        "blood test, x ray, xray, mri, ct scan, diagnostics",
      ),
      hygiene: sub("Hygiene", "hand-soap", "sanitizer, sanitary pads, pads, mask"),
    },
    words: "medical expenses, health",
  },
  personal: {
    color: "#e8cfa0",
    icon: "user",
    label: "Personal",
    subs: {
      "self-care": sub("Self-care", "flower", "spa, massage, facial"),
      grooming: sub(
        "Grooming",
        "scissors",
        "haircut, salon, saloon, parlour, parlor, barber, waxing",
      ),
      hobbies: sub("Hobbies", "palette", "hobby, art supplies, guitar"),
      vices: sub("Vices", "cigarette", "cigarette, smoke, paan, vape, hookah, tobacco"),
      therapy: sub("Therapy", "brain", "therapist, counselling"),
    },
  },
  fitness: {
    color: "#b5df86",
    icon: "barbell",
    label: "Fitness",
    subs: {
      gym: sub("Gym", "barbell", "gym membership, cult fit, cultfit, trainer"),
      badminton: sub("Badminton", "racquet", "shuttlecock, tennis, squash, pickleball, padel"),
      football: sub("Football", "soccer-ball", "turf, football turf, futsal"),
      cricket: sub("Cricket", "cricket", "cricket bat, box cricket"),
      classes: sub(
        "Classes",
        "person-simple-tai-chi",
        "yoga, zumba, swimming, dance class, pilates",
      ),
      equipment: sub("Equipment", "boxing-glove", "dumbbell, yoga mat, sports gear"),
      nutrition: sub("Nutrition", "avocado", "protein, whey, supplements, creatine"),
    },
    words: "workout, sports",
  },
  services: {
    color: "#bccad8",
    icon: "toolbox",
    label: "Services",
    subs: {
      laundry: sub("Laundry", "sock", "dry clean, dry cleaning, ironing, dhobi, press wala"),
      tailor: sub("Tailor", "needle", "stitching, alteration, darzi"),
      courier: sub(
        "Courier",
        "paper-plane-tilt",
        "parcel, porter, dunzo, delhivery, speed post, dtdc",
      ),
      carpenter: sub("Carpenter", "ruler", "woodwork"),
      plumber: sub("Plumber", "pipe-wrench", "plumbing, tap repair"),
      mechanic: sub("Mechanic", "engine", "car service, bike service, puncture, servicing"),
      photographer: sub("Photographer", "camera", "photography, photoshoot, passport photo"),
      driver: sub("Driver", "steering-wheel", "chauffeur"),
      "vehicle-wash": sub("Vehicle wash", "car-simple", "car wash, bike wash"),
      electrician: sub("Electrician", "plug", "wiring"),
      painting: sub("Painting", "paint-brush", undefined, "service, labour"),
      print: sub("Print", "printer", "printing, printout"),
      xerox: sub("Xerox", "copy", "photocopy"),
      legal: sub("Legal", "gavel", "lawyer, advocate, notary, court"),
      advisor: sub("Advisor", "briefcase", "consultant, chartered accountant"),
      repair: sub("Repair", "screwdriver", "phone repair, laptop repair, ac service"),
      logistics: sub("Logistics", "truck", "packers, movers, packers and movers, shifting, tempo"),
    },
    words: "service",
  },
  bills: {
    color: "#f5d565",
    icon: "lightning",
    label: "Bills",
    subs: {
      phone: sub(
        "Phone",
        "device-mobile",
        "phone bill, mobile bill, mobile recharge, recharge, vi recharge, bsnl",
      ),
      jio: brand("Jio", "#0a2885", {
        logo: "brand-jio",
        words: "jio recharge, jio fiber, jiofiber",
      }),
      airtel: brand("Airtel", "#e40000", { logo: "brand-airtel", words: "airtel recharge" }),
      rent: sub("Rent", "key", "house rent, room rent, kiraya, mortgage, pg rent"),
      water: sub("Water", "drop", "water bill, water can, water tanker"),
      electricity: sub(
        "Electricity",
        "lightning",
        "electric, electricity bill, light bill, power bill, bijli",
      ),
      gas: sub("Gas", "fire", "gas cylinder, cylinder, lpg, gas bill, heat, heating, indane, png"),
      internet: sub("Internet", "wifi-high", "wifi, wi fi, broadband, act fibernet"),
      "house-help": sub("House help", "hand-heart", "maid, bai, didi, house keeping, housekeeping"),
      education: sub(
        "Education",
        "graduation-cap",
        "tuition, course, college, exam fee, university",
      ),
      dth: sub("DTH", "television", "cable tv, tata sky, tata play, dish tv"),
      cook: sub("Cook", "oven", "cook salary, khana"),
      maintenance: sub(
        "Maintenance",
        "building-apartment",
        "society maintenance, society, trash, garbage",
      ),
    },
    words: "bill, utility, utility bill",
  },
  subscription: {
    color: "#b3a5f2",
    icon: "repeat",
    label: "Subscriptions",
    subs: {
      software: sub(
        "Software",
        "app-window",
        "app, saas, adobe, figma, notion, domain, hosting, vpn",
      ),
      news: sub("News", "newspaper", "newspaper, magazine, the ken"),
      netflix: brand("Netflix", "#e50914", { logo: "brand-netflix" }),
      "amazon-prime": brand("Amazon Prime", "#00a8e1", {
        logo: "amazon-logo",
        words: "prime video, prime membership",
      }),
      youtube: brand("YouTube", "#ff0000", { logo: "brand-youtube", words: "youtube premium" }),
      spotify: brand("Spotify", "#1ed760", { logo: "brand-spotify" }),
      google: brand("Google", "#4285f4", {
        logo: "brand-google",
        near: `${PLAN}, storage, drive, workspace, cloud, ai`,
        words: "google one, google storage, gemini",
      }),
      learning: sub(
        "Learning",
        "chalkboard-teacher",
        "udemy, coursera, duolingo, skillshare, unacademy",
      ),
      apple: brand("Apple", "#000000", {
        logo: "brand-apple",
        near: `${PLAN}, tv, one, arcade, care, storage, app`,
        words: "apple music, apple tv, apple one, icloud",
      }),
      bumble: brand("Bumble", "#ffc629"),
      jiohotstar: brand("JioHotstar", "#0c1b5e", {
        words: "hotstar, disney hotstar, jio hotstar, jio cinema, jiocinema",
      }),
      "google-play": brand("Google Play", "#414141", {
        logo: "brand-googleplay",
        words: "play store",
      }),
      xbox: brand("Xbox", "#107c10", { words: "game pass, xbox game pass" }),
      playstation: brand("PlayStation", "#0070d1", {
        logo: "brand-playstation",
        words: "ps plus, ps5, psn",
      }),
      "disney-plus": brand("Disney+", "#113ccf", { words: "disney plus, disney" }),
      zee5: brand("ZEE5", "#8230c6", { words: "zee 5" }),
      chatgpt: brand("ChatGPT", "#10a37f", { logo: "open-ai-logo", words: "chat gpt, openai" }),
      claude: brand("Claude", "#d97757", {
        logo: "brand-claude",
        near: `${PLAN}, max, ai, api, code`,
        words: "claude code, claude ai, anthropic",
      }),
    },
    words: "subscription, membership, ott",
  },
  emi: {
    color: "#dbb893",
    icon: "calendar-check",
    label: "EMI",
    subs: {
      electronics: sub("Electronics", "laptop", "phone, laptop, tv, fridge, mobile", LOAN),
      house: sub("House", "house-line", "home, flat, house", LOAN),
      vehicle: sub("Vehicle", "car-profile", "car, bike, scooter, scooty", LOAN),
      education: sub("Education", "student", "study, student, college", LOAN),
    },
    words: LOAN,
  },
  credit: {
    color: "#93cbc5",
    icon: "credit-card",
    label: "Credit bill",
    subs: {
      "credit-card": sub(
        "Credit card",
        "credit-card",
        "credit card bill, card bill, cred, sbi card",
      ),
      simpl: brand("Simpl", "#00d1c1"),
      slice: brand("Slice", "#6e3ff3", { near: CARD }),
      lazypay: brand("LazyPay", "#e5206e", { words: "lazy pay" }),
      "amazon-pay": brand("Amazon Pay", "#232f3e", {
        logo: "amazon-logo",
        near: CARD,
        words: "amazon pay later, amazon pay icici",
      }),
    },
  },
  investment: {
    color: "#93d3a2",
    icon: "chart-line-up",
    label: "Investment",
    subs: {
      "mutual-funds": sub("Mutual funds", "chart-pie-slice", "mutual fund, sip, groww"),
      stocks: sub("Stocks", "trend-up", "stock, shares, zerodha, equity"),
      ipo: sub("IPO", "megaphone"),
      ppf: sub("PPF", "vault", "provident fund"),
      nps: sub("NPS", "umbrella", "pension"),
      "fixed-deposit": sub("Fixed deposit", "lock", "fd"),
      "recurring-deposit": sub("Recurring deposit", "piggy-bank", "rd"),
      assets: sub("Assets", "buildings", "property, land, plot"),
      crypto: sub("Crypto", "currency-btc", "bitcoin, ethereum, coindcx"),
      gold: sub("Gold", "coins", "gold coin, digital gold, silver"),
      ssy: sub("SSY", "baby", "sukanya samriddhi"),
    },
    words: "invest, investing",
  },
  support: {
    color: "#f3c6b0",
    icon: "hand-heart",
    label: "Support",
    subs: {
      parents: sub("Parents", "users", "maa papa, mummy papa"),
      spouse: sub("Spouse", "heart-straight", "wife, husband"),
      mom: sub("Mom", "flower-tulip", "mummy, maa, ammi, mother"),
      dad: sub("Dad", "baseball-cap", "papa, abbu, father"),
      "pocket-money": sub("Pocket money", "hand-coins", "allowance"),
    },
    words: "family support",
  },
  insurance: {
    color: "#94b7e6",
    icon: "shield-check",
    label: "Insurance",
    subs: {
      health: sub("Health", "heartbeat", "medical, mediclaim", POLICY),
      vehicle: sub("Vehicle", "car-profile", "car, bike, scooter, two wheeler", POLICY),
      life: sub("Life", "lifebuoy", "term", POLICY),
      electronics: sub("Electronics", "device-mobile", "phone, laptop, mobile", POLICY),
    },
    words: "insurance, lic, policybazaar, acko",
  },
  tax: {
    color: "#cfcf8c",
    icon: "scales",
    label: "Tax",
    subs: {
      "income-tax": sub("Income tax", "invoice", "itr, tds, advance tax"),
      gst: sub("GST", "percent"),
      "property-tax": sub("Property tax", "building-office", "house tax"),
    },
    words: "tax",
  },
  topup: {
    color: "#ffe28a",
    icon: "wallet",
    label: "Top-up",
    subs: {
      "upi-lite": sub("UPI Lite", "contactless-payment", "upi lite topup"),
      paytm: brand("Paytm", "#20336b", {
        logo: "brand-paytm",
        near: WALLET,
        words: "paytm wallet",
      }),
      amazon: brand("Amazon", "#232f3e", {
        logo: "amazon-logo",
        near: "wallet, topup, top, load, balance",
        words: "amazon pay balance, amazon wallet",
      }),
      phonepe: brand("PhonePe", "#5f259f", {
        logo: "brand-phonepe",
        near: WALLET,
        words: "phone pe",
      }),
      wallet: sub("Wallet", "wallet", "mobikwik, wallet topup"),
    },
    words: "topup, top up",
  },
  children: {
    color: "#fbcfe0",
    icon: "baby-carriage",
    label: "Children",
    subs: {
      nutrition: sub("Nutrition", "carrot", "food, milk, cerelac, formula", KIDS),
      necessities: sub("Necessities", "baby", "diaper, wipes, clothes, pampers", KIDS),
      toys: sub("Toys", "lego-smiley", "toy, game", KIDS),
      medical: sub("Medical", "first-aid", "doctor, medicine, vaccine, vaccination", KIDS),
      care: sub(
        "Care",
        "hand-heart",
        "daycare, day care, childcare, child care, nanny, babysitter, creche",
      ),
      "tuition-fee": sub("Tuition fee", "chalkboard", "tuition fees, coaching"),
      "classes-fee": sub("Classes fee", "music-notes", "class, class fee, swimming, dance", KIDS),
      "school-fee": sub("School fee", "backpack", "school, school bus, school uniform"),
      "college-fee": sub("College fee", "graduation-cap", "college fees"),
    },
    words: "kids, children, baby, diaper",
  },
  pets: {
    color: "#d9c4ad",
    icon: "paw-print",
    label: "Pet care",
    subs: {
      food: sub("Food", "bone", "treat, dog food, cat food, pedigree, whiskas, meal", PETS),
      toys: sub("Toys", "yarn", "toy, ball, leash", PETS),
      grooming: sub("Grooming", "bathtub", "bath, haircut, shampoo", PETS),
      vet: sub("Vet", "syringe", "veterinary, vaccination, vaccine, doctor", PETS),
    },
    words: "pet, dog, cat, puppy, kitten, cat litter",
  },
  business: {
    color: "#a9c4b6",
    icon: "briefcase-metal",
    label: "Business",
    subs: {
      salary: sub("Salary", "money", "wages, payroll, stipend"),
      inventory: sub("Inventory", "warehouse", "stock, raw material", WORK),
      rent: sub("Rent", "storefront", "coworking, office rent, shop rent", WORK),
      logistics: sub("Logistics", "truck", "shipping, courier, delivery", WORK),
      software: sub("Software", "code", "app, hosting, domain", WORK),
      marketing: sub("Marketing", "megaphone-simple", "ads, advertising, banner"),
      tax: sub("Tax", "percent", "gst", WORK),
      insurance: sub("Insurance", "shield", undefined, WORK),
      services: sub("Services", "handshake", "service, freelancer, contractor", WORK),
    },
    words: "business, office",
  },
  general: {
    color: "#d3d8cf",
    icon: "receipt",
    label: "Misc",
    subs: {
      gift: sub("Gift", "gift", "present, shagun, bouquet"),
      donation: sub("Donation", "hands-clapping", "charity, zakat, sadqa, sadaqah, daan"),
      "hidden-charges": sub(
        "Hidden charges",
        "detective",
        "convenience fee, bank charges, surcharge",
      ),
      fee: sub("Fee", "stamp", "charges, application fee"),
      tip: sub("Tip", "tip-jar"),
      verification: sub("Verification", "seal-check"),
      forex: sub("Forex", "currency-circle-dollar", "currency exchange, forex card"),
      deposit: sub("Deposit", "hand-deposit", "security deposit, advance"),
      "gift-card": sub("Gift card", "ticket", "voucher"),
      bribe: sub("Bribe", "envelope-simple", "chai pani"),
      fraud: sub("Fraud", "warning", "scam"),
      theft: sub("Theft", "mask-sad", "stolen, robbery"),
    },
    words: "general, misc",
  },
} satisfies Record<string, Main>;

/** The main categories we ship. A group can add its own, see `OwnCategory`. */
export type Category = keyof typeof LIST;
export const CATEGORIES: Record<Category, Main> = LIST;

/** A category a group made. With a `parent` it belongs in that one, without it is a main one. */
export interface OwnCategory {
  color: string;
  /** Removed from the picker. Expenses that have it keep its name and icon. */
  hidden: boolean;
  icon: string;
  /** `own-` and random characters, so it can never be the key of one we add later. */
  id: string;
  name: string;
  parent: string | null;
}

/** Each group's, not counting removed ones. */
const MOST_OWN = 50;
/** With the removed ones, which are kept for the expenses that have them. */
const MOST_EVER = 200;

/** Adds one to a group's list, or changes it. The second value says why it can't. */
export const putOwn = (
  own: OwnCategory[],
  { color, icon, id, name, parent }: Omit<OwnCategory, "hidden">,
): [OwnCategory[], string | null] => {
  const before = own.find((one) => one.id === id);
  // Moving it would take it off the expenses that have it.
  const made = { color, hidden: false, icon, id, name, parent: before ? before.parent : parent };
  const others = own.filter((one) => one.id !== id);
  const place = made.parent;
  if (place !== null && !allMains(others).some(({ key }) => key === place)) {
    return [own, "The category it belongs to isn’t there"];
  }
  const near = place === null ? allMains(others) : subsOf(place, others);
  if (near.some(({ label }) => label.toLowerCase() === name.toLowerCase())) {
    return [own, `“${name}” is already there`];
  }
  if (others.filter(({ hidden }) => !hidden).length >= MOST_OWN || others.length >= MOST_EVER) {
    return [own, "This group can’t have more categories of its own"];
  }
  return [before ? own.map((one) => (one.id === id ? made : one)) : [...own, made], null];
};

/** `sub` is empty when only the main category was picked. */
export interface Place {
  category: string;
  sub: string;
}

/** What is known of an expense. Those from before subcategories have no `sub`. */
export interface Placed {
  category: string;
  sub?: string | null;
  title?: string;
}

export interface Look {
  color: string;
  icon?: string;
  label: string;
}

const isShipped = (key: string): key is Category => Object.hasOwn(CATEGORIES, key);

/** The look of a main category. One that this version doesn't know is Misc. */
const mainOf = (key: string, own: OwnCategory[]): (Look & { key: string }) | null => {
  if (isShipped(key)) return { ...CATEGORIES[key], key };
  const mine = own.find(({ id, parent }) => id === key && parent === null);
  return mine ? { color: mine.color, icon: mine.icon, key, label: mine.name } : null;
};

const subOf = ({ category, sub: key }: Place, own: OwnCategory[]): Look | null => {
  const shipped = isShipped(category) ? CATEGORIES[category] : null;
  if (shipped && Object.hasOwn(shipped.subs, key)) {
    const { color = shipped.color, icon, label } = shipped.subs[key]!;
    return { color, icon, label };
  }
  const mine = own.find(({ id, parent }) => id === key && parent === category);
  return mine ? { color: mine.color, icon: mine.icon, label: mine.name } : null;
};

const singular = (word: string) =>
  word.length < 4 || word.endsWith("ss")
    ? word
    : word
        .replace(/ies$/, "y")
        .replace(/(x|ch|sh|ss)es$/, "$1")
        .replace(/s$/, "");

/** Lower case words without accents or plurals, so "Cafés" is found by "cafe". */
const wordsIn = (text: string) =>
  (
    text
      .normalize("NFKD")
      .replaceAll(/\p{M}/gu, "")
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? []
  ).map(singular);

interface Meaning extends Place {
  isBrand: boolean;
  near: string[][];
}

const phrases = (text = "") =>
  text
    .split(",")
    .map(wordsIn)
    .filter((words) => words.length > 0);

/** Every name to what it can mean. The first main category that lists a name wins. */
const names = new Map<string, Meaning[]>();
let longestName = 1;
const learn = (words: string[], meaning: Meaning) => {
  const key = words.join(" ");
  longestName = Math.max(longestName, words.length);
  names.set(key, [...(names.get(key) ?? []), meaning]);
};
const learnAll = ({ label, near, words }: Sub, meaning: Omit<Meaning, "near">) => {
  for (const name of [wordsIn(label), ...phrases(words)]) {
    learn(name, {
      ...meaning,
      // "Ola cab" says enough by itself, "Ola" doesn't.
      near: name.length > 1 && meaning.isBrand ? [] : phrases(near),
    });
  }
};
for (const [category, { label, words }] of Object.entries(CATEGORIES)) {
  learnAll({ label, words }, { category, isBrand: false, sub: "" });
}
for (const [category, { subs }] of Object.entries(CATEGORIES)) {
  for (const [key, one] of Object.entries(subs)) {
    learnAll(one, { category, isBrand: one.color !== undefined, sub: key });
  }
}

const NOWHERE: Place = { category: "general", sub: "" };

/**
 * The place a title sounds like: "Metro card" is Transport, Metro. A brand beats a word, words that
 * fit together beat one alone, and then the longest wins. `within` looks in one main category only.
 */
export const guessPlace = (title: string, within?: string): Place => {
  const words = wordsIn(title);
  let best: { place: Place; score: number } | null = null;
  for (let at = 0; at < words.length;) {
    let length = Math.min(longestName, words.length - at);
    while (length > 0 && !names.has(words.slice(at, at + length).join(" "))) length -= 1;
    if (length === 0) {
      at += 1;
      continue;
    }
    const name = words.slice(at, at + length).join(" ");
    const others = ` ${words.toSpliced(at, length, "|").join(" ")} `;
    for (const { category, isBrand, near, sub: key } of names.get(name) ?? []) {
      if (within && category !== within) continue;
      const fits = near.some((phrase) => others.includes(` ${phrase.join(" ")} `));
      const isUnsure = near.length > 0 && !fits;
      if (isUnsure && length < words.length) continue;
      const score =
        (isBrand ? 1000 : 0) +
        (fits ? 500 : 0) +
        (isUnsure ? -100 : 0) +
        name.length +
        (key ? 0.5 : 0);
      if (!best || score > best.score) best = { place: { category, sub: key }, score };
    }
    at += length;
  }
  return best?.place ?? NOWHERE;
};

/** Where an expense belongs. Without a `sub`, its title may tell more than the main category. */
export const placeOf = (row: Placed, own: OwnCategory[] = []): Place => {
  const category = mainOf(row.category, own)?.key ?? NOWHERE.category;
  if (typeof row.sub === "string") {
    const place = { category, sub: row.sub };
    return { category, sub: subOf(place, own) ? row.sub : "" };
  }
  return { category, sub: guessPlace(row.title ?? "", category).sub };
};

/** A title this group has used before goes where it went last time. `rows` has the newest first. */
export const placeLike = (
  title: string,
  rows: (Placed & { kind: string; title: string })[],
  own: OwnCategory[] = [],
): Place => {
  const wanted = title.trim().toLowerCase();
  const before =
    wanted &&
    rows.find((row) => row.kind !== "payment" && row.title.trim().toLowerCase() === wanted);
  const place = before ? placeOf(before, own) : null;
  const isRemoved = own.some(
    ({ hidden, id }) => hidden && [place?.category, place?.sub].includes(id),
  );
  if (!place || isRemoved || (place.category === "general" && !place.sub)) return guessPlace(title);
  return place;
};

/** How an expense's category looks: that of its subcategory, or else of the main one. */
export const lookOf = (row: Placed, own: OwnCategory[] = []): Look & { main: Look } => {
  const place = placeOf(row, own);
  const main = mainOf(place.category, own) ?? { ...CATEGORIES.general, key: "general" };
  return { ...(subOf(place, own) ?? main), main };
};

/** Both levels in words: "Food & Drinks › Swiggy". */
export const placeName = (row: Placed, own?: OwnCategory[]) => {
  const { label, main } = lookOf(row, own);
  return label === main.label ? label : `${main.label} › ${label}`;
};

/** Reads what `placeName` wrote. Null for anything else. */
export const placeNamed = (text: string, some: OwnCategory[] = []): Place | null => {
  const own = some.map((one) => ({ ...one, hidden: false }));
  const [first = "", second = ""] = text.split("›").map((part) => part.trim());
  const main = allMains(own).find(({ label }) => label === first);
  if (!main) return null;
  const found = subsOf(main.key, own).find(({ label }) => label === second);
  return { category: main.key, sub: found?.key ?? "" };
};

export interface Choice extends Look {
  key: string;
}

/** What can be picked, ours first and then the group's own. */
export const allMains = (own: OwnCategory[] = []): Choice[] => [
  ...Object.entries(CATEGORIES).map(([key, { color, icon, label }]) => ({
    color,
    icon,
    key,
    label,
  })),
  ...own
    .filter(({ hidden, parent }) => !hidden && parent === null)
    .map(({ color, icon, id, name }) => ({ color, icon, key: id, label: name })),
];

export const subsOf = (category: string, own: OwnCategory[] = []): Choice[] => {
  const shipped = isShipped(category) ? CATEGORIES[category] : null;
  return [
    ...Object.entries(shipped?.subs ?? {}).map(([key, { color, icon, label }]) => ({
      color: color ?? shipped?.color ?? "",
      icon,
      key,
      label,
    })),
    ...own
      .filter(({ hidden, parent }) => !hidden && parent === category)
      .map(({ color, icon, id, name }) => ({ color, icon, key: id, label: name })),
  ];
};

/** Dark or white, whichever is easier to read on a color. */
export const inkOn = (color: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const part = Number.parseInt(color.slice(at, at + 2), 16) / 255;
    return part <= 0.040_45 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // 0.028 is how light our dark green is.
  return (light + 0.05) / (0.028 + 0.05) >= 1.05 / (light + 0.05)
    ? "var(--color-forest)"
    : "#ffffff";
};

/** What a category of your own can be painted in. */
export const PASTELS = [
  { color: "#a9bbf5", name: "Blue" },
  { color: "#a6dcf0", name: "Sky" },
  { color: "#9fdcd0", name: "Mint" },
  { color: "#b5df86", name: "Green" },
  { color: "#f5d565", name: "Yellow" },
  { color: "#ffc091", name: "Orange" },
  { color: "#f5aaa3", name: "Red" },
  { color: "#f0b6da", name: "Pink" },
  { color: "#c9b8e8", name: "Purple" },
  { color: "#d3d8cf", name: "Grey" },
];

/** Every icon in use, for the script that draws them into one file. */
export const ICONS = [
  ...new Set(
    Object.values(CATEGORIES).flatMap(({ icon, subs }) => [
      icon,
      ...Object.values(subs).flatMap((one) => one.icon ?? []),
    ]),
  ),
].toSorted();

/** Those for a category of your own. Logos belong to their companies. */
export const OWN_ICONS = ICONS.filter((name) => !/^brand-|-logo$/.test(name));
