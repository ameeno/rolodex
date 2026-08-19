import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar, getCheckInStatus, CIRCLES } from '../utils';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export default function Circles() {
  const [people, setPeople] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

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

  const handleDrop = async (personId: string, newCircle: string) => {
    await fetch(`${API_URL}/api/people/${personId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ circle: newCircle })
    });
    loadPeople();
  };

  if (loading) return <div className="page-loading">Loading...</div>;

  const circles = ['inner', 'close', 'wider', 'distant'];

  return (
    <div className="circles-page">
      <h1>Circles</h1>
      <div className="circles-board">
        {circles.map(circle => {
          const circlePeople = people.filter(p => p.circle === circle);
          const overdueCount = circlePeople.filter(p => {
            const status = getCheckInStatus(p);
            return status.status === 'overdue';
          }).length;

          return (
            <div key={circle} className="circle-column">
              <div className="circle-header">
                <h2>{CIRCLES[circle as keyof typeof CIRCLES]?.label}</h2>
                <span className="circle-count">{circlePeople.length}</span>
                {overdueCount > 0 && <span className="overdue-count">{overdueCount} overdue</span>}
              </div>
              <div 
                className="circle-list"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const personId = e.dataTransfer.getData('text/plain');
                  if (personId) handleDrop(personId, circle);
                }}
              >
                {circlePeople.map(person => (
                  <div 
                    key={person.id} 
                    className="person-card"
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', person.id)}
                  >
                    <Avatar person={person} size="sm" />
                    <div className="card-info">
                      <span className="card-name">{person.name}</span>
                      <span className="card-company">{person.company}</span>
                      <span className={`status-dot ${getCheckInStatus(person).status}`}></span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
