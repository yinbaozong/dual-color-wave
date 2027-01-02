#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""dual_color_wave 单元测试：python -m unittest discover tests -v"""

import math
import os
import sys
import tempfile
import unittest

import numpy as np
import trimesh

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import dual_color_wave as dcw


class TestRoundVase(unittest.TestCase):
    def test_round_vase_dimensions_and_wall(self):
        from studio import vase

        mesh = vase()
        self.assertTrue(mesh.is_volume)
        self.assertEqual(mesh.euler_number, 2)
        np.testing.assert_allclose(mesh.extents, [72, 72, 150], atol=1e-5)
        radius = np.linalg.norm(mesh.vertices[:, :2], axis=1)
        z = mesh.vertices[:, 2]
        heights = np.unique(z)
        np.testing.assert_allclose(z[radius < .001], [0, 2.16], atol=1e-6)
        outer = []
        for h in heights:
            rings = np.unique(np.round(radius[(z == h) & (radius > 0)], 5))
            self.assertEqual(len(rings), 1 if h < 2.16 else 2)
            if len(rings) == 2:
                self.assertAlmostEqual(rings[1] - rings[0], 2, places=4)
            outer.append(rings[-1])
        self.assertAlmostEqual(min(radius[z == 150]), 20.85, places=4)
        self.assertLess(np.max(np.abs(np.diff(outer) / np.diff(heights))), .85)

    def test_alternate_vase_profiles(self):
        from studio import vase

        for style, height, diameter, mouth in [
                ("bloom", 164, 74, 32.1), ("quilt", 157, 60.44, 39.24)]:
            model = vase(style)
            self.assertTrue(model.is_volume)
            np.testing.assert_allclose(model.extents, [diameter, diameter, height], atol=.01)
            z = model.vertices[:, 2]
            radii = np.linalg.norm(model.vertices[:, :2], axis=1)
            self.assertAlmostEqual(2*min(radii[z == height]), mouth, places=3)
            np.testing.assert_allclose(z[radii < .001], [0, 2.16])
            for h in np.unique(z[z >= 2.16]):
                # Exclude the center vertex of the floor cap.
                values = np.sort(radii[(z == h) & (radii > .001)])
                self.assertEqual(len(values), 384)
                self.assertGreaterEqual(values[192] - values[191], 1.999)


class TestResampleContour(unittest.TestCase):
    def test_circular_smoothing_matches_reference(self):
        from scipy.ndimage import gaussian_filter1d
        rng = np.random.default_rng(27)
        for n in (3, 32, 125, 512):
            values = rng.random(n)
            for sigma in (.03, .2, .73, 1.5, 3., 4.2):
                actual = dcw.smooth_relief(values, n / sigma, 1., 1.)
                expected = gaussian_filter1d(values, sigma, mode="wrap", truncate=3)
                np.testing.assert_allclose(actual, expected, rtol=1e-13, atol=1e-14)

    def _square(self):
        # 逆时针单位正方形，起点 (1, 1)
        return np.array([[1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]], dtype=float)

    def test_sampling_count_and_arc_length(self):
        res = dcw.resample_contour(self._square(), step=0.1)
        self.assertIsNotNone(res)
        pts, normals, s, total = res
        self.assertGreaterEqual(len(pts), 16)
        self.assertAlmostEqual(total, 8.0, places=6)
        self.assertAlmostEqual(s[-1], total - 0.1, delta=0.11)

    def test_start_point_aligned_to_positive_x(self):
        res = dcw.resample_contour(self._square(), step=0.25, align_angle=0.0)
        pts = res[0]
        # 起点应被旋转到极角最接近 0 的顶点，即 (1, 1) 或 (1, -1)
        self.assertAlmostEqual(pts[0][0], 1.0, places=6)

    def test_normals_point_outward(self):
        res = dcw.resample_contour(self._square(), step=0.25)
        pts, normals = res[0], res[1]
        # 正方形中心在原点，所有法线应指向外侧（与顶点方向同号）
        dot = np.einsum("ij,ij->i", normals, pts)
        self.assertTrue(np.all(dot > 0))

    def test_cw_input_is_normalized(self):
        cw = self._square()[::-1]
        res = dcw.resample_contour(cw, step=0.25)
        pts, normals = res[0], res[1]
        dot = np.einsum("ij,ij->i", normals, pts)
        self.assertTrue(np.all(dot > 0))


