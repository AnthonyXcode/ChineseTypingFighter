import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, AppState, TextInput, View } from 'react-native';
import {
  ENEMY_NAME, HEARTS, LEVEL_MULTIPLIER,
  addLeaderboard, addRecent, buildQuestions, chapterName, checkAnswer, getHint, loadRecent, scoreAnswer,
  type CheckResult, type HintLevel, type LeaderboardEntry, type Level, type Question,
} from '@ctf/engine';
import { buzz, play } from '../../audio';
import { CHAPTER_COUNT, chapterTitle } from '../../content';
import { useApp } from '../../store';
import { useTheme } from '../../theme';
import { Backdrop, Fighter, type FighterAnim, type FighterKind } from '../../ui/Fighter';
import { AnswerBox, RomanKeyboard } from '../../ui/Keyboard';
import { Btn, Dialog, PauseModal, Roman, Screen, SpeakBtn, Stats, SysTag, T } from '../../ui/kit';
import { Hanzi } from '../../ui/quiz';

// Rules and timing match apps/web/src/ui/screens/Challenge.tsx.
type Stage = number | 'endless';
type EnemyKind = Exclude<FighterKind, 'hero'>;
const GRUNTS: EnemyKind[] = ['bandit', 'saber', 'sword', 'shadow'];
const GRUNTS_PER_BOSS = 5;
const BASE_MS: Record<Level, number> = { 1: 12000, 2: 8000, 3: 5000 };
const SPECIALS: Record<number, string> = { 5: '疾風一字斬', 10: '潑墨千重浪', 20: '奔雷破空' };

interface Game {
  hearts: number;
  score: number;
  combo: number;
  maxCombo: number;
  kills: number;
  gruntsDown: number;
  answered: number;
  correct: number;
  enemy: { kind: EnemyKind; hp: number; maxHp: number; boss: boolean };
  q: Question;
  qStart: number;
  limit: number;
  pauseAt: number | null;
  hintLevel: HintLevel;
  ttsUsed: boolean;
  pool: Question[];
  bossPool: Question[];
  locked: boolean;
  playerAnim: FighterAnim;
  enemyAnim: FighterAnim;
  animKey: number;
  floater: { id: number; text: string; bad: boolean } | null;
  special: string | null;
  missed: { q: Question; r: CheckResult | null } | null;
  status: 'fight' | 'clear' | 'over';
}

export default function StageScreen() {
  const raw = useLocalSearchParams<{ stage: string }>().stage;
  const [run, setRun] = useState(0);
  const stage: Stage = raw === 'endless' ? 'endless' : Math.min(CHAPTER_COUNT, Math.max(1, Number(raw) || 1));
  return <Fight key={`${stage}-${run}`} stage={stage} onRetry={() => setRun(run + 1)} />;
}

