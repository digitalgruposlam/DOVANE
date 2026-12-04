import Svg, { Circle, Path, Rect } from "react-native-svg";

type IconProps = {
  size?: number;
  color?: string;
};

export function HomeIcon({ size = 22, color = "#FFFFFF" }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5.2v-5.5h-3.6V21H5a1 1 0 0 1-1-1v-9.5Z"
        stroke={color}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function ClosetIcon({ size = 22, color = "#FFFFFF" }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M8 7.5c0-2.2 1.8-4 4-4s4 1.8 4 4"
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
      />
      <Path
        d="M7 8.5h10l1.4 11.2a1 1 0 0 1-1 1.1H6.6a1 1 0 0 1-1-1.1L7 8.5Z"
        stroke={color}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
      <Path d="M12 8.5v12.3" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

/** Outfit: camisa / torso + pantalón (sin estrella). */
export function OutfitsIcon({ size = 22, color = "#FFFFFF" }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 4.5 12 6.2 15 4.5l3.2 2.1-2 1.4V10H7.8V7.9l-2-1.3L9 4.5Z"
        stroke={color}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
      <Path
        d="M7.8 10h8.4v4.2l-1.5 6.3H9.3L7.8 14.2V10Z"
        stroke={color}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
      <Path d="M12 10v10.5" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

export function ShopIcon({ size = 22, color = "#FFFFFF" }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7.5 8.5V7a4.5 4.5 0 0 1 9 0v1.5"
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
      />
      <Path
        d="M6.2 8.5h11.6l1 11.2a1 1 0 0 1-1 1.1H6.2a1 1 0 0 1-1-1.1l1-11.2Z"
        stroke={color}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function SearchIcon({ size = 24, color = "#FFFFFF" }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="11" cy="11" r="6.25" stroke={color} strokeWidth={1.9} />
      <Path d="M16.2 16.2 20 20" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
    </Svg>
  );
}

export function MenuIcon({ size = 22, color = "#FFFFFF" }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 7h16" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M4 12h16" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M4 17h16" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export function PencilIcon({ size = 18, color = "#FFFFFF" }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 20h4.2L19.5 8.7a1.8 1.8 0 0 0 0-2.5l-1.7-1.7a1.8 1.8 0 0 0-2.5 0L4 15.8V20Z"
        stroke={color}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
      <Path d="M13.2 6.3 17.7 10.8" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

/** Mis outfits: looks guardados (cartas apiladas). */
export function MyOutfitsIcon({ size = 22, color = "#FFFFFF" }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect
        x="4.5"
        y="6.5"
        width="11"
        height="13"
        rx="2"
        stroke={color}
        strokeWidth={1.7}
      />
      <Path
        d="M8.5 4.5h9a2 2 0 0 1 2 2v11"
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
      />
      <Path d="M7.2 11.2h5.6" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M7.2 14.5h4.2" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

/** Vistos recientemente: reloj / historial. */
export function RecentlyViewedIcon({ size = 22, color = "#FFFFFF" }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="8.2" stroke={color} strokeWidth={1.7} />
      <Path d="M12 8.2v4.1l2.8 1.7" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Planificador: calendario. */
export function PlannerIcon({ size = 22, color = "#FFFFFF" }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="4" y="5.5" width="16" height="14.5" rx="2.2" stroke={color} strokeWidth={1.7} />
      <Path d="M4 9.5h16" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M8 3.8v3.2" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M16 3.8v3.2" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M8.2 13.2h2.2" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M13.6 13.2h2.2" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M8.2 16.4h2.2" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}
