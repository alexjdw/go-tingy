import { Component, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { describeError } from '../../domain/report/report';
import { Text } from './AppText';
import { ErrorReport } from './ErrorReport';
import { Btn, theme, themed } from './theme';

interface Props {
  children: ReactNode;
  /** a new key (the screen changed) clears the error */
  resetKey: string;
  /** go back to the start, for a player who cannot get out of the error any other way */
  onHome: () => void;
}

/**
 * A screen that throws while it is drawn would blank the whole app. This shows what went wrong instead, with the
 * report (`ErrorReport`), and a way to try again or go home.
 */
export class ErrorBoundary extends Component<Props, { error: unknown; at: string }> {
  state = { error: null as unknown, at: '' };

  static getDerivedStateFromError(error: unknown) {
    return { error: error ?? new Error('Unknown error') };
  }

  static getDerivedStateFromProps(props: Props, state: { error: unknown; at: string }) {
    // moving to another screen clears the error
    return state.at !== props.resetKey ? { error: null, at: props.resetKey } : null;
  }

  render() {
    if (this.state.error === null) return this.props.children;
    const { message } = describeError(this.state.error);
    return (
      <ScrollView contentContainerStyle={styles.wrap}>
        <Text style={styles.title}>Something went wrong</Text>
        <Text style={styles.text}>{message}</Text>
        <ErrorReport where="screen" error={this.state.error} />
        <View style={styles.row}>
          <Btn label="Try again" onPress={() => this.setState({ error: null })} />
          <Btn label="Go home" kind="ghost" onPress={this.props.onHome} />
        </View>
      </ScrollView>
    );
  }
}

const styles = themed(() => ({
  wrap: { padding: 16, gap: 12, alignItems: 'center' },
  title: { color: theme.text, fontSize: 20, fontWeight: '700' },
  text: { color: theme.text, fontSize: 15, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 8 },
}));