function Fight({ stage, onRetry }: { stage: Stage; onRetry: () => void }) {
  const t = useTheme();
  const router = useRouter();
  const { items, settings, progress, setProgress } = useApp();
  const level = settings.level;
  const [, setTick] = useState(0);
  const rerender = useCallback(() => setTick((n) => n + 1), []);
  const [value, setValue] = useState('');
  const [paused, setPaused] = useState(false);
  const [arenaH, setArenaH] = useState(0);
  const bar = useRef(new Animated.Value(1)).current;
  const [warn, setWarn] = useState(false);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  const later = (fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  };
  useEffect(() => {
    const set = timers.current;
    return () => set.forEach(clearTimeout);
  }, []);

  const buildPool = (boss: boolean): Question[] => {
    const opts = {
      mode: 'challenge' as const,
      level: boss ? (3 as Level) : level,
      system: settings.system,
      count: boss ? 12 : 30,
      recentIds: loadRecent(),
    };
    const qs = buildQuestions(items, { ...opts, chapters: stage === 'endless' ? undefined : [stage] });
    return qs.length ? qs : buildQuestions(items, opts);
  };
  const limitFor = (q: Question, boss: boolean, kills: number) => {
    let base = q.timeLimitMs ?? BASE_MS[level];
    if (boss && level < 3) base = Math.max(base, BASE_MS[level] + 1000 * Math.max(0, q.item.syllables.length - 1));
    return base * (stage === 'endless' ? Math.max(0.4, Math.pow(0.95, Math.floor(kills / 5))) : 1);
  };
  const makeEnemy = (index: number, boss: boolean): Game['enemy'] => {
    const hp = Math.round(220 * LEVEL_MULTIPLIER[level]) * (boss ? 3 : 1);
    return { kind: boss ? 'boss' : GRUNTS[(index + (stage === 'endless' ? 0 : stage)) % GRUNTS.length], hp, maxHp: hp, boss };
  };

  const g = useRef<Game | null>(null);
  if (g.current === null) {
    const pool = buildPool(false);
    const q = pool.shift();
    if (q)
      g.current = {
        hearts: HEARTS[level], score: 0, combo: 0, maxCombo: 0, kills: 0, gruntsDown: 0, answered: 0, correct: 0,
        enemy: makeEnemy(0, false), q, qStart: performance.now(), limit: limitFor(q, false, 0), pauseAt: null,
        hintLevel: 0, ttsUsed: false, pool, bossPool: [], locked: false, playerAnim: 'idle', enemyAnim: 'idle',
        animKey: 0, floater: null, special: null, missed: null, status: 'fight',
      };
  }

  const nextQuestion = (G: Game) => {
    const key = G.enemy.boss ? 'bossPool' : 'pool';
    if (!G[key].length) G[key] = buildPool(G.enemy.boss);
    const q = G[key].shift();
    if (!q) return;
    G.q = q;
    G.qStart = G.pauseAt ?? performance.now(); // paused during an animation: the clock starts on resume
    G.limit = limitFor(q, G.enemy.boss, G.kills);
    G.hintLevel = 0;
    G.ttsUsed = false;
    G.missed = null;
    setValue('');
  };

  const resolve = (raw: string, timedOut: boolean) => {
    const G = g.current;
    if (!G || G.locked || G.status !== 'fight' || G.pauseAt !== null) return;
    const elapsed = performance.now() - G.qStart;
    addRecent([G.q.item.id]);
    const r = timedOut ? null : checkAnswer(raw, G.q, level);
    const correct = !!r?.correct;
    const hintPenalty = Math.max(G.hintLevel > 0 ? getHint(G.q, G.hintLevel).penalty : 0, G.ttsUsed ? 0.1 : 0);
    const out = scoreAnswer({ level, correct, combo: G.combo, timeLeftRatio: Math.max(0, 1 - elapsed / G.limit), hintPenalty });
    G.answered += 1;
    G.animKey += 1;
    const id = G.animKey;
    later(() => {
      if (G.floater?.id === id) G.floater = null;
      rerender();
    }, 900);

    if (correct) {
      G.correct += 1;
      G.score += out.points;
      G.combo = out.newCombo;
      G.maxCombo = Math.max(G.maxCombo, G.combo);
      const dmg = Math.max(10, out.points);
      G.enemy = { ...G.enemy, hp: Math.max(0, G.enemy.hp - dmg) };
      G.playerAnim = out.special ? 'special' : 'attack';
      G.enemyAnim = 'hurt';
      G.floater = { id, text: `−${dmg}`, bad: false };
      play('hit');
      buzz('ok');
      if (out.special) {
        G.special = SPECIALS[G.combo] ?? '絕招';
        play('combo');
        buzz('heavy');
        later(() => {
          G.special = null;
          rerender();
        }, 1400);
      }
      if (G.enemy.hp <= 0) {
        G.locked = true;
        G.enemyAnim = 'dead';
        G.kills += 1;
        const wasBoss = G.enemy.boss;
        if (!wasBoss) G.gruntsDown += 1;
        later(() => {
          if (wasBoss && stage !== 'endless') {
            G.status = 'clear';
            G.playerAnim = 'win';
            play('victory');
            const unlock = Math.min(CHAPTER_COUNT + 1, Math.max(progress.unlockedStage, stage + 1));
            if (unlock !== progress.unlockedStage) setProgress({ ...progress, unlockedStage: unlock });
            rerender();
            return;
          }
          G.enemy = makeEnemy(G.kills, !wasBoss && G.gruntsDown % GRUNTS_PER_BOSS === 0);
          G.enemyAnim = 'idle';
          G.playerAnim = 'idle';
          G.locked = false;
          nextQuestion(G);
          rerender();
        }, 850);
      } else {
        nextQuestion(G);
      }
    } else {
      G.combo = 0;
      G.hearts -= 1;
      G.enemyAnim = 'attack';
      G.playerAnim = 'hurt';
      G.locked = true;
      G.missed = { q: G.q, r };
      G.pool.push(G.q); // practise it again later
      G.floater = { id, text: timedOut ? '超時！' : '失手！', bad: true };
      play('hurt');
      buzz('bad');
      if (G.hearts <= 0) {
        later(() => {
          G.playerAnim = 'dead';
          rerender();
        }, 450);
        later(() => {
          G.status = 'over';
          play('defeat');
          rerender();
        }, 1700);
      } else {
        later(() => {
          G.locked = false;
          G.playerAnim = 'idle';
          G.enemyAnim = 'idle';
          nextQuestion(G);
          rerender();
        }, settings.hintsEnabled ? 1900 : 1400);
      }
    }
    rerender();
  };
  const resolveRef = useRef(resolve);
  useEffect(() => {
    resolveRef.current = resolve;
  });

  // countdown
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const G = g.current;
      if (G && G.status === 'fight' && !G.locked && G.pauseAt === null) {
        const ratio = 1 - (performance.now() - G.qStart) / G.limit;
        bar.setValue(Math.max(0, ratio));
        setWarn(ratio < 0.3);
        if (ratio <= 0) resolveRef.current('', true);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [bar]);

  const pause = useCallback(() => {
    const G = g.current;
    if (!G || G.status !== 'fight' || G.pauseAt !== null) return;
    G.pauseAt = performance.now();
    setPaused(true);
  }, []);
  const resume = () => {
    const G = g.current;
    if (G && G.pauseAt !== null) {
      G.qStart += performance.now() - G.pauseAt;
      G.pauseAt = null;
    }
    setPaused(false);
  };
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') pause();
    });
    return () => sub.remove();
  }, [pause]);

  const G = g.current;
  if (!G)
    return (
      <Screen title="挑戰模式">
        <T center>沒有可用的字詞。</T>
      </Screen>
    );

  const hintsOn = settings.hintsEnabled;
  const enemyName = G.enemy.boss ? '頭目' : ENEMY_NAME[G.enemy.kind];
  const count = stage === 'endless' ? ` #${G.kills + 1}` : G.enemy.boss ? '' : ` ${G.gruntsDown + 1}/${GRUNTS_PER_BOSS}`;
  // small phones (iPhone SE): shrink the question so the timer bar stays above the fighters
  const compact = arenaH > 0 && arenaH < 240;
  const fighterH = compact ? 76 : Math.max(80, Math.min(170, arenaH * 0.5));
  const hint = G.hintLevel > 0 ? getHint(G.q, G.hintLevel) : null;

  return (
    <Screen
      title={stage === 'endless' ? '無盡模式' : chapterTitle(stage)}
      scroll={false}
      onBack={pause}
      footer={
        <RomanKeyboard
          system={G.q.system}
          value={value}
          onChange={setValue}
          onSubmit={(v) => resolve(v, false)}
          locked={G.locked || paused || G.status !== 'fight'}
          submitLabel={G.locked ? '出招中…' : '出招'}
          onHint={
            hintsOn
              ? () => {
                  if (!G.locked && G.hintLevel < 3) G.hintLevel = (G.hintLevel + 1) as HintLevel;
                  rerender();
                }
              : undefined
          }
          hintDisabled={G.locked || G.hintLevel >= 3}
        />
      }
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 10 }}>
        <View style={{ flex: 1 }}>
          <T size={12} muted>俠客</T>
          <T size={18} color={t.seal} accessibilityLabel={`生命 ${G.hearts} / ${HEARTS[level]}`} style={{ lineHeight: 24 }}>
            {'♥'.repeat(G.hearts)}
            {'♡'.repeat(HEARTS[level] - G.hearts)}
          </T>
        </View>
        <View style={{ alignItems: 'center' }}>
          <T black size={24} style={{ lineHeight: 30 }}>{G.score.toLocaleString()}</T>
          <T black size={13} color={G.combo >= 5 ? t.seal : t.inkMute}>{G.combo > 1 ? `${G.combo} 連擊` : ' '}</T>
        </View>
        <View style={{ flex: 1, alignItems: 'flex-end', gap: 4 }}>
          <T size={12} muted>{enemyName}{count}</T>
          <View accessible accessibilityLabel={`${enemyName}血量 ${G.enemy.hp} / ${G.enemy.maxHp}`} style={{ height: 10, width: '100%', borderRadius: 5, backgroundColor: t.wash, overflow: 'hidden', alignItems: 'flex-end' }}>
            <View style={{ height: 10, width: `${(G.enemy.hp / G.enemy.maxHp) * 100}%`, backgroundColor: t.seal }} />
          </View>
        </View>
      </View>

      <View
        onLayout={(e) => setArenaH(e.nativeEvent.layout.height)}
        style={{ flex: 1, margin: 12, marginTop: 6, borderRadius: 14, borderWidth: 1, borderColor: G.enemy.boss ? t.seal : t.line, backgroundColor: t.paper2, overflow: 'hidden' }}
      >
        <Backdrop />
        <View style={{ alignItems: 'center', paddingTop: compact ? 4 : 10, paddingHorizontal: 14, gap: compact ? 0 : 4 }}>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <SysTag system={G.q.system} />
            {hintsOn && !G.missed && (
              <SpeakBtn
                text={G.q.item.textTrad || G.q.item.text}
                system={G.q.system}
                note="−10%"
                onSpeak={() => {
                  G.ttsUsed = true;
                }}
              />
            )}
          </View>
          <Hanzi testID={G.locked ? 'prompt-locked' : `prompt-${G.q.system}`} item={G.q.item} script={settings.script} tone={hintsOn ? G.q.system : null} size={G.q.item.syllables.length === 1 ? (compact ? 56 : 78) : G.q.item.syllables.length <= 4 ? (compact ? 44 : 52) : compact ? 30 : 36} />
          <View style={{ height: 7, width: '82%', borderRadius: 4, backgroundColor: t.wash, overflow: 'hidden' }}>
            <Animated.View style={{ height: 7, backgroundColor: warn ? t.seal : t.ink, transform: [{ scaleX: bar }], transformOrigin: 'left' }} />
          </View>
          <View style={{ minHeight: 30, justifyContent: 'center' }}>
            {G.missed ? (
              <T size={17}>正解 <Roman text={G.missed.q.answer} system={G.missed.q.system} size={20} /></T>
            ) : hint ? (
              G.hintLevel === 3 ? <Roman text={G.q.answer} system={G.q.system} size={19} /> : <T mono size={18}>{hint.text}</T>
            ) : null}
          </View>
        </View>
        <View style={{ position: 'absolute', left: 12, right: 12, bottom: 6, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }} pointerEvents="none">
          <Fighter kind="hero" side="left" anim={G.playerAnim} animKey={G.animKey} height={fighterH} />
          <Fighter kind={G.enemy.kind} side="right" anim={G.enemyAnim} animKey={G.animKey} height={fighterH} />
        </View>
        {G.floater && (
          <View key={G.floater.id} pointerEvents="none" style={{ position: 'absolute', bottom: fighterH + 4, [G.floater.bad ? 'left' : 'right']: 34 }}>
            <T black size={26} color={t.seal}>{G.floater.text}</T>
          </View>
        )}
        {G.special && (
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: fighterH * 0.45, alignItems: 'center' }}>
            <View style={{ backgroundColor: t.seal, paddingHorizontal: 22, paddingVertical: 6, borderRadius: 8, transform: [{ rotate: '-4deg' }] }}>
              <T black size={27} color={t.sealInk}>{G.special}</T>
            </View>
          </View>
        )}
      </View>
      <View style={{ paddingHorizontal: 12, paddingBottom: 8 }}>
        <AnswerBox value={value} system={G.q.system} status={G.missed ? 'bad' : null} />
      </View>

      <PauseModal
        visible={paused && G.status === 'fight'}
        onResume={resume}
        onQuit={() => {
          setPaused(false);
          router.back();
        }}
      />
      {G.status !== 'fight' && (
        <EndDialog
          game={G}
          stage={stage}
          onRetry={onRetry}
          onExit={() => router.back()}
          onNext={G.status === 'clear' && typeof stage === 'number' && stage < CHAPTER_COUNT ? () => router.replace(`/challenge/${stage + 1}`) : undefined}
        />
      )}
    </Screen>
  );
}

