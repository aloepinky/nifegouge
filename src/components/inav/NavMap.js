import React, { useMemo, useRef } from 'react';
import { VOR, dmeOf, fmt3, holdPattern, pointOn } from './inavModel';
import SECTIONAL_IMAGE from './sectionalImage';

// The map above the HSI: magnetic north up (the VOR's), or true north up, NM units with y flipped, the station at
// the centre. Under it, optionally, the FAA VFR sectional round CRP, turned by the VOR's
// declination so its printed compass rose agrees with the radials drawn over it. The sectional
// is our own seamless join of the San Antonio and Brownsville charts (tools/inav-sectional.py);
// the FAA's live tiles, which show the two charts' white seam 6 NM north of CRP, are fetched
// only when the map reaches past it (the image stops 44 NM east, where the charts do).

const ASPECT = 1.8;
const SECTIONAL = 'https://tiles.arcgis.com/tiles/ssFJjBXIUyZDrSYZ/arcgis/rest/services/VFR_Sectional/MapServer/tile';
const RAD = Math.PI / 180;

const sv = (p) => `${p.x.toFixed(3)},${(-p.y).toFixed(3)}`;

// The sectional's web-mercator tiles covering the map, placed in true-north NM (the caller turns
// them to magnetic). The zoom is the least that gives about one and a half chart pixels for each
// screen pixel on a large, high-density display (about 1,100 device pixels across the map's
// 3.6 E NM), up to the service's level 12.
const PX_PER_NM = [6.87, 13.7, 27.5, 55]; // levels 9 to 12, at CRP's latitude
const IMAGE_EAST = 44; // NM east of CRP where the charts, and so the image, end
function chartTiles(E) {
  const need = 458 / E;
  let z = 12;
  for (let i = 0; i < PX_PER_NM.length; i += 1) {
    if (PX_PER_NM[i] >= need) { z = 9 + i; break; }
  }
  const n = 2 ** z;
  const cos0 = Math.cos(VOR.lat * RAD);
  // The map's rectangle, turned by the declination, as a true-north box with a mile to spare.
  const c = Math.cos(VOR.declination * RAD);
  const s = Math.sin(VOR.declination * RAD);
  const halfW = E * ASPECT * c + E * s + 1;
  const halfH = E * ASPECT * s + E * c + 1;
  if (halfW <= IMAGE_EAST && halfH <= SECTIONAL_IMAGE.halfN) return [];
  const tileX = (lon) => Math.floor(((lon + 180) / 360) * n);
  const tileY = (lat) => {
    const r = lat * RAD;
    return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n);
  };
  const lonOf = (x) => (x / n) * 360 - 180;
  const latOf = (y) => Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) / RAD;
  const dLon = halfW / 60 / cos0;
  const dLat = halfH / 60;
  const tiles = [];
  for (let x = tileX(VOR.lon - dLon); x <= tileX(VOR.lon + dLon); x += 1) {
    for (let y = tileY(VOR.lat + dLat); y <= tileY(VOR.lat - dLat); y += 1) {
      const west = (lonOf(x) - VOR.lon) * 60 * cos0;
      const east = (lonOf(x + 1) - VOR.lon) * 60 * cos0;
      const north = (latOf(y) - VOR.lat) * 60;
      const south = (latOf(y + 1) - VOR.lat) * 60;
      tiles.push({ key: `${z}/${y}/${x}`, x: west, y: -north, w: east - west, h: north - south });
    }
  }
  return tiles;
}

function Chart({ E, turn }) {
  const tiles = useMemo(() => chartTiles(E), [E]);
  return (
    <g transform={`rotate(${turn})`} className="inav-map-chart">
      {tiles.map((t) => (
        <image key={t.key} href={`${SECTIONAL}/${t.key}`} x={t.x} y={t.y} width={t.w + 0.01} height={t.h + 0.01} preserveAspectRatio="none" />
      ))}
      <image
        href={SECTIONAL_IMAGE.src}
        x={-SECTIONAL_IMAGE.halfE}
        y={-SECTIONAL_IMAGE.halfN}
        width={2 * SECTIONAL_IMAGE.halfE}
        height={2 * SECTIONAL_IMAGE.halfN}
        preserveAspectRatio="none"
      />
    </g>
  );
}

