import { getRemotionEnvironment, staticFile } from "remotion";

// Set to false if you ever want the Studio preview to use the original files.
const USE_PROXY_IN_PREVIEW = true;

/**
 * videoSrc("Reels 2.mp4")
 * - while rendering  -> public/Reels 2.mp4        (full quality)
 * - while previewing -> public/proxy/Reels 2.mp4  (light 720p copy, smooth)
 */
export const videoSrc = (fileName: string): string => {
  const { isRendering } = getRemotionEnvironment();
  if (isRendering || !USE_PROXY_IN_PREVIEW) {
    return staticFile(fileName);
  }
  return staticFile(`proxy/${fileName.replace(/\.[^./]+$/, ".mp4")}`);
};
