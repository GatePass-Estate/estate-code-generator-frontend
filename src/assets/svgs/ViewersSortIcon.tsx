import Svg, { Path } from 'react-native-svg';

/** Sort and filter icon in the viewers header (18 × 18). */
export function ViewersSortIcon({
  color = '#113E55',
  size = 18,
}: {
  color?: string;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 18 18" fill="none">
      <Path
        d="M2.25 6.75H10.5M2.25 11.25H7.5M2.25 2.25H14.25M13.875 15.75V6.75M13.875 15.75C13.35 15.75 12.3682 14.2545 12 13.875M13.875 15.75C14.4 15.75 15.3818 14.2545 15.75 13.875"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