class TestTexture(unittest.TestCase):
    def setUp(self):
        h, w = 16, 32
        yy, xx = np.mgrid[0:h, 0:w]
        self.tex = (xx / (w - 1)).astype(np.float32)   # u 方向线性渐变
        self.bounds = np.array([[0.0, 0.0, 0.0], [10.0, 10.0, 10.0]])

    def _pts(self, angle, z):
        return np.array([[5 + 4 * math.cos(angle), 5 + 4 * math.sin(angle), z]])

    def test_cylindrical_sampling_gradient(self):
        a0 = dcw.sample_texture(self.tex, self._pts(0.0, 5.0), self.bounds, "cylindrical")
        a1 = dcw.sample_texture(self.tex, self._pts(math.pi, 5.0), self.bounds, "cylindrical")
        self.assertAlmostEqual(float(a0[0]), 0.0, places=5)   # u=0  -> 纯黑
        # u=0.5 落在像素中心，量化误差约为 1/w
        self.assertAlmostEqual(float(a1[0]), 0.5, delta=2.0 / 32)

    def test_v_maps_bottom_to_top(self):
        lo = dcw.sample_texture(self.tex, self._pts(0, 0.0), self.bounds, "cylindrical")
        hi = dcw.sample_texture(self.tex, self._pts(0, 10.0), self.bounds, "cylindrical")
        self.assertLessEqual(float(lo[0]), float(hi[0]))

    def test_planar_sampling(self):
        pts = np.array([[0.0, 5.0, 5.0], [10.0, 5.0, 5.0]])
        got = dcw.sample_texture(self.tex, pts, self.bounds, "planar")
        self.assertAlmostEqual(float(got[0]), 0.0, places=5)
        self.assertAlmostEqual(float(got[1]), 1.0, places=5)

    def test_flip_u(self):
        pts = np.array([[0.0, 5.0, 5.0], [10.0, 5.0, 5.0]])
        got = dcw.sample_texture(self.tex, pts, self.bounds, "planar", flip_u=True)
        self.assertAlmostEqual(float(got[0]), 1.0, places=5)


    def test_single_decal_has_one_center_and_white_margins(self):
        pts = np.vstack([self._pts(a, 5.) for a in [-math.pi/2, 0., math.pi/2, math.pi]])
        gray = dcw.sample_texture(np.zeros_like(self.tex), pts, self.bounds, "cylindrical",
                                  scale_u=.25, wrap_mode="single")
        np.testing.assert_allclose(gray, [0., 1., 1., 1.])

    def test_blend_closes_each_tile_and_full_turn(self):
        for rotation in [0, 23]:
            def sample(angle):
                return dcw.sample_texture(self.tex, self._pts(angle,5), self.bounds, "cylindrical",
                                          scale_u=.32, rotation=rotation, wrap_mode="blend")[0]
            for k in range(3):
                seam = -math.pi/2 + math.tau*(k+.5)/3
                self.assertAlmostEqual(sample(seam-1e-6), sample(seam+1e-6), places=5)
                self.assertAlmostEqual(sample(seam), .5, places=5)
            self.assertAlmostEqual(sample(.123), sample(.123+math.tau/3), places=6)

    def test_interlacing_and_circular_smoothing(self):
        self.assertEqual([dcw.phase_flip(i, True) for i in range(8)], [0,1,1,0]*2)
        self.assertEqual([dcw.phase_flip(i, False) for i in range(8)], [0,1]*4)
        peak = np.zeros(48)
        peak[0] = 1
        a = dcw.smooth_relief(peak, 9.6, .4, .6)
        b = dcw.smooth_relief(peak, 9.6, .8, .6)
        self.assertAlmostEqual(a[1], a[-1])
        self.assertAlmostEqual(a.sum(), 1.)
        self.assertLess(b.max(), a.max())
        np.testing.assert_equal(dcw.smooth_relief(peak, 9.6, .8, 0), peak)


