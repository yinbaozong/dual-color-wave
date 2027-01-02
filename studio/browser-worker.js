/* Python runs in a worker so slicing leaves the viewport responsive. */
const indexURL = new URL('./pyodide-0.28.3/', self.location.href).href;
importScripts(indexURL + 'pyodide.js');

const runtime = (async () => {
  const python = await loadPyodide({indexURL});
  const {default: earcut} = await import('./earcut.js');
  python.registerJsModule('browser_earcut', {
    triangulate: (coordinates, holes) => Uint32Array.from(earcut(coordinates.toJs(), holes.toJs(), 2)),
  });
  // NetworkX is pure Python. Its optional plotting stack is unnecessary for mesh repair.
  const [network] = await Promise.all([
    fetch(indexURL + 'networkx-3.4.2-py3-none-any.whl'),
    python.loadPackage(['numpy', 'pillow', 'shapely', './trimesh-4.11.2-py3-none-any.whl']),
  ]);
  if (!network.ok) throw new Error('NetworkX ' + network.status);
  python.FS.writeFile('networkx.whl', new Uint8Array(await network.arrayBuffer()));
  python.FS.mkdir('studio');
  for (const file of ['dual_color_wave.py','studio/__init__.py','studio/sections.py','studio/profiles.py','studio/printers.json']) {
    const response = await fetch('./' + file + self.location.search);
    if (!response.ok) throw workerError('无法加载 ' + file, 'Could not load ' + file);
    python.FS.writeFile(file, new Uint8Array(await response.arrayBuffer()));
  }
  python.globals.set('progress', message => postMessage({progress:message}));
  await python.runPythonAsync(`
import sys, types, importlib.machinery, io, json, contextlib, shutil
sys.path.insert(0, "networkx.whl")
import numpy as np
from browser_earcut import triangulate
shim = types.ModuleType("mapbox_earcut")
def earcut(vertices, ends):
    return np.asarray(triangulate(vertices.ravel().tolist(), ends[:-1].tolist()).to_py(), dtype=np.uint32)
shim.__spec__ = importlib.machinery.ModuleSpec(shim.__name__, loader=None)
shim.triangulate_float64 = earcut
sys.modules[shim.__name__] = shim
import trimesh
from studio import grayscale
from dual_color_wave import generate

def run_export(fields_json):
    fields = json.loads(fields_json)
    names = ("line_width","nozzle","smoothing","first_height","layer_height","angle_offset","offset_v","scale_u","scale_v",
             "rotation","gamma","contrast","max_amplitude","wavelength","tilt","fuzz","roundness","droop","min_amplitude")
    params = {key:float(fields[key]) for key in names if key in fields}
    params.update({key:fields[key] for key in ("mapping","planar_axis","color1","color2","texture","format")})
    params.update({key:key in fields for key in ("photo_frame","flip_u","flip_v","invert","gap_filter")})
    params["brim"] = fields.get("brim", "1" if params["photo_frame"] else "0") != "0"
    params["frame_braces"] = fields.get("frame_braces", "1") != "0"
    params["skip_overhang"] = fields.get("skip_overhang") == "1"
    params["prime_tower"] = fields.get("prime_tower", "1") != "0"
    params.update(machine=fields.get("machine"), process=fields.get("process"))
    params["wall_generator"] = fields.get("wall_generator", "arachne")
    params["wrap_mode"] = fields.get("wrap_mode", "single")
    params.update(model="input.stl", image="input.png", output="result", preview=False)
    with contextlib.redirect_stdout(io.StringIO()):
        return json.dumps(generate(params, log=progress))
`);
  postMessage({ready:true});
  return python;
})();

runtime.catch(error => { console.error(error); postMessage({startupError:true}); });
let files = {};
function workerError(zh, en) {
  return new Error(self.language === 'en' ? en : zh);
}
self.onmessage = async ({data}) => {
  self.language = data.language;
  const {id, action, payload} = data;
  try {
    const py = await runtime;
    const fs = py.FS;
    let bytes, result;
    if (action === 'image') {
      fs.writeFile('work-image', new Uint8Array(payload.bytes));
      py.runPython('grayscale("work-image").save("gray.png")');
      bytes = fs.readFile('gray.png');
      fs.unlink('work-image');
      fs.unlink('gray.png');
    } else if (action === 'model') {
      fs.writeFile('work-model', new Uint8Array(payload.bytes));
      py.globals.set('model_format', payload.format);
      py.runPython('trimesh.load("work-model", file_type=model_format, force="mesh").export("model.stl")');
      bytes = fs.readFile('model.stl');
      fs.unlink('work-model');
      fs.unlink('model.stl');
    } else if (action === 'run') {
      fs.writeFile('input.stl', new Uint8Array(payload.model));
      fs.writeFile('input.png', new Uint8Array(payload.image));
      py.globals.set('fields_json', JSON.stringify(payload.fields));
      try {
        result = JSON.parse(py.runPython('run_export(fields_json)'));
        files = Object.fromEntries(['Wave.3mf','wave_white.stl','wave_black.stl']
          .filter(name => fs.analyzePath('result/'+name).exists)
          .map(name => [name, fs.readFile('result/'+name)]));
      } finally {
        py.runPython('shutil.rmtree("result", ignore_errors=True)');
        fs.unlink('input.stl');
        fs.unlink('input.png');
      }
    } else if (action === 'file') {
      bytes = files[payload.name]?.slice();
      if (!bytes) throw workerError('请先生成模型', 'Generate a model first');
    } else {
      throw workerError('未知操作', 'Unknown operation');
    }
    postMessage({id, bytes, result}, bytes ? [bytes.buffer] : []);
  } catch (error) {
    postMessage({id, error: error.message});
  }
};
