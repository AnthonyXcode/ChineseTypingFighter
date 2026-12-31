import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { LEVEL_NAME, fmtDate, loadParagraphRecords, type RomanSystem } from '@ctf/engine';
import { useApp } from '../../store';
import { Btn, Panel, Screen, SectionTitle, Seg, T, Table } from '../../ui/kit';

type Pace = 2 | 3 | 5;

export default function ParagraphSetup() {
  const router = useRouter();
  const settings = useApp((s) => s.settings);
  const [system, setSystem] = useState<RomanSystem>(settings.system === 'jyutping' ? 'jyutping' : 'pinyin');
  const [pace, setPace] = useState<Pace>(3);
  const [records, setRecords] = useState(() => loadParagraphRecords());
  useFocusEffect(useCallback(() => setRecords(loadParagraphRecords()), []));
  return (
    <Screen title="段落測試">
      <Panel>
        <T size={15}>隨機抽一段魯迅或朱自清的文章，逐字打讀音。按聲調鍵即確認並跳到下一字；停留越久，提示會逐級浮現（用了提示會扣分）。</T>
        <Seg<RomanSystem> label="系統" value={system} onChange={setSystem} options={[{ value: 'pinyin', label: '拼音' }, { value: 'jyutping', label: '粵拼' }]} />
        {settings.hintsEnabled ? (
          <Seg<Pace> label="提示速度" value={pace} onChange={setPace} options={[{ value: 5, label: '提示慢' }, { value: 3, label: '中' }, { value: 2, label: '快' }]} />
        ) : (
          <T size={13} muted>提示已關（可於設定開啟）</T>
        )}
        <T size={13} muted>強度：{LEVEL_NAME[settings.level]}{settings.level === 1 ? '（聲調打錯仍算對）' : '（必須打中聲調）'}</T>
        <Btn kind="primary" label="開始" onPress={() => router.push({ pathname: '/paragraph/run', params: { system, pace: String(pace) } })} />
      </Panel>
      {records.length > 0 && (
        <Panel>
          <SectionTitle>歷史成績</SectionTitle>
          <Table
            head={['日期', '等級', '正確', '得分', '速度', '系統']}
            flex={[1.6, 1, 1.4, 1.2, 1.8, 1.2]}
            rows={records.slice(-8).reverse().map((r) => [fmtDate(r.date).slice(5), r.grade, `${r.correct}/${r.total}`, `${Math.round(r.score * 100)}%`, `${r.cpm} 字/分`, r.system === 'pinyin' ? '拼音' : '粵拼'])}
          />
        </Panel>
      )}
    </Screen>
  );
}
