import { getSpecies } from '@/lib/fishing';

/** Small flat fish illustration in the species' colours; a grey silhouette while still undiscovered */
export function FishArt({
  speciesId,
  size = 56,
  hidden = false,
}: {
  speciesId: string;
  size?: number;
  hidden?: boolean;
}) {
  const species = getSpecies(speciesId);
  const body = hidden ? '#9A9389' : (species?.color ?? '#C9CFC4');
  const accent = hidden ? '#7D776E' : (species?.accent ?? '#8E9A93');
  const long = speciesId === 'sidat' || speciesId === 'lele';
  const tall = speciesId === 'bawal' || speciesId === 'gurame';
  const ry = long ? 9 : tall ? 19 : 14;
  const rx = long ? 34 : 26;

  return (
    <svg
      width={size}
      height={size * 0.62}
      viewBox="0 0 100 62"
      aria-hidden="true"
      style={{ opacity: hidden ? 0.55 : 1 }}
    >
      <path d={`M ${50 - rx + 4} 31 L ${50 - rx - 14} ${31 - ry * 0.9} L ${50 - rx - 10} 31 L ${50 - rx - 14} ${31 + ry * 0.9} Z`} fill={accent} />
      <path d={`M 44 ${31 - ry + 2} Q 52 ${31 - ry - 9} 60 ${31 - ry + 3} Z`} fill={accent} />
      <ellipse cx="50" cy="31" rx={rx} ry={ry} fill={body} stroke={accent} strokeWidth="1.5" />
      {!hidden && speciesId.startsWith('koi') ? (
        <>
          <ellipse cx="44" cy="26" rx="7" ry="5" fill={accent} />
          <ellipse cx="58" cy="33" rx="6" ry="4" fill={accent} />
        </>
      ) : null}
      {!hidden && (speciesId === 'arwana-emas' || speciesId === 'koi-kencana' || speciesId === 'tawes') ? (
        <path d={`M ${50 - rx + 8} 31 Q 50 ${31 - ry * 0.5} ${50 + rx - 10} 31`} stroke="#FFF6D8" strokeWidth="1.6" fill="none" opacity="0.8" />
      ) : null}
      {speciesId === 'lele' && !hidden ? (
        <path d={`M ${50 + rx - 2} 33 q 8 4 12 10 M ${50 + rx - 2} 33 q 9 -1 14 2`} stroke={accent} strokeWidth="1.2" fill="none" />
      ) : null}
      <circle cx={50 + rx - 9} cy={29} r={hidden ? 0 : 2.6} fill="#1E1A16" />
      <circle cx={50 + rx - 8.3} cy={28.2} r={hidden ? 0 : 0.8} fill="#FFFFFF" />
    </svg>
  );
}
