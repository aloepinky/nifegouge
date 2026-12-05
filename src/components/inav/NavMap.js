import React, { useMemo, useRef } from 'react';
import { VOR, dmeOf, holdPattern, pointOn } from './inavModel';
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

function Task({ task, tas, E, hints, entry }) {
  const far = E * ASPECT * 1.5;
  let lines = null;
  if (task.kind === 'intercepts') {
    const end = pointOn(task.radial, far);
    lines = <line x1={0} y1={0} x2={end.x} y2={-end.y} vectorEffect="non-scaling-stroke" />;
  } else if (task.kind === 'arcing') {
    const end = pointOn(task.radial, far);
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

// The T-6B from above, nose up, a unit long each side of its centre: tapered wing with rounded
// tips, tailplane, long tandem canopy, four-blade prop; white with the training command's red
// tips and fin.
function T6B() {
  return (
    <g className="inav-t6">
      <path className="inav-t6-white" d="M.1-.21L.95-.12Q1-.11 1-.06V.02Q1 .07.95.07L.1.17H-.1L-.95.07Q-1 .07-1 .02V-.06Q-1-.11-.95-.12L-.1-.21Z" />
      <path className="inav-t6-red" d="M.86-.13L.95-.12Q1-.11 1-.06V.02Q1 .07.95.07L.86.08ZM-.86-.13L-.95-.12Q-1-.11-1-.06V.02Q-1 .07-.95.07L-.86.08Z" />
      <path className="inav-t6-white" d="M.05.72L.36.79Q.4.8.4.84V.88Q.4.91.36.91L.05.93H-.05L-.36.91Q-.4.91-.4.88V.84Q-.4.8-.36.79L-.05.72Z" />
      <path className="inav-t6-red" d="M.3.775L.36.79Q.4.8.4.84V.88Q.4.91.36.91L.3.915ZM-.3.775L-.36.79Q-.4.8-.4.84V.88Q-.4.91-.36.91L-.3.915Z" />
      <path className="inav-t6-white" d="M0-.96C.07-.96.1-.88.11-.78L.12-.2L.1.3L.05.95Q0 .99-.05.95L-.1.3L-.12-.2L-.11-.78C-.1-.88-.07-.96 0-.96Z" />
      <path className="inav-t6-red" d="M-.025.58H.025V.97H-.025Z" />
      <ellipse className="inav-t6-canopy" cx={0} cy={-0.38} rx={0.062} ry={0.25} />
      <path className="inav-t6-prop" d="M-.3-1H.3M0-1.12V-.88" />
      <circle className="inav-t6-spinner" cx={0} cy={-0.98} r={0.045} />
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
      <Task task={task} tas={tas} E={E} hints={hints} entry={entry} />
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
