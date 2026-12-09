import Svg, { Path } from 'react-native-svg';

/** Search icon for the broadcast list search bar (20 × 20). */
export function SearchIcon({ color = '#878686', size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M13.75 9.16732C13.75 11.6986 11.698 13.7507 9.16665 13.7507C6.63534 13.7507 4.58331 11.6986 4.58331 9.16732C4.58331 6.63601 6.63534 4.58398 9.16665 4.58398C11.698 4.58398 13.75 6.63601 13.75 9.16732Z"
        stroke={color}
      />
      <Path
        d="M12.5 12.5L15.8333 15.8333"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
