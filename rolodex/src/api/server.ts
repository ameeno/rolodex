import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { db } from '../db.js';
import { addMonths, subDays, differenceInDays, isLeapYear, format } from 'date-fns';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

const CADENCE_MAP: Record<string, number> = { inner: 1, close: 3, wider: 6, distant: 12 };

// Helper to get last contacted date for a person
function getLastContacted(personId: string): string | null {
  const interaction = db.getLatestInteraction(personId);
  return interaction ? interaction.date : null;
}

// Helper to get latest news for a person
function getLatestNews(personId: string): any {
  return db.getLatestNews(personId) || null;
}

// People endpoints
app.get('/api/people', (req, res) => {
  const people = db.getAllPeople().map(p => ({
    ...p,
    jobTitle: (p as any).job_title,
    timeZone: (p as any).time_zone,
    lastContacted: getLastContacted(p.id),
    latestNews: getLatestNews(p.id)
  }));
  res.json(people);
});

app.get('/api/people/:id', (req, res) => {
  const person = db.getPerson(req.params.id);
  if (!person) return res.status(404).json({ error: 'Person not found' });
  
  const enriched = {
    ...person,
    jobTitle: (person as any).job_title,
    timeZone: (person as any).time_zone,
    lastContacted: getLastContacted(person.id),
    latestNews: getLatestNews(person.id)
  };
  res.json(enriched);
});

