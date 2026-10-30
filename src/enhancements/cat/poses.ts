// The cat's artwork: one SVG body per pose, drawn in a 120 x 100 box with its feet near the bottom
// (a sitting cat is about 71 units tall, which is 56px at 1x). Derived from the approved "Chubby" cat
// (mockups/cat-final.html in the UX design folder) and maintained by hand from here on.
//
// Colours are tokens only (`var(--color-cat-*)`, `--color-purr-lines`, and `--color-text-muted` for the
// sleep marks, drawn as strokes rather than text so no cat adds a letter to the page, and the stalking cat's mouse); there are no hex values, rims or glows. Grain comes from the `cat-grain` filter that
// Cat.astro defines once. The contact shadow is a separate element in the page, so a pose leaves it out
// and `shadows` says how big it should be. Props belong to other stories (the bowls, Epic 5).
export const viewBox = '0 0 120 100';

export const poseNames = ['loaf', 'sitting', 'lookup', 'stalk', 'back', 'paw', 'pounce', 'curled', 'purring', 'sits-up'] as const;
export type PoseName = (typeof poseNames)[number];

export const poses: Record<PoseName, string> = {
  loaf: `
      <g fill="var(--color-cat-body)" stroke="var(--color-cat-body)" stroke-width="0" stroke-linejoin="round" stroke-linecap="round" filter="url(#cat-grain)">
      <path d="M11.28 97 C8.96 75 34.48 66 62.32 66 C94.8 66 113.36 77 108.72 97 Z"/>
      <circle cx="99.44" cy="87" r="4.5"/><circle cx="99.82" cy="87.11" r="4.54"/><circle cx="100.18" cy="87.22" r="4.59"/><circle cx="100.53" cy="87.33" r="4.63"/><circle cx="100.86" cy="87.44" r="4.68"/><circle cx="101.18" cy="87.55" r="4.72"/><circle cx="101.48" cy="87.67" r="4.76"/><circle cx="101.76" cy="87.79" r="4.81"/>
      <circle cx="102.03" cy="87.9" r="4.85"/><circle cx="102.28" cy="88.02" r="4.9"/><circle cx="102.52" cy="88.14" r="4.94"/><circle cx="102.74" cy="88.27" r="4.99"/><circle cx="102.95" cy="88.39" r="5.03"/><circle cx="103.15" cy="88.51" r="5.07"/><circle cx="103.32" cy="88.64" r="5.12"/><circle cx="103.49" cy="88.77" r="5.16"/>
      <circle cx="103.63" cy="88.89" r="5.21"/><circle cx="103.77" cy="89.02" r="5.25"/><circle cx="103.88" cy="89.15" r="5.29"/><circle cx="103.99" cy="89.28" r="5.34"/><circle cx="104.07" cy="89.41" r="5.38"/><circle cx="104.15" cy="89.54" r="5.43"/><circle cx="104.2" cy="89.67" r="5.47"/><circle cx="104.25" cy="89.8" r="5.51"/>
      <circle cx="104.28" cy="89.94" r="5.56"/><circle cx="104.29" cy="90.07" r="5.6"/><circle cx="104.29" cy="90.2" r="5.65"/><circle cx="104.28" cy="90.33" r="5.69"/><circle cx="104.25" cy="90.47" r="5.74"/><circle cx="104.21" cy="90.6" r="5.78"/><circle cx="104.15" cy="90.73" r="5.82"/><circle cx="104.08" cy="90.86" r="5.87"/>
      <circle cx="103.99" cy="91" r="5.91"/><circle cx="103.9" cy="91.04" r="5.96"/><circle cx="103.78" cy="91" r="6"/><circle cx="103.65" cy="90.96" r="6.04"/><circle cx="103.51" cy="90.91" r="6.09"/><circle cx="103.36" cy="90.87" r="6.13"/><circle cx="103.19" cy="90.82" r="6.18"/><circle cx="103.01" cy="90.78" r="6.22"/>
      <circle cx="102.81" cy="90.74" r="6.26"/><circle cx="102.6" cy="90.69" r="6.31"/><circle cx="102.38" cy="90.65" r="6.35"/><circle cx="102.14" cy="90.6" r="6.4"/><circle cx="101.89" cy="90.56" r="6.44"/><circle cx="101.63" cy="90.51" r="6.49"/><circle cx="101.35" cy="90.47" r="6.53"/><circle cx="101.06" cy="90.43" r="6.57"/>
      <circle cx="100.76" cy="90.38" r="6.62"/><circle cx="100.44" cy="90.34" r="6.66"/><circle cx="100.11" cy="90.29" r="6.71"/><circle cx="99.77" cy="90.25" r="6.75"/><circle cx="99.41" cy="90.21" r="6.79"/><circle cx="99.04" cy="90.16" r="6.84"/><circle cx="98.66" cy="90.12" r="6.88"/><circle cx="98.27" cy="90.07" r="6.93"/>
      <circle cx="97.86" cy="90.03" r="6.97"/><circle cx="97.44" cy="89.99" r="7.01"/><circle cx="97.01" cy="89.94" r="7.06"/><circle cx="96.56" cy="89.9" r="7.1"/><circle cx="96.1" cy="89.85" r="7.15"/><circle cx="95.63" cy="89.81" r="7.19"/><circle cx="95.15" cy="89.76" r="7.24"/><circle cx="94.65" cy="89.72" r="7.28"/>
      <circle cx="94.15" cy="89.68" r="7.32"/><circle cx="93.63" cy="89.63" r="7.37"/><circle cx="93.1" cy="89.59" r="7.41"/><circle cx="92.55" cy="89.54" r="7.46"/><circle cx="92" cy="89.5" r="7.5"/><circle cx="91.43" cy="89.46" r="7.54"/><circle cx="90.85" cy="89.41" r="7.59"/><circle cx="90.25" cy="89.37" r="7.63"/>
      <circle cx="89.65" cy="89.32" r="7.68"/><circle cx="89.04" cy="89.28" r="7.72"/><circle cx="88.41" cy="89.24" r="7.76"/><circle cx="87.77" cy="89.19" r="7.81"/><circle cx="87.12" cy="89.15" r="7.85"/><circle cx="86.45" cy="89.1" r="7.9"/><circle cx="85.78" cy="89.06" r="7.94"/><circle cx="85.1" cy="89.01" r="7.99"/>
      <circle cx="84.4" cy="89.01" r="7.99"/><circle cx="83.69" cy="89.01" r="7.99"/><circle cx="82.97" cy="89.01" r="7.99"/><circle cx="82.24" cy="89.01" r="7.99"/><circle cx="81.5" cy="89.01" r="7.99"/><circle cx="80.74" cy="89.01" r="7.99"/><circle cx="79.98" cy="89.01" r="7.99"/><circle cx="79.2" cy="89.01" r="7.99"/>
      <circle cx="78.42" cy="89.01" r="7.99"/><circle cx="77.62" cy="89.01" r="7.99"/><circle cx="76.81" cy="89.01" r="7.99"/><circle cx="75.99" cy="89.01" r="7.99"/><circle cx="75.16" cy="89.01" r="7.99"/><circle cx="74.32" cy="89.01" r="7.99"/><circle cx="73.47" cy="89.01" r="7.99"/><circle cx="72.61" cy="89.01" r="7.99"/>
      <circle cx="71.74" cy="89.01" r="7.99"/><circle cx="70.86" cy="89.01" r="7.99"/><circle cx="69.96" cy="89.01" r="7.99"/><circle cx="69.06" cy="89.01" r="7.99"/><circle cx="68.15" cy="89.01" r="7.99"/><circle cx="67.22" cy="89.01" r="7.99"/><circle cx="66.29" cy="89.01" r="7.99"/><circle cx="65.35" cy="89.01" r="7.99"/>
      <circle cx="64.39" cy="89.01" r="7.99"/><circle cx="63.43" cy="89.01" r="7.99"/><circle cx="62.45" cy="89.01" r="7.99"/><circle cx="61.47" cy="89.01" r="7.99"/><circle cx="60.48" cy="89.01" r="7.99"/><circle cx="59.47" cy="89.01" r="7.99"/><circle cx="58.46" cy="89.01" r="7.99"/><circle cx="57.44" cy="89.01" r="7.99"/>
      <circle cx="56.4" cy="89.01" r="7.99"/><circle cx="55.36" cy="89.01" r="7.99"/>
      <g transform="rotate(5 29.84 84)">
      <path d="M11.11 61.9 L13.95 54.63 Q17.22 46.26 22.49 48.9 L27.08 51.19 Z" stroke-width="1.6"/>
      <path d="M48.57 61.9 L45.73 54.63 Q42.46 46.26 37.19 48.9 L32.6 51.19 Z" stroke-width="1.6"/>
      <path d="M50.05 67 L50.08 68.11 L50.02 69.22 L49.87 70.32 L49.64 71.4 L49.33 72.46 L48.93 73.51 L48.45 74.52 L47.88 75.5 L47.23 76.44 L46.5 77.35 L45.69 78.21 L44.8 79.02 L43.84 79.78 L42.81 80.49 L41.71 81.13 L40.56 81.72 L39.35 82.25 L38.08 82.71 L36.78 83.1 L35.44 83.42 L34.06 83.67 L32.67 83.85 L31.26 83.96 L29.84 84 L28.42 83.96 L27.01 83.85 L25.62 83.67 L24.24 83.42 L22.9 83.1 L21.6 82.71 L20.33 82.25 L19.12 81.72 L17.97 81.13 L16.87 80.49 L15.84 79.78 L14.88 79.02 L13.99 78.21 L13.18 77.35 L12.45 76.44 L11.8 75.5 L11.23 74.52 L10.75 73.51 L10.35 72.46 L10.04 71.4 L9.81 70.32 L9.66 69.22 L9.6 68.11 L9.63 67 L9.73 65.89 L9.92 64.79 L10.19 63.71 L10.53 62.65 L10.95 61.61 L11.45 60.59 L12.02 59.61 L12.66 58.67 L13.36 57.77 L14.14 56.9 L14.97 56.09 L15.87 55.32 L16.82 54.6 L17.82 53.94 L18.88 53.34 L19.98 52.79 L21.12 52.3 L22.29 51.87 L23.5 51.51 L24.74 51.21 L25.99 50.98 L27.27 50.81 L28.55 50.71 L29.84 50.68 L31.13 50.71 L32.41 50.81 L33.69 50.98 L34.94 51.21 L36.18 51.51 L37.39 51.87 L38.56 52.3 L39.7 52.79 L40.8 53.34 L41.86 53.94 L42.86 54.6 L43.81 55.32 L44.71 56.09 L45.54 56.9 L46.32 57.77 L47.02 58.67 L47.66 59.61 L48.23 60.59 L48.73 61.61 L49.15 62.65 L49.49 63.71 L49.76 64.79 L49.95 65.89Z"/>
      </g>
      </g>
      <g transform="rotate(5 29.84 84)">
      <path d="M15.8 68.46 Q20.36 72.78 24.92 68.46" fill="none" stroke="var(--color-cat-iris)" stroke-opacity=".8" stroke-width="1.92" stroke-linecap="round"/>
      <path d="M33.16 68.46 Q37.72 72.78 42.28 68.46" fill="none" stroke="var(--color-cat-iris)" stroke-opacity=".8" stroke-width="1.92" stroke-linecap="round"/>
      </g>
    `,
  sitting: `
      <g fill="var(--color-cat-body)" stroke="var(--color-cat-body)" stroke-width="0" stroke-linejoin="round" stroke-linecap="round" filter="url(#cat-grain)">
      <g data-cat-tail>
      <circle cx="73.05" cy="92" r="5"/><circle cx="73.74" cy="91.93" r="5.07"/><circle cx="74.42" cy="91.87" r="5.13"/><circle cx="75.1" cy="91.8" r="5.2"/><circle cx="75.76" cy="91.74" r="5.26"/><circle cx="76.42" cy="91.67" r="5.33"/><circle cx="77.07" cy="91.6" r="5.4"/><circle cx="77.72" cy="91.54" r="5.46"/>
      <circle cx="78.35" cy="91.47" r="5.53"/><circle cx="78.98" cy="91.4" r="5.6"/><circle cx="79.6" cy="91.34" r="5.66"/><circle cx="80.21" cy="91.27" r="5.73"/><circle cx="80.82" cy="91.21" r="5.79"/><circle cx="81.41" cy="91.14" r="5.86"/><circle cx="82" cy="91.07" r="5.93"/><circle cx="82.58" cy="91.01" r="5.99"/>
      <circle cx="83.16" cy="90.94" r="6.06"/><circle cx="83.72" cy="90.88" r="6.12"/><circle cx="84.28" cy="90.81" r="6.19"/><circle cx="84.82" cy="90.74" r="6.26"/><circle cx="85.36" cy="90.68" r="6.32"/><circle cx="85.89" cy="90.61" r="6.39"/><circle cx="86.41" cy="90.54" r="6.46"/><circle cx="86.93" cy="90.48" r="6.52"/>
      <circle cx="87.43" cy="90.41" r="6.59"/><circle cx="87.93" cy="90.35" r="6.65"/><circle cx="88.41" cy="90.28" r="6.72"/><circle cx="88.89" cy="90.21" r="6.79"/><circle cx="89.36" cy="90.15" r="6.85"/><circle cx="89.82" cy="90.08" r="6.92"/><circle cx="90.27" cy="90.02" r="6.98"/><circle cx="90.72" cy="89.95" r="7.05"/>
      <circle cx="91.15" cy="89.88" r="7.12"/><circle cx="91.57" cy="89.82" r="7.18"/><circle cx="91.99" cy="89.75" r="7.25"/><circle cx="92.39" cy="89.68" r="7.32"/><circle cx="92.79" cy="89.62" r="7.38"/><circle cx="93.18" cy="89.55" r="7.45"/><circle cx="93.55" cy="89.49" r="7.51"/><circle cx="93.92" cy="89.42" r="7.58"/>
      <circle cx="94.28" cy="89.18" r="7.65"/><circle cx="94.63" cy="88.91" r="7.71"/><circle cx="94.97" cy="88.63" r="7.78"/><circle cx="95.29" cy="88.35" r="7.85"/><circle cx="95.61" cy="88.06" r="7.91"/><circle cx="95.92" cy="87.77" r="7.98"/><circle cx="96.22" cy="87.47" r="8.04"/><circle cx="96.51" cy="87.16" r="8.11"/>
      <circle cx="96.79" cy="86.84" r="8.18"/><circle cx="97.06" cy="86.52" r="8.24"/><circle cx="97.32" cy="86.19" r="8.31"/><circle cx="97.56" cy="85.85" r="8.37"/><circle cx="97.8" cy="85.51" r="8.44"/><circle cx="98.03" cy="85.16" r="8.51"/><circle cx="98.25" cy="84.81" r="8.57"/><circle cx="98.45" cy="84.45" r="8.64"/>
      <circle cx="98.65" cy="84.08" r="8.71"/><circle cx="98.83" cy="83.71" r="8.77"/><circle cx="99.01" cy="83.33" r="8.84"/><circle cx="99.17" cy="82.95" r="8.9"/><circle cx="99.33" cy="82.56" r="8.97"/><circle cx="99.47" cy="82.17" r="9.04"/><circle cx="99.6" cy="81.76" r="9.1"/><circle cx="99.72" cy="81.36" r="9.17"/>
      <circle cx="99.83" cy="80.95" r="9.23"/><circle cx="99.93" cy="80.53" r="9.3"/><circle cx="100.01" cy="80.11" r="9.37"/><circle cx="100.09" cy="79.68" r="9.4"/><circle cx="100.15" cy="79.25" r="9.4"/><circle cx="100.21" cy="78.81" r="9.4"/><circle cx="100.25" cy="78.37" r="9.4"/><circle cx="100.28" cy="77.92" r="9.4"/>
      <circle cx="100.3" cy="77.47" r="9.4"/><circle cx="100.31" cy="77.02" r="9.4"/><circle cx="100.3" cy="76.56" r="9.4"/><circle cx="100.29" cy="76.09" r="9.4"/><circle cx="100.26" cy="75.62" r="9.4"/><circle cx="100.22" cy="75.15" r="9.4"/><circle cx="100.17" cy="74.67" r="9.4"/><circle cx="100.1" cy="74.19" r="9.4"/>
      <circle cx="100.03" cy="73.71" r="9.4"/><circle cx="99.94" cy="73.22" r="9.4"/><circle cx="99.84" cy="72.72" r="9.4"/><circle cx="99.73" cy="72.23" r="9.4"/><circle cx="99.6" cy="71.73" r="9.37"/><circle cx="99.47" cy="71.22" r="9.28"/><circle cx="99.32" cy="70.71" r="9.2"/><circle cx="99.16" cy="70.2" r="9.12"/>
      <circle cx="98.98" cy="69.69" r="9.04"/><circle cx="98.8" cy="69.17" r="8.95"/><circle cx="98.6" cy="68.65" r="8.87"/><circle cx="98.39" cy="68.13" r="8.79"/><circle cx="98.16" cy="67.6" r="8.71"/><circle cx="97.92" cy="67.07" r="8.62"/><circle cx="97.67" cy="66.54" r="8.54"/><circle cx="97.41" cy="66" r="8.46"/>
      </g>
      <path d="M43.82 97 C29.69 92 28.72 67 42.6 60 C52.35 53 69.4 55 76.71 70 C84.74 84 85.72 94 73.54 97 Z"/>
      <ellipse cx="45.77" cy="93.8" rx="6.68" ry="3.6"/>
      <ellipse cx="58.44" cy="93.8" rx="6.68" ry="3.6"/>
      <g transform="rotate(-10 51.62 63.5)">
      <path d="M32.88 41.4 L35.72 34.13 Q38.99 25.76 44.27 28.4 L48.85 30.69 Z" stroke-width="1.6"/>
      <path d="M70.35 41.4 L67.51 34.13 Q64.24 25.76 58.96 28.4 L54.38 30.69 Z" stroke-width="1.6"/>
      <path d="M71.83 46.5 L71.85 47.61 L71.79 48.72 L71.65 49.82 L71.42 50.9 L71.1 51.96 L70.7 53.01 L70.22 54.02 L69.65 55 L69 55.94 L68.27 56.85 L67.46 57.71 L66.58 58.52 L65.62 59.28 L64.59 59.99 L63.49 60.63 L62.33 61.22 L61.12 61.75 L59.86 62.21 L58.55 62.6 L57.21 62.92 L55.84 63.17 L54.44 63.35 L53.03 63.46 L51.62 63.5 L50.2 63.46 L48.79 63.35 L47.39 63.17 L46.02 62.92 L44.68 62.6 L43.37 62.21 L42.11 61.75 L40.9 61.22 L39.74 60.63 L38.65 59.99 L37.62 59.28 L36.66 58.52 L35.77 57.71 L34.96 56.85 L34.23 55.94 L33.58 55 L33.01 54.02 L32.53 53.01 L32.13 51.96 L31.81 50.9 L31.58 49.82 L31.44 48.72 L31.38 47.61 L31.4 46.5 L31.51 45.39 L31.69 44.29 L31.96 43.21 L32.31 42.15 L32.73 41.11 L33.22 40.09 L33.79 39.11 L34.43 38.17 L35.14 37.27 L35.91 36.4 L36.75 35.59 L37.64 34.82 L38.59 34.1 L39.6 33.44 L40.65 32.84 L41.75 32.29 L42.89 31.8 L44.07 31.37 L45.28 31.01 L46.51 30.71 L47.77 30.48 L49.04 30.31 L50.33 30.21 L51.62 30.18 L52.9 30.21 L54.19 30.31 L55.46 30.48 L56.72 30.71 L57.95 31.01 L59.16 31.37 L60.34 31.8 L61.48 32.29 L62.58 32.84 L63.63 33.44 L64.64 34.1 L65.59 34.82 L66.48 35.59 L67.32 36.4 L68.09 37.27 L68.8 38.17 L69.44 39.11 L70.01 40.09 L70.5 41.11 L70.92 42.15 L71.27 43.21 L71.54 44.29 L71.72 45.39Z"/>
      </g>
      </g>
      <g transform="rotate(-10 51.62 63.5)">
      <g data-cat-eyes>
      <circle cx="41.94" cy="48.2" r="4.8" fill="var(--color-cat-iris)"/>
      <g data-cat-look>
      <circle cx="41.46" cy="47.91" r="3.26" fill="var(--color-cat-pupil)"/>
      <circle cx="40.09" cy="46.41" r="1.44" fill="var(--color-cat-catch-light)"/>
      </g>
      <circle cx="59.29" cy="48.2" r="4.8" fill="var(--color-cat-iris)"/>
      <g data-cat-look>
      <circle cx="58.81" cy="47.91" r="3.26" fill="var(--color-cat-pupil)"/>
      <circle cx="57.44" cy="46.41" r="1.44" fill="var(--color-cat-catch-light)"/>
      </g>
      </g>
      </g>
    `,
  lookup: `
      <g fill="var(--color-cat-body)" stroke="var(--color-cat-body)" stroke-width="0" stroke-linejoin="round" stroke-linecap="round" filter="url(#cat-grain)">
      <circle cx="73" cy="92" r="5"/><circle cx="73.68" cy="91.94" r="5.06"/><circle cx="74.36" cy="91.87" r="5.12"/><circle cx="75.04" cy="91.78" r="5.18"/><circle cx="75.71" cy="91.67" r="5.23"/><circle cx="76.38" cy="91.55" r="5.29"/><circle cx="77.05" cy="91.42" r="5.35"/><circle cx="77.71" cy="91.27" r="5.41"/>
      <circle cx="78.37" cy="91.11" r="5.47"/><circle cx="79.02" cy="90.94" r="5.53"/><circle cx="79.67" cy="90.75" r="5.59"/><circle cx="80.31" cy="90.54" r="5.65"/><circle cx="80.95" cy="90.32" r="5.7"/><circle cx="81.58" cy="90.09" r="5.76"/><circle cx="82.2" cy="89.84" r="5.82"/><circle cx="82.81" cy="89.58" r="5.88"/>
      <circle cx="83.42" cy="89.3" r="5.94"/><circle cx="84.02" cy="89.01" r="6"/><circle cx="84.61" cy="88.7" r="6.06"/><circle cx="85.19" cy="88.39" r="6.11"/><circle cx="85.77" cy="88.05" r="6.17"/><circle cx="86.33" cy="87.71" r="6.23"/><circle cx="86.89" cy="87.34" r="6.29"/><circle cx="87.43" cy="86.97" r="6.35"/>
      <circle cx="87.96" cy="86.58" r="6.41"/><circle cx="88.48" cy="86.18" r="6.47"/><circle cx="88.99" cy="85.76" r="6.52"/><circle cx="89.49" cy="85.33" r="6.58"/><circle cx="89.98" cy="84.89" r="6.64"/><circle cx="90.45" cy="84.43" r="6.7"/><circle cx="90.91" cy="83.95" r="6.76"/><circle cx="91.36" cy="83.47" r="6.82"/>
      <circle cx="91.79" cy="82.97" r="6.88"/><circle cx="92.21" cy="82.46" r="6.94"/><circle cx="92.62" cy="81.93" r="6.99"/><circle cx="93" cy="81.39" r="7.05"/><circle cx="93.38" cy="80.83" r="7.11"/><circle cx="93.74" cy="80.27" r="7.17"/><circle cx="94.08" cy="79.69" r="7.23"/><circle cx="94.41" cy="79.09" r="7.29"/>
      <circle cx="94.71" cy="78.48" r="7.35"/><circle cx="95.01" cy="77.86" r="7.4"/><circle cx="95.28" cy="77.23" r="7.46"/><circle cx="95.54" cy="76.58" r="7.52"/><circle cx="95.77" cy="75.92" r="7.58"/><circle cx="95.99" cy="75.24" r="7.64"/><circle cx="96.19" cy="74.55" r="7.7"/><circle cx="96.35" cy="73.95" r="7.76"/>
      <circle cx="96.49" cy="73.34" r="7.81"/><circle cx="96.61" cy="72.72" r="7.87"/><circle cx="96.72" cy="72.09" r="7.93"/><circle cx="96.82" cy="71.46" r="7.99"/><circle cx="96.9" cy="70.81" r="8.05"/><circle cx="96.96" cy="70.15" r="8.11"/><circle cx="97.01" cy="69.48" r="8.17"/><circle cx="97.04" cy="68.8" r="8.23"/>
      <circle cx="97.06" cy="68.12" r="8.28"/><circle cx="97.06" cy="67.42" r="8.34"/><circle cx="97.04" cy="66.72" r="8.4"/><circle cx="97" cy="66" r="8.46"/>
      <path d="M43.82 97 C29.69 92 28.72 67 42.6 60 C52.35 53 69.4 55 76.71 70 C84.74 84 85.72 94 73.54 97 Z"/>
      <ellipse cx="45.77" cy="93.8" rx="6.68" ry="3.6"/>
      <ellipse cx="58.44" cy="93.8" rx="6.68" ry="3.6"/>
      <g transform="translate(0 -1.5) rotate(7 51.62 63.5)">
      <path d="M32.88 41.4 L35.72 34.13 Q38.99 25.76 44.27 28.4 L48.85 30.69 Z" stroke-width="1.6"/>
      <path d="M70.35 41.4 L67.51 34.13 Q64.24 25.76 58.96 28.4 L54.38 30.69 Z" stroke-width="1.6"/>
      <path d="M71.83 46.5 L71.85 47.61 L71.79 48.72 L71.65 49.82 L71.42 50.9 L71.1 51.96 L70.7 53.01 L70.22 54.02 L69.65 55 L69 55.94 L68.27 56.85 L67.46 57.71 L66.58 58.52 L65.62 59.28 L64.59 59.99 L63.49 60.63 L62.33 61.22 L61.12 61.75 L59.86 62.21 L58.55 62.6 L57.21 62.92 L55.84 63.17 L54.44 63.35 L53.03 63.46 L51.62 63.5 L50.2 63.46 L48.79 63.35 L47.39 63.17 L46.02 62.92 L44.68 62.6 L43.37 62.21 L42.11 61.75 L40.9 61.22 L39.74 60.63 L38.65 59.99 L37.62 59.28 L36.66 58.52 L35.77 57.71 L34.96 56.85 L34.23 55.94 L33.58 55 L33.01 54.02 L32.53 53.01 L32.13 51.96 L31.81 50.9 L31.58 49.82 L31.44 48.72 L31.38 47.61 L31.4 46.5 L31.51 45.39 L31.69 44.29 L31.96 43.21 L32.31 42.15 L32.73 41.11 L33.22 40.09 L33.79 39.11 L34.43 38.17 L35.14 37.27 L35.91 36.4 L36.75 35.59 L37.64 34.82 L38.59 34.1 L39.6 33.44 L40.65 32.84 L41.75 32.29 L42.89 31.8 L44.07 31.37 L45.28 31.01 L46.51 30.71 L47.77 30.48 L49.04 30.31 L50.33 30.21 L51.62 30.18 L52.9 30.21 L54.19 30.31 L55.46 30.48 L56.72 30.71 L57.95 31.01 L59.16 31.37 L60.34 31.8 L61.48 32.29 L62.58 32.84 L63.63 33.44 L64.64 34.1 L65.59 34.82 L66.48 35.59 L67.32 36.4 L68.09 37.27 L68.8 38.17 L69.44 39.11 L70.01 40.09 L70.5 41.11 L70.92 42.15 L71.27 43.21 L71.54 44.29 L71.72 45.39Z"/>
      </g>
      </g>
      <g transform="translate(0 -1.5) rotate(7 51.62 63.5)">
      <g data-cat-eyes>
      <circle cx="41.94" cy="48.2" r="4.8" fill="var(--color-cat-iris)"/>
      <g data-cat-look>
      <circle cx="41.96" cy="46.01" r="3.26" fill="var(--color-cat-pupil)"/>
      <circle cx="40.59" cy="44.51" r="1.44" fill="var(--color-cat-catch-light)"/>
      </g>
      <circle cx="59.29" cy="48.2" r="4.8" fill="var(--color-cat-iris)"/>
      <g data-cat-look>
      <circle cx="59.31" cy="46.01" r="3.26" fill="var(--color-cat-pupil)"/>
      <circle cx="57.94" cy="44.51" r="1.44" fill="var(--color-cat-catch-light)"/>
      </g>
      </g>
      </g>
    `,
  stalk: `
      <g fill="var(--color-cat-body)" stroke="var(--color-cat-body)" stroke-width="0" stroke-linejoin="round" stroke-linecap="round" filter="url(#cat-grain)">
      <circle cx="92" cy="67" r="5"/><circle cx="92.41" cy="66.51" r="5.07"/><circle cx="92.8" cy="66.02" r="5.15"/><circle cx="93.18" cy="65.53" r="5.22"/><circle cx="93.54" cy="65.05" r="5.29"/><circle cx="93.88" cy="64.56" r="5.37"/><circle cx="94.21" cy="64.07" r="5.44"/><circle cx="94.52" cy="63.58" r="5.51"/>
      <circle cx="94.81" cy="63.09" r="5.58"/><circle cx="95.1" cy="62.61" r="5.66"/><circle cx="95.36" cy="62.12" r="5.73"/><circle cx="95.62" cy="61.63" r="5.8"/><circle cx="95.86" cy="61.14" r="5.88"/><circle cx="96.09" cy="60.66" r="5.95"/><circle cx="96.3" cy="60.17" r="6.02"/><circle cx="96.5" cy="59.69" r="6.1"/>
      <circle cx="96.7" cy="59.2" r="6.17"/><circle cx="96.88" cy="58.71" r="6.24"/><circle cx="97.05" cy="58.23" r="6.32"/><circle cx="97.21" cy="57.74" r="6.39"/><circle cx="97.36" cy="57.26" r="6.46"/><circle cx="97.5" cy="56.77" r="6.53"/><circle cx="97.63" cy="56.29" r="6.61"/><circle cx="97.75" cy="55.81" r="6.68"/>
      <circle cx="97.86" cy="55.32" r="6.75"/><circle cx="97.97" cy="54.84" r="6.83"/><circle cx="98.07" cy="54.36" r="6.9"/><circle cx="98.16" cy="53.88" r="6.97"/><circle cx="98.24" cy="53.39" r="7.05"/><circle cx="98.32" cy="52.91" r="7.12"/><circle cx="98.39" cy="52.43" r="7.19"/><circle cx="98.46" cy="51.95" r="7.27"/>
      <circle cx="98.52" cy="51.48" r="7.34"/><circle cx="98.58" cy="51" r="7.41"/><circle cx="98.64" cy="50.52" r="7.49"/><circle cx="98.69" cy="50.04" r="7.56"/><circle cx="98.73" cy="49.57" r="7.63"/><circle cx="98.78" cy="49.09" r="7.7"/><circle cx="98.82" cy="48.61" r="7.78"/><circle cx="98.86" cy="48.14" r="7.85"/>
      <circle cx="98.89" cy="47.67" r="7.92"/><circle cx="98.93" cy="47.19" r="8"/><circle cx="98.97" cy="46.72" r="8.07"/><circle cx="99" cy="46.25" r="8.14"/><circle cx="99.03" cy="45.78" r="8.22"/><circle cx="99.07" cy="45.31" r="8.29"/><circle cx="99.11" cy="44.84" r="8.36"/><circle cx="99.14" cy="44.37" r="8.44"/>
      <circle cx="99.18" cy="43.91" r="8.51"/><circle cx="99.22" cy="43.44" r="8.58"/><circle cx="99.27" cy="42.97" r="8.65"/><circle cx="99.31" cy="42.51" r="8.73"/><circle cx="99.36" cy="42.05" r="8.8"/><circle cx="99.42" cy="41.58" r="8.87"/><circle cx="99.48" cy="41.12" r="8.95"/><circle cx="99.54" cy="40.66" r="9.02"/>
      <circle cx="99.61" cy="40.2" r="9.09"/><circle cx="99.68" cy="39.75" r="9.17"/><circle cx="99.76" cy="39.29" r="9.24"/><circle cx="99.84" cy="38.83" r="9.31"/><circle cx="99.93" cy="38.38" r="9.39"/><circle cx="100.03" cy="37.92" r="9.4"/><circle cx="100.14" cy="37.47" r="9.4"/><circle cx="100.25" cy="37.02" r="9.4"/>
      <circle cx="100.37" cy="36.57" r="9.4"/><circle cx="100.5" cy="36.12" r="9.4"/><circle cx="100.64" cy="35.67" r="9.4"/><circle cx="100.79" cy="35.22" r="9.4"/><circle cx="100.95" cy="34.78" r="9.4"/><circle cx="101.12" cy="34.34" r="9.4"/><circle cx="101.3" cy="33.89" r="9.4"/><circle cx="101.5" cy="33.45" r="9.4"/>
      <circle cx="101.7" cy="33.01" r="9.4"/><circle cx="101.91" cy="32.57" r="9.4"/><circle cx="102.14" cy="32.13" r="9.4"/><circle cx="102.38" cy="31.7" r="9.4"/><circle cx="102.64" cy="31.26" r="9.37"/><circle cx="102.9" cy="30.83" r="9.28"/><circle cx="103.19" cy="30.4" r="9.19"/><circle cx="103.48" cy="29.97" r="9.1"/>
      <circle cx="103.79" cy="29.54" r="9.01"/><circle cx="104.12" cy="29.11" r="8.92"/><circle cx="104.46" cy="28.69" r="8.82"/><circle cx="104.82" cy="28.26" r="8.73"/><circle cx="105.2" cy="27.84" r="8.64"/><circle cx="105.59" cy="27.42" r="8.55"/><circle cx="106" cy="27" r="8.46"/>
      <ellipse cx="86" cy="84" rx="13.92" ry="11.5"/>
      <ellipse cx="84" cy="93.8" rx="7" ry="3.4"/>
      <path d="M46 83 Q64 81 82 69" fill="none" stroke-width="23.2"/>
      <ellipse cx="44" cy="93.8" rx="6.5" ry="3.4"/>
      <path d="M38 83 Q26 75 20 67" fill="none" stroke-width="6.2"/>
      <circle cx="19" cy="66" r="3.9"/>
      <g transform="rotate(-6 36 86.66)">
      <path d="M17.64 65 L20.46 57.8 Q23.63 49.67 28.75 52.23 L33.29 54.51 Z" stroke-width="1.6"/>
      <path d="M54.36 65 L51.54 57.8 Q48.37 49.67 43.25 52.23 L38.71 54.51 Z" stroke-width="1.6"/>
      <path d="M55.81 70 L55.83 71.09 L55.77 72.17 L55.63 73.25 L55.41 74.31 L55.1 75.36 L54.71 76.38 L54.23 77.37 L53.68 78.33 L53.04 79.26 L52.32 80.14 L51.53 80.98 L50.66 81.78 L49.72 82.53 L48.71 83.22 L47.64 83.85 L46.5 84.43 L45.32 84.94 L44.08 85.39 L42.8 85.78 L41.49 86.09 L40.14 86.34 L38.77 86.52 L37.39 86.62 L36 86.66 L34.61 86.62 L33.23 86.52 L31.86 86.34 L30.51 86.09 L29.2 85.78 L27.92 85.39 L26.68 84.94 L25.5 84.43 L24.36 83.85 L23.29 83.22 L22.28 82.53 L21.34 81.78 L20.47 80.98 L19.68 80.14 L18.96 79.26 L18.32 78.33 L17.77 77.37 L17.29 76.38 L16.9 75.36 L16.59 74.31 L16.37 73.25 L16.23 72.17 L16.17 71.09 L16.19 70 L16.29 68.91 L16.48 67.84 L16.74 66.78 L17.08 65.73 L17.49 64.71 L17.98 63.72 L18.53 62.76 L19.16 61.84 L19.85 60.95 L20.61 60.1 L21.43 59.31 L22.31 58.55 L23.24 57.85 L24.22 57.2 L25.26 56.61 L26.33 56.07 L27.45 55.59 L28.6 55.18 L29.79 54.82 L31 54.53 L32.23 54.3 L33.48 54.14 L34.74 54.04 L36 54.01 L37.26 54.04 L38.52 54.14 L39.77 54.3 L41 54.53 L42.21 54.82 L43.4 55.18 L44.55 55.59 L45.67 56.07 L46.74 56.61 L47.78 57.2 L48.76 57.85 L49.69 58.55 L50.57 59.31 L51.39 60.1 L52.15 60.95 L52.84 61.84 L53.47 62.76 L54.02 63.72 L54.51 64.71 L54.92 65.73 L55.26 66.78 L55.52 67.84 L55.71 68.91Z"/>
      </g>
      </g>
      <g transform="rotate(-6 36 86.66)">
      <circle cx="26.3" cy="71.67" r="4.7" fill="var(--color-cat-iris)"/>
      <circle cx="24.5" cy="72.1" r="3.77" fill="var(--color-cat-pupil)"/>
      <circle cx="22.9" cy="70.4" r="1.41" fill="var(--color-cat-catch-light)"/>
      <circle cx="43.3" cy="71.67" r="4.7" fill="var(--color-cat-iris)"/>
      <circle cx="41.5" cy="72.1" r="3.77" fill="var(--color-cat-pupil)"/>
      <circle cx="39.9" cy="70.4" r="1.41" fill="var(--color-cat-catch-light)"/>
      </g>
    
      <g fill="var(--color-text-muted)">
      <ellipse cx="3.4" cy="93.2" rx="6.4" ry="4.3"/>
      <circle cx="-4.4" cy="94.2" r="3.4"/>
      <circle cx="-4.6" cy="90.4" r="2.3"/>
      <circle cx="-8.4" cy="91.6" r="2.3"/>
      <circle cx="8.6" cy="93.4" r="0.8"/><circle cx="9.03" cy="93.54" r="0.79"/><circle cx="9.49" cy="93.66" r="0.77"/><circle cx="9.96" cy="93.75" r="0.76"/><circle cx="10.41" cy="93.79" r="0.75"/><circle cx="10.87" cy="93.8" r="0.73"/><circle cx="11.34" cy="93.75" r="0.72"/><circle cx="11.8" cy="93.66" r="0.71"/>
      <circle cx="12.24" cy="93.5" r="0.7"/><circle cx="12.65" cy="93.3" r="0.68"/><circle cx="13.03" cy="93.04" r="0.67"/><circle cx="13.38" cy="92.72" r="0.66"/><circle cx="13.66" cy="92.36" r="0.64"/><circle cx="13.89" cy="91.97" r="0.63"/><circle cx="14.05" cy="91.54" r="0.62"/><circle cx="14.14" cy="91.1" r="0.6"/>
      <circle cx="14.17" cy="90.63" r="0.59"/><circle cx="14.12" cy="90.19" r="0.58"/><circle cx="14.01" cy="89.73" r="0.57"/><circle cx="13.84" cy="89.31" r="0.55"/><circle cx="13.62" cy="88.91" r="0.54"/><circle cx="13.34" cy="88.53" r="0.53"/><circle cx="13.02" cy="88.18" r="0.51"/><circle cx="12.68" cy="87.86" r="0.5"/>
      </g>
      <circle cx="-6.4" cy="94" r="0.7" fill="var(--color-cat-pupil)"/>
    `,
  back: `
      <g fill="var(--color-cat-body)" stroke="var(--color-cat-body)" stroke-width="0" stroke-linejoin="round" stroke-linecap="round" filter="url(#cat-grain)">
      <circle cx="86" cy="92" r="4.6"/><circle cx="86.71" cy="91.99" r="4.65"/><circle cx="87.41" cy="91.95" r="4.69"/><circle cx="88.09" cy="91.89" r="4.74"/><circle cx="88.75" cy="91.81" r="4.79"/><circle cx="89.4" cy="91.71" r="4.83"/><circle cx="90.03" cy="91.58" r="4.88"/><circle cx="90.64" cy="91.43" r="4.93"/>
      <circle cx="91.24" cy="91.26" r="4.97"/><circle cx="91.92" cy="91.04" r="5.02"/><circle cx="92.57" cy="90.79" r="5.07"/><circle cx="93.2" cy="90.52" r="5.11"/><circle cx="93.81" cy="90.22" r="5.16"/><circle cx="94.4" cy="89.89" r="5.21"/><circle cx="94.97" cy="89.54" r="5.25"/><circle cx="95.51" cy="89.17" r="5.3"/>
      <circle cx="96.03" cy="88.77" r="5.35"/><circle cx="96.53" cy="88.35" r="5.39"/><circle cx="97" cy="87.92" r="5.44"/><circle cx="97.45" cy="87.46" r="5.49"/><circle cx="97.88" cy="86.98" r="5.53"/><circle cx="98.29" cy="86.49" r="5.58"/><circle cx="98.68" cy="85.97" r="5.63"/><circle cx="99.04" cy="85.44" r="5.67"/>
      <circle cx="99.38" cy="84.9" r="5.72"/><circle cx="99.69" cy="84.33" r="5.77"/><circle cx="99.99" cy="83.76" r="5.81"/><circle cx="100.26" cy="83.17" r="5.86"/><circle cx="100.5" cy="82.56" r="5.91"/><circle cx="100.73" cy="81.95" r="5.95"/><circle cx="100.93" cy="81.32" r="6"/><circle cx="101.11" cy="80.68" r="6.05"/>
      <circle cx="101.26" cy="80.03" r="6.09"/><circle cx="101.4" cy="79.38" r="6.14"/><circle cx="101.51" cy="78.71" r="6.19"/><circle cx="101.59" cy="78.03" r="6.23"/><circle cx="101.66" cy="77.35" r="6.28"/><circle cx="101.7" cy="76.67" r="6.33"/><circle cx="101.71" cy="75.97" r="6.37"/><circle cx="101.71" cy="75.28" r="6.42"/>
      <circle cx="101.68" cy="74.58" r="6.47"/><circle cx="101.63" cy="73.87" r="6.51"/><circle cx="101.55" cy="73.17" r="6.56"/><circle cx="101.45" cy="72.46" r="6.61"/><circle cx="101.33" cy="71.75" r="6.65"/><circle cx="101.18" cy="71.04" r="6.7"/><circle cx="101.04" cy="70.43" r="6.75"/><circle cx="100.88" cy="69.83" r="6.79"/>
      <circle cx="100.7" cy="69.22" r="6.84"/><circle cx="100.5" cy="68.62" r="6.89"/><circle cx="100.29" cy="68.02" r="6.93"/><circle cx="100.06" cy="67.43" r="6.98"/><circle cx="99.81" cy="66.83" r="7.03"/><circle cx="99.55" cy="66.24" r="7.07"/><circle cx="99.26" cy="65.66" r="7.12"/><circle cx="98.96" cy="65.08" r="7.17"/>
      <circle cx="98.65" cy="64.5" r="7.21"/><circle cx="98.31" cy="63.94" r="7.26"/><circle cx="97.96" cy="63.37" r="7.31"/><circle cx="97.59" cy="62.82" r="7.35"/><circle cx="97.2" cy="62.27" r="7.4"/>
      <path d="M32 97 C23 82 30 63 46 57 C54 54 66 54 74 57 C90 63 97 82 88 97 Z"/>
      <ellipse cx="46" cy="94.6" rx="7.4" ry="3.2"/>
      <ellipse cx="72" cy="94.6" rx="7.4" ry="3.2"/>
      <g transform="translate(8.4 7) rotate(9 51.62 63.5)">
      <path d="M32.88 41.4 L35.72 34.13 Q38.99 25.76 44.27 28.4 L48.85 30.69 Z" stroke-width="1.6"/>
      <path d="M70.35 41.4 L67.51 34.13 Q64.24 25.76 58.96 28.4 L54.38 30.69 Z" stroke-width="1.6"/>
      <path d="M71.83 46.5 L71.85 47.61 L71.79 48.72 L71.65 49.82 L71.42 50.9 L71.1 51.96 L70.7 53.01 L70.22 54.02 L69.65 55 L69 55.94 L68.27 56.85 L67.46 57.71 L66.58 58.52 L65.62 59.28 L64.59 59.99 L63.49 60.63 L62.33 61.22 L61.12 61.75 L59.86 62.21 L58.55 62.6 L57.21 62.92 L55.84 63.17 L54.44 63.35 L53.03 63.46 L51.62 63.5 L50.2 63.46 L48.79 63.35 L47.39 63.17 L46.02 62.92 L44.68 62.6 L43.37 62.21 L42.11 61.75 L40.9 61.22 L39.74 60.63 L38.65 59.99 L37.62 59.28 L36.66 58.52 L35.77 57.71 L34.96 56.85 L34.23 55.94 L33.58 55 L33.01 54.02 L32.53 53.01 L32.13 51.96 L31.81 50.9 L31.58 49.82 L31.44 48.72 L31.38 47.61 L31.4 46.5 L31.51 45.39 L31.69 44.29 L31.96 43.21 L32.31 42.15 L32.73 41.11 L33.22 40.09 L33.79 39.11 L34.43 38.17 L35.14 37.27 L35.91 36.4 L36.75 35.59 L37.64 34.82 L38.59 34.1 L39.6 33.44 L40.65 32.84 L41.75 32.29 L42.89 31.8 L44.07 31.37 L45.28 31.01 L46.51 30.71 L47.77 30.48 L49.04 30.31 L50.33 30.21 L51.62 30.18 L52.9 30.21 L54.19 30.31 L55.46 30.48 L56.72 30.71 L57.95 31.01 L59.16 31.37 L60.34 31.8 L61.48 32.29 L62.58 32.84 L63.63 33.44 L64.64 34.1 L65.59 34.82 L66.48 35.59 L67.32 36.4 L68.09 37.27 L68.8 38.17 L69.44 39.11 L70.01 40.09 L70.5 41.11 L70.92 42.15 L71.27 43.21 L71.54 44.29 L71.72 45.39Z"/>
      </g>
      </g>
    `,
  paw: `
      <g fill="var(--color-cat-body)" stroke="var(--color-cat-body)" stroke-width="0" stroke-linejoin="round" stroke-linecap="round" filter="url(#cat-grain)">
      <path d="M11.28 97 C8.96 75 34.48 66 62.32 66 C94.8 66 113.36 77 108.72 97 Z"/>
      <circle cx="99.44" cy="87" r="4.5"/><circle cx="99.82" cy="87.11" r="4.54"/><circle cx="100.18" cy="87.22" r="4.59"/><circle cx="100.53" cy="87.33" r="4.63"/><circle cx="100.86" cy="87.44" r="4.68"/><circle cx="101.18" cy="87.55" r="4.72"/><circle cx="101.48" cy="87.67" r="4.76"/><circle cx="101.76" cy="87.79" r="4.81"/>
      <circle cx="102.03" cy="87.9" r="4.85"/><circle cx="102.28" cy="88.02" r="4.9"/><circle cx="102.52" cy="88.14" r="4.94"/><circle cx="102.74" cy="88.27" r="4.99"/><circle cx="102.95" cy="88.39" r="5.03"/><circle cx="103.15" cy="88.51" r="5.07"/><circle cx="103.32" cy="88.64" r="5.12"/><circle cx="103.49" cy="88.77" r="5.16"/>
      <circle cx="103.63" cy="88.89" r="5.21"/><circle cx="103.77" cy="89.02" r="5.25"/><circle cx="103.88" cy="89.15" r="5.29"/><circle cx="103.99" cy="89.28" r="5.34"/><circle cx="104.07" cy="89.41" r="5.38"/><circle cx="104.15" cy="89.54" r="5.43"/><circle cx="104.2" cy="89.67" r="5.47"/><circle cx="104.25" cy="89.8" r="5.51"/>
      <circle cx="104.28" cy="89.94" r="5.56"/><circle cx="104.29" cy="90.07" r="5.6"/><circle cx="104.29" cy="90.2" r="5.65"/><circle cx="104.28" cy="90.33" r="5.69"/><circle cx="104.25" cy="90.47" r="5.74"/><circle cx="104.21" cy="90.6" r="5.78"/><circle cx="104.15" cy="90.73" r="5.82"/><circle cx="104.08" cy="90.86" r="5.87"/>
      <circle cx="103.99" cy="91" r="5.91"/><circle cx="103.9" cy="91.04" r="5.96"/><circle cx="103.78" cy="91" r="6"/><circle cx="103.65" cy="90.96" r="6.04"/><circle cx="103.51" cy="90.91" r="6.09"/><circle cx="103.36" cy="90.87" r="6.13"/><circle cx="103.19" cy="90.82" r="6.18"/><circle cx="103.01" cy="90.78" r="6.22"/>
      <circle cx="102.81" cy="90.74" r="6.26"/><circle cx="102.6" cy="90.69" r="6.31"/><circle cx="102.38" cy="90.65" r="6.35"/><circle cx="102.14" cy="90.6" r="6.4"/><circle cx="101.89" cy="90.56" r="6.44"/><circle cx="101.63" cy="90.51" r="6.49"/><circle cx="101.35" cy="90.47" r="6.53"/><circle cx="101.06" cy="90.43" r="6.57"/>
      <circle cx="100.76" cy="90.38" r="6.62"/><circle cx="100.44" cy="90.34" r="6.66"/><circle cx="100.11" cy="90.29" r="6.71"/><circle cx="99.77" cy="90.25" r="6.75"/><circle cx="99.41" cy="90.21" r="6.79"/><circle cx="99.04" cy="90.16" r="6.84"/><circle cx="98.66" cy="90.12" r="6.88"/><circle cx="98.27" cy="90.07" r="6.93"/>
      <circle cx="97.86" cy="90.03" r="6.97"/><circle cx="97.44" cy="89.99" r="7.01"/><circle cx="97.01" cy="89.94" r="7.06"/><circle cx="96.56" cy="89.9" r="7.1"/><circle cx="96.1" cy="89.85" r="7.15"/><circle cx="95.63" cy="89.81" r="7.19"/><circle cx="95.15" cy="89.76" r="7.24"/><circle cx="94.65" cy="89.72" r="7.28"/>
      <circle cx="94.15" cy="89.68" r="7.32"/><circle cx="93.63" cy="89.63" r="7.37"/><circle cx="93.1" cy="89.59" r="7.41"/><circle cx="92.55" cy="89.54" r="7.46"/><circle cx="92" cy="89.5" r="7.5"/><circle cx="91.43" cy="89.46" r="7.54"/><circle cx="90.85" cy="89.41" r="7.59"/><circle cx="90.25" cy="89.37" r="7.63"/>
      <circle cx="89.65" cy="89.32" r="7.68"/><circle cx="89.04" cy="89.28" r="7.72"/><circle cx="88.41" cy="89.24" r="7.76"/><circle cx="87.77" cy="89.19" r="7.81"/><circle cx="87.12" cy="89.15" r="7.85"/><circle cx="86.45" cy="89.1" r="7.9"/><circle cx="85.78" cy="89.06" r="7.94"/><circle cx="85.1" cy="89.01" r="7.99"/>
      <circle cx="84.4" cy="89.01" r="7.99"/><circle cx="83.69" cy="89.01" r="7.99"/><circle cx="82.97" cy="89.01" r="7.99"/><circle cx="82.24" cy="89.01" r="7.99"/><circle cx="81.5" cy="89.01" r="7.99"/><circle cx="80.74" cy="89.01" r="7.99"/><circle cx="79.98" cy="89.01" r="7.99"/><circle cx="79.2" cy="89.01" r="7.99"/>
      <circle cx="78.42" cy="89.01" r="7.99"/><circle cx="77.62" cy="89.01" r="7.99"/><circle cx="76.81" cy="89.01" r="7.99"/><circle cx="75.99" cy="89.01" r="7.99"/><circle cx="75.16" cy="89.01" r="7.99"/><circle cx="74.32" cy="89.01" r="7.99"/><circle cx="73.47" cy="89.01" r="7.99"/><circle cx="72.61" cy="89.01" r="7.99"/>
      <circle cx="71.74" cy="89.01" r="7.99"/><circle cx="70.86" cy="89.01" r="7.99"/><circle cx="69.96" cy="89.01" r="7.99"/><circle cx="69.06" cy="89.01" r="7.99"/><circle cx="68.15" cy="89.01" r="7.99"/><circle cx="67.22" cy="89.01" r="7.99"/><circle cx="66.29" cy="89.01" r="7.99"/><circle cx="65.35" cy="89.01" r="7.99"/>
      <circle cx="64.39" cy="89.01" r="7.99"/><circle cx="63.43" cy="89.01" r="7.99"/><circle cx="62.45" cy="89.01" r="7.99"/><circle cx="61.47" cy="89.01" r="7.99"/><circle cx="60.48" cy="89.01" r="7.99"/><circle cx="59.47" cy="89.01" r="7.99"/><circle cx="58.46" cy="89.01" r="7.99"/><circle cx="57.44" cy="89.01" r="7.99"/>
      <circle cx="56.4" cy="89.01" r="7.99"/><circle cx="55.36" cy="89.01" r="7.99"/>
      <g transform="rotate(5 29.84 84)">
      <path d="M11.11 61.9 L13.95 54.63 Q17.22 46.26 22.49 48.9 L27.08 51.19 Z" stroke-width="1.6"/>
      <path d="M48.57 61.9 L45.73 54.63 Q42.46 46.26 37.19 48.9 L32.6 51.19 Z" stroke-width="1.6"/>
      <path d="M50.05 67 L50.08 68.11 L50.02 69.22 L49.87 70.32 L49.64 71.4 L49.33 72.46 L48.93 73.51 L48.45 74.52 L47.88 75.5 L47.23 76.44 L46.5 77.35 L45.69 78.21 L44.8 79.02 L43.84 79.78 L42.81 80.49 L41.71 81.13 L40.56 81.72 L39.35 82.25 L38.08 82.71 L36.78 83.1 L35.44 83.42 L34.06 83.67 L32.67 83.85 L31.26 83.96 L29.84 84 L28.42 83.96 L27.01 83.85 L25.62 83.67 L24.24 83.42 L22.9 83.1 L21.6 82.71 L20.33 82.25 L19.12 81.72 L17.97 81.13 L16.87 80.49 L15.84 79.78 L14.88 79.02 L13.99 78.21 L13.18 77.35 L12.45 76.44 L11.8 75.5 L11.23 74.52 L10.75 73.51 L10.35 72.46 L10.04 71.4 L9.81 70.32 L9.66 69.22 L9.6 68.11 L9.63 67 L9.73 65.89 L9.92 64.79 L10.19 63.71 L10.53 62.65 L10.95 61.61 L11.45 60.59 L12.02 59.61 L12.66 58.67 L13.36 57.77 L14.14 56.9 L14.97 56.09 L15.87 55.32 L16.82 54.6 L17.82 53.94 L18.88 53.34 L19.98 52.79 L21.12 52.3 L22.29 51.87 L23.5 51.51 L24.74 51.21 L25.99 50.98 L27.27 50.81 L28.55 50.71 L29.84 50.68 L31.13 50.71 L32.41 50.81 L33.69 50.98 L34.94 51.21 L36.18 51.51 L37.39 51.87 L38.56 52.3 L39.7 52.79 L40.8 53.34 L41.86 53.94 L42.86 54.6 L43.81 55.32 L44.71 56.09 L45.54 56.9 L46.32 57.77 L47.02 58.67 L47.66 59.61 L48.23 60.59 L48.73 61.61 L49.15 62.65 L49.49 63.71 L49.76 64.79 L49.95 65.89Z"/>
      </g>
      <g transform="rotate(-3 20.5 90)"><path d="M15.1 90 L15.7 107 Q15.6 113.2 20.5 113.4 Q25.4 113.2 25.3 107 L25.9 90 Z"/></g>
      <g transform="rotate(3 41.5 90)"><path d="M36.1 90 L36.7 110 Q36.6 116.2 41.5 116.4 Q46.4 116.2 46.3 110 L46.9 90 Z"/></g>
      </g>
      <g transform="rotate(5 29.84 84)">
      <circle cx="20.4" cy="68.2" r="4.8" fill="var(--color-cat-iris)"/>
      <circle cx="20.3" cy="69.6" r="3.26" fill="var(--color-cat-pupil)"/>
      <circle cx="19" cy="68" r="1.44" fill="var(--color-cat-catch-light)"/>
      <path d="M14.5 69.7 Q20.4 65.3 26.3 69.7 L26.3 62.3 L14.5 62.3 Z" fill="var(--color-cat-body)"/>
      <circle cx="37.7" cy="68.2" r="4.8" fill="var(--color-cat-iris)"/>
      <circle cx="37.6" cy="69.6" r="3.26" fill="var(--color-cat-pupil)"/>
      <circle cx="36.3" cy="68" r="1.44" fill="var(--color-cat-catch-light)"/>
      <path d="M31.8 69.7 Q37.7 65.3 43.6 69.7 L43.6 62.3 L31.8 62.3 Z" fill="var(--color-cat-body)"/>
      </g>
    `,
  pounce: `
      <g fill="var(--color-cat-body)" stroke="var(--color-cat-body)" stroke-width="0" stroke-linejoin="round" stroke-linecap="round" filter="url(#cat-grain)">
      <circle cx="92" cy="67" r="5"/><circle cx="92.41" cy="66.51" r="5.07"/><circle cx="92.8" cy="66.02" r="5.15"/><circle cx="93.18" cy="65.53" r="5.22"/><circle cx="93.54" cy="65.05" r="5.29"/><circle cx="93.88" cy="64.56" r="5.37"/><circle cx="94.21" cy="64.07" r="5.44"/><circle cx="94.52" cy="63.58" r="5.51"/>
      <circle cx="94.81" cy="63.09" r="5.58"/><circle cx="95.1" cy="62.61" r="5.66"/><circle cx="95.36" cy="62.12" r="5.73"/><circle cx="95.62" cy="61.63" r="5.8"/><circle cx="95.86" cy="61.14" r="5.88"/><circle cx="96.09" cy="60.66" r="5.95"/><circle cx="96.3" cy="60.17" r="6.02"/><circle cx="96.5" cy="59.69" r="6.1"/>
      <circle cx="96.7" cy="59.2" r="6.17"/><circle cx="96.88" cy="58.71" r="6.24"/><circle cx="97.05" cy="58.23" r="6.32"/><circle cx="97.21" cy="57.74" r="6.39"/><circle cx="97.36" cy="57.26" r="6.46"/><circle cx="97.5" cy="56.77" r="6.53"/><circle cx="97.63" cy="56.29" r="6.61"/><circle cx="97.75" cy="55.81" r="6.68"/>
      <circle cx="97.86" cy="55.32" r="6.75"/><circle cx="97.97" cy="54.84" r="6.83"/><circle cx="98.07" cy="54.36" r="6.9"/><circle cx="98.16" cy="53.88" r="6.97"/><circle cx="98.24" cy="53.39" r="7.05"/><circle cx="98.32" cy="52.91" r="7.12"/><circle cx="98.39" cy="52.43" r="7.19"/><circle cx="98.46" cy="51.95" r="7.27"/>
      <circle cx="98.52" cy="51.48" r="7.34"/><circle cx="98.58" cy="51" r="7.41"/><circle cx="98.64" cy="50.52" r="7.49"/><circle cx="98.69" cy="50.04" r="7.56"/><circle cx="98.73" cy="49.57" r="7.63"/><circle cx="98.78" cy="49.09" r="7.7"/><circle cx="98.82" cy="48.61" r="7.78"/><circle cx="98.86" cy="48.14" r="7.85"/>
      <circle cx="98.89" cy="47.67" r="7.92"/><circle cx="98.93" cy="47.19" r="8"/><circle cx="98.97" cy="46.72" r="8.07"/><circle cx="99" cy="46.25" r="8.14"/><circle cx="99.03" cy="45.78" r="8.22"/><circle cx="99.07" cy="45.31" r="8.29"/><circle cx="99.11" cy="44.84" r="8.36"/><circle cx="99.14" cy="44.37" r="8.44"/>
      <circle cx="99.18" cy="43.91" r="8.51"/><circle cx="99.22" cy="43.44" r="8.58"/><circle cx="99.27" cy="42.97" r="8.65"/><circle cx="99.31" cy="42.51" r="8.73"/><circle cx="99.36" cy="42.05" r="8.8"/><circle cx="99.42" cy="41.58" r="8.87"/><circle cx="99.48" cy="41.12" r="8.95"/><circle cx="99.54" cy="40.66" r="9.02"/>
      <circle cx="99.61" cy="40.2" r="9.09"/><circle cx="99.68" cy="39.75" r="9.17"/><circle cx="99.76" cy="39.29" r="9.24"/><circle cx="99.84" cy="38.83" r="9.31"/><circle cx="99.93" cy="38.38" r="9.39"/><circle cx="100.03" cy="37.92" r="9.4"/><circle cx="100.14" cy="37.47" r="9.4"/><circle cx="100.25" cy="37.02" r="9.4"/>
      <circle cx="100.37" cy="36.57" r="9.4"/><circle cx="100.5" cy="36.12" r="9.4"/><circle cx="100.64" cy="35.67" r="9.4"/><circle cx="100.79" cy="35.22" r="9.4"/><circle cx="100.95" cy="34.78" r="9.4"/><circle cx="101.12" cy="34.34" r="9.4"/><circle cx="101.3" cy="33.89" r="9.4"/><circle cx="101.5" cy="33.45" r="9.4"/>
      <circle cx="101.7" cy="33.01" r="9.4"/><circle cx="101.91" cy="32.57" r="9.4"/><circle cx="102.14" cy="32.13" r="9.4"/><circle cx="102.38" cy="31.7" r="9.4"/><circle cx="102.64" cy="31.26" r="9.37"/><circle cx="102.9" cy="30.83" r="9.28"/><circle cx="103.19" cy="30.4" r="9.19"/><circle cx="103.48" cy="29.97" r="9.1"/>
      <circle cx="103.79" cy="29.54" r="9.01"/><circle cx="104.12" cy="29.11" r="8.92"/><circle cx="104.46" cy="28.69" r="8.82"/><circle cx="104.82" cy="28.26" r="8.73"/><circle cx="105.2" cy="27.84" r="8.64"/><circle cx="105.59" cy="27.42" r="8.55"/><circle cx="106" cy="27" r="8.46"/>
      <ellipse cx="86" cy="84" rx="13.92" ry="11.5"/>
      <ellipse cx="84" cy="93.8" rx="7" ry="3.4"/>
      <path d="M46 83 Q64 81 82 69" fill="none" stroke-width="23.2"/>
      <ellipse cx="44" cy="93.8" rx="6.5" ry="3.4"/>
      <path d="M38 83 Q26 75 20 67" fill="none" stroke-width="6.2"/>
      <circle cx="19" cy="66" r="3.9"/>
      <g transform="rotate(-6 36 86.66)">
      <path d="M17.64 65 L20.46 57.8 Q23.63 49.67 28.75 52.23 L33.29 54.51 Z" stroke-width="1.6"/>
      <path d="M54.36 65 L51.54 57.8 Q48.37 49.67 43.25 52.23 L38.71 54.51 Z" stroke-width="1.6"/>
      <path d="M55.81 70 L55.83 71.09 L55.77 72.17 L55.63 73.25 L55.41 74.31 L55.1 75.36 L54.71 76.38 L54.23 77.37 L53.68 78.33 L53.04 79.26 L52.32 80.14 L51.53 80.98 L50.66 81.78 L49.72 82.53 L48.71 83.22 L47.64 83.85 L46.5 84.43 L45.32 84.94 L44.08 85.39 L42.8 85.78 L41.49 86.09 L40.14 86.34 L38.77 86.52 L37.39 86.62 L36 86.66 L34.61 86.62 L33.23 86.52 L31.86 86.34 L30.51 86.09 L29.2 85.78 L27.92 85.39 L26.68 84.94 L25.5 84.43 L24.36 83.85 L23.29 83.22 L22.28 82.53 L21.34 81.78 L20.47 80.98 L19.68 80.14 L18.96 79.26 L18.32 78.33 L17.77 77.37 L17.29 76.38 L16.9 75.36 L16.59 74.31 L16.37 73.25 L16.23 72.17 L16.17 71.09 L16.19 70 L16.29 68.91 L16.48 67.84 L16.74 66.78 L17.08 65.73 L17.49 64.71 L17.98 63.72 L18.53 62.76 L19.16 61.84 L19.85 60.95 L20.61 60.1 L21.43 59.31 L22.31 58.55 L23.24 57.85 L24.22 57.2 L25.26 56.61 L26.33 56.07 L27.45 55.59 L28.6 55.18 L29.79 54.82 L31 54.53 L32.23 54.3 L33.48 54.14 L34.74 54.04 L36 54.01 L37.26 54.04 L38.52 54.14 L39.77 54.3 L41 54.53 L42.21 54.82 L43.4 55.18 L44.55 55.59 L45.67 56.07 L46.74 56.61 L47.78 57.2 L48.76 57.85 L49.69 58.55 L50.57 59.31 L51.39 60.1 L52.15 60.95 L52.84 61.84 L53.47 62.76 L54.02 63.72 L54.51 64.71 L54.92 65.73 L55.26 66.78 L55.52 67.84 L55.71 68.91Z"/>
      </g>
      </g>
      <g transform="rotate(-6 36 86.66)">
      <circle cx="26.3" cy="71.67" r="4.7" fill="var(--color-cat-iris)"/>
      <circle cx="25.36" cy="70.63" r="3.77" fill="var(--color-cat-pupil)"/>
      <circle cx="23.77" cy="68.89" r="1.41" fill="var(--color-cat-catch-light)"/>
      <circle cx="43.3" cy="71.67" r="4.7" fill="var(--color-cat-iris)"/>
      <circle cx="42.36" cy="70.63" r="3.77" fill="var(--color-cat-pupil)"/>
      <circle cx="40.78" cy="68.89" r="1.41" fill="var(--color-cat-catch-light)"/>
      </g>
    `,
  curled: `
      <g fill="var(--color-cat-body)" stroke="var(--color-cat-body)" stroke-width="0" stroke-linejoin="round" stroke-linecap="round" filter="url(#cat-grain)">
      <ellipse cx="64" cy="83" rx="39.44" ry="14.5"/>
      <circle cx="88" cy="77" r="4.75"/><circle cx="88.55" cy="77.3" r="4.79"/><circle cx="89.07" cy="77.6" r="4.83"/><circle cx="89.58" cy="77.89" r="4.86"/><circle cx="90.07" cy="78.19" r="4.9"/><circle cx="90.54" cy="78.48" r="4.94"/><circle cx="90.99" cy="78.77" r="4.98"/><circle cx="91.41" cy="79.05" r="5.02"/>
      <circle cx="91.82" cy="79.34" r="5.05"/><circle cx="92.22" cy="79.62" r="5.09"/><circle cx="92.59" cy="79.91" r="5.13"/><circle cx="92.94" cy="80.18" r="5.17"/><circle cx="93.28" cy="80.46" r="5.2"/><circle cx="93.59" cy="80.74" r="5.24"/><circle cx="93.89" cy="81.01" r="5.28"/><circle cx="94.18" cy="81.28" r="5.32"/>
      <circle cx="94.44" cy="81.55" r="5.36"/><circle cx="94.68" cy="81.82" r="5.39"/><circle cx="94.91" cy="82.09" r="5.43"/><circle cx="95.12" cy="82.35" r="5.47"/><circle cx="95.32" cy="82.61" r="5.51"/><circle cx="95.49" cy="82.87" r="5.54"/><circle cx="95.65" cy="83.12" r="5.58"/><circle cx="95.8" cy="83.38" r="5.62"/>
      <circle cx="95.93" cy="83.63" r="5.66"/><circle cx="96.04" cy="83.88" r="5.7"/><circle cx="96.13" cy="84.13" r="5.73"/><circle cx="96.21" cy="84.37" r="5.77"/><circle cx="96.27" cy="84.62" r="5.81"/><circle cx="96.32" cy="84.86" r="5.85"/><circle cx="96.35" cy="85.09" r="5.89"/><circle cx="96.37" cy="85.33" r="5.92"/>
      <circle cx="96.37" cy="85.56" r="5.96"/><circle cx="96.35" cy="85.8" r="6"/><circle cx="96.32" cy="86.02" r="6.04"/><circle cx="96.28" cy="86.25" r="6.08"/><circle cx="96.22" cy="86.47" r="6.11"/><circle cx="96.15" cy="86.7" r="6.15"/><circle cx="96.06" cy="86.91" r="6.19"/><circle cx="95.96" cy="87.13" r="6.23"/>
      <circle cx="95.85" cy="87.34" r="6.26"/><circle cx="95.72" cy="87.56" r="6.3"/><circle cx="95.58" cy="87.76" r="6.34"/><circle cx="95.42" cy="87.97" r="6.38"/><circle cx="95.25" cy="88.17" r="6.42"/><circle cx="95.07" cy="88.37" r="6.45"/><circle cx="94.88" cy="88.57" r="6.49"/><circle cx="94.67" cy="88.77" r="6.53"/>
      <circle cx="94.45" cy="88.96" r="6.57"/><circle cx="94.22" cy="89.15" r="6.61"/><circle cx="93.97" cy="89.34" r="6.64"/><circle cx="93.72" cy="89.52" r="6.68"/><circle cx="93.45" cy="89.71" r="6.72"/><circle cx="93.17" cy="89.89" r="6.76"/><circle cx="92.87" cy="90.06" r="6.79"/><circle cx="92.57" cy="90.17" r="6.83"/>
      <circle cx="92.26" cy="90.13" r="6.87"/><circle cx="91.93" cy="90.09" r="6.91"/><circle cx="91.59" cy="90.05" r="6.95"/><circle cx="91.24" cy="90.02" r="6.98"/><circle cx="90.89" cy="89.98" r="7.02"/><circle cx="90.52" cy="89.94" r="7.06"/><circle cx="90.14" cy="89.9" r="7.1"/><circle cx="89.75" cy="89.86" r="7.14"/>
      <circle cx="89.35" cy="89.83" r="7.17"/><circle cx="88.94" cy="89.79" r="7.21"/><circle cx="88.52" cy="89.75" r="7.25"/><circle cx="88.09" cy="89.71" r="7.29"/><circle cx="87.65" cy="89.68" r="7.32"/><circle cx="87.21" cy="89.64" r="7.36"/><circle cx="86.75" cy="89.6" r="7.4"/><circle cx="86.28" cy="89.56" r="7.44"/>
      <circle cx="85.81" cy="89.52" r="7.48"/><circle cx="85.33" cy="89.49" r="7.51"/><circle cx="84.84" cy="89.45" r="7.55"/><circle cx="84.34" cy="89.41" r="7.59"/><circle cx="83.83" cy="89.37" r="7.63"/><circle cx="83.32" cy="89.33" r="7.67"/><circle cx="82.79" cy="89.3" r="7.7"/><circle cx="82.26" cy="89.26" r="7.74"/>
      <circle cx="81.73" cy="89.22" r="7.78"/><circle cx="81.18" cy="89.18" r="7.82"/><circle cx="80.63" cy="89.15" r="7.85"/><circle cx="80.07" cy="89.11" r="7.89"/><circle cx="79.5" cy="89.07" r="7.93"/><circle cx="78.93" cy="89.03" r="7.97"/><circle cx="78.35" cy="88.99" r="8.01"/><circle cx="77.77" cy="88.96" r="8.04"/>
      <circle cx="77.18" cy="88.92" r="8.08"/><circle cx="76.58" cy="88.88" r="8.12"/><circle cx="75.98" cy="88.84" r="8.16"/><circle cx="75.37" cy="88.81" r="8.2"/><circle cx="74.75" cy="88.77" r="8.23"/><circle cx="74.13" cy="88.73" r="8.27"/><circle cx="73.51" cy="88.69" r="8.31"/><circle cx="72.88" cy="88.65" r="8.35"/>
      <circle cx="72.24" cy="88.62" r="8.38"/><circle cx="71.61" cy="88.58" r="8.42"/><circle cx="70.96" cy="88.54" r="8.46"/><circle cx="70.31" cy="88.54" r="8.46"/><circle cx="69.66" cy="88.54" r="8.46"/><circle cx="69.01" cy="88.54" r="8.46"/><circle cx="68.35" cy="88.54" r="8.46"/><circle cx="67.68" cy="88.54" r="8.46"/>
      <circle cx="67.01" cy="88.54" r="8.46"/><circle cx="66.34" cy="88.54" r="8.46"/><circle cx="65.67" cy="88.54" r="8.46"/><circle cx="64.99" cy="88.54" r="8.46"/><circle cx="64.31" cy="88.54" r="8.46"/><circle cx="63.63" cy="88.54" r="8.46"/><circle cx="62.95" cy="88.54" r="8.46"/><circle cx="62.26" cy="88.54" r="8.46"/>
      <circle cx="61.57" cy="88.54" r="8.46"/><circle cx="60.88" cy="88.54" r="8.46"/><circle cx="60.18" cy="88.54" r="8.46"/><circle cx="59.49" cy="88.54" r="8.46"/><circle cx="58.79" cy="88.54" r="8.46"/><circle cx="58.09" cy="88.54" r="8.46"/><circle cx="57.39" cy="88.54" r="8.46"/><circle cx="56.69" cy="88.54" r="8.46"/>
      <circle cx="55.99" cy="88.54" r="8.46"/><circle cx="55.29" cy="88.54" r="8.46"/><circle cx="54.58" cy="88.54" r="8.46"/><circle cx="53.88" cy="88.54" r="8.46"/><circle cx="53.17" cy="88.58" r="8.42"/><circle cx="52.47" cy="88.63" r="8.37"/><circle cx="51.77" cy="88.68" r="8.32"/><circle cx="51.06" cy="88.73" r="8.27"/>
      <circle cx="50.36" cy="88.78" r="8.22"/><circle cx="49.66" cy="88.83" r="8.17"/><circle cx="48.95" cy="88.88" r="8.12"/><circle cx="48.25" cy="88.93" r="8.07"/><circle cx="47.55" cy="88.98" r="8.02"/><circle cx="46.85" cy="89.03" r="7.97"/><circle cx="46.15" cy="89.08" r="7.92"/><circle cx="45.46" cy="89.13" r="7.87"/>
      <circle cx="44.76" cy="89.18" r="7.82"/><circle cx="44.07" cy="89.23" r="7.77"/><circle cx="43.38" cy="89.29" r="7.71"/><circle cx="42.69" cy="89.34" r="7.66"/><circle cx="42" cy="89.39" r="7.61"/>
      <g transform="rotate(14 29.2 95.15)">
      <path d="M11.4 74.16 L14.18 67.64 Q17.21 60.51 22.1 62.32 L26.58 63.98 Z" stroke-width="1.6"/>
      <path d="M47 74.16 L44.22 67.64 Q41.19 60.51 36.3 62.32 L31.82 63.98 Z" stroke-width="1.6"/>
      <path d="M48.4 79 L48.42 80.06 L48.37 81.11 L48.23 82.15 L48.01 83.18 L47.71 84.19 L47.34 85.18 L46.88 86.14 L46.34 87.08 L45.72 87.97 L45.02 88.83 L44.25 89.65 L43.41 90.42 L42.5 91.14 L41.52 91.81 L40.48 92.43 L39.38 92.99 L38.23 93.48 L37.03 93.92 L35.79 94.29 L34.52 94.6 L33.21 94.84 L31.89 95.01 L30.55 95.12 L29.2 95.15 L27.85 95.12 L26.51 95.01 L25.19 94.84 L23.88 94.6 L22.61 94.29 L21.37 93.92 L20.17 93.48 L19.02 92.99 L17.92 92.43 L16.88 91.81 L15.9 91.14 L14.99 90.42 L14.15 89.65 L13.38 88.83 L12.68 87.97 L12.06 87.08 L11.52 86.14 L11.06 85.18 L10.69 84.19 L10.39 83.18 L10.17 82.15 L10.03 81.11 L9.98 80.06 L10 79 L10.1 77.95 L10.28 76.9 L10.53 75.87 L10.86 74.86 L11.26 73.88 L11.73 72.91 L12.27 71.98 L12.87 71.09 L13.55 70.23 L14.28 69.41 L15.07 68.63 L15.92 67.9 L16.83 67.22 L17.78 66.59 L18.78 66.02 L19.83 65.5 L20.91 65.04 L22.03 64.63 L23.18 64.29 L24.35 64 L25.55 63.78 L26.75 63.62 L27.97 63.53 L29.2 63.5 L30.43 63.53 L31.65 63.62 L32.85 63.78 L34.05 64 L35.22 64.29 L36.37 64.63 L37.49 65.04 L38.57 65.5 L39.62 66.02 L40.62 66.59 L41.57 67.22 L42.48 67.9 L43.33 68.63 L44.12 69.41 L44.85 70.23 L45.53 71.09 L46.13 71.98 L46.67 72.91 L47.14 73.88 L47.54 74.86 L47.87 75.87 L48.12 76.9 L48.3 77.95Z"/>
      </g>
      </g>
      <g transform="rotate(14 29.2 95.15)">
      <path d="M16.13 80.39 Q20.46 84.49 24.79 80.39" fill="none" stroke="var(--color-cat-iris)" stroke-opacity=".8" stroke-width="1.82" stroke-linecap="round"/>
      <path d="M32.61 80.39 Q36.94 84.49 41.27 80.39" fill="none" stroke="var(--color-cat-iris)" stroke-opacity=".8" stroke-width="1.82" stroke-linecap="round"/>
      </g>
      <g data-cat-sleep fill="none" stroke="var(--color-text-muted)" stroke-linecap="round" stroke-linejoin="round">
      <path d="M47.6 50.4 H53.2 L47.6 57 H53.2" stroke-width="1.3"/>
      <path d="M55.6 39.6 H63.6 L55.6 47.2 H63.6" stroke-width="1.6"/>
      </g>
    `,
  purring: `
      <g fill="var(--color-cat-body)" stroke="var(--color-cat-body)" stroke-width="0" stroke-linejoin="round" stroke-linecap="round" filter="url(#cat-grain)">
      <circle cx="73.05" cy="92" r="5"/><circle cx="73.74" cy="91.93" r="5.07"/><circle cx="74.42" cy="91.87" r="5.13"/><circle cx="75.1" cy="91.8" r="5.2"/><circle cx="75.76" cy="91.74" r="5.26"/><circle cx="76.42" cy="91.67" r="5.33"/><circle cx="77.07" cy="91.6" r="5.4"/><circle cx="77.72" cy="91.54" r="5.46"/>
      <circle cx="78.35" cy="91.47" r="5.53"/><circle cx="78.98" cy="91.4" r="5.6"/><circle cx="79.6" cy="91.34" r="5.66"/><circle cx="80.21" cy="91.27" r="5.73"/><circle cx="80.82" cy="91.21" r="5.79"/><circle cx="81.41" cy="91.14" r="5.86"/><circle cx="82" cy="91.07" r="5.93"/><circle cx="82.58" cy="91.01" r="5.99"/>
      <circle cx="83.16" cy="90.94" r="6.06"/><circle cx="83.72" cy="90.88" r="6.12"/><circle cx="84.28" cy="90.81" r="6.19"/><circle cx="84.82" cy="90.74" r="6.26"/><circle cx="85.36" cy="90.68" r="6.32"/><circle cx="85.89" cy="90.61" r="6.39"/><circle cx="86.41" cy="90.54" r="6.46"/><circle cx="86.93" cy="90.48" r="6.52"/>
      <circle cx="87.43" cy="90.41" r="6.59"/><circle cx="87.93" cy="90.35" r="6.65"/><circle cx="88.41" cy="90.28" r="6.72"/><circle cx="88.89" cy="90.21" r="6.79"/><circle cx="89.36" cy="90.15" r="6.85"/><circle cx="89.82" cy="90.08" r="6.92"/><circle cx="90.27" cy="90.02" r="6.98"/><circle cx="90.72" cy="89.95" r="7.05"/>
      <circle cx="91.15" cy="89.88" r="7.12"/><circle cx="91.57" cy="89.82" r="7.18"/><circle cx="91.99" cy="89.75" r="7.25"/><circle cx="92.39" cy="89.68" r="7.32"/><circle cx="92.79" cy="89.62" r="7.38"/><circle cx="93.18" cy="89.55" r="7.45"/><circle cx="93.55" cy="89.49" r="7.51"/><circle cx="93.92" cy="89.42" r="7.58"/>
      <circle cx="94.28" cy="89.18" r="7.65"/><circle cx="94.63" cy="88.91" r="7.71"/><circle cx="94.97" cy="88.63" r="7.78"/><circle cx="95.29" cy="88.35" r="7.85"/><circle cx="95.61" cy="88.06" r="7.91"/><circle cx="95.92" cy="87.77" r="7.98"/><circle cx="96.22" cy="87.47" r="8.04"/><circle cx="96.51" cy="87.16" r="8.11"/>
      <circle cx="96.79" cy="86.84" r="8.18"/><circle cx="97.06" cy="86.52" r="8.24"/><circle cx="97.32" cy="86.19" r="8.31"/><circle cx="97.56" cy="85.85" r="8.37"/><circle cx="97.8" cy="85.51" r="8.44"/><circle cx="98.03" cy="85.16" r="8.51"/><circle cx="98.25" cy="84.81" r="8.57"/><circle cx="98.45" cy="84.45" r="8.64"/>
      <circle cx="98.65" cy="84.08" r="8.71"/><circle cx="98.83" cy="83.71" r="8.77"/><circle cx="99.01" cy="83.33" r="8.84"/><circle cx="99.17" cy="82.95" r="8.9"/><circle cx="99.33" cy="82.56" r="8.97"/><circle cx="99.47" cy="82.17" r="9.04"/><circle cx="99.6" cy="81.76" r="9.1"/><circle cx="99.72" cy="81.36" r="9.17"/>
      <circle cx="99.83" cy="80.95" r="9.23"/><circle cx="99.93" cy="80.53" r="9.3"/><circle cx="100.01" cy="80.11" r="9.37"/><circle cx="100.09" cy="79.68" r="9.4"/><circle cx="100.15" cy="79.25" r="9.4"/><circle cx="100.21" cy="78.81" r="9.4"/><circle cx="100.25" cy="78.37" r="9.4"/><circle cx="100.28" cy="77.92" r="9.4"/>
      <circle cx="100.3" cy="77.47" r="9.4"/><circle cx="100.31" cy="77.02" r="9.4"/><circle cx="100.3" cy="76.56" r="9.4"/><circle cx="100.29" cy="76.09" r="9.4"/><circle cx="100.26" cy="75.62" r="9.4"/><circle cx="100.22" cy="75.15" r="9.4"/><circle cx="100.17" cy="74.67" r="9.4"/><circle cx="100.1" cy="74.19" r="9.4"/>
      <circle cx="100.03" cy="73.71" r="9.4"/><circle cx="99.94" cy="73.22" r="9.4"/><circle cx="99.84" cy="72.72" r="9.4"/><circle cx="99.73" cy="72.23" r="9.4"/><circle cx="99.6" cy="71.73" r="9.37"/><circle cx="99.47" cy="71.22" r="9.28"/><circle cx="99.32" cy="70.71" r="9.2"/><circle cx="99.16" cy="70.2" r="9.12"/>
      <circle cx="98.98" cy="69.69" r="9.04"/><circle cx="98.8" cy="69.17" r="8.95"/><circle cx="98.6" cy="68.65" r="8.87"/><circle cx="98.39" cy="68.13" r="8.79"/><circle cx="98.16" cy="67.6" r="8.71"/><circle cx="97.92" cy="67.07" r="8.62"/><circle cx="97.67" cy="66.54" r="8.54"/><circle cx="97.41" cy="66" r="8.46"/>
      <path d="M43.82 97 C29.69 92 28.72 67 42.6 60 C52.35 53 69.4 55 76.71 70 C84.74 84 85.72 94 73.54 97 Z"/>
      <ellipse cx="45.77" cy="93.8" rx="6.68" ry="3.6"/>
      <ellipse cx="58.44" cy="93.8" rx="6.68" ry="3.6"/>
      <g transform="rotate(-13.5 51.62 63.5)">
      <path d="M32.88 41.4 L35.72 34.13 Q38.99 25.76 44.27 28.4 L48.85 30.69 Z" stroke-width="1.6"/>
      <path d="M70.35 41.4 L67.51 34.13 Q64.24 25.76 58.96 28.4 L54.38 30.69 Z" stroke-width="1.6"/>
      <path d="M71.83 46.5 L71.85 47.61 L71.79 48.72 L71.65 49.82 L71.42 50.9 L71.1 51.96 L70.7 53.01 L70.22 54.02 L69.65 55 L69 55.94 L68.27 56.85 L67.46 57.71 L66.58 58.52 L65.62 59.28 L64.59 59.99 L63.49 60.63 L62.33 61.22 L61.12 61.75 L59.86 62.21 L58.55 62.6 L57.21 62.92 L55.84 63.17 L54.44 63.35 L53.03 63.46 L51.62 63.5 L50.2 63.46 L48.79 63.35 L47.39 63.17 L46.02 62.92 L44.68 62.6 L43.37 62.21 L42.11 61.75 L40.9 61.22 L39.74 60.63 L38.65 59.99 L37.62 59.28 L36.66 58.52 L35.77 57.71 L34.96 56.85 L34.23 55.94 L33.58 55 L33.01 54.02 L32.53 53.01 L32.13 51.96 L31.81 50.9 L31.58 49.82 L31.44 48.72 L31.38 47.61 L31.4 46.5 L31.51 45.39 L31.69 44.29 L31.96 43.21 L32.31 42.15 L32.73 41.11 L33.22 40.09 L33.79 39.11 L34.43 38.17 L35.14 37.27 L35.91 36.4 L36.75 35.59 L37.64 34.82 L38.59 34.1 L39.6 33.44 L40.65 32.84 L41.75 32.29 L42.89 31.8 L44.07 31.37 L45.28 31.01 L46.51 30.71 L47.77 30.48 L49.04 30.31 L50.33 30.21 L51.62 30.18 L52.9 30.21 L54.19 30.31 L55.46 30.48 L56.72 30.71 L57.95 31.01 L59.16 31.37 L60.34 31.8 L61.48 32.29 L62.58 32.84 L63.63 33.44 L64.64 34.1 L65.59 34.82 L66.48 35.59 L67.32 36.4 L68.09 37.27 L68.8 38.17 L69.44 39.11 L70.01 40.09 L70.5 41.11 L70.92 42.15 L71.27 43.21 L71.54 44.29 L71.72 45.39Z"/>
      </g>
      </g>
      <g transform="rotate(-13.5 51.62 63.5)">
      <path d="M37.38 49.88 Q41.94 43.16 46.5 49.88" fill="none" stroke="var(--color-cat-iris)" stroke-width="2.21" stroke-linecap="round"/>
      <path d="M54.73 49.88 Q59.29 43.16 63.85 49.88" fill="none" stroke="var(--color-cat-iris)" stroke-width="2.21" stroke-linecap="round"/>
      </g>
      <g data-cat-purr fill="none" stroke="var(--color-purr-lines)" stroke-opacity=".7" stroke-width="1.6" stroke-linecap="round">
      <path d="M26.9 42.5 q-3.5 5.5 0 11"/>
      <path d="M21.4 39 q-5.5 9 0 18"/>
      <path d="M76.34 42.5 q3.5 5.5 0 11"/>
      <path d="M81.84 39 q5.5 9 0 18"/>
      </g>
    `,
  'sits-up': `
      <g fill="var(--color-cat-body)" stroke="var(--color-cat-body)" stroke-width="0" stroke-linejoin="round" stroke-linecap="round" filter="url(#cat-grain)">
      <circle cx="85.49" cy="89" r="5"/><circle cx="85.96" cy="88.83" r="5.06"/><circle cx="86.43" cy="88.66" r="5.11"/><circle cx="86.89" cy="88.46" r="5.17"/><circle cx="87.34" cy="88.25" r="5.22"/><circle cx="87.77" cy="88.03" r="5.28"/><circle cx="88.2" cy="87.8" r="5.33"/><circle cx="88.62" cy="87.55" r="5.39"/>
      <circle cx="89.03" cy="87.29" r="5.44"/><circle cx="89.43" cy="87.01" r="5.5"/><circle cx="89.83" cy="86.73" r="5.55"/><circle cx="90.21" cy="86.43" r="5.61"/><circle cx="90.58" cy="86.12" r="5.66"/><circle cx="90.95" cy="85.79" r="5.72"/><circle cx="91.31" cy="85.46" r="5.77"/><circle cx="91.65" cy="85.12" r="5.83"/>
      <circle cx="91.99" cy="84.76" r="5.88"/><circle cx="92.32" cy="84.39" r="5.94"/><circle cx="92.65" cy="84.02" r="5.99"/><circle cx="92.96" cy="83.63" r="6.05"/><circle cx="93.26" cy="83.23" r="6.1"/><circle cx="93.56" cy="82.83" r="6.16"/><circle cx="93.85" cy="82.41" r="6.21"/><circle cx="94.13" cy="81.99" r="6.27"/>
      <circle cx="94.4" cy="81.55" r="6.32"/><circle cx="94.66" cy="81.11" r="6.38"/><circle cx="94.92" cy="80.66" r="6.43"/><circle cx="95.16" cy="80.2" r="6.49"/><circle cx="95.4" cy="79.74" r="6.54"/><circle cx="95.63" cy="79.26" r="6.6"/><circle cx="95.85" cy="78.78" r="6.65"/><circle cx="96.07" cy="78.29" r="6.71"/>
      <circle cx="96.28" cy="77.8" r="6.76"/><circle cx="96.47" cy="77.3" r="6.82"/><circle cx="96.66" cy="76.79" r="6.87"/><circle cx="96.85" cy="76.28" r="6.93"/><circle cx="97.02" cy="75.76" r="6.98"/><circle cx="97.19" cy="75.23" r="7.04"/><circle cx="97.35" cy="74.7" r="7.1"/><circle cx="97.51" cy="74.17" r="7.15"/>
      <circle cx="97.65" cy="73.63" r="7.21"/><circle cx="97.79" cy="73.09" r="7.26"/><circle cx="97.92" cy="72.54" r="7.32"/><circle cx="98.04" cy="71.99" r="7.37"/><circle cx="98.16" cy="71.43" r="7.43"/><circle cx="98.27" cy="70.87" r="7.48"/><circle cx="98.37" cy="70.31" r="7.54"/><circle cx="98.47" cy="69.75" r="7.59"/>
      <circle cx="98.55" cy="69.18" r="7.65"/><circle cx="98.63" cy="68.61" r="7.7"/><circle cx="98.71" cy="68.04" r="7.76"/><circle cx="98.78" cy="67.46" r="7.81"/><circle cx="98.84" cy="66.89" r="7.87"/><circle cx="98.89" cy="66.31" r="7.92"/><circle cx="98.94" cy="65.74" r="7.98"/><circle cx="98.98" cy="65.16" r="8.03"/>
      <circle cx="99.01" cy="64.58" r="8.09"/><circle cx="99.04" cy="64" r="8.14"/><circle cx="99.06" cy="63.42" r="8.2"/><circle cx="99.07" cy="62.84" r="8.25"/><circle cx="99.08" cy="62.26" r="8.31"/><circle cx="99.08" cy="61.69" r="8.36"/><circle cx="99.08" cy="61.11" r="8.42"/><circle cx="99.07" cy="60.54" r="8.47"/>
      <circle cx="99.05" cy="59.96" r="8.53"/><circle cx="99.03" cy="59.39" r="8.58"/><circle cx="99" cy="58.82" r="8.64"/><circle cx="98.96" cy="58.25" r="8.69"/><circle cx="98.92" cy="57.69" r="8.75"/><circle cx="98.88" cy="57.13" r="8.8"/><circle cx="98.82" cy="56.57" r="8.86"/><circle cx="98.77" cy="56.01" r="8.91"/>
      <circle cx="98.7" cy="55.46" r="8.97"/><circle cx="98.63" cy="54.91" r="9.03"/><circle cx="98.56" cy="54.37" r="9.08"/><circle cx="98.48" cy="53.83" r="9.14"/><circle cx="98.39" cy="53.3" r="9.19"/><circle cx="98.3" cy="52.77" r="9.25"/><circle cx="98.2" cy="52.24" r="9.3"/><circle cx="98.1" cy="51.72" r="9.36"/>
      <circle cx="97.99" cy="51.21" r="9.4"/><circle cx="97.88" cy="50.7" r="9.4"/><circle cx="97.76" cy="50.2" r="9.4"/><circle cx="97.64" cy="49.71" r="9.4"/><circle cx="97.51" cy="49.22" r="9.4"/><circle cx="97.37" cy="48.74" r="9.4"/><circle cx="97.24" cy="48.26" r="9.4"/><circle cx="97.09" cy="47.8" r="9.4"/>
      <circle cx="96.95" cy="47.34" r="9.4"/><circle cx="96.79" cy="46.89" r="9.4"/><circle cx="96.64" cy="46.45" r="9.4"/><circle cx="96.47" cy="46.01" r="9.4"/><circle cx="96.31" cy="45.59" r="9.4"/><circle cx="96.14" cy="45.17" r="9.4"/><circle cx="95.96" cy="44.77" r="9.4"/><circle cx="95.78" cy="44.37" r="9.4"/>
      <circle cx="95.59" cy="43.98" r="9.4"/><circle cx="95.41" cy="43.61" r="9.4"/><circle cx="95.21" cy="43.24" r="9.4"/><circle cx="95.01" cy="42.88" r="9.4"/><circle cx="94.81" cy="42.54" r="9.4"/><circle cx="94.61" cy="42.21" r="9.35"/><circle cx="94.4" cy="41.88" r="9.28"/><circle cx="94.18" cy="41.57" r="9.22"/>
      <circle cx="93.96" cy="41.27" r="9.15"/><circle cx="93.74" cy="40.99" r="9.08"/><circle cx="93.52" cy="40.71" r="9.01"/><circle cx="93.29" cy="40.45" r="8.94"/><circle cx="93.05" cy="40.2" r="8.87"/><circle cx="92.82" cy="39.97" r="8.8"/><circle cx="92.58" cy="39.75" r="8.73"/><circle cx="92.33" cy="39.54" r="8.67"/>
      <circle cx="92.08" cy="39.34" r="8.6"/><circle cx="91.83" cy="39.17" r="8.53"/><circle cx="91.58" cy="39" r="8.46"/>
      <path d="M53.82 97 C39.69 92 38.72 64.2 52.6 53 C62.35 46 79.4 48 86.71 63 C94.74 79.8 95.72 94 83.54 97 Z"/>
      <ellipse cx="55.77" cy="93.8" rx="6.68" ry="3.6"/>
      <ellipse cx="68.44" cy="93.8" rx="6.68" ry="3.6"/>
      <g transform="rotate(6 60.12 56.5)">
      <path d="M41.38 34.4 L44.22 26.65 Q47.49 17.74 52.77 20.92 L57.35 23.69 Z" stroke-width="1.6"/>
      <path d="M78.85 34.4 L76.01 26.65 Q72.74 17.74 67.46 20.92 L62.88 23.69 Z" stroke-width="1.6"/>
      <path d="M80.33 39.5 L80.35 40.61 L80.29 41.72 L80.15 42.82 L79.92 43.9 L79.6 44.96 L79.2 46.01 L78.72 47.02 L78.15 48 L77.5 48.94 L76.77 49.85 L75.96 50.71 L75.08 51.52 L74.12 52.28 L73.09 52.99 L71.99 53.63 L70.83 54.22 L69.62 54.75 L68.36 55.21 L67.05 55.6 L65.71 55.92 L64.34 56.17 L62.94 56.35 L61.53 56.46 L60.12 56.5 L58.7 56.46 L57.29 56.35 L55.89 56.17 L54.52 55.92 L53.18 55.6 L51.87 55.21 L50.61 54.75 L49.4 54.22 L48.24 53.63 L47.15 52.99 L46.12 52.28 L45.16 51.52 L44.27 50.71 L43.46 49.85 L42.73 48.94 L42.08 48 L41.51 47.02 L41.03 46.01 L40.63 44.96 L40.31 43.9 L40.08 42.82 L39.94 41.72 L39.88 40.61 L39.9 39.5 L40.01 38.39 L40.19 37.29 L40.46 36.21 L40.81 35.15 L41.23 34.11 L41.72 33.09 L42.29 32.11 L42.93 31.17 L43.64 30.27 L44.41 29.4 L45.25 28.59 L46.14 27.82 L47.09 27.1 L48.1 26.44 L49.15 25.84 L50.25 25.29 L51.39 24.8 L52.57 24.37 L53.78 24.01 L55.01 23.71 L56.27 23.48 L57.54 23.31 L58.83 23.21 L60.12 23.18 L61.4 23.21 L62.69 23.31 L63.96 23.48 L65.22 23.71 L66.45 24.01 L67.66 24.37 L68.84 24.8 L69.98 25.29 L71.08 25.84 L72.13 26.44 L73.14 27.1 L74.09 27.82 L74.98 28.59 L75.82 29.4 L76.59 30.27 L77.3 31.17 L77.94 32.11 L78.51 33.09 L79 34.11 L79.42 35.15 L79.77 36.21 L80.04 37.29 L80.22 38.39Z"/>
      </g>
      </g>
      <g transform="rotate(6 60.12 56.5)">
      <circle cx="50.24" cy="41.2" r="4.8" fill="var(--color-cat-iris)"/>
      <circle cx="49.37" cy="41.97" r="3.53" fill="var(--color-cat-pupil)"/>
      <circle cx="47.89" cy="40.35" r="1.44" fill="var(--color-cat-catch-light)"/>
      <circle cx="67.59" cy="41.2" r="4.8" fill="var(--color-cat-iris)"/>
      <circle cx="66.73" cy="41.97" r="3.53" fill="var(--color-cat-pupil)"/>
      <circle cx="65.25" cy="40.35" r="1.44" fill="var(--color-cat-catch-light)"/>
      </g>
    `,
};

