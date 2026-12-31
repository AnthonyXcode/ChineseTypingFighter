import { useRouter } from 'expo-router';
import { useState } from 'react';
import { LEVEL_NAME, SYSTEM_NAME, chapterName, fmtDate, loadLeaderboard } from '@ctf/engine';
import { Btn, Panel, Screen, T, Table } from '../ui/kit';

export default function Leaderboard() {
  const router = useRouter();
  const [entries] = useState(() => loadLeaderboard());
  return (
    <Screen title="排行榜">
      <Panel>
        {entries.length === 0 ? (
          <>
            <T center muted>暫無紀錄。到挑戰模式一展身手吧！</T>
            <Btn kind="primary" label="去挑戰" onPress={() => router.replace('/challenge')} />
          </>
        ) : (
          <Table
            head={['', '俠名', '分數', '關卡', '強度', '日期']}
            flex={[0.6, 2.2, 1.9, 1.8, 2, 2.4]}
            rows={entries.map((e, i) => [String(i + 1), e.name, e.score.toLocaleString(), e.stage === 'endless' ? '無盡' : chapterName(e.stage), `${LEVEL_NAME[e.level]}・${SYSTEM_NAME[e.system]}`, fmtDate(e.date).slice(2)])}
          />
        )}
      </Panel>
      <T center muted size={13}>只記錄本機最高十名</T>
    </Screen>
  );
}