// Every line on the map is drawn twice, a wide halo under the line itself, so it stands off the
// sectional's own linework.
function Haloed({ kind, children }) {
  return (
    <g>
      <g className={`inav-halo inav-halo--${kind}`}>{children}</g>
      <g className={`inav-line inav-line--${kind}`}>{children}</g>
    </g>
  );
}

function Spiderweb({ E, up }) {
  const reach = E * ASPECT * 1.5;
  const major = [];
  const minor = [];
  const labels = [];
  for (let r = 10; r <= 360; r += 10) {
    const end = pointOn(r, reach);
    const line = <line key={`r${r}`} x1={0} y1={0} x2={end.x} y2={-end.y} vectorEffect="non-scaling-stroke" />;
    if (r % 30 === 0) {
      major.push(line);
      const lp = pointOn(r, E * 0.9);
      labels.push(<text key={`t${r}`} x={lp.x} y={-lp.y} transform={`rotate(${up} ${lp.x} ${-lp.y})`} className="inav-web-label" fontSize={E * 0.05} strokeWidth={E * 0.014} textAnchor="middle" dominantBaseline="central">{String(r).padStart(3, '0')}</text>);
    } else {
      minor.push(line);
    }
  }
  for (let d = 5; d <= reach; d += 5) {
    major.push(<circle key={`d${d}`} r={d} fill="none" vectorEffect="non-scaling-stroke" />);
    if (d < E) labels.push(<text key={`dt${d}`} x={0.3} y={-d - 0.3} transform={`rotate(${up} 0 ${-d})`} className="inav-web-label" fontSize={E * 0.045} strokeWidth={E * 0.014}>{d}</text>);
  }
  return (
    <g>
      <Haloed kind="web-minor">{minor}</Haloed>
      <Haloed kind="web">{major}</Haloed>
      {labels}
    </g>
  );
}

// A lead hint: a short bar across the radial at the lead point DME, or along the lead radial
// across the arc, with its figure beside it (upright on the screen, turned back by `up`).
function Lead({ radial, dme, across, label, E, up }) {
  const h = E * 0.08;
  const p = pointOn(radial, dme);
  const a = across ? pointOn(radial + 90, h) : pointOn(radial, h);
  // The figure beside the bar's right end, clear of the arc and the radial.
  const lp = across ? pointOn(radial + 90, h + E * 0.2) : pointOn(radial + 90, E * 0.2);
  return (
    <g>
      <Haloed kind="lead">
        <line x1={p.x - a.x} y1={-(p.y - a.y)} x2={p.x + a.x} y2={-(p.y + a.y)} vectorEffect="non-scaling-stroke" />
      </Haloed>
      <text x={p.x + lp.x} y={-(p.y + lp.y)} transform={`rotate(${up} ${p.x + lp.x} ${-(p.y + lp.y)})`} className="inav-map-ident inav-map-entry" fontSize={E * 0.05} strokeWidth={E * 0.012} textAnchor="middle" dominantBaseline="central">
        {label}
      </text>
    </g>
  );
}

function Task({ task, tas, E, hints, entry, up }) {
  const far = E * ASPECT * 1.5;
  let lines = null;
  if (task.kind === 'intercepts') {
    const end = pointOn(task.radial, far);
    lines = (
      <>
        <line x1={0} y1={0} x2={end.x} y2={-end.y} vectorEffect="non-scaling-stroke" />
        {/* Intercepting off an arc: the arc being flown too. */}
        {task.arc && <circle r={task.arc.dme} fill="none" vectorEffect="non-scaling-stroke" />}
      </>
    );
  } else if (task.kind === 'arcing') {
    // The arc, and the radial flown out to it (none when the arc begins at a fix).
    const end = pointOn(task.startRadial, task.fix ? 0 : far);
    lines = (
      <>
        <circle r={task.dme} fill="none" vectorEffect="non-scaling-stroke" />
        <line x1={0} y1={0} x2={end.x} y2={-end.y} vectorEffect="non-scaling-stroke" />
      </>
    );
  } else if (task.hold && hints.pattern) {
    lines = <polyline points={holdPattern(task.hold, tas).map(sv).join(' ')} fill="none" vectorEffect="non-scaling-stroke" />;
  }
  const s = E * 0.05;
  return (
    <g>
      {lines && <Haloed kind="task">{lines}</Haloed>}
      {hints.leadDme != null && <Lead radial={task.startRadial} dme={hints.leadDme} across label={`Lead ${hints.leadDme.toFixed(1)} DME`} E={E} up={up} />}
      {hints.leadRadial != null && <Lead radial={hints.leadRadial} dme={task.arc.dme} label={`Lead ${fmt3(hints.leadRadial)}`} E={E} up={up} />}
      {entry && (
        <Haloed kind="entry">
          <polyline points={entry.points.map(sv).join(' ')} fill="none" vectorEffect="non-scaling-stroke" />
        </Haloed>
      )}
      {task.fixDme > 0 && <path d={`M${task.fix.x} ${-task.fix.y - s}l${s * 0.9} ${s * 1.55}h${-s * 1.8}Z`} className="inav-map-fix" vectorEffect="non-scaling-stroke" />}
    </g>
  );
}

