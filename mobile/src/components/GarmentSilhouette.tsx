import Svg, { Path, Ellipse, Rect, Circle } from "react-native-svg";
import { GarmentCategory } from "../outfit/types";

type Props = {
  category: GarmentCategory;
  color?: string;
  width: number;
  height: number;
};

export function GarmentSilhouette({ category, color = "#D8D8D8", width, height }: Props) {
  switch (category) {
    case "camiseta":
      return <TeeSilhouette color={color} width={width} height={height} />;
    case "pantalon":
      return <PantsSilhouette color={color} width={width} height={height} />;
    case "calzado":
      return <ShoeSilhouette color={color} width={width} height={height} />;
    case "chaqueta":
      return <JacketSilhouette color={color} width={width} height={height} />;
    case "accesorios":
      return <AccessorySilhouette color={color} width={width} height={height} />;
  }
}

function TeeSilhouette({ color, width, height }: Omit<Props, "category">) {
  return (
    <Svg width={width} height={height} viewBox="0 0 120 140" fill="none">
      <Path
        d="M38 28C42 18 50 12 60 12c10 0 18 6 22 16l18-8 10 18-22 12v72H32V66L10 54l10-18 18 8Z"
        fill={color}
        opacity={0.92}
      />
      <Path
        d="M48 18c4-4 8-6 12-6s8 2 12 6"
        stroke="rgba(0,0,0,0.18)"
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function PantsSilhouette({ color, width, height }: Omit<Props, "category">) {
  return (
    <Svg width={width} height={height} viewBox="0 0 110 160" fill="none">
      <Path
        d="M28 12h54l6 20-4 6v10l18 100H72L55 78 38 148H12L30 48V38l-4-6 2-20Z"
        fill={color}
        opacity={0.92}
      />
      <Path d="M55 48v30" stroke="rgba(0,0,0,0.2)" strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function ShoeSilhouette({ color, width, height }: Omit<Props, "category">) {
  return (
    <Svg width={width} height={height} viewBox="0 0 140 80" fill="none">
      <Path
        d="M18 48c8-18 22-28 40-28 14 0 22 6 34 8 16 3 30 6 34 18 2 6-2 14-12 16H28c-10 0-16-6-10-14Z"
        fill={color}
        opacity={0.92}
      />
      <Path
        d="M22 54h88"
        stroke="rgba(0,0,0,0.22)"
        strokeWidth={3}
        strokeLinecap="round"
      />
      <Ellipse cx={48} cy={34} rx={10} ry={6} fill="rgba(255,255,255,0.25)" />
    </Svg>
  );
}

function JacketSilhouette({ color, width, height }: Omit<Props, "category">) {
  return (
    <Svg width={width} height={height} viewBox="0 0 140 150" fill="none">
      <Path
        d="M42 26c6-12 16-18 28-18s22 6 28 18l24-10 14 22-26 14v78H30V52L4 38l14-22 24 10Z"
        fill={color}
        opacity={0.9}
      />
      <Path d="M70 28v100" stroke="rgba(0,0,0,0.22)" strokeWidth={2} />
      <Path
        d="M48 34c6 10 14 14 22 14s16-4 22-14"
        stroke="rgba(0,0,0,0.18)"
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Rect x={58} y={70} width={8} height={8} rx={2} fill="rgba(255,255,255,0.28)" />
    </Svg>
  );
}

function AccessorySilhouette({ color, width, height }: Omit<Props, "category">) {
  return (
    <Svg width={width} height={height} viewBox="0 0 90 90" fill="none">
      <Circle cx={45} cy={45} r={28} stroke={color} strokeWidth={7} fill="none" />
      <Circle cx={45} cy={45} r={18} fill={color} opacity={0.85} />
      <Circle cx={45} cy={45} r={8} fill="rgba(0,0,0,0.25)" />
      <Path d="M45 32v8M45 50v8M37 45h8M50 45h8" stroke="rgba(255,255,255,0.45)" strokeWidth={1.5} />
    </Svg>
  );
}
