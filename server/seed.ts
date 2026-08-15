// Sample data: seeds a fresh database with realistic people so every screen
// looks alive on first launch. Deterministic (no randomness) so it is stable.

import type { DatabaseSync } from 'node:sqlite';
import { addDaysISO, colorForName, initialsOf, todayISO } from '../shared/logic';
import type { Circle, ConnectionLabel, GiftStatus, ImportantDateType } from '../shared/types';
import {
  countPeople,
  createConnection,
  createFact,
  createGift,
  createImportantDate,
  createInteraction,
  createNews,
  createPerson,
  createReminder,
  setPhoto,
} from './repo';

function avatarSvg(name: string): { buffer: Buffer; mime: string } {
  const initials = initialsOf(name);
  const color = colorForName(name);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
  <rect width="200" height="200" rx="48" fill="${color}"/>
  <circle cx="100" cy="82" r="38" fill="rgba(255,255,255,0.18)"/>
  <text x="100" y="128" font-family="system-ui, -apple-system, sans-serif" font-size="64" font-weight="600" fill="#ffffff" text-anchor="middle">${initials}</text>
</svg>`;
  return { buffer: Buffer.from(svg), mime: 'image/svg+xml' };
}

interface SeedPerson {
  name: string;
  email?: string;
  phone?: string;
  jobTitle?: string;
  company?: string;
  city?: string;
  timezone?: string;
  circle: Circle;
  tags?: string[];
  metWhere?: string;
  metWhen?: string;
  notes?: string;
  lastContactDaysAgo: number;
  cadenceOverrideDays?: number | null;
  checkinsEnabled?: boolean;
  snoozeDays?: number | null;
  birthday?: { month: number; day: number; year?: number | null };
  extraDates?: { type: ImportantDateType; month: number; day: number; year?: number | null; label?: string }[];
  facts?: string[];
  news?: { text: string; daysAgo: number }[];
  gifts?: { status: GiftStatus; description: string; occasion?: string; date?: string }[];
  reminders?: { text: string; dueDaysFromNow: number; done?: boolean }[];
}

interface SeedConnection {
  a: number;
  b: number;
  label: ConnectionLabel;
}

/** Days from today for a date that falls in the given month offset (0 = this month, 1 = next, 2 = the one after). */
function dateInMonthOffset(offset: number, day: number, year?: number | null): { month: number; day: number; year?: number | null } {
  const today = new Date();
  const target = new Date(today.getFullYear(), today.getMonth() + offset, day);
  return { month: target.getMonth() + 1, day, year: year === undefined ? target.getFullYear() : year };
}

export function seedIfEmpty(db: DatabaseSync): boolean {
  if (countPeople(db) > 0) return false;
  const today = todayISO();

  // Three birthdays guaranteed to fall in the next three distinct months.
  const fromNow = (days: number, year?: number | null) => {
    const d = new Date(Date.now() + days * 86400000);
    return { month: d.getMonth() + 1, day: d.getDate(), year: year === undefined ? d.getFullYear() : year };
  };
  const bdayNear = fromNow(10); // next month (or this month if early in the month)
  const bdayMid = fromNow(42); // the month after
  const bdayFar = fromNow(76); // the month after that
  const bdayMilestone = { ...fromNow(40), year: new Date().getFullYear() - 40 };

  const people: SeedPerson[] = [
    {
      name: 'Margaret Chen',
      email: 'margaret.chen@example.com',
      phone: '+1 (415) 555-0112',
      jobTitle: 'Head of Product',
      company: 'Northwind Labs',
      city: 'San Francisco',
      timezone: 'America/Los_Angeles',
      circle: 'inner',
      tags: ['family', 'mentor'],
      metWhere: 'Industry conference',
      metWhen: 'March 2016',
      notes: 'Known Margaret since her startup days. Loves hiking and single-origin coffee.',
      lastContactDaysAgo: 6,
      birthday: { month: bdayMilestone.month, day: bdayMilestone.day, year: bdayMilestone.year },
      facts: ['Allergic to shellfish', 'Runs marathons', 'Supports the SF Giants'],
      news: [
        { text: 'Promoted to Head of Product at Northwind Labs', daysAgo: 20 },
        { text: 'Trained for the Big Sur marathon', daysAgo: 90 },
      ],
      gifts: [
        { status: 'idea', description: 'Aeropress Go travel coffee press', occasion: 'Birthday' },
        { status: 'given', description: 'Trail-running shoes', occasion: 'Birthday', date: '2024-05-10' },
      ],
      reminders: [{ text: 'Send birthday card', dueDaysFromNow: 12 }],
    },
    {
      name: 'Alice Chen',
      email: 'alice.chen@example.com',
      phone: '+1 (415) 555-0143',
      jobTitle: 'UX Researcher',
      company: 'Northwind Labs',
      city: 'Oakland',
      timezone: 'America/Los_Angeles',
      circle: 'inner',
      tags: ['family'],
      metWhere: 'Through Margaret',
      metWhen: '2018',
      notes: "Margaret's daughter. Just finished a ceramics course.",
      lastContactDaysAgo: 2,
      birthday: { month: bdayNear.month, day: bdayNear.day, year: 1991 },
      facts: ['Partner is Sam', 'Learning Japanese', 'Vegetarian'],
      news: [
        { text: 'Moved to Oakland', daysAgo: 40 },
        { text: 'Started a ceramics course', daysAgo: 12 },
      ],
      gifts: [{ status: 'idea', description: 'Japanese cookbook by Harumi Kurihara', occasion: 'Birthday' }],
      reminders: [{ text: 'Catch up on wedding planning', dueDaysFromNow: -3 }],
    },
    {
      name: 'Noah Chen',
      email: 'noah.chen@example.com',
      phone: '+1 (415) 555-0178',
      jobTitle: 'Graduate Student',
      company: 'Stanford University',
      city: 'Palo Alto',
      timezone: 'America/Los_Angeles',
      circle: 'close',
      tags: ['family'],
      metWhere: 'Family gatherings',
      metWhen: 'Childhood',
      notes: 'Doing a PhD in climate science.',
      lastContactDaysAgo: 45,
      birthday: { month: 9, day: 3, year: 1996 },
      facts: ['Plays guitar', 'Volunteers at the coastal observatory'],
      news: [{ text: 'Passed his PhD qualifying exams', daysAgo: 30 }],
    },
    {
      name: 'Daniel Chen',
      email: 'daniel.chen@example.com',
      phone: '+1 (415) 555-0190',
      jobTitle: 'Architect',
      company: 'Studio Meridian',
      city: 'Berkeley',
      timezone: 'America/Los_Angeles',
      circle: 'close',
      tags: ['family'],
      metWhere: 'Through Margaret',
      metWhen: '2017',
      notes: '',
      lastContactDaysAgo: 60,
      birthday: { month: bdayMid.month, day: bdayMid.day, year: 1965 },
      extraDates: [
        { type: 'anniversary', month: 6, day: 14, year: 1992 },
        { type: 'child_birthday', month: 4, day: 9, year: 2019 },
      ],
      facts: ['Restores vintage motorcycles', 'Collects jazz records'],
    },
    {
      name: 'Sofia Reyes',
      email: 'sofia.reyes@example.com',
      phone: '+52 (55) 5555-0123',
      jobTitle: 'Creative Director',
      company: 'Casa Gráfica',
      city: 'Mexico City',
      timezone: 'America/Mexico_City',
      circle: 'inner',
      tags: ['university', 'design'],
      metWhere: 'University',
      metWhen: '2008',
      notes: 'Oldest friend from university. Her studio does amazing packaging work.',
      lastContactDaysAgo: 35,
      cadenceOverrideDays: 14,
      birthday: { month: 3, day: 8, year: 1987 },
      facts: ['Speaks four languages', 'Has a dog named Frida', 'Loves Oaxacan food'],
      news: [
        { text: 'Opened a second studio in Guadalajara', daysAgo: 15 },
        { text: 'Won a design award for a tequila brand', daysAgo: 75 },
      ],
      gifts: [
        { status: 'idea', description: 'Hand-painted Oaxacan alebrije figurine', occasion: 'Birthday' },
        { status: 'received', description: 'Nice bottle of mezcal', occasion: 'Holidays', date: '2024-12-20' },
      ],
      reminders: [{ text: 'Book flights to visit Sofia', dueDaysFromNow: 20 }],
    },
    {
      name: 'Tom Novak',
      email: 'tom.novak@example.com',
      phone: '+1 (206) 555-0134',
      jobTitle: 'Staff Engineer',
      company: 'Cloudhaven',
      city: 'Seattle',
      timezone: 'America/Los_Angeles',
      circle: 'inner',
      tags: ['work', 'ex-colleague'],
      metWhere: 'Previous job',
      metWhen: '2019',
      notes: 'Brilliant systems thinker. We pair on tricky architecture problems.',
      lastContactDaysAgo: 9,
      birthday: { month: 11, day: 2, year: 1989 },
      extraDates: [{ type: 'work_anniversary', month: 6, day: 1, year: 2021 }],
      facts: ['Builds keyboards for fun', 'Coffee snob'],
      news: [{ text: 'Started at Cloudhaven as Staff Engineer', daysAgo: 60 }],
      gifts: [{ status: 'idea', description: 'Mechanical switch sampler kit', occasion: 'Birthday' }],
    },
    {
      name: 'Priya Sharma',
      email: 'priya.sharma@example.com',
      phone: '+44 20 7946 0123',
      jobTitle: 'Data Scientist',
      company: 'Brightwater Analytics',
      city: 'London',
      timezone: 'Europe/London',
      circle: 'close',
      tags: ['work'],
      metWhere: 'Hackathon',
      metWhen: '2021',
      notes: 'Met at a climate hackathon; we stay in touch about ML trends.',
      lastContactDaysAgo: 80,
      birthday: { month: bdayFar.month, day: bdayFar.day, year: 1992 },
      facts: ['Avid rock climber', 'Makes excellent chai'],
      news: [{ text: 'Presented at a data conference in Berlin', daysAgo: 25 }],
    },
    {
      name: 'James Okafor',
      email: 'james.okafor@example.com',
      phone: '+234 801 234 5678',
      jobTitle: 'Engineering Manager',
      company: 'Cloudhaven',
      city: 'Lagos',
      timezone: 'Africa/Lagos',
      circle: 'close',
      tags: ['work', 'cycling'],
      metWhere: 'Conference',
      metWhen: '2022',
      notes: 'Co-managed a team together. Weekend cyclist.',
      lastContactDaysAgo: 100,
      birthday: { month: 2, day: 29, year: 1988 },
      facts: ['Cycles 100km every Saturday', 'Supports Arsenal'],
      news: [{ text: 'Moved to Lagos for a new role', daysAgo: 45 }],
      reminders: [{ text: 'Wish James a happy birthday', dueDaysFromNow: -2 }],
    },
    {
      name: 'Elena Petrova',
      email: 'elena.petrova@example.com',
      phone: '+7 (495) 555-0198',
      jobTitle: 'Violinist',
      company: 'City Symphony',
      city: 'Berlin',
      timezone: 'Europe/Berlin',
      circle: 'wider',
      tags: ['music', 'travel'],
      metWhere: 'On a train to Prague',
      metWhen: '2019',
      notes: 'Met on a night train; we still send each other playlists.',
      lastContactDaysAgo: 200,
      birthday: { month: 5, day: 30, year: 1990 },
      extraDates: [{ type: 'other', label: 'Gotcha day (adopted my cat)', month: 2, day: 2, year: 2021 }],
      facts: ['Toured Europe with her quartet', 'Teaches on Saturdays'],
      news: [{ text: 'Moved from Moscow to Berlin', daysAgo: 150 }],
    },
    {
      name: "Liam O'Brien",
      email: 'liam.obrien@example.com',
      phone: '+353 87 555 0145',
      jobTitle: 'Chef',
      company: 'The Copper Kettle',
      city: 'Dublin',
      timezone: 'Europe/Dublin',
      circle: 'wider',
      tags: ['university', 'food'],
      metWhere: 'University',
      metWhen: '2010',
      notes: 'We cooked together in college. He runs his own restaurant now.',
      lastContactDaysAgo: 150,
      birthday: { month: 10, day: 12, year: 1988 },
      facts: ['Owns a restaurant in Dublin', 'Sourdough obsessive'],
      news: [{ text: 'Opened The Copper Kettle restaurant', daysAgo: 200 }],
      gifts: [{ status: 'given', description: 'Cast-iron pan', occasion: 'Restaurant opening', date: '2024-09-01' }],
    },
    {
      name: 'Hana Kobayashi',
      email: 'hana.kobayashi@example.com',
      phone: '+81 90 5555 0123',
      jobTitle: 'Product Designer',
      company: 'Mori Studio',
      city: 'Kyoto',
      timezone: 'Asia/Tokyo',
      circle: 'wider',
      tags: ['design'],
      metWhere: 'Design conference in Tokyo',
      metWhen: '2023',
      notes: 'Exchanged portfolios at a conference; great taste in minimalism.',
      lastContactDaysAgo: 240,
      birthday: { month: 1, day: 25, year: 1993 },
      facts: ['Does ikebana', 'Prefers tea over coffee'],
    },
    {
      name: 'Marcus Feld',
      email: 'marcus.feld@example.com',
      phone: '+49 151 5555 0132',
      jobTitle: 'Solar Engineer',
      company: 'Sonnwerk',
      city: 'Hamburg',
      timezone: 'Europe/Berlin',
      circle: 'wider',
      tags: ['cycling', 'climate'],
      metWhere: 'Cycling tour',
      metWhen: '2018',
      notes: 'Met on a week-long cycling trip through the Alps.',
      lastContactDaysAgo: 300,
      birthday: { month: 8, day: 5, year: 1985 },
      facts: ['Bikes everywhere', 'Building his own solar setup'],
      news: [{ text: 'Got a new job at Sonnwerk', daysAgo: 30 }],
    },
    {
      name: 'Amara Diallo',
      email: 'amara.diallo@example.com',
      phone: '+221 77 555 0187',
      jobTitle: 'Journalist',
      company: 'Independent',
      city: 'Dakar',
      timezone: 'Africa/Dakar',
      circle: 'distant',
      tags: ['travel'],
      metWhere: 'Travel writing workshop',
      metWhen: '2017',
      notes: 'We met at a writing retreat; she files stories from across West Africa.',
      lastContactDaysAgo: 400,
      checkinsEnabled: false,
      birthday: { month: 12, day: 8, year: 1990 },
      facts: ['Speaks five languages', 'Covered climate stories'],
      news: [{ text: 'Published a book of essays', daysAgo: 90 }],
    },
    {
      name: 'Viktor Larsen',
      email: 'viktor.larsen@example.com',
      phone: '+45 20 55 0143',
      jobTitle: 'Fisheries Biologist',
      company: 'Nordic Institute',
      city: 'Copenhagen',
      timezone: 'Europe/Copenhagen',
      circle: 'distant',
      tags: ['university'],
      metWhere: 'University exchange',
      metWhen: '2012',
      notes: '',
      lastContactDaysAgo: 450,
      birthday: { month: 6, day: 21, year: 1984 },
      facts: ['Studies salmon migration', 'Sailing enthusiast'],
    },
    {
      name: 'Grace Adeyemi',
      email: 'grace.adeyemi@example.com',
      phone: '+1 (312) 555-0166',
      jobTitle: 'Pediatric Nurse',
      company: 'Mercy Hospital',
      city: 'Chicago',
      timezone: 'America/Chicago',
      circle: 'inner',
      tags: ['family', 'faith'],
      metWhere: 'Family reunion',
      metWhen: 'Childhood',
      notes: "Cousin on my mother's side. Incredible with kids.",
      lastContactDaysAgo: 4,
      birthday: { month: 2, day: 14, year: 1994 },
      facts: ['Works night shifts', 'Knits baby blankets'],
      news: [{ text: 'Got engaged', daysAgo: 18 }],
      gifts: [{ status: 'idea', description: 'Engagement gift: Le Creuset set', occasion: 'Engagement' }],
    },
    {
      name: 'Felix Bauer',
      email: 'felix.bauer@example.com',
      phone: '+43 660 555 0121',
      jobTitle: 'Chef de Partie',
      company: 'Gasthaus Adler',
      city: 'Vienna',
      timezone: 'Europe/Vienna',
      circle: 'distant',
      tags: [],
      metWhere: 'Hostel in Budapest',
      metWhen: '2015',
      notes: 'Shared a hostel room; we still exchange recipes at Christmas.',
      lastContactDaysAgo: 500,
      birthday: { month: 11, day: 28, year: 1991 },
      facts: ['Makes his own sausages'],
    },
    {
      name: 'Isabelle Moreau',
      email: 'isabelle.moreau@example.com',
      phone: '+33 6 12 34 56 78',
      jobTitle: 'Wine Buyer',
      company: 'Cave Saint-Honoré',
      city: 'Lyon',
      timezone: 'Europe/Paris',
      circle: 'close',
      tags: ['food', 'travel'],
      metWhere: 'Wine tasting in Lyon',
      metWhen: '2020',
      notes: 'Met through a mutual friend at a wine tasting.',
      lastContactDaysAgo: 70,
      birthday: { month: 4, day: 2, year: 1989 },
      facts: ['Can identify grape varietals blind'],
      news: [{ text: 'Bought a small vineyard with friends', daysAgo: 10 }],
      gifts: [{ status: 'received', description: 'Bottle of Burgundy', occasion: 'Holidays', date: '2024-12-18' }],
    },
    {
      name: 'Kenji Watanabe',
      email: 'kenji.watanabe@example.com',
      phone: '+81 3 5555 0199',
      jobTitle: 'Robotics Engineer',
      company: 'Aurora Robotics',
      city: 'Tokyo',
      timezone: 'Asia/Tokyo',
      circle: 'wider',
      tags: ['work'],
      metWhere: 'Robotics meetup',
      metWhen: '2022',
      notes: 'Met at a robotics meetup; he demoed a very cute robot dog.',
      lastContactDaysAgo: 180,
      birthday: { month: 9, day: 15, year: 1986 },
      facts: ['Builds robots that draw', 'Lives near the Sumida river'],
    },
    {
      name: 'Rosa Delgado',
      email: 'rosa.delgado@example.com',
      phone: '+34 612 345 678',
      jobTitle: 'Archivist',
      company: 'Biblioteca Nacional',
      city: 'Madrid',
      timezone: 'Europe/Madrid',
      circle: 'close',
      tags: ['family'],
      metWhere: 'Family',
      metWhen: 'Childhood',
      notes: 'Aunt Rosa. She sends the best letters.',
      lastContactDaysAgo: 55,
      birthday: { month: 3, day: 27, year: 1960 },
      facts: ['Restores old photographs', 'Sends handwritten letters'],
      news: [{ text: 'Retired after 35 years at the library', daysAgo: 120 }],
    },
    {
      name: 'Arjun Mehta',
      email: 'arjun.mehta@example.com',
      phone: '+91 98765 43210',
      jobTitle: 'Startup Founder',
      company: 'Kite & Co',
      city: 'Bengaluru',
      timezone: 'Asia/Kolkata',
      circle: 'inner',
      tags: ['work', 'entrepreneur'],
      metWhere: 'Startup incubator',
      metWhen: '2021',
      notes: 'We were in the same incubator cohort. His company just closed a seed round.',
      lastContactDaysAgo: 25,
      birthday: { month: 5, day: 8, year: 1991 },
      facts: ['Plays the tabla', 'Marathon runner'],
      news: [{ text: 'Raised a seed round for Kite & Co', daysAgo: 8 }],
      gifts: [{ status: 'idea', description: 'Notebook + pen set', occasion: 'Birthday' }],
      reminders: [{ text: 'Congratulate Arjun on the seed round', dueDaysFromNow: -1, done: true }],
    },
    {
      name: 'Yuki Tanaka',
      email: 'yuki.tanaka@example.com',
      phone: '+81 80 5555 0144',
      jobTitle: 'Illustrator',
      company: 'Freelance',
      city: 'Osaka',
      timezone: 'Asia/Tokyo',
      circle: 'distant',
      tags: ['design'],
      metWhere: 'Online illustration community',
      metWhen: '2020',
      notes: 'We trade art critiques online.',
      lastContactDaysAgo: 350,
      birthday: { month: 12, day: 24, year: 1995 },
      facts: ['Draws food illustrations', 'Has a studio cat named Mochi'],
    },
    {
      name: 'Samuel Weiss',
      email: 'samuel.weiss@example.com',
      phone: '+1 (646) 555-0177',
      jobTitle: 'Theater Director',
      company: 'Off-Broadway Collective',
      city: 'New York',
      timezone: 'America/New_York',
      circle: 'close',
      tags: ['university', 'arts'],
      metWhere: 'University theater group',
      metWhen: '2009',
      notes: 'We acted together in college; he directs now.',
      lastContactDaysAgo: 85,
      birthday: { month: 7, day: 4, year: 1986 },
      facts: ['Named after the 4th of July', 'Coaches improv'],
      news: [{ text: 'Opened a new off-Broadway show', daysAgo: 5 }],
      gifts: [{ status: 'given', description: 'Play tickets', occasion: 'Opening night', date: '2025-01-15' }],
    },
    {
      name: 'Fatima Al-Sayed',
      email: 'fatima.alsayed@example.com',
      phone: '+971 50 555 0188',
      jobTitle: 'Urban Planner',
      company: 'City Futures',
      city: 'Dubai',
      timezone: 'Asia/Dubai',
      circle: 'wider',
      tags: ['work'],
      metWhere: 'Urban planning conference',
      metWhen: '2023',
      notes: '',
      lastContactDaysAgo: 220,
      birthday: { month: 1, day: 9, year: 1990 },
      facts: ['Designs community gardens'],
      news: [{ text: 'Moved to Dubai for City Futures', daysAgo: 60 }],
    },
    {
      name: 'Oliver Smith',
      email: 'oliver.smith@example.com',
      phone: '+44 7700 900123',
      jobTitle: 'Secondary School Teacher',
      company: "St. Anne's Academy",
      city: 'Manchester',
      timezone: 'Europe/London',
      circle: 'distant',
      tags: ['ex-colleague'],
      metWhere: 'Previous job',
      metWhen: '2014',
      notes: 'We taught at the same summer program.',
      lastContactDaysAgo: 380,
      birthday: { month: 2, day: 29, year: 1979 },
      facts: ['Coaches the school football team'],
    },
    {
      name: 'Nadia Hassan',
      email: 'nadia.hassan@example.com',
      phone: '+20 100 555 0190',
      jobTitle: 'Pharmacist',
      company: 'Cairo Health Clinic',
      city: 'Cairo',
      timezone: 'Africa/Cairo',
      circle: 'close',
      tags: ['family'],
      metWhere: 'Family friend',
      metWhen: 'Childhood',
      notes: 'Childhood friend of the family.',
      lastContactDaysAgo: 95,
      birthday: { month: 10, day: 3, year: 1993 },
      facts: ['Loves old Egyptian cinema'],
    },
    {
      name: 'Pierre Dubois',
      email: 'pierre.dubois@example.com',
      phone: '+33 6 98 76 54 32',
      jobTitle: 'Photographer',
      company: 'Freelance',
      city: 'Marseille',
      timezone: 'Europe/Paris',
      circle: 'wider',
      tags: ['travel', 'arts'],
      metWhere: 'Photo workshop in Morocco',
      metWhen: '2019',
      notes: 'We share a love of street photography.',
      lastContactDaysAgo: 190,
      birthday: { month: 4, day: 25, year: 1987 },
      facts: ['Shoots film', 'Has exhibited in Paris'],
      news: [{ text: 'Published a photo book on Marseille', daysAgo: 14 }],
    },
    {
      name: 'Zoe Papadopoulos',
      email: 'zoe.papadopoulos@example.com',
      phone: '+30 69 5555 0123',
      jobTitle: 'Marine Biologist',
      company: 'Aegean Institute',
      city: 'Athens',
      timezone: 'Europe/Athens',
      circle: 'distant',
      tags: ['climate'],
      metWhere: 'Ocean conservation volunteer trip',
      metWhen: '2016',
      notes: 'We met picking up trash on a beach in Crete.',
      lastContactDaysAgo: 420,
      birthday: { month: 6, day: 7, year: 1989 },
      facts: ['Dives every week', 'Fights plastic pollution'],
    },
    {
      name: 'Mateo Alvarez',
      email: 'mateo.alvarez@example.com',
      phone: '+54 11 5555 0198',
      jobTitle: 'Graphic Designer',
      company: 'Estudio Rojo',
      city: 'Buenos Aires',
      timezone: 'America/Argentina/Buenos_Aires',
      circle: 'close',
      tags: ['design', 'football'],
      metWhere: 'Design exchange program',
      metWhen: '2018',
      notes: 'Hosted me for a month in Buenos Aires.',
      lastContactDaysAgo: 75,
      birthday: { month: 5, day: 17, year: 1991 },
      facts: ['Supports River Plate', 'Makes incredible asado'],
      gifts: [{ status: 'received', description: 'Mate gourd and bombilla', occasion: 'Farewell', date: '2024-06-30' }],
    },
    {
      name: 'Ingrid Berg',
      email: 'ingrid.berg@example.com',
      phone: '+47 912 34 567',
      jobTitle: 'Park Ranger',
      company: 'Fjord National Park',
      city: 'Bergen',
      timezone: 'Europe/Oslo',
      circle: 'distant',
      tags: ['travel'],
      metWhere: 'Hiking trip in Norway',
      metWhen: '2021',
      notes: 'Guide on a hiking trip; we keep in touch.',
      lastContactDaysAgo: 460,
      birthday: { month: 8, day: 30, year: 1990 },
      facts: ['Knows every trail in the fjords'],
    },
    {
      name: 'Omar Farouk',
      email: 'omar.farouk@example.com',
      phone: '+971 4 555 0167',
      jobTitle: 'Financial Analyst',
      company: 'Gulf Capital',
      city: 'Abu Dhabi',
      timezone: 'Asia/Dubai',
      circle: 'distant',
      tags: ['ex-colleague'],
      metWhere: 'Previous job',
      metWhen: '2017',
      notes: 'Former colleague; he moved to the Gulf for work.',
      lastContactDaysAgo: 390,
      birthday: { month: 3, day: 14, year: 1988 },
      facts: ['Chess enthusiast', 'Pilates convert'],
    },
    {
      name: 'Leila Rahimi',
      email: 'leila.rahimi@example.com',
      phone: '+1 (778) 555-0122',
      jobTitle: 'Architect',
      company: 'Studio West',
      city: 'Vancouver',
      timezone: 'America/Vancouver',
      circle: 'inner',
      tags: ['university', 'design'],
      metWhere: 'University',
      metWhen: '2008',
      notes: "We studied architecture together; she's one of my oldest friends.",
      lastContactDaysAgo: 12,
      snoozeDays: 30,
      birthday: { month: 11, day: 11, year: 1987 },
      facts: ['Living in Vancouver with two cats', 'Designs tiny houses'],
      news: [{ text: 'Started her own practice, Studio West', daysAgo: 35 }],
      reminders: [{ text: 'Ask about the tiny-house project', dueDaysFromNow: 10 }],
    },
    {
      name: 'Dmitri Volkov',
      email: 'dmitri.volkov@example.com',
      phone: '+7 (812) 555-0133',
      jobTitle: 'Chess Coach',
      company: 'Independent',
      city: 'Saint Petersburg',
      timezone: 'Europe/Moscow',
      circle: 'distant',
      tags: ['chess'],
      metWhere: 'Online chess club',
      metWhen: '2020',
      notes: 'We play correspondence chess.',
      lastContactDaysAgo: 300,
      birthday: { month: 9, day: 29, year: 1982 },
      facts: ['Former national junior champion'],
    },
    {
      name: 'Camila Ferreira',
      email: 'camila.ferreira@example.com',
      phone: '+55 11 5555 0145',
      jobTitle: 'Journalist',
      company: 'Folha Moderna',
      city: 'São Paulo',
      timezone: 'America/Sao_Paulo',
      circle: 'close',
      tags: ['work'],
      metWhere: 'Newsroom internship',
      metWhen: '2016',
      notes: 'We interned at the same paper.',
      lastContactDaysAgo: 65,
      birthday: { month: 7, day: 31, year: 1992 },
      facts: ['Podcasts about Brazilian music', 'Fluent in English and Spanish'],
      news: [{ text: 'Joined Folha Moderna', daysAgo: 40 }],
    },
    {
      name: 'Hugo Lindqvist',
      email: 'hugo.lindqvist@example.com',
      phone: '+46 70 555 0166',
      jobTitle: 'Game Developer',
      company: 'Nordic Play',
      city: 'Stockholm',
      timezone: 'Europe/Stockholm',
      circle: 'close',
      tags: ['work'],
      metWhere: 'Game jam',
      metWhen: '2022',
      notes: 'We teamed up for a 48-hour game jam.',
      lastContactDaysAgo: 90,
      birthday: { month: 1, day: 19, year: 1994 },
      facts: ['Makes tiny indie games', 'Sauna enthusiast'],
      news: [{ text: 'Shipped his first solo game', daysAgo: 21 }],
      gifts: [{ status: 'idea', description: 'Indie game soundtrack vinyl', occasion: 'Birthday' }],
    },
  ];

  const connections: SeedConnection[] = [
    { a: 0, b: 1, label: 'parent' },     // Margaret parent of Alice
    { a: 0, b: 3, label: 'partner' },    // Margaret partner of Daniel
    { a: 1, b: 2, label: 'sibling' },    // Alice sibling of Noah
    { a: 19, b: 14, label: 'parent' },   // Rosa parent of Grace (Grace is Rosa's daughter)
    { a: 14, b: 19, label: 'child' },    // Grace is child of Rosa (canonical pair, label stored as child)
    { a: 5, b: 7, label: 'colleague' },  // Tom Novak and James Okafor, both at Cloudhaven
    { a: 4, b: 5, label: 'introduced' }, // Sofia introduced me to Tom
    { a: 1, b: 0, label: 'child' },      // Alice is child of Margaret (reverse of the parent link)
  ];

  const idByIndex: string[] = [];

  people.forEach((p, i) => {
    const row = createPerson(db, {
      name: p.name,
      email: p.email ?? null,
      phone: p.phone ?? null,
      jobTitle: p.jobTitle ?? null,
      company: p.company ?? null,
      city: p.city ?? null,
      timezone: p.timezone ?? null,
      circle: p.circle,
      cadenceOverrideDays: p.cadenceOverrideDays ?? null,
      checkinsEnabled: p.checkinsEnabled !== false,
      snoozeUntil: p.snoozeDays != null ? addDaysISO(today, p.snoozeDays) : null,
      metWhere: p.metWhere ?? null,
      metWhen: p.metWhen ?? null,
      notes: p.notes ?? null,
      tags: p.tags ?? [],
    });
    idByIndex.push(row.id);

    const avatar = avatarSvg(p.name);
    setPhoto(db, row.id, avatar.buffer, avatar.mime);

    // Interactions: several over the past year, the most recent p.lastContactDaysAgo.
    const spread = [p.lastContactDaysAgo, p.lastContactDaysAgo + 30, p.lastContactDaysAgo + 75, 200, 340, 390];
    const types: any[] = ['call', 'message', 'email', 'meetup', 'other'];
    const notesPool = [
      'Caught up properly — talked about work and life.',
      'Quick check-in, all good.',
      'Discussed the new project; they are excited about it.',
      'Met for coffee. Lovely as always.',
      'Emailed about the upcoming trip.',
      'Called to say happy birthday!',
    ];
    spread.forEach((daysAgo, idx) => {
      if (daysAgo > 400) return;
      const date = addDaysISO(today, -daysAgo);
      const type = types[idx % types.length];
      const notes = notesPool[(i + idx) % notesPool.length];
      createInteraction(db, row.id, type, date, notes);
    });

    if (p.birthday) {
      createImportantDate(db, row.id, {
        type: 'birthday',
        month: p.birthday.month,
        day: p.birthday.day,
        year: p.birthday.year ?? null,
      });
    }
    for (const d of p.extraDates ?? []) {
      createImportantDate(db, row.id, { type: d.type, month: d.month, day: d.day, year: d.year ?? null, label: d.label ?? null });
    }
    for (const f of p.facts ?? []) createFact(db, row.id, f);
    for (const n of p.news ?? []) createNews(db, row.id, n.text, addDaysISO(today, -n.daysAgo));
    for (const g of p.gifts ?? []) createGift(db, row.id, { status: g.status, description: g.description, occasion: g.occasion ?? null, date: g.date ?? null });
    for (const r of p.reminders ?? []) {
      const rem = createReminder(db, row.id, r.text, addDaysISO(today, r.dueDaysFromNow));
      if (r.done) updateReminderDone(db, rem.id, true);
    }
  });

  for (const c of connections) {
    createConnection(db, idByIndex[c.a], idByIndex[c.b], c.label);
  }

  return true;
}

// Small helper to mark a reminder done during seeding.
function updateReminderDone(db: DatabaseSync, id: string, done: boolean) {
  db.prepare('UPDATE reminders SET done = ? WHERE id = ?').run(done ? 1 : 0, id);
}
