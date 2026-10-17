import Svg, { Polygon, Text as SvgText } from 'react-native-svg';
import { clubColors, clubInk, colors, fonts } from '@/theme/tokens';
import { CLUB_SHORT } from '@/lib/profileOptions';
import { AngledBox } from './Angled';
import { Icon } from './Icon';

/** A club as a two-colour shield with its initials (no real crests: they're trademarks). Unknown clubs get a plain gold shield. */
export function ClubCrest({ club, size = 40 }: { club?: string | null; size?: number }) {
  const pair = club ? clubColors[club] : undefined;
  const w = size, h = size * 1.1;
  if (!pair) {
    return (
      <AngledBox cut="shield" fill={colors.surface2} style={{ width: w, height: h, alignItems: 'center', justifyContent: 'center', paddingBottom: h * 0.12 }}>
        <Icon name="shield" size={size / 2} color={colors.gold} />
      </AngledBox>
    );
  }
  const short = CLUB_SHORT[club!] ?? '';
  const fs = size * (short.length > 3 ? 0.3 : short.length > 2 ? 0.36 : 0.44);
  return (
    <Svg width={w} height={h} accessible={false}>
      <Polygon points={`0,0 ${w / 2},0 ${w / 2},${h} 0,${h * 0.7}`} fill={pair[0]} />
      <Polygon points={`${w / 2},0 ${w},0 ${w},${h * 0.7} ${w / 2},${h}`} fill={pair[1]} />
      <Polygon points={`0,0 ${w},0 ${w},${h * 0.7} ${w / 2},${h} 0,${h * 0.7}`} fill="none" stroke={colors.line} />
      {/* Too small to read in a chip: colours only. */}
      {size < 28 ? null : [clubInk.outline, clubInk.fill].map((ink, i) => (
        // Outline pass then fill pass (react-native-svg has no paint-order), so the initials read on any colour.
        <SvgText key={i} x={w / 2} y={h * 0.42 + fs * 0.35} textAnchor="middle" fontFamily={fonts.displayHeavy} fontSize={fs}
          fill={clubInk.fill} stroke={ink} strokeWidth={i ? 0 : size / 10}>{short}</SvgText>
      ))}
    </Svg>
  );
}
