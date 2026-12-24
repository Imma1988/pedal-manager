import React, { useEffect, useRef, useState } from 'react';
import { Animated, AccessibilityInfo, Pressable, View, Easing } from 'react-native';
import { C } from './theme';
import { clamp01 } from './format';

// Respeita "reduzir movimento" do sistema: sem animação, o estado final aparece logo.
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => alive && setReduced(!!v));
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setReduced);
    return () => {
      alive = false;
      sub?.remove?.();
    };
  }, []);
  return reduced;
}

// Botão com feedback ao toque: encolhe um pouco (só transform, rápido a entrar e a sair).
export function Pressy({ onPress, style, children, accessibilityLabel, selected, disabled }) {
  const scale = useRef(new Animated.Value(1)).current;
  const reduced = useReducedMotion();
  const to = (v, ms) => !reduced && Animated.timing(scale, { toValue: v, duration: ms, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => to(0.96, 90)}
      onPressOut={() => to(1, 140)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      disabled={disabled}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

// Barra de progresso: anima por scaleX (não mexe no layout).
export function Meter({ value, color, height = 4, track = C.line }) {
  const [w, setW] = useState(0);
  const p = useRef(new Animated.Value(clamp01(value))).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    const v = clamp01(value);
    if (reduced) p.setValue(v);
    else Animated.timing(p, { toValue: v, duration: 400, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [value, reduced, p]);
  const tx = p.interpolate({ inputRange: [0, 1], outputRange: [-w / 2, 0] });
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height, borderRadius: 2, backgroundColor: track, overflow: 'hidden' }}>
      <Animated.View style={{ width: '100%', height: '100%', borderRadius: 2, backgroundColor: color, transform: [{ translateX: tx }, { scaleX: p }] }} />
    </View>
  );
}

// Entrada de uma linha nova: surge e sobe 6 px (180 ms).
export function FadeIn({ children, style }) {
  const v = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) v.setValue(1);
    else Animated.timing(v, { toValue: 1, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [reduced, v]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}
