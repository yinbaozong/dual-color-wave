"""Z-indexed cross sections. Each triangle is visited only while it crosses a plane."""
import numpy as np
import shapely


class Sections:
    def __init__(self, mesh):
        self.vertices = mesh.vertices.view(np.ndarray)
        self.faces = mesh.faces.view(np.ndarray)
        z = self.vertices[:, 2][self.faces]
        self.end = z.max(axis=1)
        start = z.min(axis=1)
        self.order = start.argsort()
        self.start = start[self.order]
        self.cursor = 0
        self.active = np.empty(0, dtype=int)

    def cut(self, height):
        stop = self.start.searchsorted(height, side="right")
        current = np.concatenate((self.active, self.order[self.cursor:stop]))
        self.cursor = stop
        self.active = current[self.end[current] > height]
        if not len(self.active):
            return []
        xyz = self.vertices[self.faces[self.active]]
        # Sort each triangle vertically. Interpolate edges in a canonical direction
        # so neighboring triangles produce identical shared endpoints.
        order = np.argsort(xyz[:, :, 2], axis=1)
        i = np.arange(len(xyz))
        a, b, c = (xyz[i, order[:, j]] for j in range(3))

        def point(low, high):
            t = (height-low[:, 2]) / (high[:, 2]-low[:, 2])
            return low[:, :2] + (high[:, :2]-low[:, :2])*t[:, None]

        above = b[:, 2:3] > height
        segments = np.stack((point(a, c), point(np.where(above, a, b),
                                                np.where(above, b, c))), axis=1)
        if not np.isfinite(segments).all():
            raise ValueError(f"Invalid section at Z={height}")
        segments = segments.round(7)
        segments = segments[np.any(segments[:,0] != segments[:,1], axis=1)]
        if not len(segments):
            return []
        lines = shapely.multilinestrings(segments)
        shape = shapely.build_area(lines)
        if shape.is_empty:
            shape = shapely.build_area(shapely.node(shapely.set_precision(lines, .0001)))
        return [simplify_outline(poly, .018) for poly in shapely.get_parts(shape)]


def simplify_outline(poly, tolerance):
    """Avoid the GEOS topology simplifier in WASM. Reject collapsed or crossing rings."""
    rings = []
    for ring in (poly.exterior, *poly.interiors):
        line = shapely.LineString(ring.coords).simplify(tolerance, preserve_topology=False)
        if len(line.coords) < 4:
            return poly
        rings.append(line.coords)
    candidate = shapely.Polygon(rings[0], rings[1:])
    return candidate if candidate.is_valid and not candidate.is_empty else poly


def texture_wave(kind, pattern, angle, z, wavelength, fuzz, roundness=0., droop=0.):
    rise = 2*np.pi*z/wavelength
    if kind == "carbon":
        # Two over, two under. Advance one tow per row, with fine ribs inside.
        row = np.floor(2*rise/np.pi)
        weave = np.tanh((5-3*roundness)*np.sin(pattern-row*np.pi/2))
        return .5+.5*weave*(.83+.17*np.cos(8*pattern))
    if kind == "smooth":
        return np.full_like(pattern, .5, dtype=float)
    if kind == "braid":
        pattern += 1.6*np.sin(rise*.6)
    elif kind == "diamond":
        return (.5 + .5*np.sin(pattern)*np.cos(rise))**(1.6-roundness)
    elif kind == "scale":
        pattern += 2.2*np.abs(np.cos(rise*.5))
    elif kind == "pearl":
        return (.5+.5*np.sin(pattern)*np.cos(rise*.5))**(3-1.5*roundness)
    elif kind == "chevron":
        pattern += 2.4*np.arcsin(np.sin(rise*.5))
    elif kind == "ripple":
        pattern += 3.4*np.sin(rise*.55+3*angle)
    elif kind == "flute":
        return .5+.5*np.tanh((4-2.2*roundness)*np.sin(pattern))
    elif kind == "twill":
        pattern -= .7*rise
    elif kind == "check":
        k = 5-3*roundness
        return .5+.5*np.tanh(k*np.sin(pattern))*np.tanh(k*np.cos(rise))
    pattern += fuzz * (1.5*np.sin(rise) + .65*np.sin(13*angle + rise*.5))
    exponent = (1-roundness)*(1+1.5*fuzz) + .65*roundness
    ridge = (.5+.5*np.sin(pattern))**exponent
    if kind == "fur" and droop > 0:
        # The lower side of each tuft spans more layers. Keep the two
        # materials on their original horizontal layer boundaries.
        row = (rise/(2*np.pi) + .10*np.sin(pattern)) % 1.
        peak = .5 + .28*droop
        distance = np.where(row < peak, (peak-row)/peak, (row-peak)/(1-peak))
        envelope = .5+.5*np.cos(np.pi*distance)
        ridge *= 1-.65*droop*(1-envelope)
    return ridge


def phase_flip(block, interlace):
    """Optional half-cycle reversal after each light/dark pair (0,1,1,0)."""
    return (block % 2) ^ ((block // 2) % 2 if interlace else 0)


def smooth_relief(displacement, perimeter, nozzle, strength):
    """Low-pass only the added relief, wrapping across the contour origin."""
    if not strength:
        return displacement
    sigma = nozzle * strength * len(displacement) / perimeter
    # Beyond two standard deviations per circumference the ring is flat.
    if sigma > 2*len(displacement):
        return np.full_like(displacement, displacement.mean())
    # Same sampled kernel and rounding as gaussian_filter1d(truncate=3, mode="wrap").
    # The browser can run this without downloading SciPy and OpenBLAS.
    radius = int(3 * sigma + .5)
    if radius == 0:
        return displacement
    x = np.arange(-radius, radius + 1, dtype=float)
    weights = np.exp(-.5 * (x / sigma) ** 2)
    padded = np.pad(displacement, radius, mode="wrap")
    return np.convolve(padded, weights / weights.sum(), mode="valid")
