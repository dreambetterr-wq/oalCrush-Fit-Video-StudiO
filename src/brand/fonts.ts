import '@fontsource/space-grotesk/400.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/fraunces/600.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/800.css';
import '@fontsource/poppins/900.css';
import '@fontsource/outfit/700.css';
import '@fontsource/outfit/800.css';
import '@fontsource/cairo/600.css';
import '@fontsource/cairo/800.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import {continueRender, delayRender} from 'remotion';

let started = false;
/** Blocks rendering until all brand fonts are decoded (prevents fallback-font frames). */
export const ensureFonts = () => {
  if (started || typeof document === 'undefined') return;
  started = true;
  const handle = delayRender('Loading brand fonts');
  const faces = [
    '400 40px "Space Grotesk"', '500 40px "Space Grotesk"', '700 40px "Space Grotesk"',
    '400 40px "Inter"', '500 40px "Inter"', '600 40px "Inter"',
    '700 40px "Outfit"', '800 40px "Outfit"', '600 40px "Fraunces"', '600 40px "Poppins"', '800 40px "Poppins"', '900 40px "Poppins"', '400 40px "JetBrains Mono"', '500 40px "JetBrains Mono"',
  ];
  // Cairo carries the Arabic glyphs (Darija cuts); load it with Arabic sample text
  const arabic = ['600 40px "Cairo"', '800 40px "Cairo"', '600 40px "IBM Plex Sans Arabic"', '700 40px "IBM Plex Sans Arabic"'];
  Promise.all([...faces.map((f) => document.fonts.load(f)), ...arabic.map((f) => document.fonts.load(f, 'المشي الجري الأنا واش نتا شكون فيهم؟'))])
    .then(() => document.fonts.ready)
    .then(() => continueRender(handle))
    .catch(() => continueRender(handle));
};