app.post('/api/people', (req, res) => {
  try {
    const data = req.body;
    const person = db.createPerson({
      ...data,
      jobTitle: data.jobTitle,
      timeZone: data.timeZone
    });
    res.json(person);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.put('/api/people/:id', (req, res) => {
  try {
    const data = req.body;
    const person = db.updatePerson(req.params.id, {
      ...data,
      jobTitle: data.jobTitle,
      timeZone: data.timeZone
    });
    res.json(person);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/api/people/:id', (req, res) => {
  db.deletePerson(req.params.id);
  res.json({ success: true });
});

app.get('/api/people/search', (req, res) => {
  const query = req.query.q as string;
  if (!query) return res.json([]);
  const people = db.searchPeople(query).map(p => ({
    ...p,
    jobTitle: (p as any).job_title,
    timeZone: (p as any).time_zone,
    lastContacted: getLastContacted(p.id),
    latestNews: getLatestNews(p.id)
  }));
  res.json(people);
});

app.get('/api/people/filter/circle/:circle', (req, res) => {
  const people = db.filterByCircle(req.params.circle).map(p => ({
    ...p,
    jobTitle: (p as any).job_title,
    timeZone: (p as any).time_zone,
    lastContacted: getLastContacted(p.id),
    latestNews: getLatestNews(p.id)
  }));
  res.json(people);
});

app.get('/api/people/filter/tag/:tag', (req, res) => {
  const people = db.filterByTag(req.params.tag).map(p => ({
    ...p,
    jobTitle: (p as any).job_title,
    timeZone: (p as any).time_zone,
    lastContacted: getLastContacted(p.id),
    latestNews: getLatestNews(p.id)
  }));
  res.json(people);
});

// Interactions endpoints
app.get('/api/people/:id/interactions', (req, res) => {
  const interactions = db.getInteractions(req.params.id);
  res.json(interactions);
});

app.post('/api/people/:id/interactions', (req, res) => {
  const data = req.body;
  const interaction = db.createInteraction({
    personId: req.params.id,
    ...data
  });
  res.json(interaction);
});

app.delete('/api/interactions/:id', (req, res) => {
  db.deleteInteraction(req.params.id);
  res.json({ success: true });
});

// Important dates endpoints
app.get('/api/people/:id/dates', (req, res) => {
  const dates = db.getImportantDates(req.params.id);
  res.json(dates);
});

app.post('/api/people/:id/dates', (req, res) => {
  const data = req.body;
  const importantDate = db.createImportantDate({
    personId: req.params.id,
    ...data
  });
  res.json(importantDate);
});

app.delete('/api/dates/:id', (req, res) => {
  db.deleteImportantDate(req.params.id);
  res.json({ success: true });
});

// Facts endpoints
app.get('/api/people/:id/facts', (req, res) => {
  const facts = db.getFacts(req.params.id);
  res.json(facts);
});

app.post('/api/people/:id/facts', (req, res) => {
  const data = req.body;
  const fact = db.createFact({
    personId: req.params.id,
    ...data
  });
  res.json(fact);
});

app.delete('/api/facts/:id', (req, res) => {
  db.deleteFact(req.params.id);
  res.json({ success: true });
});

// News endpoints
app.get('/api/people/:id/news', (req, res) => {
  const news = db.getNews(req.params.id);
  res.json(news);
});

app.post('/api/people/:id/news', (req, res) => {
  const data = req.body;
  const newsItem = db.createNews({
    personId: req.params.id,
    ...data
  });
  res.json(newsItem);
});

app.delete('/api/news/:id', (req, res) => {
  db.deleteNews(req.params.id);
  res.json({ success: true });
});

// Reminders endpoints
app.get('/api/people/:id/reminders', (req, res) => {
  const reminders = db.getReminders(req.params.id);
  res.json(reminders);
});

app.post('/api/people/:id/reminders', (req, res) => {
  const data = req.body;
  const reminder = db.createReminder({
    personId: req.params.id,
    ...data
  });
  res.json(reminder);
});

app.patch('/api/reminders/:id/toggle', (req, res) => {
  const reminder = db.toggleReminder(req.params.id);
  res.json(reminder);
});

app.delete('/api/reminders/:id', (req, res) => {
  db.deleteReminder(req.params.id);
  res.json({ success: true });
});

// Gifts endpoints
app.get('/api/people/:id/gifts', (req, res) => {
  const gifts = db.getGifts(req.params.id);
  res.json(gifts);
});

app.post('/api/people/:id/gifts', (req, res) => {
  const data = req.body;
  const gift = db.createGift({
    personId: req.params.id,
    ...data
  });
  res.json(gift);
});

app.delete('/api/gifts/:id', (req, res) => {
  db.deleteGift(req.params.id);
  res.json({ success: true });
});

// Connections endpoints
app.get('/api/people/:id/connections', (req, res) => {
  const connections = db.getConnections(req.params.id);
  res.json(connections);
});

app.post('/api/connections', (req, res) => {
  const data = req.body;
  const connection = db.createConnection(data);
  res.json(connection);
});

app.delete('/api/connections/:id', (req, res) => {
  db.deleteConnection(req.params.id);
  res.json({ success: true });
});

// Timeline endpoint
app.get('/api/timeline', (req, res) => {
  const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
  const timeline = db.getTimeline(limit);
  res.json(timeline);
});

// Today dashboard data
app.get('/api/today', (req, res) => {
  const people = db.getAllPeople();
  const today = new Date();
  
  // Calculate who needs contact
  const cadenceMap: Record<string, number> = { inner: 1, close: 3, wider: 6, distant: 12 };
  const needsContact = people
    .filter(p => {
      if (!(p as any).check_ins_enabled) return false;
      if ((p as any).snooze_until && new Date((p as any).snooze_until) > today) return false;
      
      const circle = (p as any).circle || 'distant';
      const cadenceMonths = (p as any).cadence_months || cadenceMap[circle] || 12;
      const lastContacted = getLastContacted(p.id) || (p as any).created_at;
      const dueDate = addMonths(new Date(lastContacted), cadenceMonths);
      return dueDate <= today;
    })
    .map(p => {
      const circle = (p as any).circle || 'distant';
      const cadenceMonths = (p as any).cadence_months || cadenceMap[circle] || 12;
      const lastContacted = getLastContacted(p.id) || (p as any).created_at;
      const dueDate = addMonths(new Date(lastContacted), cadenceMonths);
      const daysOverdue = differenceInDays(today, dueDate);
      return {
        ...p,
        jobTitle: (p as any).job_title,
        timeZone: (p as any).time_zone,
        lastContacted: getLastContacted(p.id),
        latestNews: getLatestNews(p.id),
        daysOverdue
      };
    })
    .sort((a, b) => b.daysOverdue - a.daysOverdue);
  
  // Upcoming birthdays and important dates in next 30 days
  const upcomingDates = people.flatMap(p => {
    const dates = db.getImportantDates(p.id);
    return dates
      .map(d => {
        const nextOccurrence = getNextOccurrenceForDate(d, today);
        const daysUntil = differenceInDays(nextOccurrence, today);
        if (daysUntil >= 0 && daysUntil <= 30) {
          const age = d.year ? new Date(nextOccurrence).getFullYear() - d.year : null;
          return {
            ...d,
            personId: p.id,
            personName: p.name,
            photo: p.photo,
            nextOccurrence,
            daysUntil,
            age,
            isMilestone: age ? age % 10 === 0 : false
          };
        }
        return null;
      })
      .filter(Boolean);
  }).sort((a: any, b: any) => (a as any).daysUntil - (b as any).daysUntil);
  
  // Due/overdue reminders
  const allReminders = people.flatMap(p => 
    db.getReminders(p.id).map(r => ({
      ...r,
      personId: p.id,
      personName: p.name
    }))
  ).filter(r => !r.completed && new Date(r.dueDate) <= today);
  
  // Recent activity
  const recentActivity = db.getTimeline(10);
  
  // Circle stats for charts
  const circleStats = Object.fromEntries(
    ['inner', 'close', 'wider', 'distant'].map(circle => {
      const circlePeople = people.filter(p => (p as any).circle === circle);
      const overdueCount = circlePeople.filter(p => {
        if (!(p as any).check_ins_enabled) return false;
        const cadenceMonths = (p as any).cadence_months || { inner: 1, close: 3, wider: 6, distant: 12 }[circle] || 12;
        const lastContacted = getLastContacted(p.id) || (p as any).created_at;
        const dueDate = addMonths(new Date(lastContacted), cadenceMonths);
        return dueDate <= today;
      }).length;
      return [circle, { total: circlePeople.length, overdue: overdueCount }];
    })
  );
  
  // Interactions per month (last 6 months)
  const interactionsPerMonth = Array.from({ length: 6 }, (_, i) => {
    const monthDate = subDays(today, i * 30);
    const monthStart = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
    const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0);
    // This is simplified - actual implementation would query the database
    return {
      month: format(monthDate, 'MMM yyyy'),
      count: Math.floor(Math.random() * 20) + 5 // Placeholder
    };
  }).reverse();
  
  res.json({
    needsContact,
    upcomingDates,
    reminders: allReminders,
    recentActivity,
    circleStats,
    interactionsPerMonth
  });
});

// Helper function for date occurrence calculation
function getNextOccurrenceForDate(dateData: any, referenceDate: Date): Date {
  let currentYear = referenceDate.getFullYear();
  let date = new Date(currentYear, dateData.month - 1, dateData.day);
  
  // Handle Feb 29 in non-leap years
  if (dateData.month === 2 && dateData.day === 29 && !isLeapYear(new Date(currentYear, 0, 1))) {
    date = new Date(currentYear, 1, 28);
  }
  
  // If already passed this year, use next year
  if (date < referenceDate && date.getTime() !== referenceDate.getTime()) {
    currentYear++;
    date = new Date(currentYear, dateData.month - 1, dateData.day);
    if (dateData.month === 2 && dateData.day === 29 && !isLeapYear(new Date(currentYear, 0, 1))) {
      date = new Date(currentYear, 1, 28);
    }
  }
  
  return date;
}

// Calendar data endpoint
app.get('/api/calendar/:year/:month', (req, res) => {
  const year = parseInt(req.params.year);
  const month = parseInt(req.params.month) - 1; // 0-indexed
  
  const people = db.getAllPeople();
  const dates: any[] = [];
  
  people.forEach(p => {
    const importantDates = db.getImportantDates(p.id);
    importantDates.forEach(d => {
      if (d.month === month + 1) {
        const date = new Date(year, month, d.day);
        const age = d.year ? year - d.year : null;
        dates.push({
          ...d,
          personId: p.id,
          personName: p.name,
          photo: p.photo,
          date: format(date, 'yyyy-MM-dd'),
          age,
          isMilestone: age ? age % 10 === 0 : false
        });
      }
    });
  });
  
  res.json({ year, month: month + 1, dates });
});

// Import CSV/vCard endpoint
app.post('/api/import/preview', (req, res) => {
  const { type, data } = req.body;
  // Simplified preview logic
  res.json({ 
    count: data?.length || 0, 
    duplicates: [],
    people: data || []
  });
});

app.post('/api/import', (req, res) => {
  const { type, people } = req.body;
  const imported: any[] = [];
  const duplicates: any[] = [];
  
  people.forEach((p: any) => {
    // Check for duplicates
    const existing = db.getAllPeople().find(existing => 
      existing.email === p.email || existing.name === p.name
    );
    
    if (existing) {
      duplicates.push({ ...p, existingId: existing.id });
    } else {
      const person = db.createPerson({
        name: p.name,
        email: p.email,
        phone: p.phone,
        company: p.company,
        jobTitle: p.jobTitle,
        city: p.city,
        timeZone: p.timeZone || 'UTC',
        circle: p.circle || 'distant',
        checkInsEnabled: true,
        tags: p.tags || ''
      });
      imported.push(person);
    }
  });
  
  res.json({ imported, duplicates });
});

const PORT = Number(process.env.PORT) || 3001;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`API server running on http://0.0.0.0:${PORT}`);
});

export default app;
