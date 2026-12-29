import { type Dispatch, type SetStateAction, useState } from 'react';
import { playExchange } from '../../analysis/exchange';
import type { Color, SgfNode } from '../../core/sgf/parser';

/** KataGo's answer to each new move of the Editor, and what it said and marked. */
export function useExchange(o: {
  analyzer: Parameters<typeof playExchange>[0] | null | undefined;
  setup: Parameters<typeof playExchange>[1];
  root: SgfNode;
  setCursor: Dispatch<SetStateAction<SgfNode>>;
  /** the tree was changed in place: draw it again */
  force: () => void;
}) {
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState('');
  /** the move KataGo marked wrong, while the author can still take that back */
  const [autoMark, setAutoMark] = useState<SgfNode | null>(null);

  const clear = () => {
    setAiNote('');
    setAutoMark(null);
  };

  /** The move just added is answered by KataGo's best reply: a one-exchange branch to look at or keep. */
  const exchange = async (mine: SgfNode, color: Color) => {
    if (!o.analyzer) return;
    setAiBusy(true);
    clear();
    try {
      const result = await playExchange(o.analyzer, o.setup, o.root, mine, color);
      if (!result) return; // deleted while KataGo was thinking
      const { answer, marked, note } = result;
      if (answer) o.setCursor((c) => (c === mine ? answer : c));
      if (marked) setAutoMark(mine);
      setAiNote(note);
      o.force();
    } catch (e) {
      setAiNote(e instanceof Error ? e.message : String(e));
    } finally {
      setAiBusy(false);
    }
  };

  return { exchange, clear, aiBusy, aiNote, setAiNote, autoMark, setAutoMark };
}
