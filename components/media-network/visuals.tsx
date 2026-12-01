import type { ChannelKey } from '@/lib/media-network/types';

/**
 * Conceptual illustrations of each advertising channel. They are drawn, not photographed, and always shown with a
 * "conceptual illustration" caption so nobody mistakes them for existing infrastructure.
 */
const Screen = ({ x, y, w, h, label }: { x: number; y: number; w: number; h: number; label?: string }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx="6" className="mn-v-bezel" />
    <rect x={x + 5} y={y + 5} width={w - 10} height={h - 10} rx="3" className="mn-v-screen" />
    <rect x={x + 14} y={y + h * 0.28} width={(w - 28) * 0.55} height={Math.max(6, h * 0.1)} rx="3" className="mn-v-ad" />
    <rect x={x + 14} y={y + h * 0.5} width={(w - 28) * 0.8} height="5" rx="2.5" className="mn-v-line" />
    <rect x={x + 14} y={y + h * 0.62} width={(w - 28) * 0.45} height="5" rx="2.5" className="mn-v-line" />
    {label && <text x={x + w - 12} y={y + h - 11} textAnchor="end" className="mn-v-tag">{label}</text>}
  </g>
);

const scenes: Record<ChannelKey, (alt: string) => React.ReactNode> = {
  websites: () => (
    <>
      <rect x="60" y="40" width="520" height="280" rx="14" className="mn-v-bezel" />
      <rect x="60" y="40" width="520" height="34" rx="14" className="mn-v-bar" />
      <circle cx="82" cy="57" r="5" className="mn-v-line" /><circle cx="100" cy="57" r="5" className="mn-v-line" /><circle cx="118" cy="57" r="5" className="mn-v-line" />
      <rect x="84" y="96" width="270" height="14" rx="7" className="mn-v-line" />
      <rect x="84" y="122" width="350" height="8" rx="4" className="mn-v-line" /><rect x="84" y="140" width="320" height="8" rx="4" className="mn-v-line" /><rect x="84" y="158" width="340" height="8" rx="4" className="mn-v-line" />
      <rect x="84" y="190" width="460" height="90" rx="8" className="mn-v-screen" />
      <rect x="400" y="96" width="144" height="120" rx="8" className="mn-v-ad" /><text x="472" y="150" textAnchor="middle" className="mn-v-tag">SPONSORED</text><text x="472" y="170" textAnchor="middle" className="mn-v-tag2">300 × 250</text>
    </>
  ),
  'hotel-tv': () => (
    <>
      <rect x="40" y="250" width="560" height="70" rx="6" className="mn-v-floor" />
      <rect x="150" y="215" width="340" height="14" rx="4" className="mn-v-line" />
      <Screen x={120} y={52} w={400} h={160} label="HOSPITALITYTV" />
      <rect x="305" y="212" width="30" height="8" className="mn-v-line" />
      <rect x="70" y="238" width="120" height="48" rx="10" className="mn-v-line" /><rect x="450" y="238" width="120" height="48" rx="10" className="mn-v-line" />
    </>
  ),
  restaurants: () => (
    <>
      <rect x="40" y="260" width="560" height="60" rx="6" className="mn-v-floor" />
      <Screen x={70} y={60} w={230} h={130} label="MENU" />
      <Screen x={340} y={80} w={90} h={160} />
      <ellipse cx="150" cy="268" rx="46" ry="12" className="mn-v-line" /><ellipse cx="260" cy="268" rx="46" ry="12" className="mn-v-line" />
      <ellipse cx="500" cy="262" rx="46" ry="12" className="mn-v-line" /><rect x="476" y="190" width="48" height="60" rx="8" className="mn-v-line" />
    </>
  ),
  'shopping-malls': () => (
    <>
      <rect x="40" y="280" width="560" height="40" className="mn-v-floor" />
      <rect x="60" y="48" width="80" height="232" rx="6" className="mn-v-line" /><rect x="500" y="48" width="80" height="232" rx="6" className="mn-v-line" />
      <Screen x={250} y={50} w={140} h={230} label="DIRECTORY" />
      <rect x="160" y="140" width="64" height="140" rx="6" className="mn-v-line" /><rect x="416" y="140" width="64" height="140" rx="6" className="mn-v-line" />
    </>
  ),
  'media-columns': () => (
    <>
      <rect x="30" y="290" width="580" height="30" className="mn-v-floor" />
      <rect x="258" y="20" width="124" height="270" rx="10" className="mn-v-bezel" /><rect x="266" y="28" width="108" height="254" rx="6" className="mn-v-screen" />
      <rect x="276" y="60" width="88" height="88" rx="6" className="mn-v-ad" /><rect x="276" y="164" width="88" height="6" rx="3" className="mn-v-line" /><rect x="276" y="180" width="60" height="6" rx="3" className="mn-v-line" />
      <rect x="110" y="220" width="70" height="70" rx="8" className="mn-v-line" /><rect x="470" y="200" width="70" height="90" rx="8" className="mn-v-line" />
    </>
  ),
  'led-boards': () => (
    <>
      <rect x="40" y="90" width="560" height="230" rx="4" className="mn-v-floor" />
      <rect x="70" y="40" width="500" height="170" rx="6" className="mn-v-bezel" />
      {Array.from({ length: 12 }).map((_, i) => Array.from({ length: 4 }).map((__, j) => <rect key={`${i}-${j}`} x={82 + i * 40} y={52 + j * 38} width="34" height="32" rx="2" className={(i + j) % 5 === 0 ? 'mn-v-ad' : 'mn-v-screen'} />))}
      <text x="320" y="238" textAnchor="middle" className="mn-v-tag">LED</text>
    </>
  ),
  'bus-stops': () => (
    <>
      <rect x="30" y="285" width="580" height="35" className="mn-v-floor" />
      <rect x="130" y="50" width="380" height="14" rx="4" className="mn-v-bezel" />
      <rect x="140" y="64" width="6" height="221" className="mn-v-line" /><rect x="494" y="64" width="6" height="221" className="mn-v-line" />
      <Screen x={420} y={80} w={74} h={190} />
      <rect x="170" y="110" width="220" height="130" rx="6" className="mn-v-glass" /><rect x="190" y="248" width="180" height="10" rx="3" className="mn-v-line" />
    </>
  ),
  terminals: () => (
    <>
      <rect x="30" y="270" width="580" height="50" className="mn-v-floor" />
      <rect x="40" y="30" width="560" height="10" className="mn-v-bezel" />
      <Screen x={80} y={44} w={200} h={110} label="DEPARTURES" /><Screen x={360} y={44} w={200} h={110} label="PARTNER MEDIA" />
      <rect x="150" y="190" width="340" height="14" rx="5" className="mn-v-line" /><rect x="170" y="215" width="300" height="40" rx="8" className="mn-v-glass" />
    </>
  ),
};

export function ChannelVisual({ channel, label }: { channel: ChannelKey; label: string }) {
  return (
    <svg viewBox="0 0 640 340" role="img" aria-label={label} className="mn-visual" focusable="false">
      <rect width="640" height="340" rx="22" className="mn-v-bg" />
      {scenes[channel](label)}
    </svg>
  );
}
