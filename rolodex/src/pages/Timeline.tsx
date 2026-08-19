import { useState, useEffect } from 'react';
import { format, parseISO } from 'date-fns';
import { Avatar } from '../utils';
import { Filter, User } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export default function Timeline() {
  const [timeline, setTimeline] = useState<any[]>([]);
  const [people, setPeople] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [personFilter, setPersonFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [timelineRes, peopleRes] = await Promise.all([
        fetch(`${API_URL}/api/timeline?limit=100`),
        fetch(`${API_URL}/api/people`)
      ]);
      setTimeline(await timelineRes.json());
      setPeople(await peopleRes.json());
      setLoading(false);
    } catch (err) {
      console.error('Failed to load timeline data:', err);
      setLoading(false);
    }
  };

  const filteredTimeline = timeline.filter(item => {
    if (personFilter && item.personId !== personFilter) return false;
    if (typeFilter && item.type !== typeFilter) return false;
    return true;
  });

  if (loading) return <div className="page-loading">Loading...</div>;

  return (
    <div className="timeline-page">
      <h1>Timeline</h1>
      
      <div className="timeline-filters">
        <div className="filter-group">
          <Filter size={18} />
          <select value={personFilter} onChange={(e) => setPersonFilter(e.target.value)}>
            <option value="">All People</option>
            {people.map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="">All Types</option>
            <option value="interaction">Interactions</option>
            <option value="news">News</option>
            <option value="reminder">Reminders</option>
          </select>
        </div>
      </div>

      <div className="timeline-list">
        {filteredTimeline.length > 0 ? (
          filteredTimeline.map((item: any) => (
            <div key={item.id} className="timeline-item">
              <Avatar person={{ name: item.personName }} size="sm" />
              <div className="timeline-content">
                <div className="timeline-header">
                  <span className={`timeline-type ${item.type}`}>{item.type}</span>
                  <span className="timeline-person">{item.personName}</span>
                  <span className="timeline-date">{format(parseISO(item.date), 'MMM d, yyyy')}</span>
                </div>
                <p>{item.content}</p>
              </div>
            </div>
          ))
        ) : (
          <p className="empty-state">No activity found</p>
        )}
      </div>
    </div>
  );
}