// The VORTAC symbol as the sectional prints it: a hexagon with a dot, and three solid tabs on
// alternate sides (upper left, upper right, bottom). Unit radius.
const H = 0.866;
const tab = (ax, ay, bx, by, nx, ny, t = 0.5) => `M${ax} ${ay}L${bx} ${by}L${bx + t * nx} ${by + t * ny}L${ax + t * nx} ${ay + t * ny}Z`;
const VORTAC_HEX = `M1 0L.5 ${-H}H-.5L-1 0L-.5 ${H}H.5Z`;
const VORTAC_TABS = [
  tab(-0.5, -H, -1, 0, -H, -0.5),
  tab(1, 0, 0.5, -H, H, -0.5),
  tab(-0.5, H, 0.5, H, 0, 1),
].join('');

// The T-6B from above, nose up, drawn in feet to its own proportions (33.4 ft span, 33.3 ft
// long) and scaled to a unit each side of its centre: tapered wing with the training command's
// red tips, red tailplane and fin, black anti-glare panel ahead of the long tandem canopy, the
// national insignia on the left wing, and the four-blade prop turning. x is right, y aft.
const f2 = (n) => n.toFixed(2);
const poly2 = (pts) => `M${pts.map(([x, y]) => `${f2(x)} ${f2(y)}`).join('L')}Z`;
const both = (pts) => [...pts, ...pts.slice().reverse().map(([x, y]) => [-x, y])];
const HALF_SPAN = 16.7;
const W_ROOT = 1.6;
const wLE = (x) => -4.4 + (1.9 * (x - W_ROOT)) / (HALF_SPAN - W_ROOT);
const wTE = (x) => 3.3 - (1.9 * (x - W_ROOT)) / (HALF_SPAN - W_ROOT);
const wingHalf = (k) => `M${f2(k * W_ROOT)} ${f2(wLE(W_ROOT))}L${f2(k * (HALF_SPAN - 0.4))} ${f2(wLE(HALF_SPAN - 0.4))}`
  + `Q${f2(k * HALF_SPAN)} ${f2(wLE(HALF_SPAN))} ${f2(k * HALF_SPAN)} ${f2(wLE(HALF_SPAN) + 0.9)}`
  + `L${f2(k * HALF_SPAN)} ${f2(wTE(HALF_SPAN) - 0.5)}Q${f2(k * HALF_SPAN)} ${f2(wTE(HALF_SPAN))} ${f2(k * (HALF_SPAN - 0.5))} ${f2(wTE(HALF_SPAN))}`
  + `L${f2(k * W_ROOT)} ${f2(wTE(W_ROOT))}Z`;
