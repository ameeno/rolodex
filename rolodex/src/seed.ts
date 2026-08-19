import { db } from './db.js';
import { addMonths, subDays, subMonths, subYears } from 'date-fns';

const CIRCLES = ['inner', 'close', 'wider', 'distant'] as const;
const CADENCES: Record<string, number> = { inner: 1, close: 3, wider: 6, distant: 12 };

const FIRST_NAMES = [
  'James', 'Mary', 'John', 'Patricia', 'Robert', 'Jennifer', 'Michael', 'Linda',
  'William', 'Elizabeth', 'David', 'Barbara', 'Richard', 'Susan', 'Joseph', 'Jessica',
  'Thomas', 'Sarah', 'Charles', 'Karen', 'Christopher', 'Lisa', 'Daniel', 'Nancy',
  'Matthew', 'Betty', 'Anthony', 'Margaret', 'Mark', 'Sandra', 'Donald', 'Ashley',
  'Steven', 'Kimberly', 'Paul', 'Emily', 'Andrew', 'Donna', 'Joshua', 'Michelle',
  'Kenneth', 'Dorothy', 'Kevin', 'Carol', 'Brian', 'Amanda', 'George', 'Melissa',
  'Timothy', 'Deborah', 'Ronald', 'Stephanie', 'Edward', 'Rebecca', 'Jason', 'Sharon'
];

const LAST_NAMES = [
  'Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis',
  'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson',
  'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin', 'Lee', 'Perez', 'Thompson',
  'White', 'Harris', 'Sanchez', 'Clark', 'Ramirez', 'Lewis', 'Robinson', 'Walker',
  'Young', 'Allen', 'King', 'Wright', 'Scott', 'Torres', 'Nguyen', 'Hill', 'Flores'
];

const COMPANIES = [
  'Acme Corp', 'TechStart', 'Global Industries', 'Innovation Labs', 'DataFlow Inc',
  'CloudNine', 'Pixel Perfect', 'GreenEnergy', 'FinanceHub', 'HealthFirst',
  'EduTech', 'RetailMax', 'AutoDrive', 'FoodChain', 'MediaWorks', 'BuildRight',
  'SecureNet', 'TravelBug', 'StyleCo', 'MusicLab'
];

const JOB_TITLES = [
  'Software Engineer', 'Product Manager', 'Designer', 'Data Scientist',
  'Marketing Director', 'Sales Lead', 'HR Manager', 'CEO', 'CTO', 'CFO',
  'Operations Manager', 'Customer Success', 'Business Analyst', 'Consultant',
  'Researcher', 'Developer', 'Architect', 'Coordinator', 'Specialist'
];

const CITIES = [
  { city: 'New York', tz: 'America/New_York' },
  { city: 'Los Angeles', tz: 'America/Los_Angeles' },
  { city: 'Chicago', tz: 'America/Chicago' },
  { city: 'Houston', tz: 'America/Chicago' },
  { city: 'Phoenix', tz: 'America/Phoenix' },
  { city: 'Philadelphia', tz: 'America/New_York' },
  { city: 'San Antonio', tz: 'America/Chicago' },
  { city: 'San Diego', tz: 'America/Los_Angeles' },
  { city: 'Dallas', tz: 'America/Chicago' },
  { city: 'San Jose', tz: 'America/Los_Angeles' },
  { city: 'Austin', tz: 'America/Chicago' },
  { city: 'Jacksonville', tz: 'America/New_York' },
  { city: 'Fort Worth', tz: 'America/Chicago' },
  { city: 'Columbus', tz: 'America/New_York' },
  { city: 'Charlotte', tz: 'America/New_York' },
  { city: 'Seattle', tz: 'America/Los_Angeles' },
  { city: 'Denver', tz: 'America/Denver' },
  { city: 'Boston', tz: 'America/New_York' },
  { city: 'Portland', tz: 'America/Los_Angeles' },
  { city: 'Miami', tz: 'America/New_York' }
];

const TAGS_POOL = [
  'family', 'university', 'cycling', 'ex-colleague', 'college', 'high-school',
  'neighbor', 'gym', 'book-club', 'volunteer', 'church', 'soccer', 'tennis',
  'hiking', 'photography', 'cooking', 'music', 'art', 'travel', 'foodie'
];

