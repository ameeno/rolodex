import { useState, useEffect } from 'react';
import { format, parseISO } from 'date-fns';
import { Avatar, getCheckInStatus, StatusBadge, CIRCLES } from '../utils';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Phone, Mail, MessageSquare, Coffee } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export default function Today() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/api/today`)
      .then(res => res.json())
      .then(data => {
        setData(data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to load today data:', err);
        setLoading(false);
      });
  }, []);

  if (loading) return <div className="page-loading">Loading...</div>;

  const { needsContact, upcomingDates, reminders, recentActivity, circleStats, interactionsPerMonth } = data || {};

  const handleLogInteraction = async (personId: string, type: string) => {
    await fetch(`${API_URL}/api/people/${personId}/interactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type,
        date: new Date().toISOString().split('T')[0],
        notes: 'Quick catch-up'
      })
    });
    // Reload data
    window.location.reload();
  };

  return (
    <div className="today-page">
      <h1>Today</h1>
      
      {/* Who to Contact */}
      <section className="today-section who-to-contact">
        <h2>Who to Contact</h2>
        {needsContact && needsContact.length > 0 ? (
          <div className="contact-list">
            {needsContact.map((person: any) => (
              <div key={person.id} className="contact-card">
                <Avatar person={person} size="md" />
                <div className="contact-info">
                  <h3>{person.name}</h3>
                  <p className="contact-meta">{person.company} • {person.circle}</p>
                  <StatusBadge status={getCheckInStatus(person).status} />
                </div>
                <div className="contact-actions">
                  <button onClick={() => handleLogInteraction(person.id, 'call')} title="Log call">
                    <Phone size={16} />
                  </button>
                  <button onClick={() => handleLogInteraction(person.id, 'message')} title="Log message">
                    <MessageSquare size={16} />
                  </button>
                  <button onClick={() => handleLogInteraction(person.id, 'email')} title="Log email">
                    <Mail size={16} />
                  </button>
                  <button onClick={() => handleLogInteraction(person.id, 'met_up')} title="Log meet up">
                    <Coffee size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="empty-state">No one needs contact right now. Great job staying in touch!</p>
        )}
      </section>

      {/* Upcoming Dates */}
      <section className="today-section upcoming-dates">
        <h2>Upcoming Birthdays & Dates</h2>
        {upcomingDates && upcomingDates.length > 0 ? (
          <div className="dates-list">
            {upcomingDates.slice(0, 10).map((d: any) => (
              <div key={d.id} className="date-item">
                <Avatar person={{ photo: d.photo, name: d.personName }} size="sm" />
                <div className="date-info">
                  <span className="date-name">{d.personName}</span>
                  <span className="date-type">{d.label || d.type}</span>
                  {d.age && (
                    <span className={`date-age ${d.isMilestone ? 'milestone' : ''}`}>
                      Turns {d.age}
                    </span>
                  )}
                </div>
                <span className="date-days">{d.daysUntil === 0 ? 'Today' : `in ${d.daysUntil} days`}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="empty-state">No upcoming dates in the next 30 days.</p>
        )}
      </section>

      {/* Reminders */}
      <section className="today-section reminders-section">
        <h2>Due Reminders</h2>
        {reminders && reminders.length > 0 ? (
          <div className="reminders-list">
            {reminders.map((r: any) => (
              <div key={r.id} className="reminder-item">
                <span className="reminder-content">{r.content}</span>
                <span className="reminder-person">• {r.personName}</span>
                <span className="reminder-due">{format(parseISO(r.dueDate), 'MMM d')}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="empty-state">No due reminders.</p>
        )}
      </section>

      {/* Recent Activity */}
      <section className="today-section recent-activity">
        <h2>Recent Activity</h2>
        {recentActivity && recentActivity.length > 0 ? (
          <div className="activity-feed">
            {recentActivity.map((item: any) => (
              <div key={item.id} className="activity-item">
                <span className="activity-type">{item.type}</span>
                <span className="activity-person">{item.personName}</span>
                <span className="activity-date">{format(parseISO(item.date), 'MMM d')}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="empty-state">No recent activity.</p>
        )}
      </section>

      {/* Charts */}
      <section className="today-section charts-section">
        <div className="chart-container">
          <h3>Interactions per Month</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={interactionsPerMonth || []}>
              <XAxis dataKey="month" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip />
              <Bar dataKey="count" fill="#209dd7" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        
        <div className="chart-container">
          <h3>Overdue by Circle</h3>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie
                data={Object.entries(circleStats || {}).map(([key, value]: any) => ({
                  name: CIRCLES[key as keyof typeof CIRCLES]?.label || key,
                  value: value.overdue,
                  color: CIRCLES[key as keyof typeof CIRCLES]?.color
                })).filter(d => d.value > 0)}
                cx="50%"
                cy="50%"
                outerRadius={60}
                dataKey="value"
                label={({ name, value }) => `${name}: ${value}`}
              >
                {Object.entries(circleStats || {}).map(([key, _value]: [string, any]) => (
                  <Cell key={key} fill={CIRCLES[key as keyof typeof CIRCLES]?.color || '#ccc'} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
