"""Floor counts from the Catastro INSPIRE Buildings open data -> data/heights.json.

Usage (from the project root):
    python -I scripts/catastro.py data/cartagena.json raw/osm.json raw/catastro data/heights.json

The ZIP is downloaded only if it is not already in the download folder. Its contents are
untrusted data: nothing is extracted to disk, only the building part GML is parsed.
"""
import argparse
import datetime
import json
import math
import re
import statistics
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

HOST = "www.catastro.hacienda.gob.es"
FEED = f"https://{HOST}/INSPIRE/buildings/ES.SDGC.BU.atom.xml"
OFFICE = "51"  # the Cartagena territorial office (province 30 has its own, without this city)
MUNICIPALITY = "51016"  # Catastro code of Cartagena
USER_AGENT = "cartagena-driver-prototype"
MAX_ZIP = 60 * 1024 * 1024
ATOM = "{http://www.w3.org/2005/Atom}"
MIN_SHARE = 0.30


# ---------- download ----------
def safe_url(url):
    """Forces https, quotes spaces and accents, and refuses any other host."""
    parts = urllib.parse.urlsplit(url.strip())
    if parts.hostname != HOST or parts.port or parts.username:
        raise SystemExit(f"refusing a URL outside {HOST}: {url!r}")
    return urllib.parse.urlunsplit(("https", HOST, urllib.parse.quote(parts.path, safe="/%"), parts.query, ""))


