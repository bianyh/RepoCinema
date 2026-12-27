<div align="center">
  <a href="https://bianyh.github.io/RepoCinema/?lang=zh"><img width="56" height="56" src="assets/icon.svg" alt=""></a>
  <h1>RepoCinema</h1>
  <p><strong>把 Git 提交、文件演变和版本里程碑剪成电影。</strong></p>
  <p><a href="https://bianyh.github.io/RepoCinema/?lang=zh"><strong>▶ 直接体验</strong></a>　·　<a href="https://github.com/bianyh/RepoCinema/archive/refs/heads/main.zip">下载源码</a>　·　<a href="https://bianyh.github.io/AgentTown/gallery/?lang=zh">项目馆</a>　·　<a href="README.md">English</a></p>
  <a href="https://bianyh.github.io/RepoCinema/?lang=zh"><img src="demo.gif" width="100%" alt="RepoCinema · 使用示例数据的实际运行画面"></a>
</div>

## 剪第一部电影

1. [打开工作台](https://bianyh.github.io/RepoCinema/?lang=zh)，输入公开仓库，如 `octocat/Hello-World`，也可导入本地 Git 历史。
2. 在 **范围** 中筛选日期、作者或关键词，调整色调、片名、横竖屏和时长。
3. 在 **字幕** 中编辑自动生成的文案，保存 SRT 或直接写进画面。有本地语音时可以试听旁白。
4. 点击 **导出影片**，选择 **逐帧渲染 MP4**。本机可编码 H.264 时，可输出每秒 30 帧的 720p 或 1080p 横屏或竖屏影片。导出前会核对每帧的时间位置。

逐帧渲染时视频在内存中生成。如果导出失败，先试 720p。选择 **实时录制** 时请保持标签页可见。也可用 GIF 或保存项目 JSON，用命令行渲染 MP4。所有视频都是无声的，试听旁白不会写入影片。

| 场景 | 画面含义 |
| --- | --- |
| 轨道 | 每次提交点亮相应作者的轨道。展示最近 1,200 次提交，12 条轨道循环使用。 |
| 文件星图 | 按顶层目录分组，文件删除后从图中消失。展示最多 850 个路径，使用 12 个共享簇。 |
| 城市 | 最早出现的 49 位贡献者各有一栋楼，楼高随提交次数对数增长。 |
| 自动剪辑 | 沿时间轴切换场景，有路径时加入文件星图。 |

空格播放，左右方向键逐条跳转，相机保存当前帧。金色刻度代表匹配的标签。分享链接会按公开仓库名称和画面设置重新读取最新历史，不包含自定义文案、筛选和文件明细。

**想给 README 做一张动图？** 打开**导出影片 → 导出完整历史动图**。横屏 640 × 360，竖屏 360 × 640，自动把完整时间线压缩到 12 秒以内。即使浏览器缺少视频编码器也能生成。发布前请检查片名、字幕和作者姓名。

## 给提交历史剪分镜

[打开分镜示例](https://bianyh.github.io/RepoCinema/?lang=zh&tour=shots)，中间一段是文件星图。拖动**终点**，再用左右键逐条查看切点两侧的提交。两段的播放速度可以变化，交界处的提交保持不变。

1. 进入**分镜**，点选缩略图或勾选**使用分镜**。在下方时间轴选择一次提交，点击**分割于 #**。该提交将成为下一段的起点。
2. 设置场景、运镜和转场效果。第一段随片头开始。点击**合并前一段**即可删除当前切点。进度条上的蓝色标记代表切点。
3. 在**字幕**里修改文案，单独选择片内标注语言。字幕跟随提交位置，SRT 根据当前分镜与时长生成。
4. 点击**保存项目 JSON**，保留启用的分镜、文字和画面设置。网页、实时视频、GIF 和命令行 MP4 使用同一套时间映射。命令行显式指定 `--scene` 会覆盖分镜。

除去片头片尾，正片占总时长的 84%。最多可剪 12 段，每段至少占正片的 3%。在**画面**中点选全局场景可暂停分镜模式。重新筛选历史会重置分镜与字幕，公开链接不包含自定义剪辑。

[下载可编辑的 20 秒样片工程](https://bianyh.github.io/RepoCinema/examples/orbit.json)，拖入工作台即可。虚构仓库包含 168 次提交、13 位贡献者、4 个版本标签和 3 个镜头，工程也随源码附在 [examples/orbit.json](examples/orbit.json)。

## 使用本地 Git 历史

```sh
node tools/history.cjs /path/to/your/repo 1000 > history.json
```

将 `history.json` 拖到页面。脚本通过本机 Git 读取从 HEAD 可达的最多 5,000 次提交，包含日期、标题、姓名、标签、路径和重命名信息，不读取邮箱字段、正文及未提交改动。合并提交的文件明细可能缺失。文件星图仅反映所选区间内的活动。

> [!NOTE]
> 历史和项目 JSON 含**真实姓名、文件路径、提交说明和编辑的字幕**，请妥善保管。隐藏名称的开关只影响渲染结果，分享前请检查自定义片名。

公开仓库默认加载最近 100 条，可选 300 或 500 条，以及最多 100 个标签。加载前在 **范围** 中勾选文件明细，将额外读取最多 12 次近期提交的文件变更首页。匿名请求存在限制，建议用本地脚本读取更完整的历史。JSON 单文件不超过 24 MB，最多 120,000 条路径变更。

## 本地运行

解压 ZIP 后在项目目录中运行内置启动器，需要 Node.js 22 或更新版本。它只在本机回环地址提供应用文件，无需安装 npm 依赖。 也可以运行 `node tools/portable.cjs` 生成独立的 `RepoCinema.html`，双击即可使用。内置演示和本地导入支持离线运行。 读取 GitHub 公开数据需要联网。

```sh
node tools/serve.cjs
```

访问 [127.0.0.1:8081](http://127.0.0.1:8081/?lang=zh). 按 **?** 查看帮助，顶部可以切换中英文。

## 逐帧输出 MP4

安装支持 H.264 的 FFmpeg，`CHROME` 指向本机 Chromium 可执行文件。命令行渲染使用 Node.js，全程在本机完成。

```sh
npm install --no-save --package-lock=false playwright-core
CHROME=/path/to/chromium node tools/render.cjs history.json movie.mp4 --seconds=20 --scene=director --theme=ember --captions
```

把输入换成 `repocinema-project.json` 可复用保存的剪辑。默认输出 1080p、30 fps。`--hd` 输出 720p，另有 `--portrait` 竖屏、`--mask` 隐藏名称和 `--zh` 中文。目标文件需尚不存在。两种导出均为无声视频，浏览器支持的编码和帧率取决于设备。

## 测试与贡献

测试需要 Node.js 22 或更新版本。浏览器测试使用 Playwright Core，默认选择 Chromium。可设置 `BROWSER=firefox` 或 `BROWSER=webkit` 选择其他内核，用 `BROWSER_PATH` 指向对应的 Playwright 浏览器。

```sh
node --test tests/*.test.cjs
npm install --no-save --package-lock=false playwright-core
CHROME=/path/to/chromium node tests/browser.cjs
```

欢迎提交可复现的问题。请提供虚构的最小示例、浏览器版本和预期行为，避免将真实私密文件上传到 Issue 或 PR。

在支持 H.264 编码的浏览器上，设置 `MP4_FILE=/tmp/test.mp4` 可额外渲染十秒样片，并验证容器内含 300 个视频样本。预打包的视频组件无需安装依赖。维护者可用下面的命令重新构建。

```sh
npm install --no-save --package-lock=false esbuild@0.28.2 mediabunny@1.66.8
node tools/build-mp4.cjs
```

## 许可证

[MIT](LICENSE) · 通过 Fontsource 获取的本地字体 · [jetbrains-mono](assets/jetbrains-mono-LICENSE.txt) · [lora](assets/lora-LICENSE.txt) · [manrope](assets/manrope-LICENSE.txt)

[gifenc 1.0.3](vendor/gifenc-LICENSE.txt) · [Source](https://github.com/mattdesl/gifenc)

[Mediabunny 1.66.8 · MPL-2.0](vendor/mediabunny-LICENSE.txt) · [Source package](https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.8.tgz) · [CanvasSource](https://mediabunny.dev/guide/media-sources)
