import React, { useState } from 'react';
import { View, Text } from 'react-native';
import Svg, { Path, Circle, Line, Rect, Defs, ClipPath, G, Text as SvgText } from 'react-native-svg';
import { keyMoments } from '../course';
import { C } from './theme';

const H = 96;
const PAD_X = 12;
const PAD_TOP = 16;
const PAD_BOT = 22;
const SEG_COLOR = { subida: C.warn, descida: C.info, pave: C.pave };

// Altitude (m) no início de cada troço: cada km soma km × inclinação% × 10 m.
export function elevationPoints(course) {
  const pts = [{ km: 0, alt: 0 }];
  let km = 0;
  let alt = 0;
  for (const s of course.segments) {
    km += s.km;
    alt += s.km * s.gradient * 10;
    pts.push({ km, alt });
  }
  return pts;
}

// Perfil: a parte já corrida fica iluminada, subidas a laranja, descidas a azul,
// momentos-chave marcados no topo. Um ponto por grupo (posição ≈ km atual − atraso × 0,01 km/s).
export default function Profile({ course, km, groups, myGroupIndex }) {
  const [W, setW] = useState(340);
  const pts = elevationPoints(course);
  const alts = pts.map((p) => p.alt);
  const minA = Math.min(...alts);
  const maxA = Math.max(...alts, minA + 1);
  const x = (k) => PAD_X + (Math.max(0, Math.min(k, course.totalKm)) / course.totalKm) * (W - 2 * PAD_X);
  const y = (a) => H - PAD_BOT - ((a - minA) / (maxA - minA)) * (H - PAD_TOP - PAD_BOT);
  const altAt = (k) => {
    for (let i = 1; i < pts.length; i++) {
      if (k <= pts[i].km) {
        const t = (k - pts[i - 1].km) / (pts[i].km - pts[i - 1].km || 1);
        return pts[i - 1].alt + t * (pts[i].alt - pts[i - 1].alt);
      }
    }
    return pts[pts.length - 1].alt;
  };
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.km).toFixed(1)},${y(p.alt).toFixed(1)}`).join(' ');
  const area = `${line} L${x(course.totalKm).toFixed(1)},${H - PAD_BOT} L${x(0).toFixed(1)},${H - PAD_BOT} Z`;
  const moments = keyMoments(course);
  const hasPave = course.segments.some((s) => s.type === 'pave');
  const segStart = [];
  course.segments.reduce((k, s) => (segStart.push(k), k + s.km), 0);
  // Sectores de pavé/terra numerados pela ordem em que aparecem; só se escreve o número se couber (≥ 14 px do anterior).
  const sectorLabels = [];
  let lastX = -99;
  let n = 0;
  course.segments.forEach((s, i) => {
    if (s.type !== 'pave') return;
    n += 1;
    const cx = (x(segStart[i]) + x(segStart[i] + s.km)) / 2;
    if (cx - lastX >= 14) {
      sectorLabels.push({ n, x: cx });
      lastX = cx;
    }
  });
  const order = groups.map((_, i) => i).sort((a, b) => (a === myGroupIndex) - (b === myGroupIndex)); // o teu grupo desenha-se por cima

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width || 340)} accessibilityRole="image" accessibilityLabel={`Perfil da prova, quilómetro ${Math.round(km)} de ${course.totalKm}`}>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Defs>
          <ClipPath id="clipDone"><Rect x="0" y="0" width={x(km)} height={H} /></ClipPath>
        </Defs>
        <G clipPath="url(#clipDone)"><Path d={area} fill={C.accent} opacity={0.14} /></G>
        {pts.slice(1).map((p, i) => (
          <Path
            key={i}
            d={`M${x(pts[i].km).toFixed(1)},${y(pts[i].alt).toFixed(1)} L${x(p.km).toFixed(1)},${y(p.alt).toFixed(1)}`}
            stroke={SEG_COLOR[course.segments[i].type] ?? '#6F716D'}
            strokeWidth={course.segments[i].type === 'pave' ? 4 : 2.5}
            strokeLinecap="round"
            fill="none"
          />
        ))}
        {course.segments.map((s, i) => s.type === 'pave' && (
          <Rect key={`p${i}`} x={x(segStart[i])} y={H - PAD_BOT + 4} width={Math.max(2, x(segStart[i] + s.km) - x(segStart[i]))} height={5} fill={C.pave} />
        ))}
        {sectorLabels.map((l) => (
          <SvgText key={`n${l.n}`} x={l.x} y={H - 2} fontSize={10} fill={C.pave} textAnchor="middle">{l.n}</SvgText>
        ))}
        {moments.map((m) => (
          <Path key={m} d={`M${x(m) - 4},3 L${x(m) + 4},3 L${x(m)},10 Z`} fill={km >= m ? C.muted : C.text} />
        ))}
        <Line x1={x(km)} x2={x(km)} y1={PAD_TOP - 4} y2={H - PAD_BOT} stroke={C.accent} strokeWidth={1} strokeDasharray="3,3" opacity={0.7} />
        {order.map((i) => {
          const g = groups[i];
          const gk = Math.max(0, km - g.gapSec * 0.01);
          const cx = x(gk);
          const cy = y(altAt(gk)) - 7;
          const mine = i === myGroupIndex;
          return (
            <G key={i}>
              <Circle cx={cx} cy={cy} r={mine ? 6 : 4} fill={mine ? C.accent : C.text} opacity={mine ? 1 : 0.75} stroke={C.bg} strokeWidth={1.5} />
            </G>
          );
        })}
      </Svg>
      {hasPave ? <Text style={{ color: C.pave, fontSize: 12, marginTop: 2 }}>▬ pavé / terra batida</Text> : null}
    </View>
  );
}
