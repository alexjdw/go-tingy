import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { planCascade } from './stoneCascade';

let player: AudioPlayer | null = null;

const ignore = () => {};

/** Soft stone-on-board sound. Failures (e.g. web autoplay policy) are ignored. */
export function playStone() {
  try {
    // (require() is how bundlers import an asset)
    player ??= createAudioPlayer(require('../../assets/stone.wav'));
    player.volume = 0.6;
    // seekTo is async; a rejection can't be caught by this try/catch
    player.seekTo(0).catch(ignore);
    player.play();
  } catch {
    // no audio available: the game works fine silently
  }
}

const POOL_SIZE = 3;
const pool: AudioPlayer[] = [];
let nextPooled = 0;

function pooledPlayer(): AudioPlayer {
  if (pool.length < POOL_SIZE) pool.push(createAudioPlayer(require('../../assets/stone.wav')));
  const p = pool[nextPooled % pool.length]!;
  nextPooled++;
  return p;
}

/**
 * A muffled run of stone sounds for `count` stones dropping `dropIntervalMs` apart: a few quiet, slightly low sounds
 * (see `planCascade`), each on its own pooled player so they never cut each other off. Failures are ignored.
 */
export function playStoneCascade(count: number, dropIntervalMs: number) {
  for (const s of planCascade(count, { dropIntervalMs })) {
    setTimeout(() => {
      try {
        const p = pooledPlayer();
        p.volume = s.volume;
        if (s.rate !== undefined) p.setPlaybackRate(s.rate);
        p.seekTo(0).catch(ignore);
        p.play();
      } catch {
        // no audio available: silent
      }
    }, s.atMs);
  }
}
