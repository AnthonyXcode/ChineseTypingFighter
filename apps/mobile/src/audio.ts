import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import type { RomanSystem } from '@ctf/engine';
import { useApp } from './store';

const SOURCES = {
  correct: require('../assets/sfx/correct.wav'),
  wrong: require('../assets/sfx/wrong.wav'),
  hit: require('../assets/sfx/hit.wav'),
  hurt: require('../assets/sfx/hurt.wav'),
  combo: require('../assets/sfx/combo.wav'),
  click: require('../assets/sfx/click.wav'),
  victory: require('../assets/sfx/victory.wav'),
  defeat: require('../assets/sfx/defeat.wav'),
};
type Sfx = keyof typeof SOURCES;

const players: Partial<Record<Sfx, AudioPlayer>> = {};

/** Effects mix with the learner's own music and follow the silent switch; a tapped 🔊 always sounds. */
function audioMode(playsInSilentMode: boolean): Promise<void> {
  return setAudioModeAsync({ playsInSilentMode, interruptionMode: 'mixWithOthers' }).catch(() => undefined);
}
void audioMode(false);

export function play(name: Sfx): void {
  if (!useApp.getState().settings.soundOn) return;
  try {
    const p = (players[name] ??= createAudioPlayer(SOURCES[name]));
    void p.seekTo(0);
    p.play();
  } catch {
    /* sound is optional */
  }
}

export function buzz(kind: 'key' | 'ok' | 'bad' | 'heavy'): void {
  const run =
    kind === 'key'
      ? Haptics.selectionAsync()
      : kind === 'heavy'
        ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)
        : Haptics.notificationAsync(kind === 'ok' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
  run.catch(() => undefined);
}

/** Read a word aloud: Mandarin for pinyin, Cantonese for jyutping. Both voices ship with iOS. */
export function speak(text: string, system: RomanSystem): void {
  const done = () => void audioMode(false);
  void Speech.stop();
  void audioMode(true).then(() =>
    Speech.speak(text, { language: system === 'pinyin' ? 'zh-CN' : 'zh-HK', rate: 0.8, onDone: done, onError: done }),
  );
}