const INTERACTION_TYPES = ['call', 'message', 'email', 'met_up', 'other'] as const;
type InteractionType = typeof INTERACTION_TYPES[number];

const NEWS_ITEMS = [
  'Started a new job', 'Moved to a new city', 'Got married', 'Had a baby',
  'Bought a house', 'Changed careers', 'Went on vacation', 'Running a marathon',
  'Learning a new language', 'Started a business', 'Got promoted', 'Retired',
  'Going back to school', 'Adopted a pet', 'Writing a book'
];

const FACTS_POOL = [
  'Allergic to shellfish', 'Partner is Sam', 'Supports Arsenal', 'Loves jazz',
  'Vegetarian', 'Has twins', 'Speaks French', 'Former athlete', 'Collects vinyl',
  'Afraid of heights', 'Morning person', 'Coffee addict', 'Plant parent',
  'Board game enthusiast', 'Podcast host', 'Marathon runner'
];

function getRandomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getRandomItems<T>(arr: T[], count: number): T[] {
  const shuffled = [...arr].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}

function generateColorFromName(name: string): string {
  const colors = ['#ecad0a', '#209dd7', '#753991', '#4a7c59', '#c44569', '#574b90'];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

function getInitials(name: string): string {
  const parts = name.split(' ');
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function generatePhotoUrl(name: string): string {
  const initials = getInitials(name);
  const color = generateColorFromName(name);
  return JSON.stringify({ type: 'initials', initials, color });
}

export function seedDatabase() {
  // Clear existing data
  const people = db.getAllPeople();
  people.forEach(p => db.deletePerson(p.id));

  const createdPeople: any[] = [];

  // Generate at least 35 people with good distribution across circles
  const circleDistribution = [10, 10, 8, 7]; // inner, close, wider, distant
  
  let personIndex = 0;
  CIRCLES.forEach((circle, circleIdx) => {
    const count = circleDistribution[circleIdx];
    for (let i = 0; i < count; i++) {
      const firstName = getRandomItem(FIRST_NAMES);
      const lastName = getRandomItem(LAST_NAMES);
      const name = `${firstName} ${lastName}`;
      const company = getRandomItem(COMPANIES);
      const jobTitle = getRandomItem(JOB_TITLES);
      const location = getRandomItem(CITIES);
      const tags = getRandomItems(TAGS_POOL, Math.floor(Math.random() * 3) + 1).join(', ');
      
      const cadenceMonths = CADENCES[circle];
      const checkInsEnabled = Math.random() > 0.1; // 90% have check-ins enabled
      
      const person = db.createPerson({
        name,
        photo: generatePhotoUrl(name),
        email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@example.com`,
        phone: `+1-555-${String(Math.floor(Math.random() * 9000) + 1000)}`,
        jobTitle,
        company,
        city: location.city,
        timeZone: location.tz,
        circle,
        cadenceMonths: checkInsEnabled ? cadenceMonths : null,
        checkInsEnabled,
        snoozeUntil: null,
        metWhere: getRandomItem(['university', 'work', 'gym', 'through friends', 'conference', 'neighborhood']),
        metWhen: subYears(new Date(), Math.floor(Math.random() * 15) + 1).toISOString().split('T')[0],
        notes: `Notes about ${name}. Met through ${getRandomItem(['work', 'school', 'friends'])}.`,
        tags
      });
      
      createdPeople.push(person);
      personIndex++;
    }
  });

  // Add interactions for each person (going back at least a year)
  createdPeople.forEach(person => {
    const numInteractions = Math.floor(Math.random() * 5) + 1;
    const today = new Date();
    
    for (let i = 0; i < numInteractions; i++) {
      const daysAgo = Math.floor(Math.random() * 365);
      const interactionDate = subDays(today, daysAgo);
      
      db.createInteraction({
        personId: person.id,
        type: getRandomItem([...INTERACTION_TYPES]) as InteractionType,
        date: interactionDate.toISOString().split('T')[0],
        notes: `Discussed ${getRandomItem(['project', 'family', 'work', 'hobbies', 'travel plans'])}`
      });
    }
  });

  // Add important dates (birthdays in next 3 months guaranteed)
  const currentMonth = new Date().getMonth();
  createdPeople.forEach((person, idx) => {
    // Birthday - ensure distribution across next 3 months
    let birthdayMonth: number;
    if (idx < 10) {
      birthdayMonth = (currentMonth + 1) % 12;
    } else if (idx < 20) {
      birthdayMonth = (currentMonth + 2) % 12;
    } else if (idx < 30) {
      birthdayMonth = (currentMonth + 3) % 12;
    } else {
      birthdayMonth = Math.floor(Math.random() * 12);
    }
    
    const birthdayDay = Math.floor(Math.random() * 28) + 1;
    const birthYear = 1970 + Math.floor(Math.random() * 40);
    
    db.createImportantDate({
      personId: person.id,
      type: 'birthday',
      month: birthdayMonth + 1, // SQLite uses 1-12
      day: birthdayDay,
      year: birthYear,
      label: 'Birthday'
    });

    // Some people get additional important dates
    if (Math.random() > 0.6) {
      db.createImportantDate({
        personId: person.id,
        type: getRandomItem(['anniversary', 'work_anniversary', 'child_birthday', 'other']),
        month: Math.floor(Math.random() * 12) + 1,
        day: Math.floor(Math.random() * 28) + 1,
        year: 2010 + Math.floor(Math.random() * 10),
        label: getRandomItem(['Wedding Anniversary', 'Work Anniversary', "Child's Birthday"])
      });
    }

    // Handle Feb 29 birthday for leap year testing
    if (idx === 0) {
      db.createImportantDate({
        personId: person.id,
        type: 'other',
        month: 2,
        day: 29,
        year: 1988,
        label: 'Leap Year Birthday'
      });
    }
  });

  // Add facts
  createdPeople.forEach(person => {
    const numFacts = Math.floor(Math.random() * 3) + 1;
    const facts = getRandomItems(FACTS_POOL, numFacts);
    facts.forEach(fact => {
      db.createFact({
        personId: person.id,
        content: fact
      });
    });
  });

  // Add news
  createdPeople.forEach(person => {
    if (Math.random() > 0.3) {
      const newsDate = subDays(new Date(), Math.floor(Math.random() * 90));
      db.createNews({
        personId: person.id,
        content: getRandomItem(NEWS_ITEMS),
        date: newsDate.toISOString().split('T')[0]
      });
    }
  });

  // Add reminders
  createdPeople.forEach((person, idx) => {
    if (idx % 3 === 0) {
      const dueDate = idx % 6 === 0 
        ? subDays(new Date(), Math.floor(Math.random() * 7) + 1) // overdue
        : addMonths(new Date(), Math.floor(Math.random() * 2)); // upcoming
      
      db.createReminder({
        personId: person.id,
        content: getRandomItem(['Send birthday card', 'Follow up on project', 'Invite to dinner', 'Check in']),
        dueDate: dueDate.toISOString().split('T')[0],
        completed: idx % 6 === 3
      });
    }
  });

  // Add gifts
  createdPeople.forEach((person, idx) => {
    if (idx % 4 === 0) {
      db.createGift({
        personId: person.id,
        type: 'idea',
        description: getRandomItem(['Book on photography', 'Concert tickets', 'Cooking class', 'Wine subscription']),
        occasion: 'Birthday',
        date: null
      });
    }
    if (idx % 5 === 0) {
      db.createGift({
        personId: person.id,
        type: 'given',
        description: 'Coffee mug set',
        occasion: 'Christmas',
        date: subMonths(new Date(), 2).toISOString().split('T')[0]
      });
    }
  });

  // Add connections between people
  for (let i = 0; i < 15; i++) {
    const person1 = createdPeople[Math.floor(Math.random() * createdPeople.length)];
    const person2 = createdPeople[Math.floor(Math.random() * createdPeople.length)];
    
    if (person1.id !== person2.id) {
      const relationship = getRandomItem(['partner', 'spouse', 'sibling', 'parent', 'child', 'colleague', 'friend']);
      db.createConnection({
        personId1: person1.id,
        personId2: person2.id,
        relationship
      });
    }
  }

  console.log(`Seeded database with ${createdPeople.length} people`);
  console.log('Database ready!');
}

// Run seed if executed directly
seedDatabase();
