import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DayPicker, type DayButtonProps } from 'react-day-picker';
import 'react-day-picker/style.css';
import { useCalendar } from '../api';
import Avatar from '../components/Avatar';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import { colorForName, IMPORTANT_DATE_LABELS, initialsOf } from '../../shared/logic';
import { formatAgeText, formatDate } from '../format';
import type { CalendarEntry } from '../api';

interface CellHit {
  personId: string;
  name: string;
  photoUrl: string | null;
  hasPhoto: boolean;
  dateId: string;
  dateType: string;
  label: string | null;
  age: number | null;
  isMilestone: boolean;
}

function isLeap(y: number) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export default function CalendarPage() {
  const { data, isLoading } = useCalendar();
  const navigate = useNavigate();
  const today = new Date();
  const [month, setMonth] = useState<Date>(new Date(today.getFullYear(), today.getMonth(), 1));
  const [dayPopover, setDayPopover] = useState<{ key: string; hits: CellHit[] } | null>(null);

  const byDay = useMemo(() => {
    const map = new Map<string, CellHit[]>();
    if (!data) return map;
    const year = month.getFullYear();
    for (const entry of data) {
      for (const d of entry.dates) {
        let day = d.day;
        let mo = d.month;
        if (d.month === 2 && d.day === 29 && !isLeap(year)) day = 28; // Feb 29 handled sensibly in non-leap years
        const key = year + '-' + String(mo).padStart(2, '0') + '-' + String(day).padStart(2, '0');
        if (mo !== month.getMonth() + 1) continue;
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push({
          personId: entry.person.id,
          name: entry.person.name,
          photoUrl: entry.person.photoUrl,
          hasPhoto: entry.person.hasPhoto,
          dateId: d.id,
          dateType: d.type,
          label: d.label,
          age: d.occurrence.age,
          isMilestone: d.occurrence.isMilestone,
        });
      }
    }
    return map;
  }, [data, month]);

  const monthHits = useMemo(() => {
    const list: { key: string; hits: CellHit[] }[] = [];
    const prefix = month.getFullYear() + '-' + String(month.getMonth() + 1).padStart(2, '0');
    for (const [key, hits] of byDay) {
      if (key.startsWith(prefix)) list.push({ key, hits });
    }
    list.sort((a, b) => a.key.localeCompare(b.key));
    return list;
  }, [byDay, month]);

  function CustomDayButton(props: DayButtonProps) {
    const { day, modifiers, ...buttonProps } = props;
    const date = day.date;
    const key =
      date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
    const hits = modifiers.outside ? undefined : byDay.get(key);
    if (modifiers.outside) {
      return <span className="rdp-day-outside">{date.getDate()}</span>;
    }
    return (
      <button
        {...buttonProps}
        className={(buttonProps.className ?? '') + ' rdp-custom-day'}
        onClick={(e) => {
          if (hits && hits.length > 0) {
            e.preventDefault();
            if (hits.length === 1) {
              navigate('/people/' + hits[0].personId);
            } else {
              setDayPopover({ key, hits });
            }
          }
        }}
      >
        <div className="rdp-custom-cell">
          <span className="rdp-day-number">{date.getDate()}</span>
          {hits && hits.length > 0 && (
            <span className="rdp-avatars">
              {hits.slice(0, 3).map((h) => (
                <span key={h.dateId} className="rdp-avatar-mini" title={h.name}>
                  {h.hasPhoto ? (
                    <img src={h.photoUrl ?? ''} alt={h.name} loading="lazy" />
                  ) : (
                    <span className="rdp-avatar-initials" style={{ backgroundColor: colorForName(h.name) }}>
                      {initialsOf(h.name)}
                    </span>
                  )}
                </span>
              ))}
              {hits.length > 3 && <span className="rdp-more">+{hits.length - 3}</span>}
            </span>
          )}
        </div>
      </button>
    );
  }

  if (isLoading) return <div className="page-loading">Loading calendar…</div>;

  return (
    <div className="page">
      <header className="page-header">
        <h1>Calendar</h1>
        <p className="muted">Birthdays and important dates, month by month. Click a day to open that person.</p>
      </header>

      <div className="calendar-layout">
        <section className="panel calendar-panel">
          <DayPicker
            month={month}
            onMonthChange={setMonth}
            components={{ DayButton: CustomDayButton }}
            onDayClick={() => undefined}
            showOutsideDays
          />
        </section>

        <section className="panel calendar-list-panel">
          <h2 className="panel-title-text">{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2>
          {monthHits.length === 0 ? (
            <EmptyState title="Nothing this month">
              No important dates in {month.toLocaleDateString('en-US', { month: 'long' })}.
            </EmptyState>
          ) : (
            <ul className="calendar-day-list">
              {monthHits.map(({ key, hits }) => (
                <li key={key} className="calendar-day-group">
                  <div className="calendar-day-label">{formatDate(key)}</div>
                  <ul>
                    {hits.map((h) => (
                      <li key={h.dateId}>
                        <Link to={'/people/' + h.personId} className="calendar-hit-row">
                          <Avatar name={h.name} photoUrl={h.photoUrl} size={30} />
                          <span className="calendar-hit-name">{h.name}</span>
                          <span className="muted small">
                            {h.dateType === 'birthday' ? 'Birthday' : h.label ?? IMPORTANT_DATE_LABELS[h.dateType]}
                          </span>
                          {formatAgeText(h.age, h.isMilestone) && (
                            <span className="calendar-hit-age">{formatAgeText(h.age, h.isMilestone)}</span>
                          )}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Modal
        open={!!dayPopover}
        onClose={() => setDayPopover(null)}
        title={dayPopover ? formatDate(dayPopover.key) : ''}
      >
        {dayPopover && (
          <>
            <p className="muted small">
              {dayPopover.hits.length} {dayPopover.hits.length === 1 ? 'person' : 'people'} with a date this day
            </p>
            <ul className="day-popover-list">
              {dayPopover.hits.map((h) => (
                <li key={h.dateId}>
                  <Link
                    to={'/people/' + h.personId}
                    className="calendar-hit-row"
                    onClick={() => setDayPopover(null)}
                  >
                    <Avatar name={h.name} photoUrl={h.photoUrl} size={34} />
                    <span className="calendar-hit-name">{h.name}</span>
                    <span className="muted small">
                      {h.dateType === 'birthday' ? 'Birthday' : h.label ?? IMPORTANT_DATE_LABELS[h.dateType]}
                    </span>
                    {formatAgeText(h.age, h.isMilestone) && (
                      <span className="calendar-hit-age">{formatAgeText(h.age, h.isMilestone)}</span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </Modal>
    </div>
  );
}
