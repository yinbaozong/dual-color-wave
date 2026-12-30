"""Read installed Bambu machine and process presets without modifying the slicer."""
import json
import os
import sys
from functools import lru_cache
from pathlib import Path


def read(path):
    try:
        return json.JSONDecoder().raw_decode(path.read_text(encoding='utf-8-sig').lstrip())[0]
    except (OSError, ValueError):
        return {}


MACHINE_FIELDS = ("printer_model", "printer_variant", "nozzle_diameter", "printable_area",
                  "printable_height", "bed_exclude_area", "min_layer_height", "max_layer_height")


@lru_cache(maxsize=1)
def profiles():
    root = Path(os.environ.get("APPDATA", "")) / "BambuStudio"
    system = root / "system" / "BBL"
    if not system.exists():
        system = Path(os.environ.get("PROGRAMFILES", "")) / "Bambu Studio/resources/profiles/BBL"
    def load(kind):
        data = {}
        for path in [*(system/kind).glob("*.json"), *(root/"user").glob("*/"+kind+"/*.json")]:
            row = read(path)
            if row.get("name"):
                data[row["name"]] = row
        def resolve(name, visited):
            if name in visited or name not in data:
                return {}
            row = data[name]
            return {**resolve(row.get("inherits"), visited | {name}), **row}
        return {k:resolve(k,set()) for k in data if data[k].get("instantiation")!="false"}
    machines, processes = load("machine"), load("process")
    available = {}
    for name, m in machines.items():
        if not m.get("printer_model") or not m.get("nozzle_diameter"):
            continue
        choices = {}
        for key, proc in processes.items():
            if name not in proc.get("compatible_printers", []) or not proc.get("layer_height"):
                continue
            choices[key] = [float(proc["layer_height"]),float(proc.get("initial_layer_print_height",.2))]
        if choices:
            nozzle = float(m["nozzle_diameter"][0])
            def limit(key, default):
                v = m.get(key) or default
                return float(v[0] if isinstance(v,list) else v)
            available[name] = dict(nozzle=nozzle, model=m["printer_model"], processes=choices,
                                   min=limit("min_layer_height",nozzle*.2),
                                   max=limit("max_layer_height",nozzle*.75))
    return available, machines, processes


def catalog():
    selected = read(Path(os.environ.get("APPDATA",""))/"BambuStudio/BambuStudio.conf").get("presets",{})
    return dict(options=profiles()[0], recent=selected.get("machine",""), process=selected.get("process",""))


SPEED_LIMITS = {
    "outer_wall_speed": 80, "inner_wall_speed": 200, "travel_speed": 500,
    "default_acceleration": 5000, "travel_acceleration": 5000,
    "outer_wall_acceleration": 5000, "inner_wall_acceleration": 5000,
}


def write_motion_settings(result, process, photo_frame):
    for key, limit in SPEED_LIMITS.items():
        # Bambu Studio uses generic fallback speeds for sparse projects, even
        # when print_settings_id names a preset. Include the actual values.
        if not photo_frame and key not in process:
            continue
        values = process.get(key, [limit])
        if not isinstance(values, list):
            values = [values]
        # A zero acceleration inherits the default. Keep slower preset values.
        result[key] = []
        for value in values:
            try:
                capped = photo_frame and float(value) > limit
            except (ValueError, TypeError):
                # Keep relative settings like "50%" in custom local presets.
                capped = False
            result[key].append(str(limit if capped else value))
        result["different_settings_to_system"][0] += ";" + key


def bundled_profiles():
    # The web app uses a snapshot of stock Bambu profile names and dimensions.
    data = read(Path(__file__).with_name("printers.json"))
    speeds = {k: data["speed_groups"][i] for k, i in data["speeds"].items()}
    return data["options"], data["machines"], speeds


def settings(params):
    machine, process = params.get("machine"), params.get("process")
    wall_generator = params.get("wall_generator", "arachne")
    if wall_generator not in {"inherit", "arachne", "classic"}:
        raise ValueError("Unknown wall generator")
    result = {"name":"project_settings","from":"project","version":"02.00.02.01",
              "filament_map":["1","1"],"different_settings_to_system":["layer_height;initial_layer_print_height","","",""]}
    result["enable_prime_tower"] = "1" if params.get("prime_tower", True) else "0"
    brim = params.get("brim", params.get("photo_frame", False))
    result.update(brim_type="outer_only" if brim else "no_brim", brim_width="5" if brim else "0")
    result["different_settings_to_system"][0] += ";enable_prime_tower;brim_type;brim_width"
    result.update(skirt_loops="0", prime_tower_enable_framework="0")
    result["different_settings_to_system"][0] += ";skirt_loops;prime_tower_enable_framework"
    if wall_generator != "inherit":
        result["wall_generator"] = wall_generator
        result["different_settings_to_system"][0] += ";wall_generator"
    nozzle = float(params.get("nozzle", .4))
    width = float(params.get("line_width", round(1.25*nozzle, 3)))
    if not .8*nozzle <= width <= 1.6*nozzle:
        raise ValueError("Line width outside nozzle range")
    for key in ("line_width", "outer_wall_line_width", "inner_wall_line_width"):
        result[key] = str(width)
        result["different_settings_to_system"][0] += ";" + key
    if params.get("gap_filter"):
        result["filter_out_gap_fill"] = str(round(2 * nozzle, 3))
        result["different_settings_to_system"][0] += ";filter_out_gap_fill"
    if not machine and "nozzle" in params:
        result["nozzle_diameter"] = [str(nozzle)]
    if machine:
        if sys.platform == "emscripten":
            choices, machines, processes = bundled_profiles()
            compatible = [machine]
        else:
            choices, machines, processes = profiles()
            compatible = processes.get(process, {}).get("compatible_printers", [machine])
        if machine not in choices or process not in choices[machine]["processes"]:
            raise ValueError("打印机和工艺不匹配，请重新选择")
        if "nozzle" in params and choices[machine]["nozzle"] != nozzle:
            raise ValueError("喷嘴与打印机预设不匹配，请重新选择")
        m = machines[machine]
        if len(m.get("nozzle_diameter", [])) == 2:
            result["filament_map"] = ["1", "2"]
        result.update(printer_settings_id=machine, print_settings_id=process)
        for key in MACHINE_FIELDS:
            if key in m:
                result[key] = m[key]
        result["print_compatible_printers"] = compatible
        # Keep machine and process references local. Do not embed scripts or
        # copy inherited options that may have changed between Studio versions.
        suffix = m.get("default_filament_profile",[""])[0].partition(" @")[2]
        if suffix:
            result["filament"] = "Generic PLA @" + suffix
    if params.get("skip_overhang"):
        result["enable_overhang_speed"] = ["0"] * len(result.get("nozzle_diameter", ["0.4"]))
        result["different_settings_to_system"][0] += ";enable_overhang_speed"
    write_motion_settings(result, processes[process] if machine else {}, params.get("photo_frame", False))
    result.update(layer_height=str(params["layer_height"]),
                  initial_layer_print_height=str(params.get("first_height") or params["layer_height"]))
    return result
