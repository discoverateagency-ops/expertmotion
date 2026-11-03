import { C } from "../reels2/theme";
import type { ThumbProps } from "./ReelThumb";

const COCO = "#F1E6CF";

// one entry per Reel; face = [nose x, nose y, face width] in the 1080 x 1920 frame
export const THUMBS: Record<number, ThumbProps> = {
  44: {
    file: "face44.jpg", face: [548, 635, 290], noseY: 1085, faceSize: 400,
    kicker: "POWER GRID BOTTLENECK",
    top: "Data center jadi cepat, tapi...", big: "NGERI!", bigSize: 230,
    big2: "ANTRE LISTRIK 4\u201310 TAHUN", big2Size: 70,
    pills: [
      { text: "bangun \u00b118\u201324 bln", color: "#2EE89B", dark: true },
      { text: "listrik 4\u201310 thn", color: "#FF4D5E", dark: false },
    ],
    arrow: false,
    icons: [
      { icon: "pylon", color: "#8FD3FF", size: 150 },
      { icon: "chip", color: "#FFD43B", size: 140 },
      { icon: "bolt", color: "#FFB066", size: 130 },
    ],
    tag: "Network World 15 Jan 2026 \u00b7 dicek 31 Okt 2026",
    title: "Data center AI antre listrik bertahun",
  },
};