const NAME_KEY = 'ctf:lastName';

function EndDialog({ game, stage, onRetry, onExit, onNext }: { game: Game; stage: Stage; onRetry: () => void; onExit: () => void; onNext?: () => void }) {
  const t = useTheme();
  const settings = useApp((s) => s.settings);
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? '');
  const [board, setBoard] = useState<LeaderboardEntry[] | null>(null);
  const [savedAt, setSavedAt] = useState(0);
  const cleared = game.status === 'clear';

  function save(text: string) {
    const n = text.trim().slice(0, 12) || '無名俠客';
    localStorage.setItem(NAME_KEY, n);
    const date = Date.now();
    setSavedAt(date);
    setBoard(addLeaderboard({ name: n, score: game.score, level: settings.level, system: settings.system, stage, date }));
  }

  return (
    <Dialog visible>
      <T black size={32} center color={cleared ? t.seal : t.ink} accessibilityRole="header">{cleared ? '過關！' : stage === 'endless' ? '力竭' : '敗陣'}</T>
      {cleared && typeof stage === 'number' && <T center>{stage < CHAPTER_COUNT ? `已解鎖${chapterName(stage + 1)}・${chapterTitle(stage + 1)}` : '十三關全破，真正的打字俠！'}</T>}
      <Stats rows={[['得分', game.score.toLocaleString()], ['最高連擊', String(game.maxCombo)], ['擊敗', String(game.kills)], ['命中率', `${game.answered ? Math.round((game.correct / game.answered) * 100) : 0}%`]]} />
      {game.score > 0 && !board && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput
            accessibilityLabel="俠名"
            value={name}
            onChangeText={setName}
            maxLength={12}
            placeholder="俠名"
            placeholderTextColor={t.inkMute}
            returnKeyType="done"
            autoCorrect={false}
            onSubmitEditing={(e) => save(e.nativeEvent.text)} // `name` can lag behind fast typing
            style={{ flex: 1, minHeight: 48, borderWidth: 1, borderColor: t.line, borderRadius: 10, paddingHorizontal: 12, fontSize: 17, color: t.ink, backgroundColor: t.paper }}
          />
          <Btn label="留名" onPress={() => save(name)} />
        </View>
      )}
      {board && (
        <View>
          {board.slice(0, 5).map((e, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 10, paddingVertical: 3 }}>
              <T size={15} muted>{i + 1}</T>
              <T size={15} style={{ flex: 1 }} black={e.date === savedAt} numberOfLines={1}>{e.name}</T>
              <T size={15} black={e.date === savedAt}>{e.score.toLocaleString()}</T>
            </View>
          ))}
        </View>
      )}
      {onNext && <Btn kind="primary" label="下一關 →" onPress={onNext} />}
      <Btn kind={onNext ? 'plain' : 'primary'} label="再戰" onPress={onRetry} />
      <Btn label="選關" onPress={onExit} />
    </Dialog>
  );
}
