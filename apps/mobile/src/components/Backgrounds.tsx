import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, FeGaussianBlur, Filter, G, Line, Path, Rect } from 'react-native-svg';
import { colors } from '@/theme/tokens';

/** Faint pitch lines (Splash, PaymentSuccess). Scales to the screen. */
export function PitchLinesBackground() {
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" fill="none" stroke={colors.pitchLine} strokeWidth={2}>
        <Rect x={24} y={48} width={342} height={748} rx={14} />
        <Line x1={24} y1={422} x2={366} y2={422} />
        <Circle cx={195} cy={422} r={66} />
        <Rect x={95} y={48} width={200} height={120} />
        <Rect x={145} y={48} width={100} height={46} />
        <Path d="M150 168a50 50 0 0 0 90 0" />
        <Rect x={95} y={676} width={200} height={120} />
        <Rect x={145} y={750} width={100} height={46} />
        <Path d="M150 676a50 50 0 0 1 90 0" />
        <Circle cx={195} cy={422} r={5} fill={colors.accent} stroke="none" />
      </Svg>
    </View>
  );
}

/** Dark mown-turf stripes (Welcome, MatchPublished). */
export function TurfBackground() {
  const stripes = Array.from({ length: 14 }, (_, i) => i);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.turfA }]} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        {stripes.map((i) => (i % 2 === 1 ? <Rect key={i} x={0} y={i * 64} width={390} height={64} fill={colors.turfB} /> : null))}
        <Line x1={0} y1={422} x2={390} y2={422} stroke={colors.turfLine} strokeWidth={2} />
        <Circle cx={195} cy={422} r={66} stroke={colors.turfLine} strokeWidth={2} fill="none" />
        <Rect x={95} y={-2} width={200} height={120} stroke={colors.turfLine} strokeWidth={2} fill="none" />
        <Rect x={95} y={726} width={200} height={120} stroke={colors.turfLine} strokeWidth={2} fill="none" />
        <Circle cx={195} cy={422} r={5} fill={colors.accent} />
      </Svg>
    </View>
  );
}

/** Default page backdrop: faint, blurred green mown stripes and pitch lines behind every Screen. */
export function FieldBackdrop() {
  const stripes = Array.from({ length: 14 }, (_, i) => i);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" fill="none">
        <Defs>
          <Filter id="soft" x="-10%" y="-10%" width="120%" height="120%">
            <FeGaussianBlur stdDeviation={1.5} />
          </Filter>
        </Defs>
        <G filter="url(#soft)">
          {stripes.map((i) => (i % 2 === 1 ? <Rect key={i} x={0} y={i * 64} width={390} height={64} fill={colors.fieldStripe} /> : null))}
          <Rect x={16} y={24} width={358} height={796} rx={12} stroke={colors.fieldLine} strokeWidth={2} />
          <Line x1={16} y1={422} x2={374} y2={422} stroke={colors.fieldLine} strokeWidth={2} />
          <Circle cx={195} cy={422} r={66} stroke={colors.fieldLine} strokeWidth={2} />
          <Rect x={95} y={24} width={200} height={120} stroke={colors.fieldLine} strokeWidth={2} />
          <Rect x={95} y={700} width={200} height={120} stroke={colors.fieldLine} strokeWidth={2} />
        </G>
      </Svg>
    </View>
  );
}
