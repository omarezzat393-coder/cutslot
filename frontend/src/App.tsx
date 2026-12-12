import { useState } from 'react';
import { CustomerDashboard } from './components/CustomerDashboard';
import { LoginForm } from './components/LoginForm';
import { NotificationList } from './components/NotificationList';
import { StaffDashboard } from './components/StaffDashboard';
import { useNotifications } from './hooks/useNotifications';
import { Session } from './types';

const SESSION_KEY = 'cutslot.session';

function loadSession(): Session | null {
  try {
    const stored = sessionStorage.getItem(SESSION_KEY);
    return stored ? (JSON.parse(stored) as Session) : null;
  } catch {
    return null;
  }
}

function saveSession(session: Session | null): void {
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Storage can be unavailable (private mode); the app still works until the tab is refreshed.
  }
}

function Dashboard({ session, onLogout }: { session: Session; onLogout: () => void }) {
  // Each new live event increases receivedCount, which makes the dashboards reload their data.
  const { events, receivedCount } = useNotifications(session.token, session.userId);

  return (
    <>
      <header>
        <h1>CutSlot</h1>
        <div>
          <span>
            {session.name} · {session.role.toLowerCase()}
          </span>
          <button className="secondary" onClick={onLogout}>
            Sign out
          </button>
        </div>
      </header>
      <main>
        <section className="welcome-panel">
          <p className="eyebrow">THE ART OF THE PERFECT CUT</p>
          <h2>{session.role === 'CUSTOMER' ? 'Your next great look starts here.' : session.role === 'ADMIN' ? 'The shop, at a glance.' : 'Your chair. Your craft. Your schedule.'}</h2>
          <p className="welcome-copy">{session.role === 'CUSTOMER' ? 'Choose your service, find your time, and leave the details to us.' : 'Welcome to your CutSlot workspace. Keep every appointment running smoothly.'}</p>
        </section>
        <NotificationList events={events} />
        {session.role === 'CUSTOMER' ? (
          <CustomerDashboard token={session.token} refreshKey={receivedCount} />
        ) : (
          <StaffDashboard token={session.token} refreshKey={receivedCount} isAdmin={session.role === 'ADMIN'} />
        )}
      </main>
    </>
  );
}

export function App() {
  const [session, setSession] = useState<Session | null>(loadSession);

  function updateSession(next: Session | null) {
    saveSession(next);
    setSession(next);
  }

  if (!session) {
    return (
      <main className="centered">
        <h1>CutSlot</h1>
        <p className="muted">THE ART OF THE PERFECT CUT</p>
        <p className="login-intro">A considered cut. A sharper you. Book your chair at the barbershop.</p>
        <LoginForm onLogin={updateSession} />
      </main>
    );
  }

  return <Dashboard key={session.userId} session={session} onLogout={() => updateSession(null)} />;
}
