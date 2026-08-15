import { addDays, startOfDay } from 'date-fns'
import type { Cadence, Circle, GiftStatus, ImportantDateKind } from '../shared/types'
import { isoDate } from '../shared/dates'
import type { RolodexDb } from './db'

const today = startOfDay(new Date())

function iso(offsetDays: number): string {
  return isoDate(addDays(today, offsetDays))
}

function avatarColor(name: string): string {
  const colors = ['#1a76a8', '#5d2c75', '#8a6600', '#9e5626', '#1f6f3d', '#3a5f9e', '#80405f']
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0
  return colors[h % colors.length]
}

function svgAvatar(first: string, last: string): string {
  const initials = `${(first[0] ?? '').toUpperCase()}${(last[0] ?? '').toUpperCase()}`
  const color = avatarColor(`${first} ${last}`)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" rx="60" fill="${color}"/><text x="60" y="76" font-family="-apple-system,Segoe UI,sans-serif" font-weight="600" font-size="44" fill="#ffffff" text-anchor="middle">${initials}</text></svg>`
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
}

interface SeedDate {
  kind: ImportantDateKind
  label: string
  year?: number | null
  month: number
  day: number
}

interface SeedPerson {
  first: string
  last: string
  circle: Circle
  company?: string
  job_title?: string
  city?: string
  time_zone?: string
  email?: string
  phone?: string
  tags?: string[]
  photo?: boolean
  cadence_override?: Cadence | 'off'
  snooze_for_days?: number
  days_since_contact?: number
  how_met?: string
  where_met?: string
  when_met?: string
  notes?: string
  facts?: string[]
  news?: { days_ago: number; content: string }[]
  reminders?: { in_days: number; content: string; done?: boolean }[]
  gifts?: { status: GiftStatus; name: string; occasion?: string; in_days?: number }[]
  important_dates?: SeedDate[]
  connections?: { to: number; label: string }[]
}

function d(offsetDays: number): { month: number; day: number } {
  const x = addDays(today, offsetDays)
  return { month: x.getMonth() + 1, day: x.getDate() }
}

