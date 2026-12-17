import { useAuth } from '@/contexts/AuthContext';
import { Header } from '@/components/Header';
import { SeasonCalendarPanel } from '@/components/calendar/SeasonCalendarPanel';
import { Navigate } from 'react-router-dom';

export default function SeasonCalendar() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container py-4">
        <SeasonCalendarPanel />
      </main>
    </div>
  );
}