class SameHost(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return super().redirect_request(req, fp, code, msg, headers, safe_url(newurl))


def fetch(url, limit):
    opener = urllib.request.build_opener(SameHost)
    request = urllib.request.Request(safe_url(url), headers={"User-Agent": USER_AGENT})
    with opener.open(request, timeout=180) as response:
        declared = int(response.headers.get("Content-Length") or 0)
        if declared > limit:
            raise SystemExit(f"{url} is {declared / 1e6:.1f} MB, over the limit; stopping")
        data = bytearray()
        while chunk := response.read(1 << 16):
            data += chunk
            if len(data) > limit:
                raise SystemExit(f"{url} exceeds {limit / 1e6:.0f} MB; stopping")
        if declared and len(data) != declared:
            raise SystemExit(f"truncated download: {len(data)} of {declared} bytes")
    return bytes(data)


def entry_links(feed):
    for entry in ET.fromstring(feed).iter(ATOM + "entry"):
        title = (entry.findtext(ATOM + "title") or "").strip()
        for link in entry.findall(ATOM + "link"):
            yield title, link.get("href", "")


def download(folder):
    existing = sorted(folder.glob(f"*.BU.{MUNICIPALITY}.zip"))
    if existing:
        return existing[-1]
    office = next((h for _, h in entry_links(fetch(FEED, 5 << 20)) if h.strip().endswith(f"atom_{OFFICE}.xml")), None)
    if not office:
        raise SystemExit("territorial office feed not found")
    url = next((h for _, h in entry_links(fetch(office, 5 << 20)) if h.strip().endswith(f".BU.{MUNICIPALITY}.zip")), None)
    if not url:
        raise SystemExit("Cartagena ZIP not found in the feed")
    data = fetch(url, MAX_ZIP)
    folder.mkdir(parents=True, exist_ok=True)
    target = folder / f"A.ES.SDGC.BU.{MUNICIPALITY}.zip"
    partial = target.with_suffix(".part")
    partial.write_bytes(data)
    partial.replace(target)
    return target


# ---------- UTM zone 30N (ETRS89, GRS80; equal to WGS84 within a metre) ----------
A = 6378137.0
F = 1 / 298.257222101
K0 = 0.9996
E0 = 500000.0
LON_CM = math.radians(-3.0)
N = F / (2 - F)
RECT = A / (1 + N) * (1 + N**2 / 4 + N**4 / 64)
ECC = math.sqrt(F * (2 - F))
# Krueger series coefficients
ALPHA = (N / 2 - 2 * N**2 / 3 + 5 * N**3 / 16, 13 * N**2 / 48 - 3 * N**3 / 5, 61 * N**3 / 240)
BETA = (N / 2 - 2 * N**2 / 3 + 37 * N**3 / 96, N**2 / 48 + N**3 / 15, 17 * N**3 / 480)
DELTA = (2 * N - 2 * N**2 / 3 - 2 * N**3, 7 * N**2 / 3 - 8 * N**3 / 5, 56 * N**3 / 15)


def utm_to_wgs84(easting, northing):
    xi = northing / (K0 * RECT)
    eta = (easting - E0) / (K0 * RECT)
    xip, etap = xi, eta
    for j, b in enumerate(BETA, 1):
        xip -= b * math.sin(2 * j * xi) * math.cosh(2 * j * eta)
        etap -= b * math.cos(2 * j * xi) * math.sinh(2 * j * eta)
    chi = math.asin(math.sin(xip) / math.cosh(etap))
    lat = chi + sum(d * math.sin(2 * j * chi) for j, d in enumerate(DELTA, 1))
    lon = LON_CM + math.atan2(math.sinh(etap), math.cos(xip))
    return math.degrees(lat), math.degrees(lon)


def wgs84_to_utm(lat, lon):
    """Forward conversion, only used to self-check the inverse."""
    phi, lam = math.radians(lat), math.radians(lon) - LON_CM
    t = math.sinh(math.atanh(math.sin(phi)) - ECC * math.atanh(ECC * math.sin(phi)))
    xip = math.atan2(t, math.cos(lam))
    etap = math.atanh(math.sin(lam) / math.sqrt(1 + t * t))
    xi, eta = xip, etap
    for j, a in enumerate(ALPHA, 1):
        xi += a * math.sin(2 * j * xip) * math.cosh(2 * j * etap)
        eta += a * math.cos(2 * j * xip) * math.sinh(2 * j * etap)
    return E0 + K0 * RECT * eta, K0 * RECT * xi


# ---------- geometry ----------
def in_ring(x, z, ring):
    inside = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, zi = ring[i]
        xj, zj = ring[j]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi:
            inside = not inside
        j = i
    return inside


def in_polygon(x, z, outer, holes):
    return in_ring(x, z, outer) and not any(in_ring(x, z, h) for h in holes)


def bbox(ring):
    xs, zs = [p[0] for p in ring], [p[1] for p in ring]
    return min(xs), min(zs), max(xs), max(zs)


def samples(outer, holes):
    """A lattice of points inside the footprint: 1 m spacing, finer for small ones."""
    x0, z0, x1, z1 = bbox(outer)
    step = min(1.5, max(0.2, math.sqrt((x1 - x0) * (z1 - z0) / 1500)))
    points = []
    z = z0 + step / 2
    while z < z1:
        x = x0 + step / 2
        while x < x1:
            if in_polygon(x, z, outer, holes):
                points.append((x, z))
            x += step
        z += step
    return points


# ---------- GML ----------
def local(tag):
    return tag.rsplit("}", 1)[-1]


def read_parts(archive, to_local, keep):
    """Yields (floors, outer, holes) for each surface of each building part near the map."""
    with zipfile.ZipFile(archive) as z:
        names = [n for n in z.namelist() if n.lower().endswith(".buildingpart.gml")]
        if len(names) != 1:
            raise SystemExit(f"expected one buildingpart GML, found {names}")
        with z.open(names[0]) as stream:
            context = ET.iterparse(stream, events=("start", "end"))
            _, root = next(context)
            for event, element in context:
                if event != "end" or local(element.tag) != "BuildingPart":
                    continue
                floors, patches = None, []
                for node in element.iter():
                    name = local(node.tag)
                    srs = node.get("srsName")
                    if srs and not srs.endswith("25830"):
                        raise SystemExit(f"unexpected CRS {srs}")
                    if name == "numberOfFloorsAboveGround" and node.text:
                        floors = int(node.text)
                    elif name in ("PolygonPatch", "Polygon"):
                        rings = {"exterior": [], "interior": []}
                        for side in node:
                            if local(side.tag) not in rings:
                                continue
                            for pos in side.iter():
                                if local(pos.tag) != "posList":
                                    continue
                                dim = int(pos.get("srsDimension", 2))
                                v = [float(s) for s in pos.text.split()]
                                rings[local(side.tag)].append([(v[i], v[i + 1]) for i in range(0, len(v), dim)])
                        if rings["exterior"]:
                            patches.append((rings["exterior"][0], rings["interior"]))
                root.clear()
                if floors is None or floors <= 0:
                    continue
                for outer, holes in patches:
                    if keep(*outer[0]):
                        yield floors, [to_local(*p) for p in outer], [[to_local(*p) for p in h] for h in holes]


# ---------- OSM tags ----------
def number(value):
    """Same reading of a tag as parseFloat in build.mjs: a leading positive number."""
    m = re.match(r"\s*[+]?(\d+(\.\d*)?|\.\d+)", str(value if value is not None else "").replace(",", ".", 1))
    return float(m.group(1)) if m and float(m.group(1)) > 0 else None


def tagged_heights(buildings, osm, project):
    """Indices of buildings whose h came from an OSM height or building:levels tag.

    build.mjs only uses 10 or 4 as guesses, so any other h came from a tag. A tag that
    happens to give exactly 10 or 4 is found again by its first vertex in the raw data.
    """
    tagged = {i for i, b in enumerate(buildings) if b["h"] not in (10, 4)}
    first_points = set()
    for element in osm["elements"]:
        tags = element.get("tags") or {}
        height, levels = number(tags.get("height")), number(tags.get("building:levels"))
        if not (height or levels) or tags.get("building", "no") == "no":
            continue
        if (height or levels * 3 + 0.5) not in (10, 4):
            continue
        ways = [element] if element["type"] == "way" else element.get("members", [])
        for way in ways:
            for g in way.get("geometry") or []:
                if g:
                    first_points.add(tuple(round(v, 1) for v in project(g["lat"], g["lon"])))
    for i, b in enumerate(buildings):
        if b["h"] in (10, 4) and sum((round(x, 1), round(z, 1)) in first_points for x, z in b["p"]) > 0.8 * len(b["p"]):
            tagged.add(i)
    return tagged


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("city", type=Path, help="data/cartagena.json")
    parser.add_argument("osm", type=Path, help="raw/osm.json")
    parser.add_argument("downloads", type=Path, help="raw/catastro")
    parser.add_argument("output", type=Path, help="data/heights.json")
    args = parser.parse_args()

    city = json.loads(args.city.read_text(encoding="utf-8"))
    buildings = city["buildings"]
    lat0, lon0 = city["origin"]["lat"], city["origin"]["lon"]
    kx = math.cos(math.radians(lat0)) * 111320

    def project(lat, lon):
        return (lon - lon0) * kx, -(lat - lat0) * 110574

    def to_local(e, n):
        return project(*utm_to_wgs84(e, n))

    e, n = wgs84_to_utm(lat0, lon0)
    back = utm_to_wgs84(e, n)
    assert abs(back[0] - lat0) < 1e-8 and abs(back[1] - lon0) < 1e-8, "UTM round trip failed"

    # El mapa jugable es la unión de varios rectángulos (data.limits): el centro y las zonas de fuera.
    bounds = city["bounds"]
    limits = city.get("limits") or [[bounds["minX"], bounds["maxX"], bounds["minZ"], bounds["maxZ"]]]
    margin = 400

    def keep(pe, pn):
        dx, dz = pe - e, -(pn - n)
        return any(a - margin <= dx <= b + margin and c - margin <= dz <= d + margin for a, b, c, d in limits)

    archive = download(args.downloads)
    print(f"ZIP {archive.name}: {archive.stat().st_size / 1e6:.1f} MB")

    cell = 50
    grid = defaultdict(list)
    parts = []
    for floors, outer, holes in read_parts(archive, to_local, keep):
        box = bbox(outer)
        for gx in range(math.floor(box[0] / cell), math.floor(box[2] / cell) + 1):
            for gz in range(math.floor(box[1] / cell), math.floor(box[3] / cell) + 1):
                grid[gx, gz].append(len(parts))
        parts.append((floors, outer, holes, box))
    print(f"building parts with floors near the map: {len(parts)}")

    osm = json.loads(args.osm.read_text(encoding="utf-8"))
    # Los recuadros de fuera del centro (fetch.mjs) también aportan alturas por etiqueta.
    for extra in sorted(args.osm.parent.glob("osm-*.json")):
        osm["elements"] += json.loads(extra.read_text(encoding="utf-8")).get("elements", [])
    tagged = tagged_heights(buildings, osm, project)

    heights, shares, tag_diffs = {}, [], []
    for index, building in enumerate(buildings):
        covered = Counter()
        points = samples(building["p"], building.get("holes", []))
        for x, z in points:
            here = set()
            for k in grid.get((math.floor(x / cell), math.floor(z / cell)), ()):
                floors, outer, holes, (x0, z0, x1, z1) = parts[k]
                if floors not in here and x0 <= x <= x1 and z0 <= z <= z1 and in_polygon(x, z, outer, holes):
                    here.add(floors)
            covered.update(here)
        if not covered:
            continue
        floors, hits = max(covered.items(), key=lambda kv: (kv[1], kv[0]))
        if hits / len(points) < MIN_SHARE:
            continue
        height = round(floors * 3.1 + 0.5, 1)
        if index in tagged:
            tag_diffs.append(height - building["h"])
            continue
        heights[str(index)] = [height, floors]
        shares.append(hits / len(points))

    result = {
        "source": "Dirección General del Catastro, INSPIRE Buildings",
        "fetched": datetime.date.fromtimestamp(archive.stat().st_mtime).isoformat(),
        "count": len(buildings),
        "heights": heights,
    }
    partial = args.output.with_suffix(".part")
    partial.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    partial.replace(args.output)

    # ---------- report ----------
    floors = [f for _, f in heights.values()]
    print(f"matched {len(heights)} of {len(buildings)}; kept {len(tagged)} OSM-tagged "
          f"({len(tag_diffs)} of them also had Catastro data)")
    print("unmatched untagged:", len(buildings) - len(tagged) - len(heights))
    print("floor distribution:", dict(sorted(Counter(floors).items())))
    print(f"median floors {statistics.median(floors)}, median covered share {statistics.median(shares):.2f}")
    if tag_diffs:
        print(f"Catastro minus OSM tag height: median {statistics.median(tag_diffs):.1f} m, "
              f"median absolute {statistics.median(map(abs, tag_diffs)):.1f} m")

    palace = next(l for l in city["landmarks"] if l["n"] == "Palacio Consistorial")
    old = [f for i, (_, f) in heights.items()
           if math.dist(buildings[int(i)]["p"][0], (palace["x"], palace["z"])) < 400]
    print(f"old town (400 m around the Palacio): median floors {statistics.median(old)} over {len(old)}")

    big = [(int(i), buildings[int(i)]["h"], h, f) for i, (h, f) in heights.items() if abs(h - buildings[int(i)]["h"]) > 20]
    print(f"changed by more than 20 m: {len(big)}")
    for i, was, now, f in big:
        x, z = buildings[i]["p"][0]
        print(f"  #{i} {buildings[i].get('n', '')!r} {was} -> {now} m ({f} floors) at x={x} z={z}")

    # Alignment check: how far footprint vertices are from the nearest Catastro vertex.
    gaps = []
    for building in buildings:
        for x, z in building["p"][:4]:
            near = [math.dist((x, z), q)
                    for k in grid.get((math.floor(x / cell), math.floor(z / cell)), ())
                    for q in parts[k][1]]
            if near:
                gaps.append(min(near))
    print(f"alignment: median OSM vertex to Catastro vertex {statistics.median(gaps):.1f} m")


if __name__ == "__main__":
    main()
