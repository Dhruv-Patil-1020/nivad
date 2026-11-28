import { useReducer } from 'react';
import { ArrowLeft } from 'lucide-react';
import { mr } from './domain/strings.mr';
import { AppShell } from './ui/components/AppShell';
import { BigButton } from './ui/components/BigButton';
import { EmptyState } from './ui/components/EmptyState';
import { Home } from './ui/screens/Home';
import { initialView, navigationReducer, viewTitle, type View } from './ui/navigation';

export function App() {
  const [view, dispatch] = useReducer(navigationReducer, initialView);
  const go = (next: View) => {
    dispatch({ type: 'go', view: next });
  };

  if (view === 'home') {
    return <Home onNavigate={go} />;
  }

  return (
    <AppShell personName={mr['person.default']} announcement={viewTitle[view]}>
      <div className="py-8">
        <EmptyState
          title={viewTitle[view]}
          action={
            <BigButton variant="secondary" size="caregiver" icon={ArrowLeft} onPress={() => go('home')}>
              {mr['nav.back']}
            </BigButton>
          }
        />
      </div>
    </AppShell>
  );
}
