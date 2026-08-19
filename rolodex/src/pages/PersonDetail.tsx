import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Avatar, getCheckInStatus, StatusBadge, formatDate, CIRCLES } from '../utils';
import { 
  Phone, Mail, MessageSquare, Coffee, Edit2, Trash2, Plus, 
  MapPin, Briefcase, Tag, Calendar, Clock, User, Heart, Gift,
  Bell, X, Check
} from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export default function PersonDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [person, setPerson] = useState<any>(null);
  const [interactions, setInteractions] = useState<any[]>([]);
  const [importantDates, setImportantDates] = useState<any[]>([]);
  const [facts, setFacts] = useState<any[]>([]);
  const [news, setNews] = useState<any[]>([]);
  const [reminders, setReminders] = useState<any[]>([]);
  const [gifts, setGifts] = useState<any[]>([]);
  const [connections, setConnections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showInteractionForm, setShowInteractionForm] = useState(false);
  const [newInteraction, setNewInteraction] = useState({ type: 'call', notes: '', date: new Date().toISOString().split('T')[0] });

  useEffect(() => {
    if (id) loadData(id);
  }, [id]);

  const loadData = async (personId: string) => {
    try {
      const [personRes, interactionsRes, datesRes, factsRes, newsRes, remindersRes, giftsRes, connectionsRes] = await Promise.all([
        fetch(`${API_URL}/api/people/${personId}`),
        fetch(`${API_URL}/api/people/${personId}/interactions`),
        fetch(`${API_URL}/api/people/${personId}/dates`),
        fetch(`${API_URL}/api/people/${personId}/facts`),
        fetch(`${API_URL}/api/people/${personId}/news`),
        fetch(`${API_URL}/api/people/${personId}/reminders`),
        fetch(`${API_URL}/api/people/${personId}/gifts`),
        fetch(`${API_URL}/api/people/${personId}/connections`)
      ]);

      setPerson(await personRes.json());
      setInteractions(await interactionsRes.json());
      setImportantDates(await datesRes.json());
      setFacts(await factsRes.json());
      setNews(await newsRes.json());
      setReminders(await remindersRes.json());
      setGifts(await giftsRes.json());
      setConnections(await connectionsRes.json());
      setLoading(false);
    } catch (err) {
      console.error('Failed to load person data:', err);
      setLoading(false);
    }
  };

  const handleLogInteraction = async () => {
    if (!id) return;
    await fetch(`${API_URL}/api/people/${id}/interactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newInteraction)
    });
    setShowInteractionForm(false);
    loadData(id);
  };

  const handleToggleReminder = async (reminderId: string) => {
    await fetch(`${API_URL}/api/reminders/${reminderId}/toggle`, { method: 'PATCH' });
    if (id) loadData(id);
  };

  const handleDeletePerson = async () => {
    if (confirm('Are you sure you want to delete this person?')) {
      await fetch(`${API_URL}/api/people/${id}`, { method: 'DELETE' });
      navigate('/people');
    }
  };

  if (loading) return <div className="page-loading">Loading...</div>;
  if (!person) return <div className="empty-state">Person not found</div>;

  const status = getCheckInStatus(person);

  return (
    <div className="person-detail-page">
      <div className="person-header">
        <div className="person-header-left">
          <Avatar person={person} size="xl" />
          <div className="person-header-info">
            <h1>{person.name}</h1>
            <div className="person-meta">
              {person.company && <span><Briefcase size={14} /> {person.company}</span>}
              {person.jobTitle && <span>{person.jobTitle}</span>}
              {person.city && <span><MapPin size={14} /> {person.city}</span>}
            </div>
            <div className="person-status">
              <StatusBadge status={status.status} />
              <span className={`circle-badge circle-${person.circle}`}>{CIRCLES[person.circle as keyof typeof CIRCLES]?.label}</span>
            </div>
          </div>
        </div>
        <div className="person-actions">
          <button onClick={() => navigate(`/people/${id}/edit`)}><Edit2 size={18} /> Edit</button>
          <button onClick={handleDeletePerson} className="danger"><Trash2 size={18} /> Delete</button>
        </div>
      </div>

      <div className="person-content">
        {/* Contact Info */}
        <section className="person-section">
          <h2>Contact Information</h2>
          <div className="contact-grid">
            {person.email && <div><Mail size={16} /> <a href={`mailto:${person.email}`}>{person.email}</a></div>}
            {person.phone && <div><Phone size={16} /> {person.phone}</div>}
            {person.timeZone && <div><Clock size={16} /> {person.timeZone}</div>}
          </div>
        </section>

        {/* Latest News */}
        {news.length > 0 && (
          <section className="person-section">
            <h2>Latest News</h2>
            <div className="news-item">
              <span className="news-date">{formatDate(news[0].date)}</span>
              <p>{news[0].content}</p>
            </div>
          </section>
        )}

        {/* Important Dates */}
        {importantDates.length > 0 && (
          <section className="person-section">
            <h2>Important Dates</h2>
            <ul className="dates-list">
              {importantDates.map((d: any) => (
                <li key={d.id}>
                  <Calendar size={16} />
                  <span>{d.label || d.type}</span>
                  <span>{d.month}/{d.day}{d.year && ` (turns ${new Date().getFullYear() - d.year})`}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Facts */}
        {facts.length > 0 && (
          <section className="person-section">
            <h2>Facts</h2>
            <ul className="facts-list">
              {facts.map((f: any) => (
                <li key={f.id}>{f.content}</li>
              ))}
            </ul>
          </section>
        )}

        {/* Reminders */}
        <section className="person-section">
          <h2>Reminders</h2>
          {reminders.length > 0 ? (
            <ul className="reminders-list">
              {reminders.map((r: any) => (
                <li key={r.id} className={r.completed ? 'completed' : ''}>
                  <button onClick={() => handleToggleReminder(r.id)}>
                    {r.completed ? <Check size={16} /> : <Bell size={16} />}
                  </button>
                  <span>{r.content}</span>
                  <span className="reminder-due">{formatDate(r.dueDate)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-state">No reminders</p>
          )}
        </section>

        {/* Gifts */}
        {gifts.length > 0 && (
          <section className="person-section">
            <h2>Gifts</h2>
            <ul className="gifts-list">
              {gifts.map((g: any) => (
                <li key={g.id}>
                  <Gift size={16} />
                  <span>{g.description}</span>
                  <span className={`gift-type ${g.type}`}>{g.type}</span>
                  {g.occasion && <span>{g.occasion}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Connections */}
        {connections.length > 0 && (
          <section className="person-section">
            <h2>Connections</h2>
            <ul className="connections-list">
              {connections.map((c: any) => (
                <li key={c.id}>
                  <User size={16} />
                  <span>{c.relationship}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Interactions Timeline */}
        <section className="person-section">
          <div className="section-header">
            <h2>Interactions</h2>
            <button onClick={() => setShowInteractionForm(!showInteractionForm)}>
              <Plus size={16} /> Log Interaction
            </button>
          </div>
          
          {showInteractionForm && (
            <div className="interaction-form">
              <select value={newInteraction.type} onChange={(e) => setNewInteraction({...newInteraction, type: e.target.value})}>
                <option value="call">Call</option>
                <option value="message">Message</option>
                <option value="email">Email</option>
                <option value="met_up">Met Up</option>
                <option value="other">Other</option>
              </select>
              <input 
                type="date" 
                value={newInteraction.date} 
                onChange={(e) => setNewInteraction({...newInteraction, date: e.target.value})}
              />
              <textarea 
                placeholder="Notes..." 
                value={newInteraction.notes}
                onChange={(e) => setNewInteraction({...newInteraction, notes: e.target.value})}
              />
              <div className="form-actions">
                <button onClick={handleLogInteraction}>Save</button>
                <button onClick={() => setShowInteractionForm(false)}><X size={16} /></button>
              </div>
            </div>
          )}

          {interactions.length > 0 ? (
            <ul className="interactions-timeline">
              {interactions.map((i: any) => (
                <li key={i.id} className="interaction-item">
                  <span className={`interaction-type ${i.type}`}>{i.type}</span>
                  <span className="interaction-date">{formatDate(i.date)}</span>
                  <p>{i.notes}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-state">No interactions logged yet</p>
          )}
        </section>
      </div>
    </div>
  );
}
