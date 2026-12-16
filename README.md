# ScarletFolio

> 一本慢慢装订起来的故事书。

ScarletFolio 是以 [ScarletNX](https://github.com/scarletnx/ScarletNX) 为底座、面向《Bayonetta Origins: Cereza and the Lost Demon》的 Windows x64 适配与启动器项目。它把运行配置、首次编译、着色器预热、存档备份、画面与性能设置、提示样式和自定义输入整理进同一个绘本风桌面入口。

本仓库只保存项目源码、构建配置和许可证。游戏本体、密钥、固件、重编译产物、缓存、成品程序以及受版权保护的视觉素材均不在此仓库中。面向公开分发的运行包改用源码内嵌的原创矢量书页装饰和通用应用图标；需要原开发机官方插画外观的本地构建应自行取得授权。

## 下载运行包

[`v0.5.4-r1` 公开运行包](https://github.com/bewitched644/ScarletFolio/releases/tag/v0.5.4-r1)提供 Windows x64 预构建程序、对应源码、逐文件校验清单和 ZIP 的 SHA-256。它只包含可公开再分发的原创矢量外观与通用图标，不包含游戏、密钥、重编译产物或用户缓存；完整内容和启动方法见 Release 说明。

## 项目名称

**ScarletFolio** 是本项目的对外名称，其中启动器、窗口标题、应用标识和文档统一使用这一英文品牌名。项目以 ScarletNX 的 Switch/NX 运行时为基础，增量功能围绕这款游戏的实际运行需要展开。

## 主要功能

### 绘本风统一启动器

- 使用 **Tauri 2 + React 19 + TypeScript + Vite** 构建 Windows 桌面启动器。
- 提供书页预热、书签存档、绘本设置、林间小物和卷末手记等入口。
- 支持 ScarletNX 自维护 `main` 构建与官方 `nightly` 两套启动配置。
- 通过环境变量、目录标记或向上查找定位 ScarletNX 和本地数据目录，不要求固定盘符。

### 首次装订与本机编译

- 首次运行时引导用户选择**自己合法持有**的游戏文件或解包目录，以及可选的密钥文件。
- 调用本机 ScarletNX 执行 AOT 重编译，并显示真实编译进度。
- 编译完成后记录一次性凭证；凭证缺失、失效或产物损坏时可重新触发。
- 密钥与重编译结果只保存在用户本机，本项目不附带、不上传，也不生成可绕过授权的内容。

### 书页预热与画面设置

- “书页预热”会真实启动 ScarletNX 的无窗口准备流程，预先生成本机已记录的 Shader 与 Pipeline 缓存，并显示阶段、百分比、管线数量、耗时和缓存体积。
- 画面与性能设置覆盖窗口尺寸、渲染倍数、显示模式、垂直同步、帧节奏和性能叠加层。
- 提供实验性的 60 FPS 帧时钟，以及 21:9、32:9 等超宽画幅的 Hor+ 宽屏适配。
- 预热只覆盖本机已记录的资源；首次进入此前未遇到的新场景时，仍可能增量准备着色器。

### 存档管理与输入适配

- 读取 ScarletNX 的 `0`/`1` 双缓冲存档状态，并可将整个游戏存档目录备份到带时间戳的本地位置。
- 启动器支持键鼠与手柄重映射，包括键鼠动作的双槽位捕获、鼠标按键、手柄逻辑按钮冲突处理和恢复默认。
- 运行时包含独立的原生输入层、手柄双马达调度和动态按键提示图集适配。
- `input-bridge` 保留为独立的 C# 键鼠桥接程序，供兼容路径使用。

### ScarletNX 运行时适配

- 以 ScarletNX 提交 `0f247545850ba123ba0e30045d08fa2c74bbc99e` 为上游基线，本仓库内保留了本项目使用的完整修改版对应源码。
- 当前开发构建仅启用 NX/Switch 运行时，面向 Windows x64；其他平台的开关关闭不代表其上游源码已从本仓库删除。
- 在已测试的读档场景中，通过 Exact RGBA8、异步 Pipeline 与同队列 GPU 直读等改动减少重复纹理转码和 `mem-need` 热点。
- 提供 `origins_tuning` C hook 源码与宽屏补丁，用于实验性的帧时钟、过场步进、窗口尺寸和画面裁切适配。
- 在纹理上传阶段识别原始提示图集，并按当前输入设备生成 Xbox、PlayStation、键鼠或原版 Switch 风格的提示图层。

## 当前状态与已知限制

本项目仍处于持续开发和实机验证阶段，不能把“代码已接入”理解为“全流程已经验证”：

- 已验证的基线来自开发机上的真实读档场景；战斗、长时间探索、其他计算链和首次进入全部场景仍需持续覆盖。
- 60 FPS、宽屏 hook、提示替换和振动调度属于增量或实验性功能，可能随游戏版本、驱动和其他 MOD 产生差异。
- 某些游戏事件当前只向手柄提交零振幅，增强后的振动链路尚未完成游戏内闭环验证。
- “林间小物”目前是界面中明确标注的预留入口。
- 书页预热不等同于完整游戏缓存包，也不会删除或覆盖现有存档。

## 仓库结构

```text
ScarletFolio/
├─ launcher/                 Tauri 启动器前端与 Rust 后端源码
├─ input-bridge/             独立 C# 键鼠桥接器
├─ hook-modules/             运行时 hook 源码、构建脚本与宽屏补丁
├─ ScarletNX/                ScarletNX 上游源码及本项目的修改
├─ config/                   输入配置默认样例
├─ BUILDING.md               源码构建说明
├─ THIRD_PARTY_NOTICES.md    上游、许可证与改编来源
└─ LICENSE                   GPL-3.0-or-later
```

## 源码边界

为了让仓库只包含可审阅、可构建的源码，以下内容被有意排除：

- 《Bayonetta Origins》或其他游戏的本体、ROM、解包后的 ExeFS/RomFS，以及任何从游戏提取的数据；
- `prod.keys`、`title.keys`、控制台密钥、固件或其他认证材料；
- AOT 重编译模块、代码数据目录、生成的配置、运行日志和着色器/Pipeline 缓存；
- `.NET`、Rust、Node、CMake 等工具链缓存与编译输出；
- 可执行文件、动态库、安装包、截图、录屏和验证证据；
- 启动器中的官方插画、由官方插画制作的图标，以及其他未获再分发许可的第三方素材。

因此，本仓库不是可直接游玩的发行包。启动器运行或构建时若需要视觉资源，请自行准备有合法使用权的素材；仓库不提供、也不会自动下载任何游戏素材。

请只使用自己合法持有的游戏数据进行本机编译和运行。不得使用本项目传播游戏本体、密钥、重编译结果或其他受版权保护的内容。[`ScarletNX/CONTRIBUTING.md`](ScarletNX/CONTRIBUTING.md) 也明确要求贡献中不得包含游戏数据。

## 构建

各组件的前置环境、目录要求与常用命令见 [`BUILDING.md`](BUILDING.md)。ScarletNX 的基础构建流程沿用上游 [`docs/dev/build.md`](ScarletNX/docs/dev/build.md)，本项目的启动器、bridge 和 hook 需要分别准备对应的 Rust、.NET 与 Clang 工具链。

本仓库是源码快照，不附带构建时下载的第三方依赖或工具链。

## 许可证与署名

本项目及其基于 ScarletNX 的修改按 **GPL-3.0-or-later** 提供，完整条款见 [`LICENSE`](LICENSE)。移植或改编的代码继续保留原作者版权声明和 SPDX 许可证标识。

- ScarletNX 版权归其贡献者所有，上游项目为 <https://github.com/scarletnx/ScarletNX>。
- 部分动态提示绘制、帧时钟和宽屏逻辑直接改编自 [Zexyen/storybook](https://github.com/Zexyen/storybook) 的 GPL-3.0-or-later `v0.1.6` 源码；部分优化、输入和界面功能也参考了该项目。具体文件、修改内容与“代码改编／设计参考”的区别见 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)。
- 运行时代码还引用或使用上游 ScarletNX 的第三方依赖；其版权与许可证以 [`ScarletNX/docs/CREDITS.md`](ScarletNX/docs/CREDITS.md)、源码文件头和随附许可证为准。

《Bayonetta Origins: Cereza and the Lost Demon》、Nintendo Switch、Nintendo、PlatinumGames、SEGA 及相关名称、角色和素材归各自权利人所有。本项目与上述公司不存在隶属、赞助或授权关系，也不分发其游戏内容。
