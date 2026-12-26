import { theme, themed } from '../components/theme';

/** The look the steps of "New from game" share. */
export const stepStyles = themed(() => ({
  panel: { width: '100%', maxWidth: 560, gap: 10 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  hint: { color: theme.muted, fontSize: 14 },
  big: { color: theme.text, fontSize: 16, fontWeight: '700' },
  warn: { color: theme.warn, fontSize: 14 },
  sideName: { width: 64 },
  input: { backgroundColor: theme.card, color: theme.text, borderRadius: 8, padding: 12, fontSize: 15 },
}));
