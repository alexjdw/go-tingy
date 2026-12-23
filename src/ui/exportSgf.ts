import { Platform, Share } from 'react-native';
import type { Problem } from '../data/samples';
import { exportFileName, exportManyText, exportText } from '../core/sgf/exportFile';

/**
 * Save a puzzle as an .sgf file: on the web (and in the desktop app) the browser downloads it; on a phone the system
 * share sheet opens with the SGF text, which can be saved to Files or sent to another app.
 * Returns a short message for the player. `joseki` holds the ids of the puzzles in joseki mode: their files say so (see
 * `core/sgf/studyMode.ts`).
 */
export async function exportPuzzle(p: Problem, joseki: readonly string[] = []): Promise<string> {
  return saveFile(exportFileName(p.title), exportText(p, joseki.includes(p.id)));
}

/** Save several puzzles as one collection file. */
export async function exportPuzzles(ps: Problem[], title: string, joseki: readonly string[] = []): Promise<string> {
  return saveFile(exportFileName(title), exportManyText(ps, joseki));
}

async function saveFile(name: string, text: string): Promise<string> {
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
