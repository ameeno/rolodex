import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar, getCheckInStatus, StatusBadge } from '../utils';
import { Search, Filter, Plus, Edit2, Trash2 } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export default function People() {
  const [people, setPeople] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [circleFilter, setCircleFilter] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    loadPeople();
  }, []);

  const loadPeople = async () => {
    try {
      const res = await fetch(`${API_URL}/api/people`);
      const data = await res.json();
      setPeople(data);
      setLoading(false);
    } catch (err) {
      console.error('Failed to load people:', err);
      setLoading(false);
    }
  };

  const filteredPeople = people.filter(p => {
    if (searchQuery && !p.name.toLowerCase().includes(searchQuery.toLowerCase()) && 
        !p.email?.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !p.company?.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }
    if (circleFilter && p.circle !== circleFilter) return false;
    if (tagFilter && !p.tags?.toLowerCase().includes(tagFilter.toLowerCase())) return false;
    return true;
  });

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to delete this person?')) {
      await fetch(`${API_URL}/api/people/${id}`, { method: 'DELETE' });
      loadPeople();
    }
  };

  if (loading) return <div className="page-loading">Loading...</div>;

  return (
    <div className="people-page">
      <div className="page-header">
        <h1>People</h1>
        <button className="btn-primary" onClick={() => navigate('/people/new')}>
          <Plus size={18} /> Add Person
        </button>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} />
          <input
            type="text"
            placeholder="Search by name, email, or company..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="filter-group">
          <Filter size={18} />
          <select value={circleFilter} onChange={(e) => setCircleFilter(e.target.value)}>
            <option value="">All Circles</option>
            <option value="inner">Inner</option>
            <option value="close">Close</option>
            <option value="wider">Wider</option>
            <option value="distant">Distant</option>
          </select>
          <input
            type="text"
            placeholder="Filter by tag..."
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            className="tag-filter"
          />
        </div>
      </div>

      <table className="people-table">
        <thead>
          <tr>
            <th>Person</th>
            <th>Company</th>
            <th>Circle</th>
            <th>Last Contacted</th>
            <th>Status</th>
            <th>Latest News</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {filteredPeople.map(person => (
            <tr key={person.id} onClick={() => navigate(`/people/${person.id}`)}>
              <td className="person-cell">
                <Avatar person={person} size="sm" />
                <span>{person.name}</span>
              </td>
              <td>{person.company || '-'}</td>
              <td><span className={`circle-badge circle-${person.circle}`}>{person.circle}</span></td>
              <td>{person.lastContacted ? new Date(person.lastContacted).toLocaleDateString() : 'Never'}</td>
              <td><StatusBadge status={getCheckInStatus(person).status} /></td>
              <td className="news-cell">{person.latestNews?.content || '-'}</td>
              <td className="actions-cell" onClick={(e) => e.stopPropagation()}>
                <button onClick={() => navigate(`/people/${person.id}/edit`)} title="Edit">
                  <Edit2 size={16} />
                </button>
                <button onClick={() => handleDelete(person.id)} title="Delete" className="danger">
                  <Trash2 size={16} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {filteredPeople.length === 0 && (
        <p className="empty-state">No people found matching your filters.</p>
      )}
    </div>
  );
}
