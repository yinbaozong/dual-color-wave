# 叠色 · Dual Color Wave

[简体中文](README.md) · [English](README.en.md) · [在线工作台](https://yinbaozong.github.io/dual-color-wave/)

**把一张图片投到花瓶、雕塑或其他 3D 模型上，用两种耗材打印出深浅变化。** 每个打印层只使用一种耗材，亮层与暗层交替。程序根据图片摆动各层的外轮廓，让观察者从侧面看到的两种颜色比例发生变化。比如用米白与深蓝打印花瓶，天空会更偏米白，树影会更偏深蓝。

[![Tests](https://github.com/yinbaozong/dual-color-wave/actions/workflows/test.yml/badge.svg)](https://github.com/yinbaozong/dual-color-wave/actions/workflows/test.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

![弧形花瓶上的远山与松林图案。图中为软件模拟预览。](docs/images/studio-preview.png)

## 从示例到第一件打样

1. **打开工作台。** 默认载入一只花瓶和一张山林图片，可立即旋转查看。右上角可切换至 English。首次打开在线版会下载浏览器计算模块，模型和图片在本机处理。
2. **换成自己的模型和图片。** 拖入封闭的 STL、OBJ 或 3MF，以及 PNG、JPEG、BMP、WebP 等位图。彩色图会转成灰度，透明区域按白色处理。花瓶优先试「柱面环绕」，近平面的模型可以试「正面投影」或「侧面投影」。
3. **调整图案和表面。** 左键旋转视角，右键平移，滚轮缩放。点击底部十字箭头再拖动可移动贴图。右侧可调角度、缩放、灰度和对比度，也可以选择平滑、微凸、绒毛、编织、菱格、鱼鳞、珠点、人字或流波。每种纹理有示意图，鼠标悬停可查看说明。
4. **选两种耗材颜色并导出。** 颜色 1 对应图像亮部，颜色 2 对应暗部。导出后点「导出网格」可检查实际生成的几何。再按下方说明在切片器中装配两种耗材并切片。

## 切片器设置

| 导出选项 | 导入方式 | 需要核对 |
| --- | --- | --- |
| **通用 3MF + 双色 STL** | 适合创想三维等品牌。用本机切片预设导入 3MF。如果颜色没有保留，一起导入亮、暗两个 STL，选择作为同一对象的两个零件，然后分别指定耗材。 | 手动匹配网页上的两项层高，维持原始比例、朝向和两个零件的相对位置。 |
| **Bambu Studio 工程** | 选择「打开为项目」，并检查亮色槽 1 和暗色槽 2 的分配。 | 网页端请在切片器中核对打印机及工艺。Windows 本地版可读取已保存的 Bambu Studio 预设。更换工艺后重新核对层高。 |

Bambu Studio 工程默认使用 Arachne 可变线宽，可在导出设置中切回 Classic。通用格式的墙生成器由切片器控制。

默认**普通层高 0.12 mm，首层 0.20 mm**。切片器要使用相同数值、关闭可变层高，并让模型底部落在打印平台上。不同喷嘴支持的层高范围不同。修改层高后应从工作台重新导出，否则切片的 Z 平面可能穿到另一种颜色的几何中。

建议先切片一个小样，按耗材颜色看预览，检查薄壁、悬空和换料次数。每层换色会增加时间与冲刷量，实际耗时以切片器为准。硬件需要支持自动换料、双喷头或其他可行的换料方式。

## 算法原理

1. **按平面求截面。** 利用三角面的 Z 范围索引，只处理当前层相交的三角面。把交线拼成封闭多边形，保留截面中的内孔和实心区域。
2. **投影并采样灰度。** 对外轮廓等弧长重采样。柱面投影用周向角和高度定位图片，平面投影用 X 或 Y 与高度定位。采样后应用翻转、反相、Gamma 和对比度设置，得到修正灰度 $g$。
3. **改变轮廓起伏。** 亮色段用 $g$ 作为凸起权重，暗色段用 $1-g$。微凸预设使用正弦波，两色的基准相位相差半周期。其他预设把波形沿高度调制，例如让波峰摆动形成编织纹。灰度决定凸起的幅度，间距与倾角决定波形的位置。轮廓沿外法线偏移，发生自交时会尝试减小偏移。
4. **按颜色合并几何。** 将每个截面三角化后在该层的上下边界之间拉伸。同色层合并为一个零件，两个零件打包为 3MF，并可分别下载 STL。最终的刀路和换料由切片器生成。

这里的混色来自侧面可见面积的变化。实际亮度还受观察角度、耗材、喷嘴与线宽影响。3D 视窗模拟这种效果，导出网格与切片预览可用来检查实际几何和路径。小于层高的细节可能丢失。平面投影会同时影响模型两侧。绒毛是错开的几何波峰，仍用普通平面切片。

### 常用调整

| 设置 | 对结果的影响 |
| --- | --- |
| 凸起高度 | 增大通常让轮廓和色差更明显，也更容易出现悬空或毛刺。 |
| 峰形圆润度、绒毛下垂感 | 圆润度加宽波峰，下垂感让绒毛朝下逐层收尾。两项都可独立于间距和凸起高度调节。 |
| 纹路间距、倾角 | 决定纹理疏密和走向。微凸预设从 1.8 mm 间距、0.24 mm 凸起开始。 |
| Gamma、对比度 | Gamma 小于 1 提亮中间调，大于 1 压暗。对比度过高会损失灰度细节。 |
| 普通层高、首层高度 | 共同确定实际几何的 Z 边界，需要与切片设置匹配。 |

## 本地运行与开发

需要 Python 3.10 或更高版本。Windows 安装依赖后可双击 [启动UI.bat](启动UI.bat)。

```bash
git clone https://github.com/yinbaozong/dual-color-wave.git
cd dual-color-wave
python -m pip install -r requirements.txt
python wave_gui.py

# 命令行生成示例。两个层高显式设为网页默认值。
python dual_color_wave.py --demo --first-height 0.20 --layer-height 0.12
python dual_color_wave.py --help
python -m unittest discover tests -v

# 构建静态站，使用 HTTP 服务打开。
python scripts/build_pages.py _site
python -m http.server --directory _site
```

核心几何在 [dual_color_wave.py](dual_color_wave.py) 与 [studio/sections.py](studio/sections.py)，在线版在 Web Worker 里通过 Pyodide 运行同一套算法。CLI 还可用 `--layers-per-color` 将多层归为同一颜色段，降低预期换料次数，代价是纵向色带变宽。

## 参考文献与相关工具

- Tim Reiner、Nathan Carr、Radomír Měch、Ondřej Šťava、Carsten Dachsbacher、Gavin Miller，*Dual-Color Mixing for Fused Deposition Modeling Printers*，Computer Graphics Forum / Eurographics 2014。通过交替颜色以及微小轮廓偏移实现视觉混色，并讨论用跨层投影与松弛对齐采样。本项目借鉴其几何混色思路，采用自己的截面与纹理采样流程。[论文 PDF](https://cg.ivd.kit.edu/publications/2014/DCM/DualColorMixing.pdf)
- Tim Kuipers、Willemijn Elkhuizen、Jouke Verlinden、Eugeni Doubrovski，*Hatching for 3D Prints: Line-Based Halftoning for Dual Extrusion Fused Deposition Modeling*，Computers & Graphics 74，2018。讨论交替耗材层及外轮廓偏移对可见线宽的影响。[论文 DOI](https://doi.org/10.1016/j.cag.2018.04.006)
- *Prusa ColorMix Shading* 是相关的开源应用，用虚拟光源生成明暗，并配合 Prusa ColorMix 工作流。本项目的图案来自用户导入的图片，颜色比例由外轮廓几何控制。[项目仓库](https://github.com/prusa3d/ColorMix-Shading)

代码使用 [MIT 许可证](LICENSE)。