class TestGenerate(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix="dcw_test_")
        self.out = os.path.join(self.tmp.name, "out")

    def tearDown(self):
        self.tmp.cleanup()

    def _run(self, **overrides):
        params = dict(dcw.DEFAULT_PARAMS)
        params.update({"output": self.out, "demo_radius": 8.0, "demo_height": 8.0})
        params.update(overrides)
        return dcw.generate(params, log=lambda m: None)

    def test_demo_outputs_are_watertight(self):
        stats = self._run()
        self.assertIn("wave_white", stats["outputs"])
        self.assertIn("wave_black", stats["outputs"])
        for name, info in stats["outputs"].items():
            path = info["path"]
            self.assertTrue(os.path.isfile(path))
            self.assertTrue(info["watertight"])
            self.assertTrue(info["winding_consistent"])
            mesh = trimesh.load(path, force="mesh")
            self.assertTrue(mesh.is_watertight)
            self.assertGreater(mesh.volume, 0.0)

    def test_layers_per_color_changes_blocks(self):
        a = self._run(layers_per_color=2)
        b = self._run(layers_per_color=4)
        self.assertEqual(a["model_height_mm"], b["model_height_mm"])
        self.assertEqual(b["color_blocks"], a["color_blocks"] // 2)

    def test_float32_height_does_not_leave_a_sliver(self):
        for height, count in [(120.04, 429), (120.05, 430)]:
            with self.subTest(height=height):
                stats = self._run(first_height=.2, layer_height=.28, demo_height=height,
                                  demo_radius=2., preview=False, texture="smooth")
                self.assertEqual(stats["layers"], count)
                self.assertEqual(stats["skipped"], 0)
                self.assertEqual(sum(m["parts"] for m in stats["outputs"].values()), count)
                last = "wave_white" if count % 2 else "wave_black"
                mesh = trimesh.load(stats["outputs"][last]["path"])
                self.assertAlmostEqual(mesh.bounds[1, 2], height, places=5)

    def test_gamma_affects_amplitude_split(self):
        g1 = self._run(gamma=1.0)
        g2 = self._run(gamma=0.5)
        vw1 = g1["outputs"]["wave_white"]["volume_mm3"]
        vw2 = g2["outputs"]["wave_white"]["volume_mm3"]
        self.assertNotAlmostEqual(vw1, vw2, delta=1e-9)

    def test_planar_mapping_runs(self):
        stats = self._run(mapping="planar", planar_axis="x")
        self.assertTrue(stats["outputs"]["wave_white"]["watertight"])

    def test_single_color_layers(self):
        from zipfile import ZipFile
        import xml.etree.ElementTree as ET
        stats = self._run(first_height=.2, layer_height=.12, demo_height=2., fuzz=1., tilt=30)
        self.assertEqual(stats["layers"], 16)
        for slot, name in enumerate(("wave_white", "wave_black")):
            mesh = trimesh.load(stats["outputs"][name]["path"])
            self.assertTrue(mesh.is_volume)
            z = mesh.triangles[:, :, 2]
            lo, hi = z.min(axis=1), z.max(axis=1)
            side = hi > lo
            layer = np.where(lo[side]<.01, 0, np.rint((lo[side]-.2)/.12)+1)
            np.testing.assert_allclose(hi[side], .2+layer*.12, atol=1e-6)
            self.assertEqual(set(layer), set(range(slot, 16, 2)))
        with ZipFile(stats["project"]) as archive:
            config = ET.fromstring(archive.read("Metadata/model_settings.config"))
            self.assertEqual([m.get("value") for m in config.findall(
                "./object/part/metadata[@key='extruder']")], ["1", "2"])

    def test_hollow_vase_and_color_metadata(self):
        import json
        from studio import vase
        from zipfile import ZipFile
        model = os.path.join(self.tmp.name, "vase.stl")
        vase().apply_scale(.2).export(model)
        stats = self._run(model=model, layer_height=.4, color1="#ffaa00")
        self.assertEqual(stats["contours"], stats["layers"])
        self.assertEqual(stats["skipped"], 0)
        with ZipFile(stats["project"]) as archive:
            config = json.loads(archive.read("Metadata/project_settings.config"))
            self.assertEqual(config["filament_colour"], ["#ffaa00", "#163F49"])
            self.assertEqual(config["filament_is_support"], ["0", "0"])
            self.assertEqual(config["wall_generator"], "arachne")
            self.assertEqual(config["outer_wall_line_width"], "0.5")
            self.assertEqual(config["line_width"], "0.5")
            self.assertEqual(config["enable_prime_tower"], "1")
            self.assertNotIn("printer_model", config)
            self.assertEqual(float(config["layer_height"]), .4)
            self.assertEqual(float(config["initial_layer_print_height"]), .4)
        mesh = trimesh.load(stats["outputs"]["wave_white"]["path"])
        self.assertEqual(len(mesh.section(plane_normal=[0,0,1], plane_origin=[0,0,5.]).discrete), 2)

    def test_speed_caps_apply_only_to_photo_frames(self):
        from studio.profiles import SPEED_LIMITS, write_motion_settings

        preset = {key: [str(limit+10), str(limit-10)] for key, limit in SPEED_LIMITS.items()}
        regular = {"different_settings_to_system": [""]}
        photo = {"different_settings_to_system": [""]}
        write_motion_settings(regular, preset, photo_frame=False)
        write_motion_settings(photo, preset, photo_frame=True)
        for key, limit in SPEED_LIMITS.items():
            self.assertEqual(regular[key], preset[key])
            self.assertEqual(photo[key], [str(limit), str(limit-10)])

    def test_pattern_geometry_and_layer_settings(self):
        from zipfile import ZipFile
        import json
        volumes = []
        for kind in ("smooth","braid","diamond","scale","pearl","chevron","ripple","flute","twill","check","carbon"):
            stats = self._run(texture=kind, first_height=.2, layer_height=.12,
                              demo_height=1.4, preview=False)
            self.assertEqual(stats["skipped"], 0)
            self.assertTrue(all(m["watertight"] for m in stats["outputs"].values()))
            volumes.append(round(stats["outputs"]["wave_white"]["volume_mm3"], 5))
        self.assertEqual(len(set(volumes)), len(volumes))
        with ZipFile(stats["project"]) as archive:
            config = json.loads(archive.read("Metadata/project_settings.config"))
            self.assertEqual(config["layer_height"], "0.12")
            self.assertEqual(config["brim_type"], "no_brim")
            self.assertEqual(config["brim_width"], "0")
            self.assertEqual(config["enable_prime_tower"], "1")
            self.assertEqual(config["initial_layer_print_height"], "0.2")

    def test_preserve_small_bore_during_simplification(self):
        from shapely.geometry import Polygon
        outline = Polygon([(0,0),(8,0),(8,8),(0,8)],
                          [[(2,2),(2.01,2),(2.01,2.01),(2,2.01)]])
        result = dcw.simplify_outline(outline, .05)
        self.assertTrue(result.is_valid)
        self.assertEqual(len(result.interiors), 1)

    def test_frame_braces_attach_only_at_snap_tabs(self):
        from shapely.geometry import box
        from shapely.ops import unary_union

        bounds = np.array([[-30., -2., 0.], [30., 2., 156.]])
        panel = box(-30, -2, 30, 2)
        for z, first in [(0.1, True), *((z, False) for z in (7.5, 15., 22.5, 30., 31.6))]:
            parts = dcw.frame_brace_sections(bounds, z, first, .4)
            self.assertEqual(unary_union([panel, *parts]).geom_type, "Polygon")
        feet = dcw.frame_brace_sections(bounds, 14., False, .4)
        self.assertEqual(len(feet), 4)
        for foot in feet:
            self.assertAlmostEqual(foot.distance(panel), .8)
        self.assertEqual(dcw.frame_brace_sections(bounds, 32., False, .4), [])

    def test_photo_panel_has_flat_back_and_clear_border(self):
        path = os.path.join(self.tmp.name, "board.stl")
        trimesh.creation.box([32.,8.,16.]).export(path)
        info = self._run(model=path, photo_frame=True, mapping="planar",
                         wavelength=1., min_amplitude=0., preview=False)
        for part in info["outputs"].values():
            mesh = trimesh.load(part["path"])
            self.assertTrue(mesh.is_volume)
            self.assertAlmostEqual(mesh.bounds[1,1], 4., places=4)
            raised = mesh.vertices[mesh.vertices[:,1] < -4.001]
            self.assertGreater(len(raised), 0)
            self.assertLessEqual(abs(raised[:,0]).max(), 13.)
            self.assertGreaterEqual(raised[:,2].min(), 2.8)
            self.assertLessEqual(raised[:,2].max(), 13.2)

    def test_nozzle_and_optional_wall_controls(self):
        import json
        from zipfile import ZipFile
        for mode in ["arachne", "classic"]:
            info = self._run(demo_height=2., texture="fur", fuzz=1., interlace=True,
                             nozzle=.6, gap_filter=True, wall_generator=mode, preview=False)
            with ZipFile(info["project"]) as archive:
                cfg = json.loads(archive.read("Metadata/project_settings.config"))
            self.assertEqual(cfg["nozzle_diameter"], ["0.6"])
            self.assertEqual(cfg["wall_generator"], mode)
            self.assertEqual(cfg["filter_out_gap_fill"], "1.2")
            self.assertTrue(all(m["watertight"] for m in info["outputs"].values()))
        generic = self._run(demo_height=2., format="generic", nozzle=.8, gap_filter=True)
        with ZipFile(generic["project"]) as archive:
            self.assertNotIn("Metadata/project_settings.config", archive.namelist())

    def test_bad_gamma_raises(self):
        with self.assertRaises(ValueError):
            self._run(gamma=0.0)

    def test_run_info_json_written(self):
        stats = self._run()
        path = os.path.join(self.out, "run_info.json")
        self.assertTrue(os.path.isfile(path))
        import json
        with open(path, encoding="utf-8") as fh:
            data = json.load(fh)
        self.assertEqual(data["version"], dcw.__version__)
        self.assertEqual(data["color_blocks"], stats["color_blocks"])


if __name__ == "__main__":
    unittest.main()