const PEOPLE: SeedPerson[] = [
  {
    first: 'Amara', last: 'Okafor', circle: 'inner', photo: true,
    company: 'Brightside Studio', job_title: 'Product Designer', city: 'London',
    time_zone: 'Europe/London', email: 'amara.okafor@example.com', phone: '+44 20 7946 0958',
    tags: ['university', 'design'], days_since_contact: 5,
    how_met: 'Met in the design society at uni', where_met: 'Manchester', when_met: '2016',
    notes: 'Wants to start her own agency one day. Allergic to shellfish.',
    facts: ['Allergic to shellfish', 'Mum moved back to Lagos', 'Dogs over cats, but allergic to dogs too'],
    news: [
      { days_ago: 12, content: 'Started as Product Designer at Brightside Studio' },
      { days_ago: 100, content: 'Moved into a flat in Hackney with Priya' },
    ],
    important_dates: [
      { kind: 'birthday', label: 'Birthday', year: 1994, ...d(18) },
      { kind: 'work-anniversary', label: 'Started at Brightside', month: d(18).month, day: d(18).day },
    ],
    reminders: [
      { in_days: -2, content: 'Send the recipe for that dal', done: false },
      { in_days: 9, content: 'Ask about her agency plans', done: false },
    ],
    gifts: [
      { status: 'idea', name: 'Espresso machine', occasion: 'Birthday', in_days: 18 },
      { status: 'given', name: 'Watercolour set', occasion: 'Housewarming', in_days: -80 },
    ],
  },
  {
    first: 'Marcus', last: 'Bennett', circle: 'inner', photo: true,
    company: 'Self-employed', job_title: 'Personal trainer', city: 'Austin',
    time_zone: 'America/Chicago', email: 'marcus.bennett@example.com', phone: '+1 512 555 0134',
    tags: ['family', 'cycling'], days_since_contact: 2,
    how_met: 'He\'s my cousin', when_met: '1987',
    facts: ['Rides a fixie everywhere', 'Teetotal since 2019'],
    news: [{ days_ago: 6, content: 'Signed up for a 120-mile charity ride' }],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1982, ...d(6) }],
    reminders: [{ in_days: -1, content: 'Reply about the family reunion', done: false }],
    gifts: [{ status: 'idea', name: 'New cycling jersey', occasion: 'Birthday', in_days: 6 }],
    connections: [{ to: 9, label: 'sibling' }],
  },
  {
    first: 'Priya', last: 'Sharma', circle: 'inner', photo: true,
    company: 'Meridian Health', job_title: 'Clinical researcher', city: 'London',
    time_zone: 'Europe/London', email: 'priya.sharma@example.com', phone: '+44 20 7946 0831',
    tags: ['university', 'research'], days_since_contact: 9,
    facts: ['Partner is Tom', 'Speaks Hindi and Gujarati', 'Keen gardener'],
    news: [{ days_ago: 3, content: 'Gave a talk at a big conference in Amsterdam' }],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1993, ...d(31) }],
    gifts: [{ status: 'idea', name: 'Rare rhubarb plant', occasion: 'Birthday', in_days: 31 }],
  },
  {
    first: 'Daniel', last: 'Ortiz', circle: 'close', photo: true,
    company: 'Northwind Logistics', job_title: 'Ops manager', city: 'Chicago',
    time_zone: 'America/Chicago', email: 'daniel.ortiz@example.com', phone: '+1 312 555 0177',
    tags: ['work', 'ex-colleague'], days_since_contact: 50,
    cadence_override: 'monthly',
    facts: ['Supports Arsenal', 'Two kids: Mia and Leo', 'Plays bass in a covers band'],
    news: [{ days_ago: 20, content: 'Got promoted to Ops Manager' }],
    important_dates: [
      { kind: 'birthday', label: 'Birthday', year: 1986, ...d(72) },
      { kind: 'other', label: 'Mia\'s birthday', ...d(95) },
    ],
    reminders: [{ in_days: 3, content: 'Recommend a good orthodontist', done: false }],
    gifts: [{ status: 'idea', name: 'Bass strings', occasion: 'Birthday', in_days: 72 }],
  },
  {
    first: 'Fatima', last: 'Haddad', circle: 'close', photo: true,
    company: 'Al-Noor Foundation', job_title: 'Fundraising lead', city: 'Beirut',
    time_zone: 'Asia/Beirut', email: 'fatima.haddad@example.com', phone: '+961 3 555 014',
    tags: ['family'], days_since_contact: 70,
    how_met: 'Met through my mother', where_met: 'Beirut', when_met: '1991',
    facts: ['Three brothers', 'Makes incredible baklava', 'Learning French'],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1979, ...d(140) }],
    news: [{ days_ago: 45, content: 'Visited Paris for a fundraising gala' }],
    gifts: [{ status: 'received', name: 'Olive oil set', occasion: 'Eid', in_days: -30 }],
  },
  {
    first: 'Tomas', last: 'Novak', circle: 'close', photo: true,
    company: 'Brewcraft', job_title: 'Head brewer', city: 'Prague',
    time_zone: 'Europe/Prague', email: 'tomas.novak@example.com', phone: '+420 2 555 0189',
    tags: ['cycling', 'food'], days_since_contact: 84,
    facts: ['Cycled across the Alps', 'Married to Veronika', 'Owns a rescue greyhound'],
    news: [{ days_ago: 8, content: 'Won a gold medal at a European beer festival' }],
    important_dates: [{ kind: 'anniversary', label: 'Wedding anniversary', year: 2015, ...d(120) }],
    gifts: [{ status: 'idea', name: 'Keg tap handle', occasion: 'Anniversary', in_days: 120 }],
  },
  {
    first: 'Zoe', last: 'Lindqvist', circle: 'close', photo: true,
    company: 'Klaraberg Architects', job_title: 'Architect', city: 'Stockholm',
    time_zone: 'Europe/Stockholm', email: 'zoe.lindqvist@example.com', phone: '+46 8 555 0160',
    tags: ['university', 'travel'], days_since_contact: 88,
    facts: ['Climbed Kilimanjaro', 'Vegetarian', 'Fluent in four languages'],
    reminders: [{ in_days: -4, content: 'Send photos from the trip', done: false }],
    important_dates: [{ kind: 'birthday', label: 'Birthday', ...d(200) }],
    gifts: [{ status: 'idea', name: 'Hammock for the balcony', occasion: 'Birthday', in_days: 200 }],
  },
  {
    first: 'Hiro', last: 'Tanaka', circle: 'wider', photo: true,
    company: 'Kokoro Robotics', job_title: 'Robotics engineer', city: 'Osaka',
    time_zone: 'Asia/Tokyo', email: 'hiro.tanaka@example.com', phone: '+81 6 5555 0142',
    tags: ['work', 'ex-colleague'], days_since_contact: 120,
    facts: ['Plays Go competitively', 'Has a robot that solves Rubik\'s cubes', 'Collects fountain pens'],
    news: [{ days_ago: 30, content: 'Patented a new gripper design' }],
    important_dates: [{ kind: 'work-anniversary', label: 'Joined Kokoro', year: 2018, ...d(60) }],
    gifts: [{ status: 'idea', name: 'Vintage fountain pen', occasion: 'Work anniversary', in_days: 60 }],
    connections: [{ to: 11, label: 'colleague' }],
  },
  {
    first: 'Lucia', last: 'Fernandez', circle: 'wider', photo: true,
    company: 'Casa Verde', job_title: 'Chef', city: 'Mexico City',
    time_zone: 'America/Mexico_City', email: 'lucia.fernandez@example.com', phone: '+52 55 5555 0193',
    tags: ['food'], days_since_contact: 150,
    facts: ['Runs a famous taco pop-up', 'Trained in Oaxaca', 'Ferments her own salsa'],
    news: [{ days_ago: 15, content: 'Opened a permanent restaurant' }],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1989, ...d(220) }],
    gifts: [{ status: 'idea', name: 'Molcajete (stone mortar)', occasion: 'Birthday', in_days: 220 }],
  },
  {
    first: 'Sam', last: 'Bennett', circle: 'inner',
    company: 'Lakeside School', job_title: 'Primary teacher', city: 'Austin',
    time_zone: 'America/Chicago', email: 'sam.bennett@example.com', phone: '+1 512 555 0118',
    tags: ['family'], days_since_contact: 20,
    facts: ['Partner is Sam\'s spouse — no wait, married to Dana', 'Coaches kids\' soccer'],
    news: [{ days_ago: 10, content: 'Got engaged!' }],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1984, ...d(44) }],
    gifts: [{ status: 'idea', name: 'Wedding gift — Le Creuset set', occasion: 'Wedding', in_days: 240 }],
  },
  {
    first: 'Nina', last: 'Kowalski', circle: 'wider',
    company: 'Atlas News', job_title: 'Foreign correspondent', city: 'Nairobi',
    time_zone: 'Africa/Nairobi', email: 'nina.kowalski@example.com', phone: '+254 20 555 0171',
    tags: ['journalism', 'travel'], days_since_contact: 160,
    facts: ['Reporting from East Africa', 'Studied Swahili', 'Does marathon running'],
    news: [{ days_ago: 25, content: 'Picked up a journalism award' }],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1987, ...d(240) }],
    reminders: [{ in_days: 5, content: 'Check in about her next assignment', done: false }],
    gifts: [{ status: 'idea', name: 'Trail running shoes', occasion: 'Birthday', in_days: 240 }],
  },
  {
    first: 'Raj', last: 'Patel', circle: 'wider',
    company: 'InnoTek', job_title: 'Engineering director', city: 'San Jose',
    time_zone: 'America/Los_Angeles', email: 'raj.patel@example.com', phone: '+1 408 555 0122',
    tags: ['work'], days_since_contact: 175,
    facts: ['Supports Arsenal', 'DJs as a hobby', 'Dad of two'],
    important_dates: [{ kind: 'child-birthday', label: 'Aarav\'s birthday', ...d(90) }],
    gifts: [{ status: 'given', name: 'Rocket kit', occasion: 'Aarav\'s birthday', in_days: -90 }],
  },
  {
    first: 'Maren', last: 'Weber', circle: 'wider',
    company: 'Freie Universität', job_title: 'Sociology professor', city: 'Berlin',
    time_zone: 'Europe/Berlin', email: 'maren.weber@example.com', phone: '+49 30 555 0155',
    tags: ['academia'], days_since_contact: 180,
    cadence_override: 'yearly',
    facts: ['Writing a book on urban tribes', 'Runs a book club', 'Two dachshunds'],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1975, ...d(260) }],
  },
  {
    first: 'Omar', last: 'Farouk', circle: 'distant',
    company: 'Consultancy & Co', job_title: 'Management consultant', city: 'Dubai',
    time_zone: 'Asia/Dubai', email: 'omar.farouk@example.com', phone: '+971 4 555 0126',
    tags: ['university', 'ex-colleague'], days_since_contact: 300,
    facts: ['Travels constantly', 'Golf handicap of 9', 'Supports Man City'],
    news: [{ days_ago: 60, content: 'Moved to Dubai for a new role' }],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1981, ...d(300) }],
  },
  {
    first: 'Grace', last: 'Mensah', circle: 'distant',
    company: 'Starlight Foundation', job_title: 'Non-profit director', city: 'Accra',
    time_zone: 'Africa/Accra', email: 'grace.mensah@example.com', phone: '+233 30 555 0147',
    tags: ['charity'], days_since_contact: 320,
    facts: ['Runs a girls\' education charity', 'Aunt of six', 'Loves Ghanaian highlife'],
    important_dates: [{ kind: 'birthday', label: 'Birthday', ...d(320) }],
    gifts: [{ status: 'given', name: 'Laptop for the office', occasion: 'Charity drive', in_days: -60 }],
  },
  {
    first: 'Elena', last: 'Petrova', circle: 'distant',
    company: 'Ballet Collective', job_title: 'Principal dancer', city: 'Moscow',
    time_zone: 'Europe/Moscow', email: 'elena.petrova@example.com', phone: '+7 495 555 0139',
    tags: ['theatre'], days_since_contact: 340,
    facts: ['Toured Asia this spring', 'Practices yoga daily', 'Studied in St Petersburg'],
    news: [{ days_ago: 80, content: 'Premiered in a new production' }],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1990, ...d(340) }],
  },
  {
    first: 'Jonas', last: 'Christensen', circle: 'distant',
    company: 'Reykjavik Microbrew', job_title: 'Brewer', city: 'Reykjavik',
    time_zone: 'Atlantic/Reykjavik', email: 'jonas.christensen@example.com', phone: '+354 555 0163',
    tags: ['food', 'cycling'], days_since_contact: 355,
    facts: ['Brews for fun and profit', 'Cycled the whole Ring Road', 'Adopts every stray cat'],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1988, ...d(355) }],
  },
  {
    first: 'Aisha', last: 'Diallo', circle: 'inner', photo: true,
    company: 'Code for Good', job_title: 'Staff engineer', city: 'Paris',
    time_zone: 'Europe/Paris', email: 'aisha.diallo@example.com', phone: '+33 1 55 555 0177',
    tags: ['work', 'university'], days_since_contact: 27,
    facts: ['Mentors at a coding bootcamp', 'Vegetarian', 'Speaks three languages'],
    news: [{ days_ago: 2, content: 'Shipped a big open-source release' }],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1991, ...d(35) }],
    gifts: [{ status: 'idea', name: 'Mechanical keyboard', occasion: 'Birthday', in_days: 35 }],
    connections: [{ to: 0, label: 'friend' }],
  },
  {
    first: 'Kenji', last: 'Yamamoto', circle: 'close',
    company: 'Mount Fuji Guide Co', job_title: 'Mountain guide', city: 'Fujiyoshida',
    time_zone: 'Asia/Tokyo', email: 'kenji.yamamoto@example.com', phone: '+81 555 0190',
    tags: ['travel', 'cycling'], days_since_contact: 76,
    facts: ['Guided me up Fuji', 'Trains every morning', 'Sends the best postcards'],
    important_dates: [{ kind: 'birthday', label: 'Birthday', ...d(130) }],
    news: [{ days_ago: 40, content: 'Opened a small mountain lodge' }],
  },
  {
    first: 'Beatriz', last: 'Moreira', circle: 'inner', photo: true,
    company: 'Doce Casa', job_title: 'Pastry chef', city: 'Lisbon',
    time_zone: 'Europe/Lisbon', email: 'beatriz.moreira@example.com', phone: '+351 21 555 0188',
    tags: ['food', 'family'], days_since_contact: 14,
    facts: ['Family owns a famous pastel de nata shop', 'Expecting a baby in March', 'Bakes for every birthday'],
    news: [{ days_ago: 1, content: 'Second baby due in March!' }],
    important_dates: [
      { kind: 'birthday', label: 'Birthday', year: 1992, ...d(14) },
      { kind: 'other', label: 'Baby shower', ...d(50) },
    ],
    gifts: [
      { status: 'idea', name: 'Baby blanket', occasion: 'Baby shower', in_days: 50 },
      { status: 'idea', name: 'Maternity photo session', occasion: 'Baby shower', in_days: 50 },
    ],
    reminders: [{ in_days: -3, content: 'Ask about her nursery plans', done: false }],
  },
  {
    first: 'Theo', last: 'Lacroix', circle: 'distant',
    company: 'Atelier Lumière', job_title: 'Photographer', city: 'Lyon',
    time_zone: 'Europe/Paris', email: 'theo.lacroix@example.com', phone: '+33 4 78 555 0155',
    tags: ['photography'], days_since_contact: 360,
    facts: ['Photographed my wedding', 'Shoots mostly in film', 'Collects vintage cameras'],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1985, ...d(360) }],
  },
  {
    first: 'Yasmin', last: 'Al-Rashid', circle: 'close',
    company: 'Gulf Capital', job_title: 'Analyst', city: 'Doha',
    time_zone: 'Asia/Qatar', email: 'yasmin.alrashid@example.com', phone: '+974 555 0146',
    tags: ['university', 'work'], days_since_contact: 82,
    facts: ['Economics major', 'Loves strategy board games', 'Getting married in the summer'],
    news: [{ days_ago: 18, content: 'Got engaged!' }],
    important_dates: [{ kind: 'anniversary', label: 'Engagement', year: 2025, ...d(180) }],
    gifts: [{ status: 'idea', name: 'Board game collection', occasion: 'Engagement', in_days: 180 }],
  },
  {
    first: 'Caleb', last: 'O\'Brien', circle: 'wider',
    company: 'Greenhouse Collective', job_title: 'Urban farmer', city: 'Portland',
    time_zone: 'America/Los_Angeles', email: 'caleb.obrien@example.com', phone: '+1 503 555 0181',
    tags: ['cycling', 'food'], days_since_contact: 165,
    cadence_override: 'quarterly',
    facts: ['Grows heirloom tomatoes', 'Bike commutes year-round', 'Started a seed library'],
    important_dates: [{ kind: 'birthday', label: 'Birthday', ...d(230) }],
    news: [{ days_ago: 35, content: 'Harvest festival on the farm' }],
  },
  {
    first: 'Ingrid', last: 'Halvorsen', circle: 'close', photo: true,
    company: 'Nordlys', job_title: 'Tour guide', city: 'Tromsø',
    time_zone: 'Europe/Oslo', email: 'ingrid.halvorsen@example.com', phone: '+47 55 555 0172',
    tags: ['travel'], days_since_contact: 90,
    facts: ['Showed me the northern lights', 'Chases the aurora for a living', 'Has a husky called Luna'],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1989, ...d(110) }],
    connections: [{ to: 36, label: 'friend' }],
  },
  {
    first: 'Diego', last: 'Ramirez', circle: 'wider',
    company: 'Tierra Studio', job_title: 'Ceramicist', city: 'Bogotá',
    time_zone: 'America/Bogota', email: 'diego.ramirez@example.com', phone: '+57 1 555 0199',
    tags: ['art'], days_since_contact: 170,
    facts: ['Throws pottery by hand', 'Exhibited in Medellín', 'Coffee farmer\'s son'],
    important_dates: [{ kind: 'birthday', label: 'Birthday', ...d(250) }],
    gifts: [{ status: 'idea', name: 'Pottery wheel for the studio', occasion: 'Birthday', in_days: 250 }],
  },
  {
    first: 'Sana', last: 'Khan', circle: 'inner', photo: true,
    company: 'Healing Hands', job_title: 'Physiotherapist', city: 'Karachi',
    time_zone: 'Asia/Karachi', email: 'sana.khan@example.com', phone: '+92 21 555 0175',
    tags: ['family', 'work'], days_since_contact: 8,
    facts: ['Married to Imran', 'Runs a free clinic on Saturdays', 'Best biryani in the family'],
    news: [{ days_ago: 5, content: 'Volunteer clinic reached 1,000 patients' }],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1990, ...d(25) }],
    reminders: [{ in_days: 2, content: 'Call about Imran\'s new job', done: false }],
    gifts: [{ status: 'idea', name: 'Massage table upgrade', occasion: 'Birthday', in_days: 25 }],
  },
  {
    first: 'Oliver', last: 'White', circle: 'wider',
    company: 'Eastside Cafe', job_title: 'Barista & roaster', city: 'London',
    time_zone: 'Europe/London', email: 'oliver.white@example.com', phone: '+44 20 7946 0166',
    tags: ['coffee', 'food'], days_since_contact: 145,
    facts: ['Roasts his own beans', 'Won a latte art comp', 'Planning to open a second cafe'],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1995, ...d(215) }],
    news: [{ days_ago: 22, content: 'Signed the lease for a second cafe' }],
  },
  {
    first: 'Noah', last: 'Kimura', circle: 'distant',
    company: 'Seattle Symphony', job_title: 'Violinist', city: 'Seattle',
    time_zone: 'America/Los_Angeles', email: 'noah.kimura@example.com', phone: '+1 206 555 0138',
    tags: ['music'], days_since_contact: 365,
    facts: ['Plays first violin', 'Teaches kids at weekends', 'Practises four hours a day'],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1993, ...d(365) }],
  },
  {
    first: 'Zainab', last: 'Rahman', circle: 'close',
    company: 'Bright Minds', job_title: 'AI researcher', city: 'Toronto',
    time_zone: 'America/Toronto', email: 'zainab.rahman@example.com', phone: '+1 416 555 0112',
    tags: ['university', 'research'], days_since_contact: 78,
    facts: ['PhD in machine learning', 'Mentors undergrads', 'Bakes sourdough'],
    news: [{ days_ago: 9, content: 'Paper accepted at a top conference' }],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1988, ...d(125) }],
    gifts: [{ status: 'idea', name: 'Sourdough starter kit', occasion: 'Birthday', in_days: 125 }],
  },
  {
    first: 'Hugo', last: 'Silva', circle: 'distant',
    company: 'Rio Kayak Tours', job_title: 'Kayaking guide', city: 'Rio de Janeiro',
    time_zone: 'America/Sao_Paulo', email: 'hugo.silva@example.com', phone: '+55 21 555 0184',
    tags: ['travel', 'cycling'], days_since_contact: 350,
    facts: ['Guides kayak tours in Guanabara Bay', 'Makes the best caipirinhas', 'Wants to teach me to surf'],
    important_dates: [{ kind: 'birthday', label: 'Birthday', ...d(350) }],
  },
  {
    first: 'Mei', last: 'Chen', circle: 'wider', photo: true,
    company: 'Sunrise Bakery', job_title: 'Baker', city: 'Singapore',
    time_zone: 'Asia/Singapore', email: 'mei.chen@example.com', phone: '+65 6555 0168',
    tags: ['food', 'family'], days_since_contact: 155,
    facts: ['Opened a bakery in Tiong Bahru', 'Makes incredible kaya', 'Second child on the way'],
    news: [{ days_ago: 28, content: 'Second baby due in March' }],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1992, ...d(205) }],
    gifts: [{ status: 'idea', name: 'Baby carrier', occasion: 'Baby shower', in_days: 205 }],
  },
  {
    first: 'Liam', last: 'Fitzgerald', circle: 'distant',
    company: 'Fitzgerald & Sons', job_title: 'Antiques dealer', city: 'Dublin',
    time_zone: 'Europe/Dublin', email: 'liam.fitzgerald@example.com', phone: '+353 1 555 0151',
    tags: ['family'], days_since_contact: 340,
    facts: ['Runs the family antiques shop', 'Expert on Georgian furniture', 'Loves a good story'],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1965, ...d(340) }],
  },
  {
    first: 'Rosa', last: 'Iglesias', circle: 'close', photo: true,
    company: 'Verde Vida', job_title: 'Sommelier', city: 'Buenos Aires',
    time_zone: 'America/Argentina/Buenos_Aires', email: 'rosa.iglesias@example.com', phone: '+54 11 555 0179',
    tags: ['food', 'university'], days_since_contact: 66,
    facts: ['Wine expert', 'Travelled the world for vintages', 'Mum to a golden retriever'],
    news: [{ days_ago: 14, content: 'Listed as one of the country\'s top sommeliers' }],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1984, ...d(115) }],
  },
  {
    first: 'Victor', last: 'Ivanov', circle: 'wider',
    company: 'Steppe Outdoors', job_title: 'Expedition leader', city: 'Almaty',
    time_zone: 'Asia/Almaty', email: 'victor.ivanov@example.com', phone: '+7 727 555 0161',
    tags: ['travel'], days_since_contact: 158,
    snooze_for_days: 14,
    facts: ['Leads treks in the Tian Shan', 'Nominated for a guiding award', 'Speaks five languages'],
    important_dates: [{ kind: 'birthday', label: 'Birthday', ...d(260) }],
  },
  {
    first: 'Claire', last: 'Dubois', circle: 'wider',
    company: 'La Petite École', job_title: 'Headteacher', city: 'Geneva',
    time_zone: 'Europe/Zurich', email: 'claire.dubois@example.com', phone: '+41 22 555 0149',
    tags: ['academia', 'university'], days_since_contact: 148,
    cadence_override: 'off',
    facts: ['Runs a bilingual school', 'Old boarding-school friend', 'Sails on Lake Geneva'],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1977, ...d(280) }],
  },
  {
    first: 'Arjun', last: 'Menon', circle: 'inner', photo: true,
    company: 'Peak Fitness', job_title: 'Strength coach', city: 'Bengaluru',
    time_zone: 'Asia/Kolkata', email: 'arjun.menon@example.com', phone: '+91 80 5555 0173',
    tags: ['cycling', 'work'], days_since_contact: 12,
    facts: ['Trained me for a marathon', 'Organises group rides', 'Studied sports science'],
    news: [{ days_ago: 7, content: 'Ran a 100km ultramarathon' }],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1991, ...d(12) }],
    reminders: [{ in_days: -5, content: 'Ask for his recovery routine', done: false }],
    gifts: [{ status: 'idea', name: 'Massage gun', occasion: 'Birthday', in_days: 12 }],
  },
  {
    first: 'Freya', last: 'Holm', circle: 'distant',
    company: 'Fjord Crafts', job_title: 'Knitter & dyer', city: 'Bergen',
    time_zone: 'Europe/Oslo', email: 'freya.holm@example.com', phone: '+47 55 555 0187',
    tags: ['art', 'food'], days_since_contact: 345,
    facts: ['Dyes yarn with plant colours', 'Knits incredible sweaters', 'Friend of Ingrid'],
    important_dates: [{ kind: 'birthday', label: 'Birthday', ...d(345) }],
    gifts: [{ status: 'given', name: 'Hand-knitted hat', occasion: 'Christmas', in_days: -40 }],
  },
  {
    first: 'Mateo', last: 'Rossi', circle: 'inner', photo: true,
    company: 'Treno Veloce', job_title: 'Train driver', city: 'Florence',
    time_zone: 'Europe/Rome', email: 'mateo.rossi@example.com', phone: '+39 055 555 0129',
    tags: ['family', 'travel'], days_since_contact: 4,
    facts: ['Drives high-speed trains', 'Uncle to my kids', 'Makes pasta every Sunday'],
    news: [{ days_ago: 4, content: 'Got the route to Rome he wanted' }],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1978, ...d(28) }],
    reminders: [{ in_days: 1, content: 'Book tickets for the family visit', done: false }],
    gifts: [{ status: 'idea', name: 'Espresso maker', occasion: 'Birthday', in_days: 28 }],
  },
  {
    first: 'Isla', last: 'MacLeod', circle: 'close', photo: true,
    company: 'Thistle Press', job_title: 'Editor', city: 'Edinburgh',
    time_zone: 'Europe/London', email: 'isla.macleod@example.com', phone: '+44 131 555 0145',
    tags: ['university', 'journalism'], days_since_contact: 68,
    facts: ['Edited my first book', 'Writes poetry', 'Cycles up Arthur\'s Seat'],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1983, ...d(118) }],
  },
  {
    first: 'Sofía', last: 'Navarro', circle: 'wider',
    company: 'Estudio Solar', job_title: 'Interior designer', city: 'Barcelona',
    time_zone: 'Europe/Madrid', email: 'sofia.navarro@example.com', phone: '+34 93 555 0192',
    tags: ['design'], days_since_contact: 138,
    facts: ['Fellow design lover', 'Redesigned a whole hotel', 'Plays the cello'],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1990, ...d(225) }],
    gifts: [{ status: 'idea', name: 'Studio visit + lunch', occasion: 'Birthday', in_days: 225 }],
  },
  {
    first: 'Declan', last: 'Murphy', circle: 'inner',
    company: 'Shamrock Dental', job_title: 'Dentist', city: 'Cork',
    time_zone: 'Europe/Dublin', email: 'declan.murphy@example.com', phone: '+353 21 555 0164',
    tags: ['family'], days_since_contact: 22,
    facts: ['My brother', 'Avid gamer', 'Dad of three'],
    important_dates: [{ kind: 'birthday', label: 'Birthday', year: 1980, ...d(40) }],
    connections: [{ to: 31, label: 'sibling' }],
  },
]

