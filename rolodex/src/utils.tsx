import { useState, useEffect } from 'react';
import { 
  Calendar as CalendarIcon, 
  Users, 
  Target, 
  Clock, 
  History,
  Search,
  Plus,
  Edit2,
  Trash2,
  Phone,
  Mail,
  MessageSquare,
  UserCheck,
  MapPin,
  Briefcase,
  Tag,
  Gift,
  Star,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Upload,
  Filter,
  MoreHorizontal,
  Home,
  Bell,
  Heart,
  Coffee,
  Video,
  CalendarDays
} from 'lucide-react';
import { format, addMonths, subMonths, isToday, isTomorrow, parseISO, differenceInDays, addDays, getDay, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, getMonth, getYear, setMonth, setYear, isLeapYear, isValid } from 'date-fns';

export {
  CalendarIcon, Users, Target, Clock, History, Search, Plus, Edit2, Trash2,
  Phone, Mail, MessageSquare, UserCheck, MapPin, Briefcase, Tag, Gift, Star,
  ChevronLeft, ChevronRight, Check, X, Upload, Filter, MoreHorizontal, Home,
  Bell, Heart, Coffee, Video, CalendarDays
};

export { format, addMonths, subMonths, isToday, isTomorrow, parseISO, differenceInDays, addDays, getDay, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, getMonth, getYear, setMonth, setYear, isLeapYear, isValid };

// Helper to get photo or initials
export function getPersonPhoto(person: any) {
  if (person.photo) {
    try {
      const photoData = JSON.parse(person.photo);
      if (photoData.type === 'initials') {
        return { type: 'initials', initials: photoData.initials, color: photoData.color };
      }
      return { type: 'url', url: person.photo };
    } catch {
      return { type: 'url', url: person.photo };
    }
  }
  const initials = person.name.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase();
  const colors = ['#ecad0a', '#209dd7', '#753991', '#4a7c59', '#c44569', '#574b90'];
  const color = colors[person.name.length % colors.length];
  return { type: 'initials', initials, color };
}

// Avatar component
export function Avatar({ person, size = 'md' }: { person: any; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  const photo = getPersonPhoto(person);
  const sizeClasses = { sm: 'w-8 h-8 text-xs', md: 'w-10 h-10 text-sm', lg: 'w-14 h-14 text-base', xl: 'w-20 h-20 text-lg' };
  
  if (photo.type === 'url') {
    return <img src={photo.url} alt={person.name} className={`${sizeClasses[size]} rounded-full object-cover`} />;
  }
  
  return (
    <div 
      className={`${sizeClasses[size]} rounded-full flex items-center justify-center font-semibold text-white`}
      style={{ backgroundColor: photo.color }}
    >
      {photo.initials}
    </div>
  );
}

// Check-in status calculation
export function getCheckInStatus(person: any) {
  if (!person.check_ins_enabled) return { status: 'disabled', daysUntilDue: null };
  if (person.snooze_until && new Date(person.snooze_until) > new Date()) return { status: 'snoozed', daysUntilDue: null };
  
  const cadenceMap: Record<string, number> = { inner: 1, close: 3, wider: 6, distant: 12 };
  const cadenceMonths = person.cadence_months || cadenceMap[person.circle] || 12;
  const dueDate = addMonths(new Date(person.last_contacted || person.created_at), cadenceMonths);
  const daysUntilDue = differenceInDays(dueDate, new Date());
  
  if (daysUntilDue < 0) return { status: 'overdue', daysUntilDue: Math.abs(daysUntilDue) };
  if (daysUntilDue <= 7) return { status: 'due_soon', daysUntilDue };
  return { status: 'in_touch', daysUntilDue };
}

// Status badge component
export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    overdue: 'bg-red-100 text-red-700 border-red-200',
    due_soon: 'bg-amber-100 text-amber-700 border-amber-200',
    in_touch: 'bg-green-100 text-green-700 border-green-200',
    snoozed: 'bg-gray-100 text-gray-600 border-gray-200',
    disabled: 'bg-gray-100 text-gray-500 border-gray-200'
  };
  
  const labels: Record<string, string> = {
    overdue: 'Overdue',
    due_soon: 'Due Soon',
    in_touch: 'In Touch',
    snoozed: 'Snoozed',
    disabled: 'Paused'
  };
  
  return (
    <span className={`px-2 py-0.5 text-xs rounded-full border ${styles[status] || styles.disabled}`}>
      {labels[status] || status}
    </span>
  );
}

// Circle configuration
export const CIRCLES = {
  inner: { label: 'Inner', cadence: 1, color: '#ecad0a' },
  close: { label: 'Close', cadence: 3, color: '#209dd7' },
  wider: { label: 'Wider', cadence: 6, color: '#753991' },
  distant: { label: 'Distant', cadence: 12, color: '#6b7280' }
};

// Format date for display
export function formatDate(dateStr: string) {
  if (!dateStr) return '';
  const date = parseISO(dateStr);
  if (isToday(date)) return 'Today';
  if (isTomorrow(date)) return 'Tomorrow';
  return format(date, 'MMM d, yyyy');
}

// Get age from birth year
export function getAge(birthYear: number | null): number | null {
  if (!birthYear) return null;
  return new Date().getFullYear() - birthYear;
}

// Check if milestone birthday
export function isMilestoneBirthday(age: number): boolean {
  return age % 10 === 0;
}

// Handle Feb 29 in non-leap years
export function getNextOccurrence(month: number, day: number, _year?: number | null): Date {
  let currentYear = new Date().getFullYear();
  let date = new Date(currentYear, month - 1, day);
  
  // Handle Feb 29 in non-leap years
  if (month === 2 && day === 29 && !isLeapYear(new Date(currentYear, 0, 1))) {
    date = new Date(currentYear, 1, 28); // Use Feb 28
  }
  
  // If already passed this year, use next year
  if (date < new Date() && isSameDay(date, new Date()) === false) {
    currentYear++;
    date = new Date(currentYear, month - 1, day);
    if (month === 2 && day === 29 && !isLeapYear(new Date(currentYear, 0, 1))) {
      date = new Date(currentYear, 1, 28);
    }
  }
  
  return date;
}
