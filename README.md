# Dual Color Wave · 双色波浪混色 3D 打印生成器

[![Tests](https://github.com/yinbaozong/dual-color-wave/actions/workflows/test.yml/badge.svg)](https://github.com/yinbaozong/dual-color-wave/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Python 3.10+](https://img.shields.io/badge/python-3.10%2B-blue.svg)](pyproject.toml)

## 在线工作台

[打开 GitHub Pages 工作台](https://yinbaozong.github.io/dual-color-wave/)。浏览器在本机处理文件，模型与图像不会上传。首次使用需要联网加载 Python 浏览器运行时。桌面 Chrome 或 Edge 更适合大模型。

- **拓竹**可选择 Bambu Studio 工程。Windows 本地版可读取已保存的打印机与工艺，网页端请在切片器中选择打印机。打开为项目后核对打印机、层高和耗材映射。
- **创想三维及其他品牌**可使用通用 3MF 和分色 STL。先选择自己机器的切片预设。若切片器没有保留 3MF 的耗材颜色，将两份 STL 一起导入为同一对象的两个零件，再分别分配耗材。
- 普通层高默认 **0.12 mm**，首层 **0.20 mm**。通用 3MF 和 STL 需要手动在切片器中匹配这两个值，关闭可变层高。双色打印需要打印机与切片器支持对应的换料方案。整层交替可能产生大量换料。

把 **普通图片 + 一个封闭 3D 模型** 变成一个双色 3MF，另存两个 STL 备用。传统整圈模式下，
黑白两色按层交替挤出，外轮廓被灰度控制的正弦波浪调制——远看就是模型表面
浮现出的那张灰阶图像。灵感来自 ACM SIGGRAPH 2025 公开研究成果
（Surface Palettes）的「波浪形双色表面」思想，本仓库是其工程化实现。

![波形预览](docs/images/preview-wave.png)

**工作原理（5 步管线）**

1. 按「色段」做水平截面，取外轮廓；
2. 等弧长重采样，起点按极角对齐（保证波峰沿同一母线竖直编织）；
3. 柱面 / 平面 UV 映射，采样灰度 $I\in[0,1]$；
4. 正弦法向调制：白层振幅 ∝ $I$，黑层振幅 ∝ $1-I$，两层相位相差 $\pi$，
   从远处两种颜色的面积比混合出灰阶；
5. 厚壁扫掠生成 watertight 环形棱柱，按颜色合并导出。

适合拓竹 Bambu Lab（单喷头 + AMS，或 H2D 双喷头）以及任何支持
「单对象多零件、按零件换色」的切片软件。

## 特性

- **零素材也能跑**：`--demo` 自动生成测试圆柱与测试灰度图，约 1 秒出结果
- **两种贴图映射**：`cylindrical` 柱面（花瓶 / 雕像 / 圆柱）与 `planar` 平面（画板 / 浮雕）
- **参数全开放**：波长、振幅、层高、每色层数、灰阶 gamma 校正、纹路倾角和绒毛扰动
- **可预测的工艺指标**：自动报告层数、色段数、**换料次数**、面数、体积、watertight 检查
- **波形预览图**：展开图 + 俯视图 + 振幅剖面，不打印也能看效果
- **本地网页 UI**：上传文件、调参数、看日志、下载 STL，双击即用
- **纯 Python 栈**：numpy / trimesh / shapely / pillow，无需任何 C 编译

## 安装

需要 Python 3.10+（3.13 已验证）：

```bash
git clone https://github.com/yinbaozong/dual-color-wave.git
cd dual-color-wave
python -m pip install -r requirements.txt
```

国内网络建议用镜像：`python -m pip install -r requirements.txt -i https://mirrors.aliyun.com/pypi/simple/`

## 快速开始

### 1) 命令行

```bash
# 一键测试：自动生成测试圆柱 + 测试图，输出 output_wave/wave_white.stl & wave_black.stl
python dual_color_wave.py --demo

# 正式使用：花瓶/雕像用柱面映射
python dual_color_wave.py --model vase.stl --image portrait.png --output out1

# 方形画板/浮雕用平面映射
python dual_color_wave.py --model board.stl --image logo.png --mapping planar --output out2

# 换风格：更细的颗粒 + 斜纹
python dual_color_wave.py --demo --wavelength 1.2 --tilt 25

python dual_color_wave.py --help     # 全部参数
```

### 2) 网页 UI（推荐新手）

```bash
python dual_color_wave.py --gui       # 或 python wave_gui.py
```

Windows 用户直接双击 **`启动UI.bat`** 即可。

打开本地页面后可直接拖入 STL、OBJ、3MF 及彩色位图。透明处按白色处理。左键旋转，右键平移，滚轮缩放，十字箭头切换为拖动贴图。导出后可查看真实网格。输出保存在 output_wave 的独立子目录。

## 导入 Bambu Studio

网页自动读取当前电脑 Bambu Studio 最近保存的机型，并匹配 0.12 mm 工艺。也可手选本地机型和工艺。找不到预设时使用通用模式。默认普通层高 0.12 mm，首层 0.20 mm。切换工艺会加载该工艺的层高。确认喷嘴允许的层高范围后再导出。3MF 写入两个层高和耗材分配，不会更改本机预设文件。导出后在切片器中更改层高需要重新生成模型。

右侧九种纹理均有示意图和悬停说明。复杂轮廓发生自交时会降低该轮廓的凸起，必要时保留原截面。导出网格在点击后按需加载。

1. 选择「打开为项目」，检查 Wave 1、Wave 2 对应亮色和暗色。随项目写入两个 Generic PLA 色值及耗材编号。仅导入几何可能重置耗材映射。
2. 网页默认首层 0.20 mm、普通层 0.12 mm，奇偶层交替。请与切片参数同步并关闭自适应层高。打印机、工艺、冲刷和擦拭塔由切片器管理。
3. 纹路倾角控制波峰随高度偏移的方向。0° 对应直纹，绒毛会在每层增加扰动。导出按截面保留内孔和实体，只向外加纹理。薄于层高的特征可能丢失。
4. CLI 可加 --first-height 0.2 --layer-height 0.12 --tilt 0。网页的微凸预设使用 0.24 mm 高度和 1.8 mm 间距。

## 参数速查

| 参数 | 默认 | 说明 |
|---|---|---|
| `--layer-height` | 0.2 | 切片层高 mm，必须与 Bambu Studio 一致 |
| `--layers-per-color` | 1 | 每几层换一次色；1 = 每层换（H2D 双喷头适用），2~4 平衡 AMS 换料时间 |
| `--wavelength` | 1.6 | 波浪周期 mm；1.2 更细腻，2.0 更粗犷 |
| `--max-amplitude` | 0.42 | 最大外凸振幅 mm；略大于半个喷嘴直径（0.35~0.50） |
| `--min-amplitude` | 0.05 | 基底偏移 mm，保证弱色一侧仍有连续细线 |
| `--mapping` | cylindrical | `cylindrical` 柱面 / `planar` 平面 |
| `--gamma` | 1.0 | 灰阶校正；0.6~0.9 提亮图案细节，1.1~1.6 加深 |
| `--tilt` | 0 | 纹路倾角（度） |
| `--angle-offset` | 0 | 柱面贴图起始角（度），旋转图案在圆柱上的方位 |
| `--flip-u` / `--flip-v` | off | 贴图水平 / 垂直镜像 |

## 调参经验

- **先打小样**：`--demo-height 8~12` 出一个小样件试印，比改大件省时得多；
- **换料次数 = 色段数 − 1**，AMS 每次约 1~2 分钟。60 mm 高、每 2 层换色 ≈ 149 次；
  时间敏感就加大 `--layers-per-color`（纵向灰阶分辨率会变粗）；
- 图案对比度不够：调 `--gamma`，或直接在图像软件里拉对比度；
- 圆柱一圈周长尽量是波长的整数倍，接缝处才不会出现错位斑块。

## FAQ

- **必须 AMS 吗？** 不必须。任何能按零件换色的方案都行：AMS、多盘料、双喷头，
  甚至手动中途换料（小件可行）。
- **能用彩色图吗？** 可以，自动转灰度；越亮越偏白，越暗越偏黑。
- **支持哪些模型？** STL / OBJ / 3MF。模型需接近封闭实体；非流形会自动尝试补洞修复，
  修复失败会明确提示。
- **打印出来的图案是镜像的？** 用 `--flip-u` / `--flip-v` 或 `--angle-offset` 调整。

## 已知限制

- `planar` 模式下背面与正面共用同一 u 坐标，图案呈镜像。

## 开发

```bash
python -m unittest discover tests -v     # 14 个单元测试
python dual_color_wave.py --demo          # 冒烟测试
```

CI（GitHub Actions）覆盖 Ubuntu / Windows × Python 3.10~3.13。

## English Quickstart

Turn a grayscale image + a watertight 3D model into two STLs that print a
mixed-color wave surface on any AMS-style printer.

```bash
pip install -r requirements.txt
python dual_color_wave.py --demo                              # try it in ~1s
python dual_color_wave.py --model vase.stl --image photo.png  # real project
python dual_color_wave.py --gui                               # web UI
```

Drag both `wave_white.stl` and `wave_black.stl` into Bambu Studio as
**one multi-part object**, assign white/black filaments, keep the slicing
layer height identical to `--layer-height` (default 0.2 mm), then slice.

## License & Credits

- Code: [MIT](LICENSE)
- Technique inspiration: *Surface Palettes* (ACM SIGGRAPH 2025) — sinusoidal
  dual-color surface blending for FDM printing.
- Built with [trimesh](https://github.com/mikedh/trimesh),
  [shapely](https://github.com/shapely/shapely) and
  [Pillow](https://python-pillow.org).
