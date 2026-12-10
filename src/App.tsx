import { useEffect, useReducer, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import { mr } from './domain/strings.mr';
import { ensureSeed } from './storage/items';
import { setSessionTouch } from './storage/sessionMode';
import { AppShell } from './ui/components/AppShell';
import { BigButton } from './ui/components/BigButton';
import { EmptyState } from './ui/components/EmptyState';
import { initialNav, initialNavFromLocation, navigationReducer, viewTitle, type View } from './ui/navigation';
import { Calibration } from './ui/screens/Calibration';
import { Communicate } from './ui/screens/Communicate';
import { MicDebug } from './ui/screens/MicDebug';
import { DirectGuess } from './ui/screens/DirectGuess';
import { HistoryScreen } from './ui/screens/History';
import { Enrollment } from './ui/screens/Enrollment';
import { Home } from './ui/screens/Home';
import { Inventory } from './ui/screens/Inventory';
import { ItemEditor } from './ui/screens/ItemEditor';
import { Lab } from './ui/screens/Lab';
import { SettingsScreen } from './ui/screens/Settings';

function bootNav() {
  if (typeof window === 'undefined') return initialNav;
  return initialNavFromLocation(window.location.hash, window.location.search);
}

function labAddressActive(): boolean {
  return window.location.hash === '#/lab' || new URLSearchParams(window.location.search).get('lab') === '1';
}

export function App() {
  const [nav, dispatch] = useReducer(navigationReducer, initialNav, bootNav);
  const viewRef = useRef(nav.view);
  viewRef.current = nav.view;
  const go = (view: View) => {
    dispatch({ type: 'go', view });
  };

  useEffect(() => {
    void ensureSeed();
  }, []);

  useEffect(() => {
    const onLocation = () => {
      if (labAddressActive()) {
        dispatch({ type: 'go', view: 'lab' });
        return;
      }
      if (viewRef.current === 'lab') dispatch({ type: 'go', view: 'home' });
    };
    window.addEventListener('hashchange', onLocation);
    window.addEventListener('popstate', onLocation);
    return () => {
      window.removeEventListener('hashchange', onLocation);
      window.removeEventListener('popstate', onLocation);
    };
  }, []);

  const micDebug =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('micdebug') === '1';
  if (micDebug) return <MicDebug />;

  if (nav.view === 'home') {
    return (
      <Home
        onNavigate={go}
        onStartCategory={(categoryId) => dispatch({ type: 'start-category', categoryId })}
        onOpenFavorite={(itemId) => dispatch({ type: 'guess', itemId })}
      />
    );
  }

  if (nav.view === 'communicate') {
    return (
      <Communicate
        initialGuessId={nav.guessItemId}
        initialCategoryId={nav.categoryId}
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
    return (
      <SettingsScreen
        onBack={() => go('home')}
        onCalibrate={() => go('calibration')}
        onEnroll={() => go('enrollment')}
      />
    );
  }

  if (nav.view === 'enrollment') {
    return (
      <Enrollment
        onDone={() => go('home')}
        onTapMode={() => {
          setSessionTouch(true);
          go('home');
        }}
      />
    );
  }

  if (nav.view === 'calibration') {
    return <Calibration onDone={() => go('home')} onSkip={() => go('home')} />;
  }

  if (nav.view === 'lab') {
    return <Lab onBack={() => go('home')} />;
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
