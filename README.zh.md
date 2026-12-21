# dsh-writing-workbench

DeepSeek Harness 的**写作工作台**：一个独立入口，用来写长篇技术文章、审稿、持续演进一套工作台规则，并把定稿交接给微信公众号排版。

[English](README.md) | 中文

## 当前形状（v0.1）

- 左侧导航独立入口：**写作工作台**。
- 项目列表、新建项目、项目页。
- 项目可以归档和恢复。归档项目默认从活跃列表隐藏、只读，并保留文件、规则和历史。删除只能在已归档项目页操作：目录移入 `<工作台根目录>/.trash/`，项目专属规则和待确认候选被清理并在历史里留下快照，项目 id 永不复用。模型工具不能删除项目。
- 项目页展示阶段、下一步、交付物是否存在，以及项目例外和共享规则。
- 「审稿」后的可复用经验以**规则候选**出现。必须你在界面里确认，才会写入规则库。可撤销，变更留在演进记录里。
- `writing-workbench` skill 负责立项、研究、提纲、写稿、审稿、修订与微信交接。
- `writing_workbench` tool 读写项目状态、阶段、规则和候选，并能用 `prepare-wechat` 生成公众号发布交接包。
- `writing_audit` tool 检查可量化的写作约束：阅读时间、分号、多冒号、全角括号、破折号、重复句、标题和缺失的相对图片。
- 微信发布端只做交接包：`publish/wechat/article.md`、`meta.json`、`images.json`、`handoff.md`。`prepare-wechat` 会复制源稿并重写相对图片路径，但不会覆盖已有的适配稿、元信息或源稿。排版交给 [md.doocs.org](https://md.doocs.org/)，不自动登录、不自动发布。
- 小红书、自动发布、独立正文编辑器不在 v1。

## 安装

```bash
dsh plugin --profile desktop add /absolute/path/to/dsh-writing-workbench
```

也可以在 DSH 的 **Plugins → Add plugin** 里添加这个本地目录。

安装后左侧出现「Writing workbench」/「写作工作台」入口。

## 工作台目录

默认根目录是：

```text
~/writing-workbench
```

首次新建项目时会创建。可以在工作台的「设置」页点「更改目录…」，也可以通过插件配置 `root` 指定另一个绝对路径或 `~/…` 路径。弹窗里的「选择目录…」使用 DSH 的目录选择能力：macOS、Windows 和安装了 Zenity/KDialog 的桌面 Linux 使用系统目录选择器；远程或无桌面环境使用应用内目录浏览器。也可以直接输入路径。更改目录只切换读取位置，原目录里的文件不会移动。没有显式配置 `root` 时，旧默认目录 `~/git/src/github.com/flyer103/writing` 里的现有数据会在升级后一次性迁到新默认目录。

```text
writing-workbench/
  state.json
  projects/
    <project-id>/
      BRIEF.md
      sources/
      OUTLINE.md
      article.md
      reviews/
      publish/wechat/
```

`state.json` 只放项目索引、规则、候选和变更记录。正文和资料都是普通 Markdown，可用 DSH 的文件工具或编辑器直接改。

## 使用

1. 左侧打开 **Writing workbench**。
2. **New project** 创建项目。默认阶段是 `brief`。
3. 在项目页点 **Continue writing**。它会打开一个普通 DSH 会话，并把提示词填在输入框里；按发送后，由对话完成立项、研究、提纲和写稿。
4. 有正文后，**Deliverables** 会在 `reviews/` 行后显示 **审稿循环**：`Review ⇄ Revise → Approve`。审稿和修订反复进行，直到你点 **Approve**；之后只要 `article.md` 再被修改（包括你主动要求的修订），之前的通过就会失效并回到待复审状态。正文存在时随时可以点 **Revise**（主动修订）；没有具体修改要求时，它会先列出最新审稿报告里的发现让你选择。循环按钮会打开带对应提示词的 DSH 会话；**Approve** 只在工作台界面操作，不暴露给模型工具。
5. 规则候选显示在 **Evolution** 页。确认之前不生效；确认后可以在 **Rules** 里撤销。

规则作用域：

- `workbench`：跨文章共享，默认。
- `project`：一个项目的例外，只在项目页和 Rules 里明确标出。
- 一次性的修改指令不是规则。

## 已知边界

- 项目页的操作按钮通过 `uiWorkspace.startSession(undefined, { prompt })` 打开新会话。它们不保存会话 id，也不把某个 DSH session 固定绑定到项目上。
- 归档是状态和界面保护：工具会拒绝在归档项目上写入，但普通文件工具仍可直接改归档目录里的文件。
- 删除把目录移入 `.trash/`，界面不提供清空回收站；删除前先关掉该项目的写作会话，否则旧路径上的会话可能重新创建孤儿项目目录。
- 这些入口的提示词都带上项目 id，由 skill 传给 `writing_workbench state`。它返回按项目收窄的视图：当前项目、共享规则、共享候选的规则文本，以及本项目自己的候选和历史。其他项目的描述、候选证据和历史不进入会话上下文。
- 新建项目只创建项目目录和状态。`BRIEF.md`、`OUTLINE.md`、`article.md` 等由写作会话生成；缺失就是阶段未到。
- **Continue writing** 已验证到：打开新会话、预填正确提示词、发送后 `writing-workbench` skill 读取状态和工作台规则，生成 `BRIEF.md` 草案并停在确认点。另用一个临时样例验证了审稿流程：审稿写入报告、不改正文、提出 3 条候选；一条候选在 Evolution 中确认、在 Rules 中撤销。测试项目随后已移除。
- 审稿后的规则候选依赖模型按 skill 调用 `writing_workbench` 提出；插件没有在审稿结束后自动强制它这么做。
- 目前没有单独导入既有项目目录的界面；选定工作台目录后会读取其中的 `state.json` 和 `projects/`。
- 审稿通过只能通过工作台的 **Approve** 按钮记录；模型工具不能通过审稿，改动正文会使已有的通过失效。
- 只有中文和英文 UI；没有独立正文编辑器、评论线程或多人协作。
- 微信排版仍由你人工在 md.doocs.org 完成。相对图片路径（例如 `figures/fig.png`）需要在排版前上传或通过本地 md-cli 解析，skill 会要求列出 `images.json`。`prepare-wechat` 已在临时样例上跑过。另用 headless Chrome 把完整文章导入 md.doocs.org：预览成功渲染标题、表格、代码块和 4 张本地图片，浏览器无报错；这轮使用了本地服务器提供的绝对图片 URL，未验证相对图片路径的实际上传流程和公众号后台最终发布。

## 开发

```bash
npm run check   # node --check for the three entry files
npm test        # node --test; host, store, and client unit tests
```

这个插件没有 build step，runtime 没有第三方依赖。测试并不能替代安装后的 GUI 验证；见 `AGENTS.md`。

- [docs/DESIGN.md](docs/DESIGN.md) — 已确认的交互方向与 v1 范围。
- [docs/CONTRACT.md](docs/CONTRACT.md) — state、HTTP 路由、工具动作与规则语义。

## License

MIT
