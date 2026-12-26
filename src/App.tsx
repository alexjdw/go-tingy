import { Fragment, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { SAMPLES } from './data/samples';
import { inCategory } from './domain/progress/learning';
import { DEFAULT_SETTINGS } from './domain/settings/types';
import { learningSlice } from './domain/sync/slices';
import { applyTheme, theme, themed } from './ui/components/theme';
import { LookContext } from './ui/components/look';
import { FunContext } from './ui/fun';
import { ErrorBanner } from './ui/components/ErrorBanner';
import { ErrorBoundary } from './ui/components/ErrorBoundary';
import { installErrorHandlers } from './ui/caughtErrors';
import { ReportContext } from './ui/reporting';
import { SharedDefs } from './ui/components/BoardDefs';
import { type ThemeId, themeFor } from './ui/palettes';
import { surfaceFor } from './core/go/look';
import { fitsFormat } from './core/quiz/quiz';
import { FONT_FILES } from './ui/fonts';
import { getBridge } from './analysis/bridge';
import type { AppCtx } from './ui/screens/context';
import { renderScreen } from './ui/screens/registry';
import { type Data, useAppActions } from './ui/useAppActions';
import { useAppStore } from './ui/useAppStore';
import { useNavigation } from './ui/useNavigation';
import { useOgsUi } from './ui/useOgsUi';
import { useSync } from './ui/useSync';

/** The desktop app (it has the KataGo bridge): splitting a puzzle is offered there. */
const DESKTOP = getBridge() !== null;

// an error nothing else catches is shown (and can be reported) instead of closing the app
installErrorHandlers();

/**
 * The app: it loads the player's data (`useAppStore`), keeps the navigation (`useNavigation`), and hands every screen
 * what it needs through one context (`AppCtx`, see `src/ui/screens/context.ts`). What each screen draws is in
 * `src/ui/screens/registry.tsx`.
 */
function AppBody() {
  // the app's font; the screen stays blank for the moment it takes to load (if it fails, the system font is used)
  const [fontsLoaded, fontError] = useFonts(FONT_FILES);
  const app = useAppStore();
  const { ready } = app;
  const data = app.values as unknown as Data;
  const { library: custom, progress, settings, learning, joseki, collections, categories, collectionLinks } = data;

  // what screens get to see; `custom` keeps everything, so that hiding an entry never deletes it
  const everything = useMemo(
    () => [...(settings.hideSamples ? [] : SAMPLES), ...custom.filter(fitsFormat)],
    [custom, settings.hideSamples],
  );
  /** the puzzles marked as broken: in no mode, only in Settings > Review broken */
  const broken = everything.filter((p) => p.broken);
  const problems = broken.length ? everything.filter((p) => !p.broken) : everything;

  const { screen, go, back, swap } = useNavigation({
    ready,
    problems: everything,
    onLeaveSkillbuilder: () => app.backup(learningSlice),
  });
  const { actions, lesson, setOgsId, setOgsBatch, markMine, addImported } = useAppActions({
    app,
    data,
    problems,
    screen,
    go,
    back,
    swap,
  });
  const ogs = useOgsUi({
    library: custom,
    onSent: setOgsId,
    onSentMany: setOgsBatch,
    onImported: addImported,
    onMine: markMine,
  });

  // Keep the player's data in step with their Google Drive (web only; see src/sync and src/ui/useSync.ts).
  const sync = useSync({
    ready,
    busy: screen.name === 'study' || screen.name === 'skillbuilder' || screen.name === 'quiz',
    getContent: app.content,
    apply: app.apply,
    version: app.values,
  });

  // A new theme remounts the screen so that everything is drawn in it. That would lose what is being typed or played,
  // so a theme that arrives meanwhile (from another device) waits until the player is somewhere safe.
  const [shownTheme, setShownTheme] = useState<ThemeId>(DEFAULT_SETTINGS.theme);
  const safeToRepaint = ['home', 'settings', 'browse', 'skillbuilder'].includes(screen.name);
  if (ready && safeToRepaint && settings.theme !== shownTheme) setShownTheme(settings.theme);
  applyTheme(shownTheme);
  const colors = themeFor(shownTheme);
  const look = useMemo(
    () => ({
      surface: surfaceFor(settings.board, themeFor(shownTheme).surface),
      stones: settings.stones === 'flat' ? ('flat' as const) : ('shell' as const),
    }),
    [settings.board, settings.stones, shownTheme],
  );
  // on the web the page around the app takes the theme's background too
  useEffect(() => {
    if (Platform.OS === 'web') document.body.style.backgroundColor = themeFor(shownTheme).colors.bg;
  }, [shownTheme]);

  if (!ready || (!fontsLoaded && !fontError)) return <SafeAreaView style={styles.root} />;

  const ctx: AppCtx = {
    data: {
      problems,
      broken,
      spaced: problems.filter((p) => inCategory(learning, 'spaced', p.id)),
      progress,
      learning,
      settings,
      joseki,
      collections,
      categories,
      collectionLinks,
      desktop: DESKTOP,
      lesson,
    },
    nav: { go, back, swap },
    act: { ...actions, ...ogs.actions },
    sync,
  };

  return (
    <LookContext.Provider value={look}>
      <FunContext.Provider value={settings.fun !== false}>
        <ReportContext.Provider value={settings.reportErrors !== false}>
          <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
            <StatusBar style={colors.light ? 'dark' : 'light'} />
            <SharedDefs />
            <ErrorBoundary resetKey={screen.name} onHome={() => go({ name: 'home' })}>
              <Fragment key={shownTheme}>{renderScreen(screen, ctx)}</Fragment>
            </ErrorBoundary>
            {ogs.overlay}
            <ErrorBanner />
          </SafeAreaView>
        </ReportContext.Provider>
      </FunContext.Provider>
    </LookContext.Provider>
  );
}

/** The app, inside the provider of the system bars' sizes (see `AppBody`'s `SafeAreaView`). */
export default function App() {
  return (
    <SafeAreaProvider>
      <AppBody />
    </SafeAreaProvider>
  );
}

const styles = themed(() => ({
  root: { flex: 1, backgroundColor: theme.bg },
}));
