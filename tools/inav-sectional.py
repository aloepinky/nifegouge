"""Build the Instrument Navigation map's seamless sectional round CRP.

The FAA's sectional tile service shows the San Antonio and Brownsville charts meeting at 28° N,
about 6 NM north of CRP, with a white gap. This joins the two charts' own GeoTIFFs at that
parallel into one image centred on the Corpus Christi VORTAC, in an azimuthal equidistant
projection (straight radials, true distances from the VOR, as inavModel.js assumes), true north
up. Pixels neither chart covers are transparent, so the live tiles show through.

Get the two zips from faa.gov (Aeronautical Information Services, VFR raster charts,
sectional-files/San_Antonio.zip and Brownsville.zip), unzip them, then:

    python tools/inav-sectional.py "<dir>/San Antonio SEC.tif" "<dir>/Brownsville SEC.tif" 24-DEC-2026

It writes public/inav/crp-sectional.webp and src/components/inav/sectionalImage.js. Needs numpy
and Pillow only (no GDAL): the Lambert conformal conic projection is worked here, its
parameters read from each GeoTIFF's own keys.
"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None

ROOT = Path(__file__).resolve().parent.parent
OUT_IMAGE = ROOT / 'public' / 'inav' / 'crp-sectional.webp'
OUT_JS = ROOT / 'src' / 'components' / 'inav' / 'sectionalImage.js'

LAT0, LON0 = 27.903766, -97.444881  # CRP VORTAC (inavModel.js VOR)
HALF_E, HALF_N = 66, 46  # NM each way: the map's widest view, turned by the declination
PX_PER_NM = 40  # the charts print about 44 px a NM
SEAM = 28.0  # San Antonio north of it, Brownsville south
EARTH_NM = 3440.065

# GRS 80 (NAD 83)
A = 6378137.0
F = 1 / 298.257222101
E2 = F * (2 - F)
E = math.sqrt(E2)


def lcc(tif):
    """Forward Lambert conformal conic (ellipsoidal, Snyder 15-1 to 15-4) for one GeoTIFF, from
    its own projection keys, and its pixel grid."""
    im = Image.open(tif)
    params = im.tag_v2[34736]  # lat origin, central meridian, parallel 1, parallel 2, FE, FN, ...
    lat_o, lon_c, p1, p2 = (math.radians(v) for v in params[:4])
    fe, fn = params[4], params[5]
    sx, sy, _ = im.tag_v2[33550]
    tie = im.tag_v2[33922]
    x0, y0 = tie[3], tie[4]  # upper-left corner of pixel (0, 0)

    def m(phi):
        return np.cos(phi) / np.sqrt(1 - E2 * np.sin(phi) ** 2)

    def t(phi):
        s = E * np.sin(phi)
        return np.tan(math.pi / 4 - phi / 2) / ((1 - s) / (1 + s)) ** (E / 2)

    n = (math.log(m(p1)) - math.log(m(p2))) / (math.log(t(p1)) - math.log(t(p2)))
    fF = m(p1) / (n * t(p1) ** n)
    rho0 = A * fF * t(lat_o) ** n

    def to_pixel(lat, lon):
        phi = np.radians(lat)
        rho = A * fF * t(phi) ** n
        theta = n * (np.radians(lon) - lon_c)
        x = fe + rho * np.sin(theta)
        y = fn + rho0 - rho * np.cos(theta)
        return (x - x0) / sx - 0.5, (y0 - y) / sy - 0.5

    return im, to_pixel


def sample(im, col, row, use):
    """Bilinear samples of the palette image at (col, row) where `use`; alpha 0 elsewhere."""
    h, w = im.size[1], im.size[0]
    inside = use & (col >= 0) & (row >= 0) & (col < w - 1) & (row < h - 1)
    out = np.zeros(col.shape + (4,), np.uint8)
    if not inside.any():
        return out
    c0 = int(np.floor(col[inside].min()))
    r0 = int(np.floor(row[inside].min()))
    c1 = int(np.ceil(col[inside].max())) + 2
    r1 = int(np.ceil(row[inside].max())) + 2
    crop = np.asarray(im.crop((c0, r0, min(c1, w), min(r1, h))).convert('RGB'), np.float32)
    cc = col[inside] - c0
    rr = row[inside] - r0
    ci = np.floor(cc).astype(int)
    ri = np.floor(rr).astype(int)
    fc = (cc - ci)[:, None]
    fr = (rr - ri)[:, None]
    ci1 = np.minimum(ci + 1, crop.shape[1] - 1)
    ri1 = np.minimum(ri + 1, crop.shape[0] - 1)
    top = crop[ri, ci] * (1 - fc) + crop[ri, ci1] * fc
    bot = crop[ri1, ci] * (1 - fc) + crop[ri1, ci1] * fc
    out[inside, :3] = np.clip(top * (1 - fr) + bot * fr + 0.5, 0, 255).astype(np.uint8)
    out[inside, 3] = 255
    return out


def main():
    north_tif, south_tif, edition = sys.argv[1], sys.argv[2], sys.argv[3]
    w = 2 * HALF_E * PX_PER_NM
    h = 2 * HALF_N * PX_PER_NM
    # Pixel centres in NM east and north of the VOR, then latitude and longitude (spherical
    # azimuthal equidistant, centred on the VOR).
    east = (np.arange(w) + 0.5) / PX_PER_NM - HALF_E
    north = HALF_N - (np.arange(h) + 0.5) / PX_PER_NM
    ee, nn = np.meshgrid(east, north)
    c = np.hypot(ee, nn) / EARTH_NM
    az = np.arctan2(ee, nn)
    phi0 = math.radians(LAT0)
    lat_r = np.arcsin(math.sin(phi0) * np.cos(c) + math.cos(phi0) * np.sin(c) * np.cos(az))
    lon_r = math.radians(LON0) + np.arctan2(np.sin(az) * np.sin(c) * math.cos(phi0), np.cos(c) - math.sin(phi0) * np.sin(lat_r))
    lat = np.degrees(lat_r)
    lon = np.degrees(lon_r)

    img = np.zeros((h, w, 4), np.uint8)
    for tif, use in ((north_tif, lat >= SEAM), (south_tif, lat < SEAM)):
        im, to_pixel = lcc(tif)
        col, row = to_pixel(lat, lon)
        part = sample(im, col, row, use)
        img = np.where(part[..., 3:4] > 0, part, img)

    OUT_IMAGE.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(img, 'RGBA').save(OUT_IMAGE, 'WEBP', quality=72, method=6)
    OUT_JS.write_text(
        "// Written by tools/inav-sectional.py: the seamless sectional round CRP, its extent in NM\n"
        "// east and north of the VOR (true north up, azimuthal equidistant) and the edition.\n"
        f"const SECTIONAL_IMAGE = {{ src: '/inav/crp-sectional.webp', halfE: {HALF_E}, halfN: {HALF_N}, edition: '{edition}' }};\n\n"
        "export default SECTIONAL_IMAGE;\n",
        encoding='utf-8',
    )
    print(OUT_IMAGE, f'{OUT_IMAGE.stat().st_size / 1e6:.2f} MB', w, 'x', h)


if __name__ == '__main__':
    main()
