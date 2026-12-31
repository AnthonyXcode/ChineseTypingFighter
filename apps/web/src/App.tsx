import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router';
import './App.css';
import { ScreenHeader } from './ui/components/Common';
import { intParam, paths } from './ui/nav';
import { useApp } from './ui/store';
import { Home } from './ui/screens/Home';
import { Settings } from './ui/screens/Settings';
import { Learn } from './ui/screens/Learn';
import { Test } from './ui/screens/Test';
import { Arena, StageSelect } from './ui/screens/Challenge';
import { Leaderboard } from './ui/screens/Leaderboard';
import { Charts } from './ui/screens/Charts';
import { ParagraphDrill } from './ui/screens/Paragraph';

export default function App() {
  const theme = useApp((s) => s.settings.theme);
  const init = useApp((s) => s.init);
  const section = useLocation().pathname.split('/')[1];

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return (
    <div className="app" key={section}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/charts" element={<Navigate to={paths.charts('pinyin')} replace />} />
        <Route path="/charts/:system" element={<ChartsRoute />} />
        <Route path="/charts/:system/drill" element={<DrillRoute />} />
        <Route path="/learn/:chapter?/:lesson?" element={<LearnRoute />} />
        <Route path="/review" element={<NeedsData title="複習"><Learn review /></NeedsData>} />
        <Route path="/test/:view?" element={<NeedsData title="測試模式"><Test /></NeedsData>} />
        <Route path="/challenge" element={<NeedsData title="挑戰模式"><StageSelect /></NeedsData>} />
        <Route path="/challenge/:stage" element={<StageRoute />} />
        <Route path="/paragraph/:view?" element={<ParagraphDrill />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

/** Pages opened by URL can render before the word lists have arrived. */
function NeedsData({ title, children }: { title: string; children: ReactNode }) {
  const loading = useApp((s) => s.loading);
  const error = useApp((s) => s.error);
  const init = useApp((s) => s.init);
  if (!loading && !error) return children;
  return (
    <main className="screen">
      <ScreenHeader title={title} />
      {error ? (
        <div className="error-box" role="alert">
          資料載入失敗：{error}{' '}
          <button type="button" className="btn" onClick={() => void init()}>
            重試
          </button>
        </div>
      ) : (
        <p className="center muted" role="status">載入字詞中…</p>
      )}
    </main>
  );
}

function ChartsRoute() {
  const { system } = useParams();
  if (system !== 'pinyin' && system !== 'jyutping') return <Navigate to={paths.charts('pinyin')} replace />;
  return <Charts tab={system} />;
}

function DrillRoute() {
  const { system } = useParams();
  if (system !== 'pinyin' && system !== 'jyutping') return <Navigate to={paths.charts('pinyin')} replace />;
  return (
    <NeedsData title="重點練習">
      <Learn focusDrill={system} />
    </NeedsData>
  );
}

function LearnRoute() {
  const params = useParams();
  const chapter = intParam(params.chapter, 13);
  const lesson = intParam(params.lesson, 200);
  if (params.chapter && chapter === null) return <Navigate to={paths.learn} replace />;
  if (params.lesson && lesson === null) return <Navigate to={paths.chapter(chapter!)} replace />;
  return (
    <NeedsData title="學習模式">
      <Learn
        key={`${chapter}-${lesson}`}
        chapter={chapter ?? undefined}
        lesson={lesson === null ? undefined : lesson - 1}
      />
    </NeedsData>
  );
}

function StageRoute() {
  const { stage: raw } = useParams();
  const unlocked = useApp((s) => s.progress.unlockedStage);
  const stage = raw === 'endless' ? raw : intParam(raw, 13);
  if (stage === null || (typeof stage === 'number' && stage > unlocked)) return <Navigate to={paths.challenge} replace />;
  return (
    <NeedsData title="挑戰模式">
      <Arena key={stage} stage={stage} />
    </NeedsData>
  );
}