export function seed(db: RolodexDb): void {
  const ids: number[] = []
  const connections: { from: number; to: number; label: string }[] = []

  PEOPLE.forEach((p, idx) => {
    const person = db.createPerson({
      first_name: p.first,
      last_name: p.last,
      photo: p.photo ? svgAvatar(p.first, p.last) : null,
      email: p.email ?? null,
      phone: p.phone ?? null,
      job_title: p.job_title ?? null,
      company: p.company ?? null,
      city: p.city ?? null,
      time_zone: p.time_zone ?? null,
      circle: p.circle,
      cadence_override: p.cadence_override ?? null,
      snooze_until: p.snooze_for_days ? iso(p.snooze_for_days) : null,
      how_met: p.how_met ?? null,
      where_met: p.where_met ?? null,
      when_met: p.when_met ?? null,
      notes: p.notes ?? null,
      tags: p.tags ?? [],
    })
    ids.push(person.id)

    const seedInteractions = (): void => {
      const types = ['call', 'message', 'email', 'meetup', 'other'] as const
      if (p.days_since_contact !== undefined) {
        const last = p.days_since_contact
        db.createInteraction(person.id, {
          type: types[(idx * 3 + last) % types.length],
          date: iso(-last),
          notes: pickNote(last),
        })
        if (last > 300) {
          db.createInteraction(person.id, {
            type: 'call',
            date: iso(-(last + 400)),
            notes: 'Long catch-up over the phone',
          })
        } else if (last > 60) {
          db.createInteraction(person.id, {
            type: 'message',
            date: iso(-(last + 200)),
            notes: 'Quick hello over WhatsApp',
          })
        }
        db.createInteraction(person.id, {
          type: 'other',
          date: iso(-(last + 120)),
          notes: 'Drank great coffee and talked for hours',
        })
      } else {
        db.createInteraction(person.id, {
          type: 'meetup',
          date: iso(-420),
          notes: 'Met at a mutual friend\'s party',
        })
      }
    }
    seedInteractions()

    for (const f of p.facts ?? []) db.createFact(person.id, f)
    for (const n of p.news ?? []) db.createNews(person.id, { date: iso(-n.days_ago), content: n.content })
    for (const r of p.reminders ?? []) {
      const reminder = db.createReminder(person.id, { content: r.content, due_date: iso(r.in_days) })
      if (r.done) db.updateReminder(reminder.id, { done: true })
    }
    for (const g of p.gifts ?? []) {
      db.createGift(person.id, {
        status: g.status,
        name: g.name,
        occasion: g.occasion ?? null,
        date: g.in_days !== undefined ? iso(g.in_days) : null,
      })
    }
    for (const d of p.important_dates ?? []) {
      db.createDate(person.id, { kind: d.kind, label: d.label, year: d.year ?? null, month: d.month, day: d.day })
    }
    for (const c of p.connections ?? []) {
      connections.push({ from: person.id, to: c.to, label: c.label })
    }
  })

  const byIndex = (i: number): number => ids[i]
  for (const c of connections) {
    db.createConnection(c.from, byIndex(c.to), c.label)
  }
}

