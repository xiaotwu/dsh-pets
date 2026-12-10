# DeepSeek Harness Pets

[English](README.md) | 简体中文

一个为 DeepSeek Harness 打造的桌面宠物插件。动画宠物会跟随你的对话状态，既可以悬浮在所有应用之上，也可以只待在 DeepSeek Harness 窗口里。你可以导入宠物、用真实的图像生成孵化新宠物，也可以直接使用为 **Codex Pets** 制作的宠物：格式完全兼容。

默认宠物是 **鲸鱼娘 · DeepSeek Whale-chan**（[角色设定](https://github.com/Neko3000/deepseek-whalechan)）。

## 功能

| 功能 | 说明 |
|---|---|
| 显示位置 | **仅应用内**（默认）：宠物待在 DeepSeek Harness 窗口里。**全局**：macOS 原生悬浮窗，跨桌面空间、在全屏应用上方也能显示。非 macOS 平台始终为应用内模式。 |
| 状态 | **运行中**、**需要输入**（等待审批或提问）、**已完成**（完成但未读）。有多个对话时，优先级为 需要输入 > 已完成 > 运行中。宠物会播放对应的动画，玻璃质感的状态胶囊显示对话标题、当前步骤和已用时间；点击胶囊可查看最近的步骤。 |
| 控件 | 悬停或点击宠物。纸飞机打开快速对话，新建一个对话（Enter 发送，Esc 关闭）。三横线列出进行中的对话，点击即可跳转。折叠按钮收起当前面板。面板居中显示在宠物上方，只有靠近窗口边缘时才向一侧展开。 |
| Mini | 选择「Mini」，只显示悬浮控件，不显示宠物。 |
| 互动 | 拖动可移动宠物（位置会被记住）。点击宠物会有反应。右键打开菜单。v2 精灵图的视线会以 16 个方向跟随鼠标。开启「减弱动态效果」时显示静止画面。 |
| 全局快捷键 | ⌥空格 在任意应用中打开快速对话。仅应用内模式下，它会把 DeepSeek Harness 调到前台并打开应用内的快速对话。可以关闭。 |
| `/pet` | 在任意对话中输入。单独输入 `/pet` 唤醒或收起宠物。子命令：`create <描述>` 在新的 Pets 对话中孵化宠物（附上图片可复刻角色）· `repair [宠物] <要修的地方>` 只重画有问题的部分 · `upgrade [宠物]` 为 9 行的宠物补上 16 个视线方向，原有动画保持不变 · `use <宠物>` · `rename [宠物] <新名字>` · `size <50-200>` · `mode app\|all` · `list` · `show` · `hide` · `help`。宠物可以用名字、id 或 `/pet list` 显示的形式指定，例如 `祀 (Linked)`；不指定时，`repair`、`upgrade` 和 `rename` 作用于当前宠物。回复语言跟随应用语言。 |
| 设置 → 宠物 | 选择宠物、显示位置、大小和快捷键，重命名或删除导入的和自制的宠物（删除前会确认；自制宠物的工作文件会一起删除）。**导入**支持宠物图库链接或宠物 ID（含合集）、GitHub 仓库 / 文件夹 / 文件链接、.zip/.png/.webp 直链、本地路径，或直接选择文件。**创建**会在 **Pets** 工作区打开一个新对话来孵化宠物。 |
| 创建宠物 | 描述一个宠物、说出一个品牌，或附上参考图（设置 → 宠物 → **创建**，或 `/pet create`）。Pets 工作区中的 Standard 模式对话会运行内置的 `hatch-pet` 技能：<br>• 遇到复杂的宣传图时，先重绘一张干净的全身参考图，并维护一份身份锁定描述，每次提示都会重复；<br>• 用 **dsh-image-gen** 依次生成标准形象、九条动画、四个基本视线方向和两条视线方向动画，每条生成后立即用 `pet-pack --check` 检查；<br>• `bin/pet-pack` 抠除背景和阴影，识别每个姿势（包括网格排列、相互接触的姿势和长发），统一比例和基线，镜像生成向左跑的动画，并拼装成 v2 精灵图；<br>• pet-pack 强制执行检查：动画未检查、缺少视线锚点或 16 个方向未经审阅时都不会安装；<br>• 质检：拼版图、带标注的 16 方向表盘、书面的方向审阅，以及安装前展示给你的 GIF 预览（每个动作、待机 → 跳跃 → 待机、视线循环）。<br>修复和升级使用同一个技能：只重画需要修改的动画；升级会完整保留 9 行宠物的原有动画和精灵图尺寸（`pet-pack --from-sheet`）。 |

## 兼容性

**兼容 Codex Pets。** 为 Codex Pets 制作的宠物、宠物包和文件夹可以直接使用，这里制作的宠物也可以直接在那里使用。

- **关联宠物：** 已有的 Codex Pets 文件夹（`~/.codex/pets` 或 `$CODEX_HOME/pets`）会被直接读取，显示为 **关联**。
- **导入**（设置 → 宠物 → 导入）：
  - codex-pets.net 宠物图库：单个宠物和合集；
  - GitHub 仓库、文件夹或文件：所有包含 `pet.json` 和精灵图的文件夹（最多 40 个）；
  - 宠物包（`.zip`）、宠物文件夹或单张 PNG/WebP 精灵图，来自链接或本地磁盘。
  - 库中已有相同 id 的宠物会被跳过。
- **精灵图：** 8 列。
  - 支持的尺寸：192×208 的格子，v1 为 1536×1872（9 行），v2 为 1536×2288（11 行，含 16 个视线方向）；也支持格子比例相同的高清图，例如 384×416 的格子。内置宠物使用高清图，在 Retina 屏幕上更清晰。
  - 行顺序：待机、向右跑、向左跑、挥手、跳跃、失败、等待、奔跑、审阅、视线 0–157.5°、视线 180–337.5°。
- **导出：** 每个自制和导入的宠物都是标准的宠物文件夹（见 **文件**），可以直接复制到 Codex Pets 文件夹。自制宠物的 `spritesheet.png` 是标准尺寸，应用渲染用的高清副本放在旁边，名为 `spritesheet@2x.png`。

## 文件

dsh-pets 写入的所有内容都在 `~/.dsh/pets/`：

```
~/.dsh/pets/
├─ settings.json             宠物、显示位置、大小、快捷键
├─ mini-state.json           悬浮窗的状态（由插件写入）
├─ mini-actions.jsonl        悬浮窗的操作（由插件读取）
├─ mini-window.json          悬浮窗的位置
├─ imported/<id>/            通过导入添加的宠物：pet.json + 精灵图
└─ created/                  「Pets」工作区，创建时在这里打开对话
   ├─ <id>/                  完成的宠物：pet.json、spritesheet.png 和高清副本 spritesheet@2x.png
   ├─ .work/<id>/            单个宠物的工作文件：brief.md、refs/、raw/、base、strips/、qa/
   ├─ .work/_incoming/       附在 /pet 上的图片，保留一周
   └─ dsh-image-gen/         dsh-image-gen 先把每张结果存在这里，技能再把它归档到 raw/
```

- `<id>` 是小写短横线格式，在 `created/` 和 `imported/` 中唯一。
- 在设置中删除自制宠物时，也会删除它的 `.work/<id>/`。如果手动删除宠物文件夹，请保留 `.work/`：修复时可以用它重建宠物，无需重新生图。
- 0.9 之前版本的文件夹（`~/.dsh/pets/pets/`）会在首次启动时迁移到这个结构。

## 依赖：dsh-image-gen

创建宠物需要真实的图像生成。dsh-pets 依赖 [dsh-image-gen](https://github.com/shanliuling/dsh-image-gen)（Apache-2.0）。
- 首次启动时，dsh-pets 会通过 DeepSeek Harness 的插件管理器安装并启用它一次。之后如果你关闭了它，插件不会再自动开启。
- 在它的插件页面登录一个图像服务（例如 ChatGPT、Google 或 Grok 订阅，或者 API key）。

## 架构

```
lib/index.js        Host（Cordis）插件：
                    - /api/pets/* 下的认证路由（ctx.connection.fetch）
                    - 写入 mini-state.json，读取 mini-actions.jsonl
                    - 启动和停止 bin/pet-mini
                    - 一次性设置 dsh-image-gen；安装 hatch-pet 技能
lib/library.js      宠物库：内置 / 自制 / 导入 / 关联宠物，精灵图校验，zip 宠物包
src/client/*        浏览器端（构建为 lib/client.js）：
                    - 设置 → 宠物页面和导航图标
                    - 应用内宠物，使用 canvas 高清渲染
                    - /pet 命令
                    - ctx.uiSession.sessionStatus → 活动同步
                    - Mini 事件（打开对话 / 新对话 / 快速对话）
native/PetMini.swift        原生悬浮窗（AppKit，毛玻璃，⌥空格 快捷键）
native/PetPack.swift        pet-pack：生成的姿势条 → v2 精灵图 + pet.json + 质检图和预览
skills/hatch-pet/SKILL.md   创建宠物的技能模板（安装到 ~/.dsh/skills）
assets/pets/whale-chan/     内置默认宠物（精灵图、导航图标、NOTICE）
```

## 安装

在 DeepSeek Harness 中打开 **插件**，从 `github:xiaotwu/dsh-pets` 安装，或者运行：

```bash
"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" plugin --profile desktop add github:xiaotwu/dsh-pets
```

重启应用，然后打开 **设置 → 宠物**，导航栏中会显示黑白的鲸鱼娘头像。仓库已包含构建好的浏览器端代码（`lib/client.js`）和 macOS 通用二进制（`bin/`），无需本地构建。

## 开发

```bash
pnpm install
pnpm build    # lib/client.js + 通用的 bin/pet-mini、bin/pet-pack（需要 Xcode 命令行工具）
pnpm test
pnpm pack && dsh plugin --profile desktop add file:$PWD/dsh-pets-<version>.tgz
```

修改 Node 端（`lib/*.js`）后需要重启应用。浏览器端的修改会热重载。

## 许可

- 代码：MIT（见 `LICENSE`）。
- `assets/pets/whale-chan/`：DeepSeek 鲸鱼娘同人作品，**CC BY-NC-SA 4.0**，仅限非商业用途。详见其中的 `NOTICE.md`。