const T6_WING = wingHalf(1) + wingHalf(-1);
const tipHalf = (k) => {
  const x0 = HALF_SPAN - 1.7;
  return `M${f2(k * x0)} ${f2(wLE(x0))}L${f2(k * (HALF_SPAN - 0.4))} ${f2(wLE(HALF_SPAN - 0.4))}`
    + `Q${f2(k * HALF_SPAN)} ${f2(wLE(HALF_SPAN))} ${f2(k * HALF_SPAN)} ${f2(wLE(HALF_SPAN) + 0.9)}`
    + `L${f2(k * HALF_SPAN)} ${f2(wTE(HALF_SPAN) - 0.5)}Q${f2(k * HALF_SPAN)} ${f2(wTE(HALF_SPAN))} ${f2(k * (HALF_SPAN - 0.5))} ${f2(wTE(HALF_SPAN))}`
    + `L${f2(k * x0)} ${f2(wTE(x0))}Z`;
};
const T6_TIPS = tipHalf(1) + tipHalf(-1);
// Ailerons and flaps, as panel lines along the trailing edge.
const T6_PANELS = [1, -1].map((k) => {
  const at = (x) => `${f2(k * x)} ${f2(wTE(x) - 1.0)}`;
  return `M${at(2.2)}L${at(9.2)}M${f2(k * 9.2)} ${f2(wTE(9.2) - 1.0)}L${f2(k * 9.2)} ${f2(wTE(9.2))}M${at(9.4)}L${at(14.8)}`;
}).join('');
const T6_STAB = poly2(both([[0.5, 11.2], [7.6, 13.3], [7.9, 13.6], [7.9, 15.0], [0.5, 15.3]]));
const T6_FIN = 'M0 9.6L0.32 10.6L0.36 16.3L-0.36 16.3L-0.32 10.6Z';
const T6_FUSELAGE = 'M0 -16.2C0.9 -16.2 1.45 -15.4 1.6 -14.2L1.75 -10.5L1.78 -5L1.6 1L1.2 7L0.75 12L0.45 16.3L-0.45 16.3L-0.75 12L-1.2 7L-1.6 1L-1.78 -5L-1.75 -10.5L-1.6 -14.2C-1.45 -15.4 -0.9 -16.2 0 -16.2Z';
const T6_ANTIGLARE = 'M0 -13.6C0.75 -13.6 1.15 -12.6 1.2 -11.4L1.15 -9.2L-1.15 -9.2L-1.2 -11.4C-1.15 -12.6 -0.75 -13.6 0 -13.6Z';
const T6_CANOPY = 'M0 -9.2C0.75 -9.2 1.08 -8.2 1.12 -6.6L1.12 -1.4C1.08 0.2 0.7 1.3 0 1.4C-0.7 1.3 -1.08 0.2 -1.12 -1.4L-1.12 -6.6C-1.08 -8.2 -0.75 -9.2 0 -9.2Z';
// The bow between the cockpits and the windscreen frame.
const T6_FRAMES = 'M-1.12 -4.1L1.12 -4.1M-1.0 -7.9L1.0 -7.9';
const T6_EXHAUST = 'M1.6 -11.6L2.05 -11.3L2.05 -10.3L1.68 -10.1ZM-1.6 -11.6L-2.05 -11.3L-2.05 -10.3L-1.68 -10.1Z';

const T6_STAR = (() => {
  const pts = [];
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 ? 0.42 : 1.05;
    const a = (i * Math.PI) / 5 - Math.PI / 2; // a point toward the nose
    pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  return poly2(pts);
})();

function T6Insignia({ x, y }) {
  return (
    <g transform={`translate(${x} ${y}) scale(0.72)`}>
      <rect className="inav-t6-insignia-white" x={-2.3} y={-0.42} width={4.6} height={0.84} />
      <rect className="inav-t6-red" x={-2.3} y={-0.12} width={4.6} height={0.24} />
      <circle className="inav-t6-insignia-blue" r={1.15} />
      <path className="inav-t6-insignia-white" d={T6_STAR} />
    </g>
  );
}

function T6B() {
  return (
    <g className="inav-t6" transform="scale(0.06)">
      <path className="inav-t6-white" d={T6_STAB} />
      <path className="inav-t6-red inav-t6-edge" d={T6_STAB} />
      <path className="inav-t6-white" d={T6_WING} />
      <path className="inav-t6-red inav-t6-edge" d={T6_TIPS} />
      <path className="inav-t6-panel" d={T6_PANELS} />
      <T6Insignia x={-11.4} y={-0.4} />
      <path className="inav-t6-black" d={T6_EXHAUST} />
      <path className="inav-t6-white" d={T6_FUSELAGE} />
      <path className="inav-t6-black" d={T6_ANTIGLARE} />
      <path className="inav-t6-canopy" d={T6_CANOPY} />
      <path className="inav-t6-frame" d={T6_FRAMES} />
      <path className="inav-t6-red inav-t6-edge" d={T6_FIN} />
      <ellipse className="inav-t6-disc" cx={0} cy={-16.5} rx={4.1} ry={0.45} />
      <path className="inav-t6-blade" d="M-3.9 -16.5L3.9 -16.5" />
      <ellipse className="inav-t6-spinner" cx={0} cy={-16.3} rx={0.75} ry={0.85} />
    </g>
  );
}