// The contact shadow under each pose, in viewBox units: centre, half-width and strength.
export const shadows: Record<PoseName, { cx: number; rx: number; opacity: number }> = {
  loaf: { cx: 60.0, rx: 40.0, opacity: 1.0 },
  sitting: { cx: 60.0, rx: 40.0, opacity: 1.0 },
  lookup: { cx: 60.0, rx: 40.0, opacity: 1.0 },
  stalk: { cx: 60.0, rx: 40.0, opacity: 1.0 },
  back: { cx: 60.0, rx: 40.0, opacity: 1.0 },
  paw: { cx: 60.0, rx: 40.0, opacity: 1.0 },
  pounce: { cx: 60.0, rx: 40.0, opacity: 1.0 },
  curled: { cx: 60.0, rx: 40.0, opacity: 1.0 },
  purring: { cx: 60.0, rx: 40.0, opacity: 1.0 },
  'sits-up': { cx: 60.0, rx: 40.0, opacity: 1.0 },
};

// Poses with eye groups (`data-cat-eyes`, with a `data-cat-look` pair for each pupil): the ones that can blink and follow the cursor.
export const eyedPoses: readonly PoseName[] = ['sitting', 'lookup'];

// Where each pose is painted, in viewBox units from the box's top-left: the "Pet the cat" button covers this
// and nothing else, so it never takes a click meant for the text beside or under the cat. The mouse and the
// paws that hang below the card's top edge are not part of it.
export const hitBoxes: Record<PoseName, { x: number; y: number; w: number; h: number }> = {
  loaf: { x: 8, y: 46, w: 105, h: 51 },
  sitting: { x: 25.5, y: 25.8, w: 84.2, h: 71.6 },
  lookup: { x: 25.5, y: 25.5, w: 82, h: 72 },
  stalk: { x: 13, y: 18, w: 98, h: 80 },
  back: { x: 23, y: 33, w: 86, h: 64 },
  paw: { x: 8, y: 46, w: 106, h: 51 },
  pounce: { x: 13, y: 25, w: 98, h: 73 },
  curled: { x: 24, y: 66, w: 80, h: 32 },
  purring: { x: 25.5, y: 25.8, w: 84.2, h: 71.6 },
  'sits-up': { x: 25.5, y: 25.8, w: 84.2, h: 71.6 },
};
