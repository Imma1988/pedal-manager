import { fmtTime, fmtGap, energyColor, clamp01 } from '../src/ui/format';
import { C } from '../src/ui/theme';

test('fmtTime usa m:ss abaixo de uma hora e h:mm:ss acima', () => {
  expect(fmtTime(0)).toBe('0:00');
  expect(fmtTime(59.6)).toBe('1:00');
  expect(fmtTime(754)).toBe('12:34');
  expect(fmtTime(21600 + 61)).toBe('6:01:01');
  expect(fmtTime(-5)).toBe('0:00');
});

test('fmtGap escreve Frente ou +m:ss', () => {
  expect(fmtGap(0)).toBe('Frente');
  expect(fmtGap(41)).toBe('+0:41');
});

test('energyColor muda nos limiares 55 e 30', () => {
  expect(energyColor(100)).toBe(C.good);
  expect(energyColor(55)).toBe(C.good);
  expect(energyColor(54)).toBe(C.warn);
  expect(energyColor(30)).toBe(C.warn);
  expect(energyColor(29)).toBe(C.bad);
});

test('clamp01 limita a [0,1]', () => {
  expect([clamp01(-1), clamp01(0.4), clamp01(9)]).toEqual([0, 0.4, 1]);
});
