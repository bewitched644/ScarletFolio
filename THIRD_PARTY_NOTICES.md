# 第三方代码与改编说明

本项目包含或改编了以下开源代码。各文件中的版权声明、SPDX 标识和具体许可证保持不变；本文件只说明主要来源与修改位置。

## ScarletNX

- 项目：<https://github.com/scarletnx/ScarletNX>
- 许可证：GPL-3.0-or-later
- 基线提交：`0f247545850ba123ba0e30045d08fa2c74bbc99e`
- 位置：`ScarletNX/`
- 许可证：`ScarletNX/LICENSE`
- 上游完整致谢：`ScarletNX/docs/CREDITS.md`

本项目在基线之上保留了 Origins 运行时适配、原生输入与手柄调度、动态提示图层、图形与性能配置、GPU 直读、hook 路由、测试及有关构建配置的修改。修改版对应源码随本仓库一并提供。

ScarletNX 使用的 FFmpeg、SDL3、OpenSSL、SPIRV-Tools、Vulkan-Headers、FSR2、lunasvg、plutovg、zstd、xxHash 等依赖，其版本、许可证和署名以上游 CMake/CPM 配置、源码文件头及 `ScarletNX/docs/CREDITS.md` 为准。本仓库不包含这些依赖的构建缓存或二进制文件。

## Storybook 0.1.6

- 项目：[Zexyen/storybook](https://github.com/Zexyen/storybook)
- 使用的版本：[`v0.1.6`](https://github.com/Zexyen/storybook/tree/v0.1.6)
- 许可证：GPL-3.0-or-later（仓库元数据标识为 GPL-3.0；具体文件头中的 `or-later` 声明予以保留）
- 与本项目的关系：本项目是独立的 ScarletFolio 实现，不是 Storybook 的官方分支。部分具体实现经过修改后直接纳入本项目，另一些功能仅参考其设计、交互或优化思路，没有复制运行时代码。

### 直接改编的源码

以下实现由 Storybook GPL-3.0-or-later 源码改编而来，继续按相同许可证提供：

| Storybook 来源 | 本项目中的改编位置 | 修改概要 |
|---|---|---|
| `runtime/prompt_art.h`、`runtime/prompts.h`、`games/storybook/runtime/prompts.c` | `ScarletNX/src/nx/gpu/vk/prompt_art.h`、`prompt_patch.c`、`prompt_patch.h` | 保留 SDF 字形和图集单元格思路；移除 Book runtime/nnpad 依赖；改接 ScarletNX Vulkan 纹理上传、本项目键位和提示样式选择。 |
| `games/storybook/runtime/game_shim_eh.c`、`runtime/scene_step.h` | `hook-modules/src/origins_tuning.c` | 改编帧时钟、过场步进及宽屏相关 hook，使其编译为 ScarletNX 的独立 hook 模块。 |

这些文件继续按 GPL-3.0-or-later 提供，并保留相应 SPDX 声明。Storybook 的运行时、生成代码、游戏资源和编译产物未包含在本仓库中。

### 功能与设计参考

开发过程中还参考了 Storybook 在按键布局、输入与手柄处理、画面和性能选项、Shader/Pipeline 预热、存档交互、诊断界面及性能验证方法上的公开实现和实测经验。对于这些部分，本项目重新实现或只在独立架构中吸收设计思路，没有复制 Storybook 的运行时、重编译架构、生成代码或游戏资源。

Storybook 的版权归其作者和贡献者所有。此处注明来源不代表本项目的修改得到 Storybook 官方认可或背书；各来源文件的许可证与版权声明仍然有效。

## 启动器与桥接器

- `launcher/`：ScarletFolio 的 Tauri 2、React 19、TypeScript、Vite、Motion 与 Zustand 源码。JavaScript/Rust 依赖不随仓库提交；安装后适用各依赖自己的许可证。
- `input-bridge/`：本项目独立的 C# 键鼠桥接实现，不包含 Storybook 的二进制、runtime 或生成代码。
- `hook-modules/` 与 `config/`：本项目新增或按 GPL 改编的运行时 hook、补丁与默认输入配置。

## 游戏与第三方素材

本项目不包含《Bayonetta Origins: Cereza and the Lost Demon》的游戏本体、密钥、固件、解包数据、重编译结果或缓存，也不包含开发机使用的官方插画、应用图标、截图和录屏。

相关游戏、角色、商标和官方素材归其各自权利人所有。源码许可证只适用于项目贡献者有权许可的代码，不授予任何游戏内容或未随仓库分发的第三方素材的使用权。
