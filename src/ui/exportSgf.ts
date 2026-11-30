import { Platform, Share } from 'react-native';
import type { Problem } from '../data/samples';
import { exportFileName, exportText } from '../sgf/exportFile';

/**
 * Save a puzzle as an .sgf file: on the web (and in the desktop app) the browser downloads it; on a phone the system
 * share sheet opens with the SGF text, which can be saved to Files or sent to another app.
 * Returns a short message for the player.
 */
export async function exportPuzzle(p: Problem): Promise<string> {
  const name = exportFileName(p.title);
  const text = exportText(p);
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/x-go-sgf;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return `Saved ${name}`;
  }
  try {
    await Share.share({ title: name, message: text });
    return `Shared ${name}`;
  } catch (e) {
    return e instanceof Error ? e.message : 'Could not export the puzzle';
  }
}
