import { useEffect, useReducer } from 'react';
import { ArrowLeft } from 'lucide-react';
import { mr } from './domain/strings.mr';
import { ensureSeed } from './storage/items';
import { AppShell } from './ui/components/AppShell';
import { BigButton } from './ui/components/BigButton';
import { EmptyState } from './ui/components/EmptyState';
import { initialNav, navigationReducer, viewTitle, type View } from './ui/navigation';
import { Communicate } from './ui/screens/Communicate';
import { DirectGuess } from './ui/screens/DirectGuess';
import { HistoryScreen } from './ui/screens/History';
import { Home } from './ui/screens/Home';
import { Inventory } from './ui/screens/Inventory';
import { ItemEditor } from './ui/screens/ItemEditor';
import { SettingsScreen } from './ui/screens/Settings';

export function App() {
  const [nav, dispatch] = useReducer(navigationReducer, initialNav);
  const go = (view: View) => {
    dispatch({ type: 'go', view });
  };

  useEffect(() => {
    void ensureSeed();
  }, []);

  if (nav.view === 'home') {
    return <Home onNavigate={go} />;
  }

  if (nav.view === 'communicate') {
    return (
      <Communicate
        initialGuessId={nav.guessItemId}
        onHome={() => go('home')}
        onAddItem={(categoryId) => dispatch({ type: 'new-item', categoryId, returnTo: 'communicate' })}
      />
    );
  }

  if (nav.view === 'directGuess') {
    return <DirectGuess onBack={() => go('home')} onGuess={(itemId) => dispatch({ type: 'guess', itemId })} />;
  }

  if (nav.view === 'history') {
    return <HistoryScreen onBack={() => go('home')} />;
  }

  if (nav.view === 'inventory') {
    return (
      <Inventory
        onBack={() => go('home')}
        onAdd={() => dispatch({ type: 'new-item' })}
        onEdit={(itemId) => dispatch({ type: 'edit-item', itemId })}
      />
    );
  }

  if (nav.view === 'editor') {
    return (
      <ItemEditor
        itemId={nav.editingId}
        initialCategoryId={nav.editorCategory}
        onCancel={() => go(nav.editorReturn)}
        onSaved={() => go(nav.editorReturn)}
      />
    );
  }

  if (nav.view === 'settings') {
    return <SettingsScreen onBack={() => go('home')} />;
  }

  return (
    <AppShell personName={mr['person.default']} announcement={viewTitle[nav.view]}>
      <div className="py-8">
        <EmptyState
          title={viewTitle[nav.view]}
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
