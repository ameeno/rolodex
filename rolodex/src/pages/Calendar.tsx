import { useState, useEffect } from 'react';
import { format, parseISO, addMonths, subMonths } from 'date-fns';
import { Avatar } from '../utils';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export default function Calendar() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [dates, setDates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth() + 1;

  useEffect(() => {
    loadCalendarData(year, month);
  }, [year, month]);

  const loadCalendarData = async (y: number, m: number) => {
    try {
      const res = await fetch(`${API_URL}/api/calendar/${y}/${m}`);
      const data = await res.json();
      setDates(data.dates);
      setLoading(false);
    } catch (err) {
      console.error('Failed to load calendar data:', err);
      setLoading(false);
    }
  };

  const handlePrevMonth = () => {
    setCurrentDate(subMonths(currentDate, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(addMonths(currentDate, 1));
  };

  const getDaysInMonth = (year: number, month: number) => {
    return new Date(year, month, 0).getDate();
  };

  const getFirstDayOfMonth = (year: number, month: number) => {
    return new Date(year, month - 1, 1).getDay();
  };

  const datesByDay = dates.reduce((acc: any, d: any) => {
    const day = d.day;
    if (!acc[day]) acc[day] = [];
    acc[day].push(d);
    return acc;
  }, {});

  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);
  const blanks = Array(firstDay).fill(null);
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  if (loading) return <div className="page-loading">Loading...</div>;

  return (
    <div className="calendar-page">
      <div className="calendar-header">
        <button onClick={handlePrevMonth}><ChevronLeft size={24} /></button>
        <h2>{format(currentDate, 'MMMM yyyy')}</h2>
        <button onClick={handleNextMonth}><ChevronRight size={24} /></button>
      </div>
      
      <div className="calendar-grid">
        <div className="calendar-weekdays">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
            <div key={day} className="weekday">{day}</div>
          ))}
        </div>
        
        <div className="calendar-days">
          {blanks.map((_, i) => <div key={`blank-${i}`} className="day-blank"></div>)}
          {days.map(day => {
            const dayDates = datesByDay[day] || [];
            return (
              <div key={day} className="calendar-day">
                <span className="day-number">{day}</span>
                <div className="day-dates">
                  {dayDates.map((d: any) => (
                    <div key={d.id} className="date-badge">
                      <Avatar person={{ photo: d.photo, name: d.personName }} size="sm" />
                      <span>{d.personName}</span>
                      <span className="date-type">{d.label || d.type}</span>
                      {d.age && <span className="date-age">{d.isMilestone ? '🎉' : ''} {d.age}</span>}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
