import { createContext, useContext } from 'react';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { type ReportInput } from '../domain/report/report';

/**
 * Whether the app offers to report an error (Settings > Error reports): the cleaned text and a button that opens a
 * GitHub issue with it. On unless turned off. Off shows only the plain message.
 */
export const ReportContext = createContext(true);
export const useReporting = () => useContext(ReportContext);

/** The repository the issues go to: the one the app was built from, or the project's own. */
export const REPORT_REPO = process.env.EXPO_PUBLIC_UPDATE_REPO || 'alexjdw/go-tingy';

/** What every report says about the app. */
export const appInfo = (): Pick<ReportInput, 'version' | 'platform'> => ({
  version: Constants.expoConfig?.version ?? 'unknown',
  platform: Platform.OS,
});
