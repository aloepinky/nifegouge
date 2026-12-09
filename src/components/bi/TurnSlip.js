import React from 'react';
import { turnRate } from './biModel';

// The turn needle right of the ESIS (NATOPS §2.15.9, a vacuum instrument), drawn as the aircraft has
// it (IMG_9723): the needle is a plain white rectangle; the shape above it is the fixed white index, a
// wide top narrowing to a neck the needle's width. A standard rate turn lays the needle over until the
// top corner of its far side just meets the bottom corner of the neck (the user). The ball is not
// drawn: the model has no yaw. The ME FTI §204.1 fine-tunes the ESIS's bank with the needle.

const PIVOT = [100, 132];
const NECK = 18; // the needle's width, and the neck's
const TOP = 51; // the neck's foot, and the needle's top when centred
// The index: a straight-sided top, a taper, then the neck.
const INDEX = `M${100 - 16} 22H${100 + 16}V31L${100 + NECK / 2} 39V${TOP}H${100 - NECK / 2}V39L${100 - 16} 31Z`;
const NEEDLE = `M${100 - NECK / 2} ${TOP}H${100 + NECK / 2}V${PIVOT[1]}H${100 - NECK / 2}Z`;
// The lean at which the needle's top corner meets the neck's opposite foot corner: the two corners lie
// on one circle round the pivot, mirror images across the centre line.
const SRT = (2 * Math.atan(NECK / 2 / (PIVOT[1] - TOP)) * 180) / Math.PI;

export default function TurnSlip({ s }) {
  const rate = turnRate(s);
  const lean = Math.max(-2.4 * SRT, Math.min(2.4 * SRT, (rate / 3) * SRT));
  return (
    <svg viewBox="0 0 200 200" className="bi-turnslip" role="img" aria-label={`Turn needle: ${Math.abs(rate).toFixed(1)} degrees a second ${rate < 0 ? 'left' : 'right'}`}>
      <defs>
        <clipPath id="bi-ts-face"><circle cx={100} cy={100} r={84} /></clipPath>
      </defs>
      {/* The case, with its two lugs at the top. */}
      <circle cx={26} cy={30} r={17} fill="#1a1a1a" />
      <circle cx={174} cy={30} r={17} fill="#1a1a1a" />
      <circle cx={100} cy={100} r={96} fill="#2a2c2f" />
      <circle cx={100} cy={100} r={88} fill="#111" />
      <g clipPath="url(#bi-ts-face)">
        <rect width={200} height={200} fill="#0a0a0a" />
        <text x={48} y={70} className="bi-ts-l" textAnchor="middle">L</text>
        <text x={152} y={70} className="bi-ts-l" textAnchor="middle">R</text>
        <path d={INDEX} fill="#fff" />
        <path d={NEEDLE} transform={`rotate(${lean} ${PIVOT[0]} ${PIVOT[1]})`} fill="#fff" />
        {/* The mask over the needle's root, humped in the middle. */}
        <path d="M0 118H42Q58 118 68 106Q84 94 100 94Q116 94 132 106Q142 118 158 118H200V200H0Z" fill="#1d1e20" />
        <path d="M0 118H42Q58 118 68 106Q84 94 100 94Q116 94 132 106Q142 118 158 118H200" fill="none" stroke="#333" strokeWidth={1.5} />
        <text x={100} y={172} className="bi-esis-s" textAnchor="middle">AIR</text>
      </g>
    </svg>
  );
}