const ENTRY_NAMES = { direct: 'Direct entry', parallel: 'Parallel entry', teardrop: 'Teardrop entry' };

export default function NavMap({ task, s, track, tas, spider, showTrack, chart, trueNorth, hints, entry, onMove }) {
  const svg = useRef(null);
  const dragging = useRef(false);
  const E = useMemo(() => {
    const base = task.extent;
    // Grow (in 5 NM steps) when the aircraft flies off the edge.
    const d = dmeOf(s) + 2;
    return d > base ? Math.ceil(d / 5) * 5 : base;
  }, [task, s]);
  const Wd = E * ASPECT;
  // True north up turns everything drawn in the VOR's (magnetic) frame by the declination; the
  // chart, printed to true north, is then upright.
  const up = trueNorth ? VOR.declination : 0;

  const toWorld = (e) => {
    const pt = svg.current.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.current.getScreenCTM().inverse());
    // Back from the screen's north to the VOR's.
    const a = -up * RAD;
    return { x: p.x * Math.cos(a) - p.y * Math.sin(a), y: -(p.x * Math.sin(a) + p.y * Math.cos(a)) };
  };
  const down = (e) => {
    if (!onMove) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = true;
  };
  const move = (e) => { if (dragging.current && onMove) onMove(toWorld(e)); };
  const release = () => { dragging.current = false; };

  const vs = E * 0.045; // the VORTAC's radius
  const ps = E * 0.1; // the aircraft's half-length

  return (
    <svg ref={svg} viewBox={`${-Wd} ${-E} ${2 * Wd} ${2 * E}`} className={chart ? 'inav-map inav-map--chart' : 'inav-map'} role="img" aria-label={`Map: ${VOR.ident} VORTAC, the task and the aircraft`}>
      <rect x={-Wd} y={-E} width={2 * Wd} height={2 * E} className="inav-map-bg" />
      {chart && <Chart E={E} turn={up - VOR.declination} />}
      <g transform={`rotate(${up})`}>
      {spider && <Spiderweb E={E} up={-up} />}
      <Task task={task} tas={tas} E={E} hints={hints} entry={entry} up={-up} />
      {showTrack && track.length > 1 && (
        <Haloed kind="track">
          <polyline points={track.map(sv).join(' ')} fill="none" vectorEffect="non-scaling-stroke" />
        </Haloed>
      )}
      <g transform={`scale(${vs})`} className="inav-map-vor">
        <path d={VORTAC_TABS} className="inav-map-vor-tab" />
        <path d={VORTAC_HEX} className="inav-map-vor-hex" vectorEffect="non-scaling-stroke" />
        <circle r={0.16} className="inav-map-vor-tab" />
      </g>
      </g>
      <text x={vs * 1.9} y={-vs * 1.4} className="inav-map-ident" fontSize={E * 0.05} strokeWidth={E * 0.012}>{VOR.ident}</text>
      <g
        transform={`rotate(${up}) translate(${s.x} ${-s.y}) rotate(${s.hdg}) scale(${ps})`}
        className={onMove ? 'inav-map-plane inav-map-plane--drag' : 'inav-map-plane'}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <circle r={1.3} fill="transparent" />
        <T6B />
      </g>
      {entry && (() => {
        const f = task.fix;
        const a = up * RAD;
        const x = f.x * Math.cos(a) + f.y * Math.sin(a);
        const y = -(-f.x * Math.sin(a) + f.y * Math.cos(a));
        return <text x={x + E * 0.06} y={y + E * 0.12} className="inav-map-ident inav-map-entry" fontSize={E * 0.05} strokeWidth={E * 0.012}>{ENTRY_NAMES[entry.kind]}</text>;
      })()}
      {chart && <text x={-Wd + E * 0.03} y={E * 0.96} className="inav-map-credit" fontSize={E * 0.035} strokeWidth={E * 0.01}>{`Chart: FAA VFR sectional, ${SECTIONAL_IMAGE.edition}`}</text>}
    </svg>
  );
}
