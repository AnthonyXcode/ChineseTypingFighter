import { View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { LEVEL_NAME, SYSTEM_NAME, fmtDate, fmtSec, type TestRecord } from '@ctf/engine';
import { useTheme } from '../theme';
import { Panel, SectionTitle, T, Table } from './kit';

export function TestHistory({ tests }: { tests: TestRecord[] }) {
  if (!tests.length) return null;
  return (
    <Panel>
      <SectionTitle>歷史成績</SectionTitle>
      <AccuracyChart tests={tests} />
      <Table
        head={['日期', '等級', '正確', '強度', '平均']}
        flex={[2.2, 1, 1.4, 2.4, 1.6]}
        rows={tests.slice(-8).reverse().map((r) => [fmtDate(r.date).slice(5), r.grade, `${r.correct}/${r.total}`, `${LEVEL_NAME[r.level]}・${SYSTEM_NAME[r.system]}`, fmtSec(r.avgMs)])}
      />
    </Panel>
  );
}

function AccuracyChart({ tests }: { tests: TestRecord[] }) {
  const t = useTheme();
  if (tests.length < 2) return <T center muted size={13}>完成兩次測試後會顯示進步曲線。</T>;
  const W = 320, H = 120, P = 26;
  const x = (i: number) => P + (i / (tests.length - 1)) * (W - P - 8);
  const y = (r: number) => 8 + (1 - r) * (H - 20);
  const acc = tests.map((r) => (r.total ? r.correct / r.total : 0));
  return (
    <View accessible accessibilityLabel={`最近 ${tests.length} 次測試正確率，最近一次 ${Math.round(acc[acc.length - 1] * 100)}%`}>
      <Svg viewBox={`0 0 ${W} ${H}`} width="100%" height={130}>
        {[0, 0.5, 1].map((v) => (
          <Line key={v} x1={P} x2={W - 8} y1={y(v)} y2={y(v)} stroke={t.line} />
        ))}
        {[0, 0.5, 1].map((v) => (
          <SvgText key={v} x={P - 5} y={y(v) + 3} fontSize={9} fill={t.inkMute} textAnchor="end">{v * 100}</SvgText>
        ))}
        <Polyline points={acc.map((a, i) => `${x(i)},${y(a)}`).join(' ')} fill="none" stroke={t.seal} strokeWidth={2} />
        {acc.map((a, i) => (
          <Circle key={i} cx={x(i)} cy={y(a)} r={i === acc.length - 1 ? 3.5 : 2} fill={t.seal} />
        ))}
      </Svg>
      <T center muted size={12}>最近 {tests.length} 次正確率（%）</T>
    </View>
  );
}
