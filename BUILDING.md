# 源码构建说明

本仓库提供源码，不附带工具链、三方依赖下载缓存、游戏文件、密钥、重编译模块或成品程序。以下命令用于开发者在本机还原环境；实际依赖版本以各目录的锁文件、CMake/CPM 配置和上游文档为准。

## 目录约定

所有命令均从仓库根目录开始。源码中的部分启动器功能会在运行时寻找同级的 `ScarletNX`、`input-bridge` 和用户本机数据目录。构建输出不要提交到 Git。

## 启动器

`launcher` 使用 Tauri 2、React 19、TypeScript、Vite 与 pnpm。

需要：

- Node.js 与 pnpm；
- Rust stable 与 Tauri 2 在 Windows 上所需的 C/C++ 构建工具；
- Microsoft Edge WebView2 Runtime；
- Windows 下匹配当前 Rust 目标的链接器与环境变量。

安装前端依赖并检查前端：

```powershell
Set-Location launcher
pnpm install
pnpm build
```

检查或构建 Rust/Tauri 后端：

```powershell
pnpm tauri dev
pnpm tauri build --no-bundle
```

本仓库有意排除了原开发机使用的官方插画、应用图标和截图。公开源码构建会在界面中绘制原创矢量书页装饰，不依赖官方角色插画；Tauri 构建资源所需的通用图标可由仓库内的生成脚本创建：

```powershell
pwsh -File .\scripts\Generate-Placeholder-Icons.ps1
```

脚本只使用几何图形绘制 ScarletFolio 的通用书本标记，不读取或复制任何游戏素材。生成结果位于 `launcher/src-tauri/icons/`，属于本机构建资源，不提交到 Git。作者名片仍是项目本地原创素材；需要完整原开发机外观时，应由权利人自行提供或授权相应资源，不要从游戏本体中提取素材。

启动器的“首次装订”和“书页预热”会调用用户本机构建的 ScarletNX。调试这些流程时，需要先完成下一节的运行时构建，并准备好合法获取的本机游戏数据。

## ScarletNX 运行时

修改版源码位于 `ScarletNX/`，上游基线为提交 `0f247545850ba123ba0e30045d08fa2c74bbc99e`。本项目开发记录中的 Windows x64 构建只启用 NX 运行时；具体选项以 `ScarletNX/src/nx/CMakeLists.txt`、上游构建文档和本机工具链为准。

通用的前置工具、各平台命令和测试入口见：

- [`ScarletNX/docs/dev/build.md`](ScarletNX/docs/dev/build.md)
- [`ScarletNX/docs/dev/development.md`](ScarletNX/docs/dev/development.md)
- [`ScarletNX/CONTRIBUTING.md`](ScarletNX/CONTRIBUTING.md)

依赖由 CMake/CPM 在配置阶段取得。它们的源码缓存、下载工具链和编译目录均不得提交。构建 ScarletNX 不意味着获得游戏文件的再分发权；AOT 编译必须在用户自己的机器上、针对用户合法持有的数据执行。

## 键鼠桥接器

`input-bridge` 是面向 `net10.0-windows`、`win-x64` 的独立 C# 项目，开发基线需要 .NET 10 SDK 与 Windows Desktop Runtime：

```powershell
dotnet build .\input-bridge\SnxInputBridge.csproj
dotnet publish .\input-bridge\SnxInputBridge.csproj -c Release -r win-x64 --self-contained true
```

`bin/`、`obj/` 与 `publish/` 是本地输出，已在忽略规则中排除。

## Runtime hooks

`hook-modules/src/origins_tuning.c` 使用 ScarletNX 的互操作头文件，并由 `hook-modules/build.ps1` 调用其 LLVM/MinGW 工具链构建。工具链需要先按 ScarletNX 的构建文档准备到脚本预期的位置：

```powershell
.\hook-modules\build.ps1
```

脚本生成的 `origins_tuning.dll` 是本机二进制，不应提交。`origins_wide.pchtxt` 是文本形式的运行时补丁源码，保留在仓库中；它不包含游戏文件或密钥。

## 发布前检查

提交或打包前至少确认：

1. `git status --short` 中没有游戏文件、密钥、日志、缓存或本机二进制；
2. 没有把开发机路径、临时凭证或私有配置误写入源码；
3. 新增的第三方代码保留原版权声明、SPDX 标识和许可证；
4. 新增的素材具有明确的再分发许可，或只保存在本机而不进入 Git；
5. 对外分发二进制时，同时提供其对应的完整源码和许可证。

不要把“已通过本机构建”写成“已验证完整游戏流程”。涉及画面、输入、存档或性能的结论，应同时保留可复核的测试条件、证据和已知限制。
