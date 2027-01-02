"""Local studio assets and multipart 3MF writer."""
import json
import re
from zipfile import ZipFile, ZIP_DEFLATED

import numpy as np
import trimesh
from PIL import Image, ImageOps


def grayscale(source):
    with Image.open(source) as raw:
        img = ImageOps.exif_transpose(raw).convert("RGBA")
        white = Image.new("RGB", img.size, "white")
        white.paste(img, mask=img.getchannel("A"))
        return white.convert("L")


def vase(style="slim"):
    """Revolve the same [height, radius, slope] knots as the web template."""
    from pathlib import Path
    from scipy.interpolate import CubicHermiteSpline
    spec = json.loads(Path(__file__).with_name("vase-profile.json").read_text(encoding="utf-8"))
    shape = spec["styles"][style]
    heights, radii, slopes = np.asarray(shape["profile"]).T
    z = np.concatenate([
        *[np.linspace(a, b, int(np.ceil(b-a)), endpoint=False)
          for a, b in zip(heights, heights[1:])],
        heights[-1:],
    ])
    r = CubicHermiteSpline(heights, radii, slopes)(z)
    floor = spec["floor"]
    inner = np.c_[r[z >= floor] - spec["wall"], z[z >= floor]][::-1]
    profile = np.vstack([[0, 0], np.c_[r, z], inner, [0, floor]])
    model = trimesh.creation.revolve(profile, sections=spec["sections"])
    if "relief" in shape:
        relief = shape["relief"]
        x, y, h = model.vertices.T
        radius = np.hypot(x, y)
        mask = np.isclose(radius, np.interp(h, z, r))
        angle = np.arctan2(y[mask], x[mask]) * relief["count"]
        phase = 2*np.pi*h[mask] / relief["pitch"]
        u = np.minimum(1, np.minimum(h[mask], z[-1]-h[mask]) / relief["fade"])
        q = np.abs(np.cos(angle)+np.cos(phase))/2
        delta = relief["amplitude"]*u*u*(3-2*u)*q
        model.vertices[mask, :2] *= (1+delta/radius[mask])[:, None]
    return model


def write_project(path, meshes, colors, params):
    if not all(re.fullmatch(r"#[0-9a-fA-F]{6}", c) for c in colors):
        raise ValueError("耗材颜色格式错误")
    generic = params.get("format") == "generic"
    center_x = center_y = 128.
    if not generic:
        from .profiles import settings
        project = settings(params)
        area = project.get("printable_area")
        if area:
            x, y = zip(*(tuple(map(float, point.split("x"))) for point in area))
            center_x, center_y = (min(x)+max(x))/2, (min(y)+max(y))/2
    with ZipFile(path, 'w', ZIP_DEFLATED, compresslevel=2) as archive:
        archive.writestr('[Content_Types].xml', """<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
<Default Extension="config" ContentType="application/octet-stream"/></Types>""")
        archive.writestr('_rels/.rels', """<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>""")
        config = '<config><object id="3"><metadata key="name" value="Wave"/><metadata key="extruder" value="1"/>'
        components = ''
        header = """<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06">
<metadata name="Application">BambuStudio-02.00.02.01</metadata>
<metadata name="BambuStudio:3mfVersion">1</metadata>
<metadata name="Designer">Dual Color Wave</metadata><resources>"""
        with archive.open('3D/3dmodel.model', 'w') as stream:
            def put(s):
                stream.write(s.encode())
            if generic:
                header = header.replace('<metadata name="Application">BambuStudio-02.00.02.01</metadata>', '<metadata name="Application">Dual Color Wave</metadata>').replace('<metadata name="BambuStudio:3mfVersion">1</metadata>', '')
            put(header + '<basematerials id="4">')
            for i, c in enumerate(colors, 1):
                put(f'<base name="PLA {i}" displaycolor="{c}"/>')
            put('</basematerials>')
            for i, mesh in meshes.items():
                config += f'<part id="{i}" subtype="normal_part"><metadata key="name" value="Wave {i}"/><metadata key="extruder" value="{i}"/><mesh_stat face_count="{len(mesh.faces)}"/></part>'
                components += f'<component objectid="{i}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>'
                put(f'<object id="{i}" type="model" pid="4" pindex="{i-1}"><mesh><vertices>')
                for data, fmt, end in [
                    (mesh.vertices, '<vertex x="%.6f" y="%.6f" z="%.6f"/>', '</vertices><triangles>'),
                    (mesh.faces, '<triangle v1="%d" v2="%d" v3="%d"/>', '</triangles></mesh></object>')]:
                    for start in range(0, len(data), 8192):
                        put(''.join(fmt % tuple(row) for row in data[start:start+8192].tolist()))
                    put(end)
            assembly = f'<object id="3" type="model"><components>{components}</components></object></resources><build><item objectid="3" transform="1 0 0 0 1 0 0 0 1 {center_x:g} {center_y:g} 0"/></build></model>'
            put(assembly)
        if generic:
            return
        archive.writestr('Metadata/model_settings.config', config + '</object><plate><metadata key="plater_id" value="1"/><model_instance><metadata key="object_id" value="3"/><metadata key="instance_id" value="0"/></model_instance></plate></config>')
        project.update(dict(
            filament_colour=colors, filament_is_support=["0", "0"], filament_type=["PLA"]*2, filament_diameter=["1.75"]*2,
            filament_settings_id=[project.get("filament", "Generic PLA")]*2))
        project.pop("filament", None)
        archive.writestr('Metadata/project_settings.config', json.dumps(project))
