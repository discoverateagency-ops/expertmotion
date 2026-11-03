import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

// ---------- Font: Poppins (files live in public/fonts/) ----------
export const FONT = "Poppins";

for (const weight of ["400", "600", "700", "800", "900"]) {
  loadFont({
    family: FONT,
    url: staticFile(`fonts/poppins-latin-${weight}-normal.woff2`),
    weight,
  });
}

// ---------- Colours (change here to restyle the whole video) ----------
export const C = {
  ink: "#0B1020", // dark card background
  card: "rgba(11, 16, 32, 0.86)",
  line: "rgba(255, 255, 255, 0.14)",
  white: "#FFFFFF",
  muted: "#A9B3C7",
  safe: "#2EE89B", // green = aman / lolos
  danger: "#FF4D5E", // red = jahat / diblokir
  accent: "#FFD43B", // yellow = highlight subtitle
  jev: "#7C8CFF", // Jev / AI colour
};