const NOTELINES: [number, string][] = [
  [5, 'Caught up properly over coffee'],
  [30, 'Spoke on the phone, all the family gossip'],
  [90, 'Long chat about work and life'],
  [180, 'Texted about the trip photos'],
  [365, 'Emailed to catch up'],
  [0, 'Met for lunch'],
  [60, 'Caught a call during their lunch break'],
  [10, 'Messaged to say hi'],
  [150, 'Video call while they were away'],
  [20, 'Quick call on my commute'],
]

function pickNote(daysAgo: number): string {
  let best = NOTELINES[0][1]
  let bestDiff = Infinity
  for (const [d, note] of NOTELINES) {
    const diff = Math.abs(d - daysAgo)
    if (diff < bestDiff) {
      bestDiff = diff
      best = note
    }
  }
  return best
}

export function ensureSpecialSeeds(db: RolodexDb): void {
  const people = db.listPeople()
  // A person with a 29 Feb birthday, guaranteed present regardless of seed year.
  const hasFeb29 = db.allDates().some((x) => x.month === 2 && x.day === 29)
  if (!hasFeb29 && people.length > 0) {
    const target = people[Math.floor(people.length / 2)]
    db.createDate(target.id, {
      kind: 'birthday',
      label: 'Birthday',
      year: 1988,
      month: 2,
      day: 29,
    })
  }
  // Ensure at least one completed reminder exists in the data.
  const reminders = db.listReminders()
  if (reminders.length > 0 && !reminders.some((r) => r.done) && people.length > 0) {
    const r = reminders[0]
    db.updateReminder(r.id, { done: true })
  }
}
