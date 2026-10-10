import { useId, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Polygon, Stop } from 'react-native-svg';

/**
 * The angled shapes of the FIFA-style design (design/fifa). React Native has no clip-path, so the
 * shape is an SVG polygon drawn behind the children, sized from onLayout.
 *   panel  – cards/tiles: square left, right edge leans in at the bottom
 *   button – buttons/chips/inputs: both sides lean (parallelogram)
 *   icon   – square icon buttons: strong lean
 *   hex    – badges and step numbers
 *   card   – the FUT player-card silhouette
 *   shield – team crests
 *   tab    – the tab bar: top corners pulled in
 */
export type Cut = 'panel' | 'button' | 'icon' | 'hex' | 'card' | 'shield' | 'tab' | 'rect';

function points(cut: Cut, w: number, h: number): string {
  const p = (pts: [number, number][]) => pts.map(([x, y]) => `${x},${y}`).join(' ');
  switch (cut) {
    case 'panel': { const k = Math.min(Math.max(w * 0.03, 6), 14); return p([[0, 0], [w, 0], [w - k, h], [0, h]]); }
    case 'button': { const k = Math.min(Math.max(w * 0.05, 6), 16); return p([[k, 0], [w, 0], [w - k, h], [0, h]]); }
    case 'icon': { const k = w * 0.2; return p([[k, 0], [w, 0], [w - k, h], [0, h]]); }
    case 'hex': return p([[w / 2, 0], [w, h * 0.25], [w, h * 0.75], [w / 2, h], [0, h * 0.75], [0, h * 0.25]]);
    case 'card': return p([[w * 0.14, 0], [w * 0.86, 0], [w, h * 0.09], [w, h * 0.84], [w / 2, h], [0, h * 0.84], [0, h * 0.09]]);
    case 'tab': { const k = w * 0.03; return p([[k, 0], [w - k, 0], [w, h], [0, h]]); }
    case 'shield': return p([[0, 0], [w, 0], [w, h * 0.7], [w / 2, h], [0, h * 0.7]]);
    default: return p([[0, 0], [w, 0], [w, h], [0, h]]);
  }
}

export function AngledBox({ cut = 'panel', fill = 'transparent', gradient, gradientAngle = 'x', stroke, strokeWidth = 1, dashed, style, children, pointerEvents }: {
  cut?: Cut;
  fill?: string;
  /** Two colour stops; overrides fill. 'x' runs left → right, 'diag' top-left → bottom-right. */
  gradient?: [string, string];
  gradientAngle?: 'x' | 'diag' | 'y';
  stroke?: string;
  strokeWidth?: number;
  dashed?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  pointerEvents?: 'auto' | 'none' | 'box-none' | 'box-only';
}) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const id = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.w || height !== size.h) setSize({ w: width, h: height });
  };
  const end = gradientAngle === 'x' ? { x2: '1', y2: '0' } : gradientAngle === 'y' ? { x2: '0', y2: '1' } : { x2: '1', y2: '1' };
  // Inset by half the stroke so the outline isn't cut off at the box edge.
  const inset = stroke ? strokeWidth / 2 : 0;
  return (
    <View style={style} onLayout={onLayout} pointerEvents={pointerEvents}>
      {size.w > 0 ? (
        <Svg style={StyleSheet.absoluteFill} width={size.w} height={size.h} pointerEvents="none">
          {gradient ? (
            <Defs>
              <LinearGradient id={id} x1="0" y1="0" {...end}>
                <Stop offset="0" stopColor={gradient[0]} />
                <Stop offset="1" stopColor={gradient[1]} />
              </LinearGradient>
            </Defs>
          ) : null}
          <Polygon
            points={points(cut, size.w - inset * 2, size.h - inset * 2)}
            x={inset} y={inset}
            fill={gradient ? `url(#${id})` : fill}
            stroke={stroke}
            strokeWidth={stroke ? strokeWidth : 0}
            strokeDasharray={dashed ? '6 5' : undefined}
          />
        </Svg>
      ) : null}
      {children}
    </View>
  );
}
