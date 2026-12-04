import { ThemeMode } from "./ios";

/** Dorado VANE: más claro en oscuro, más profundo en claro para contraste. */
export function vaneGold(mode: ThemeMode) {
  if (mode === "light") {
    return {
      solid: "#8A6A32",
      dim: "rgba(138,106,50,0.78)",
      soft: "rgba(138,106,50,0.12)",
      line: "rgba(138,106,50,0.45)",
      glow: "rgba(138,106,50,0.22)",
      placeholder: "rgba(138,106,50,0.5)",
      idle: "rgba(138,106,50,0.55)",
    };
  }
  return {
    solid: "#D4AF7A",
    dim: "rgba(212,175,122,0.7)",
    soft: "rgba(212,175,122,0.12)",
    line: "rgba(212,175,122,0.42)",
    glow: "rgba(212,175,122,0.22)",
    placeholder: "rgba(212,175,122,0.45)",
    idle: "rgba(212,175,122,0.55)",
  };
}
