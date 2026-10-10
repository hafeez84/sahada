import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, FeGaussianBlur, Filter, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '@/theme/tokens';

/**
 * The three page grounds of the FIFA design (design/fifa/BgStyles.dc.html):
 *   tactics – dotted tactics board with chalk X/O moves; the default behind every Screen
 *   lines   – mown stripes + full pitch markings; card screens (Kartım, Oyuncu, Maç sonu, intro)
 *   night   – mown stripes + floodlight beams; big moments (Hoş geldin, splash, lobby, maç günü, onay)
 */
export type Backdrop = 'tactics' | 'lines' | 'night';

// Every ground is blurred so its dots and lines never compete with small text in front of them.
function Soft({ id, blur }: { id: string; blur: number }) {
  return (
    <Filter id={id} x="-10%" y="-10%" width="120%" height="120%">
      <FeGaussianBlur stdDeviation={blur} />
    </Filter>
  );
}

export function Ground({ kind = 'tactics' }: { kind?: Backdrop }) {
  return kind === 'lines' ? <LinesBackdrop /> : kind === 'night' ? <NightBackdrop /> : <TacticsBackdrop />;
}

function Stripes() {
  return (
    <>
      <Defs>
        <Pattern id="mow" width={390} height={120} patternUnits="userSpaceOnUse">
          <Rect width={390} height={60} fill={colors.stripe} />
        </Pattern>
        <Soft id="softMow" blur={6} />
      </Defs>
      <Rect width="100%" height="100%" fill="url(#mow)" filter="url(#softMow)" />
    </>
  );
}

export function TacticsBackdrop() {
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.board }]} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id="dots" width={22} height={22} patternUnits="userSpaceOnUse">
            <Circle cx={11} cy={11} r={1.5} fill={colors.dot} />
          </Pattern>
          <Soft id="softDots" blur={2} />
        </Defs>
        <Rect width="100%" height="100%" fill="url(#dots)" filter="url(#softDots)" />
      </Svg>
      {/* Chalk moves sit in the lower part of the screen, behind the content. */}
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 390 844" preserveAspectRatio="xMidYMax slice" fill="none" stroke={colors.chalk} strokeWidth={2.5} strokeLinecap="round">
        <Defs><Soft id="softChalk" blur={3} /></Defs>
        <G filter="url(#softChalk)">
          <Path d="M300 560l14 14M314 560l-14 14M330 640l14 14M344 640l-14 14" />
          <Circle cx={60} cy={600} r={9} /><Circle cx={110} cy={680} r={9} /><Circle cx={40} cy={720} r={9} />
          <Path d="M70 605q60 20 80 70" strokeDasharray="6 6" /><Path d="M146 668l6 9 4-11" /><Path d="M310 600q-40 30-20 80" strokeDasharray="6 6" />
        </G>
      </Svg>
    </View>
  );
}

export function LinesBackdrop() {
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]} pointerEvents="none">
      <Svg width="100%" height="100%"><Stripes /></Svg>
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" fill="none" stroke={colors.chalk} strokeWidth={2}>
        <Defs><Soft id="softLines" blur={4} /></Defs>
        <G filter="url(#softLines)">
          <Rect x={20} y={30} width={350} height={784} /><Path d="M20 422h350" />
          <Circle cx={195} cy={422} r={70} /><Circle cx={195} cy={422} r={3} fill={colors.chalk} />
          <Rect x={95} y={30} width={200} height={110} /><Rect x={145} y={30} width={100} height={44} /><Path d="M150 140a50 50 0 0 0 90 0" />
          <Rect x={95} y={704} width={200} height={110} /><Rect x={145} y={770} width={100} height={44} /><Path d="M150 704a50 50 0 0 1 90 0" />
          <Path d="M20 44a14 14 0 0 0 14-14M356 30a14 14 0 0 0 14 14M20 800a14 14 0 0 1 14 14M356 814a14 14 0 0 1 14-14" />
        </G>
      </Svg>
    </View>
  );
}

// react-native-svg ignores the alpha of an rgba() stopColor; pass it as stopOpacity instead.
function stop(c: string) {
  const m = c.match(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/);
  return m ? { stopColor: `rgb(${m[1]},${m[2]},${m[3]})`, stopOpacity: Number(m[4]) } : { stopColor: c, stopOpacity: 1 };
}

export function NightBackdrop() {
  const beam = stop(colors.beam);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]} pointerEvents="none">
      <Svg width="100%" height="100%"><Stripes /></Svg>
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 390 844" preserveAspectRatio="xMidYMin slice">
        <Defs>
          <LinearGradient id="beamL" x1="0" y1="0" x2="0.6" y2="1">
            <Stop offset="0" {...beam} /><Stop offset="0.7" stopColor={beam.stopColor} stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id="beamR" x1="1" y1="0" x2="0.4" y2="1">
            <Stop offset="0" {...beam} /><Stop offset="0.7" stopColor={beam.stopColor} stopOpacity={0} />
          </LinearGradient>
          <RadialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" {...beam} /><Stop offset="1" stopColor={beam.stopColor} stopOpacity={0} />
          </RadialGradient>
          <Soft id="softLamp" blur={8} />
        </Defs>
        {/* Beams fan out from the two lamps, as the design's rotated gradients do. */}
        <G transform="rotate(-18 -60 -40)"><Rect x={-60} y={-40} width={300} height={520} fill="url(#beamL)" /></G>
        <G transform="rotate(18 450 -40)"><Rect x={150} y={-40} width={300} height={520} fill="url(#beamR)" /></G>
        <Rect x={-16} y={-22} width={106} height={72} fill="url(#glow)" />
        <Rect x={300} y={-22} width={106} height={72} fill="url(#glow)" />
        <G filter="url(#softLamp)">
          <Rect x={14} y={8} width={46} height={12} fill={colors.lamp} />
          <Rect x={330} y={8} width={46} height={12} fill={colors.lamp} />
        </G>
      </Svg>
    </View>
  );
}
