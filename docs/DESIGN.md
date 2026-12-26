# 写作工作台设计

状态：独立入口、项目页、规则候选/生效/撤销、文件状态 API、审稿循环、归档/删除和可配置工作目录已实现；工作台级素材库（来源、素材、链接、概念图）、风格参考库，以及和 project / review 流程的整合也已实现。验收与未验证边界见 `CONTRACT.md`。

## 目标

一个独立于普通会话入口的写作工作台：从一篇深度技术文章的立项、研究、提纲、写稿、审稿、修订，一直做到微信公众号发布包。

它首先是写作工具，其次才是排版转换器。公众号是第一阶段的唯一发布端。

素材库和风格库服务的是同一个写作循环，不是两个独立的收藏应用：素材要能进入提纲与审稿，风格要能被作者选择、被审稿人引用、被修订验证。

## 非目标（v1）

- 小红书图文卡片。
- 自动登录、自动发布、自动调用公众号后台。
- 在页面里重写一个正文编辑器。正文仍然是可以被文件工具和用户直接编辑的 Markdown 文件。
- 多用户、团队权限、审批流。
- 把写作品味完全自动化为硬性阻断规则。

## 入口与页面

左侧导航新增「写作工作台」。它是一个独立的主面板，不是会话里的一个 tab，也不是仅在新会话时出现的 preset。

### 工作台首页

- 项目列表：标题、阶段、下一步、更新时间。
- 新建项目。
- 工作台规则入口。
- 当前规则版本、待确认候选数。

### 项目页

- 顶部：项目名、阶段、下一步、规则版本。
- 交付物：`BRIEF.md`、`sources/`、`OUTLINE.md`、`article.md`、`reviews/`、`publish/wechat/`。缺失项显示为后续阶段，不伪造空文件。
- 「继续写」「审稿」「修订」「转微信」等操作最终的语义都是进入该项目的写作会话，由工作台 skill 接手。Deliverables 在 `reviews/` 行之后显示审稿循环：轮次、状态、最新报告、`Review ⇄ Revise → Approve` 流程和操作按钮。审稿和修订可以反复进行，直到作者点「确认通过」；修订也可以由作者直接发起，不依赖已有的审稿报告。
- 审稿循环的状态由最新审稿报告和当前 `article.md` 推导：待审稿 / 待复审 / 待确认通过 / 已通过。任何对 `article.md` 的修改（包括主动修订）都会让之前的通过状态失效，回到待复审。确认通过只在工作台界面发生，`approve-review` 不暴露给模型工具。
- 待确认的规则候选（来自最近审稿）也显示在这里。
- 从项目页发起的写作会话只读取该项目的状态：当前项目、共享规则、共享候选的规则文本，以及本项目自己的候选与历史。其他项目的描述、候选证据和历史不进入本次会话上下文。

### 对话归属

写作对话仍是 DSH 的普通会话。项目记录指向最近一次写作会话；从项目页操作时创建或打开对应会话。工作台页展示项目状态，会话负责执行写作流程。不要把聊天、工具调用和审批重新实现一遍。

### 项目归档与删除

- 归档是独立的可见性标记（`archivedAt`），不占用写作阶段；`done` 仍表示写完了，不等于归档。
- 归档可逆，不删除项目目录里的任何文件。项目列表默认隐藏归档项目，Projects 页提供「显示已归档」入口。归档项目页只读，保留交付物清单、规则和历史，只提供「恢复」与「删除」。
- 已归档项目在恢复前不可写。界面隐藏继续写、审稿循环（审稿、修订、确认通过）和转微信入口，工具对 `set-stage`、`prepare-wechat` 和带项目上下文的 `propose-rule` 返回 `project-archived`。普通文件工具不受插件控制，skill 必须要求先恢复再改文件。
- 删除只允许对已归档项目发起，并且只在工作台界面暴露，不进入模型的 `writing_workbench` 工具。删除不做物理清除，而是把项目目录移动到 `<root>/.trash/<projectId>-<timestamp>/`。
- 删除后项目记录保留为墓碑（`deletedAt`），不再出现在列表和模型状态里，但项目 id 永不复用，历史里的旧引用仍可辨认。
- 删除时移除该项目的 project 作用域规则和待确认候选，并追加一条 `project-deleted` 历史快照；共享规则、共享候选和既有历史不变。
- 目录移动和状态写入不能共用一个事务。先移动目录，再原子写状态；状态写失败时尝试把目录移回。若在两步之间崩溃，文件仍在回收站，可人工恢复。v1 不提供清空回收站的界面。

## 写作主循环

| 阶段 | 进入条件 | 结束条件（下一步） | 确认点 |
|---|---|---|---|
| brief | 新项目或明确要从零开始 | 形成读者、目标、一句话结论和不写什么 → research | 用户确认 brief |
| research | brief 已确认 | 证据、反例、待核问题入库 → outline | 不强制门；材料不足要显式列出 |
| outline | research 有可写结论 | 每节有核心判断和证据位置 → draft | 用户确认提纲 |
| draft | outline 已确认 | 正文写成 article.md；可按节推进 | 默认说「继续」推进一节；用户可一次写完 |
| review | article.md 可读 | 审稿报告进入 reviews/；不自动改正文 | 无；必须等用户选择要处理的问题 |
| revise | 用户选中问题或主动指出某段 | 只改指定范围 → review 复审或经作者确认通过后 wechat | 不自动扩大修改范围 |
| wechat | 正文已确认 | publish/wechat/ 有文章、元信息、图像清单 | 用户确认生成；排版与发布仍人工 |
| done | 发布包已交接 | — | — |

阶段是状态，不是锁。用户可以直接说「只审稿」「只转微信」。工作台只读当前文件，不要求前面的文件齐全。

- 审稿 → 修订 → 复审循环直到作者点「确认通过」。主动修订随时可发起；任何 `article.md` 改动都会让已通过状态失效，需要复审并重新确认。
- 每次推进前，重新读取最新文件。发现人工改动时，明确告知并基于最新内容继续。
- 修改前说明要改哪里；修改后汇报改了什么、检查结果和未验证项。
- `article.md` 是唯一正文源稿。平台变体放在 `publish/<platform>/`，不能反向覆盖源稿。

## 文件形态

工作台根目录默认 `~/writing-workbench`。可以在工作台的「设置」页查看当前目录，通过「更改目录…」弹窗修改；弹窗支持手动输入，也通过 DSH 的目录选择能力选择本地目录（原生系统选择器，或应用内目录浏览器）。值写入插件配置 `root` 并持久化到当前 profile；清空配置值恢复默认。更改目录只切换读取位置，不移动原目录里的文件。没有显式配置且新默认目录不存在、旧默认目录 `~/git/src/github.com/flyer103/writing` 有 `state.json` 时，升级后整目录一次性迁移到新默认目录；迁移失败则继续使用旧目录，避免数据不可见。每个项目有自己的目录：

```text
<root>/
  state.json                 # 工作台状态：规则、候选、待确认、变更记录
  projects/
    <project-id>/
      BRIEF.md
      sources/
      OUTLINE.md
      article.md
      reviews/
      publish/
        wechat/
          article.md
          meta.json
          images.json
          handoff.md
```

- 正文、研究资料和审稿报告都是普通 Markdown，用户可以直接编辑。
- `state.json` 保存工作台结构化状态：项目索引、阶段、下一步、规则与候选、变更记录，以及工作台级的素材、来源、链接、风格卡和声音样本。不要复制文章正文。
- `article.md` 等文件的缺失表示阶段未到，不用空占位文件伪装完成。
- 所有写操作都必须重新读取当前文件；不做基于旧副本的覆盖。

## 素材库、链接与风格参考

### 工作台级 Library

素材库是跨项目复用的工作台级对象，保存在 `state.json` 的 `library` 中。它不是某个项目 `sources/` 的替代：项目 `sources/` 仍是当前文章的现场资料；Library 是可复用、可链接、可跨文章积累的来源与素材图。

```text
library/
  sources      来源：标题、作者、URL、来源类型、备注
  materials    素材卡：标题、内容、概念形态、来源、原文位置、备注、置信度、状态、标签
  links        素材之间的关系：supports / contradicts / qualifies / example-of / defines / causes / part-of / related / responds-to
  styleCards   风格卡：维度、场景、效果、短摘录、来源、注解、可迁移动作、反例、不适用场景、修改前后对照
  voiceSamples 作者声音样本：标题、短摘录、注解、标签
```

#### 来源 Source

- 来源记录：`id`、`title`、`author`、`url`、`kind`、`note`、`projectIds`、时间戳。
- `kind`：article、official、paper、book、data、interview、other。
- 来源是「东西从哪里来」；它不等于素材，也不预判可信度。置信度放在素材上，因为同一本书里的不同摘录可信程度可能不同。
- 来源是独立的研究对象：可以先作为待读/待查资料直接 pin 到项目，不必先提取出一条素材。Source 的 `projectIds` 表示显式 pin；项目上下文还包含被当前项目已 pin 素材引用的来源。

#### 素材 Material 与概念形态

- 素材记录：`id`、`title`、`form`、`body`、`sourceId`、`locator`、`note`、`confidence`、`status`、`tags`、`projectIds`、时间戳。
- `form` 是素材所处的概念形态：`fact`（事实）、`quote`（引文）、`data`（数据）、`example`（例子）、`counterexample`（反例）、`definition`（定义）、`question`（问题）、`idea`（观点/假说）、`experience`（亲历/观察）。
- `status`：`inbox`（收件箱）、`processed`（已处理）、`used`（已使用）、`archived`（归档）。
- `confidence`：`verified`（已核实）、`supported`（有支持）、`single-source`（单一来源）、`unverified`（待核实）、`disputed`（有争议）。
- 素材必须有标题；正文可以先留空，但 UI 允许填写并在详情中显示。标题和正文不计入文章正文，不用于替代引文原文；空内容的素材应视为待处理。
- `status: inbox` 或 `confidence: single-source / unverified / disputed` 的素材进入 Library 的「待复核」队列；该队列是一个过滤器，不自动判定真假。
- 素材类型不是装饰：审稿和大纲应能按形态查询，例如「所有 counterexample」「所有未核实的 data」。

#### 链接 Link 与概念图

- 一条链接有 `fromMaterialId`、`toMaterialId`、`kind`、`note` 和时间戳。方向有意义：`A supports B` 不等于 `B supports A`。
- 关系类型：supports（支持）、contradicts（反驳/矛盾）、qualifies（限定）、example-of（例子）、defines（定义）、causes（因果）、part-of（组成部分）、related（相关）、responds-to（回应）。
- 链接只连接存在的素材；不能自连；同一对素材的同一关系不能重复。删除素材时一并删除它的链接。
- Library 页面显示一张**概念图**：按 `form` 分组展示素材节点，以颜色区分形态，以有向边表示关系，边色区分关系类型。点击节点显示素材详情和它的关系；搜索、形态、状态、项目过滤同时作用于图。
- 概念图不是装饰性的知识图谱；它服务于三件事：看清素材形态分布、找到某条证据的支持/反例、发现孤立的素材和关系缺口。没有链接的素材仍然可见，但不会被假装成已连接。
- 默认最多渲染前 80 个匹配素材；超过时显示截断提示，避免大数据集把面板卡死。素材列表仍可查看全部匹配项的详情入口。

#### 项目绑定与上下文隔离

- 项目通过 `projectIds` 关联来源、素材、风格卡和声音样本；这是明确、可撤销的 pin。
- 项目页的 Research library 显示当前项目可见的 Sources（直接 pin 的，或已 pin 素材引用的）、已 pin 的素材摘要（按形态/状态计数）、已 pin 的风格卡和声音样本，并能进入带项目过滤的 Library 视图。
- 归档项目只读：不能从归档项目的上下文修改 pin；项目页隐藏 pin 操作。删除项目时，Library 中所有记录的该 `projectId` 被移除，素材和风格记录本身保留。
- 完整 `overview()`（工作台 UI）返回整个 Library。项目作用域 `state`（写作会话）只返回：直接 pin 到当前项目的来源，加上当前项目已 pin 素材引用的来源；当前项目已 pin 的素材、两端都在其中的链接、风格卡和声音样本。返回的来源中，直接 pin 的 `projectIds` 只保留当前项目 id；仅因素材引用而可见的来源 `projectIds` 为空。其他项目的未 pin 内容不进入会话上下文。
- Source 和素材保存时可以带 `projectId`，把新建或更新的记录直接 pin 到当前项目；这不会让会话获得整个 Library 的读权限。UI 的 source pin 复选框和 `pin-library-item`（HTTP-only）支持直接 pin/unpin 来源；通过模型工具更新一个已有 Source 时，只允许当前项目直接 pin 的，或当前项目已 pin 素材引用的来源，带 `projectId` 的保存会确保该来源为当前项目直接 pin。

### 风格参考库

#### 风格卡 Style card

风格卡是为了让「品味」可讨论、可校验，而不是让 AI 模仿某个作者：

- `title`、`dimension`（structure / paragraph / sentence / tone / evidence / rhythm / other）；
- `context`（适用场景）、`effect`（目标效果）；
- `excerpt`（短摘录）；`sourceTitle`、`sourceUrl`；
- `annotation`（为什么有效）；`move`（可迁移动作）；`avoid`（应当避免的误用）；`whenNotToUse`（不适用场景）；
- 可选的 `beforeText` / `afterText`（编辑前后对照）；
- `tags`、`projectIds`、时间戳。

风格卡里只存短摘录和链接，不存全文。审稿时引用「第 N 段的哪个问题违反了哪张卡的哪个动作」，而不是「不够好」。风格卡不能变成硬性规则；进入 Rules 的仍是用户确认过的规则候选。

#### 声音样本 Voice sample

- `title`、`excerpt`、`note`、`register`（conversational / reflective / explaining / argumentative / narrative / other，默认 other）、`sourceTitle`、`sourceUrl`、`sourceLocator`、`tags`、`projectIds`、时间戳。
- 作者自己的最佳段落是一等资产；项目可以选择一张声音样本作为项目级 voice reference。声音样本不用于复制措辞，只用于保留句法、语气和判断方式。

### AI 辅助提取草稿

Style 与 Library 共用一条「AI 提取 → 草稿 → 作者确认 → 正式记录」管线。提取流程的提示词与 skill 要求 AI 读取用户在提取会话中附上的文档，并只写入 `extractionDrafts`；工具本身仍保留正常的正式保存动作供其他写作任务使用，不是单独的受限模式。草稿在作者接受前不属于 `library`，不参与项目作用域、检索、写作上下文或 pin。

- 入口：Library 和 Styles 各有 **AI 提取**入口，目标可以是活跃项目，也可以是 **仅工作台（不关联项目）**。沿用项目页方式打开新的 DSH 会话并带上模式和范围提示词；全局提取不传 `projectId`，不读取其他项目的私有资料，只分析本次会话附上的文档。另一个会话的附件不跨会话继承，用户需要在提取会话中附上文档或给出可读文件路径。
- 范围：项目草稿的 `projectId` 是活跃项目 id；工作台级草稿的 `projectId: null`，不出现在任何项目作用域视图或项目过滤视图，也不会进入项目写作上下文。全局提取自包含：Material 使用同范围的 Source 草稿（或工作台级未 pin 的现有 Source），Link 端点使用同范围的 Material 草稿（或工作台级未 pin 的现有 Material），不能引用项目记录。接受全局草稿创建的记录 `projectIds: []`，不自动 pin；作者后续仍可用项目复选框 pin 到具体项目。全局 Material 同样保持 `status: inbox`、`confidence: unverified`。项目草稿与工作台级草稿不能互相引用或混用 `projectId`。
- Library 模式：从研究资料提议 Source、Material 和 Link 草稿。Material 草稿必须引用项目可见的现有 Source（`sourceId`，全局范围仅限未 pin 的现有 Source）或同范围的 Source 草稿（`sourceDraftId`），必须有非空正文和原文定位；Link 草稿的端点使用项目已 pin 的现有 Material id（全局范围仅限未 pin 的现有 Material）或同范围的 Material 草稿 id。AI 不能把 Material 提议成 `processed`/`used` 或已核实。项目草稿携带默认 `status: inbox`、`confidence: unverified`，作者可在接受后继续编辑和复核。
- Styles 模式：从用户自己的历史文档提议 VoiceSample 和 StyleCard 草稿。草稿必须带逐字 `excerpt`、来源标题和来源定位；StyleCard 可带 `sourceUrl`，VoiceSample 也保存 `sourceTitle`、`sourceUrl`、`sourceLocator` 和语体分类 `register`（不确定时用 `other`）。外部作者的文章只能生成 StyleCard，VoiceSample 只来自作者自己的写作。没有真实 before/after 对照时不生成。
- 草稿记录：`id`、`projectId`（项目 id 或 `null`）、`recordType`（source / material / link / styleCard / voiceSample）、`payload`、`createdAt`、`updatedAt`。`payload` 按记录类型的字段与正式保存一致，并携带草稿依赖引用或来源定位。草稿上限 100 条/项目；工作台级草稿也最多 100 条。只保存短摘录与定位，不保存整篇文档。
- 作者审核：Workbench 在对应标签页显示项目过滤后的等待确认草稿，可逐条 Edit、Accept、Reject。AI 可通过 `save-extraction-draft` 新建或修改自己的待确认草稿；接受、拒绝和起草稿正式记录是人工 UI 动作，不接受模型自动确认。
- 接受：项目草稿创建的 Source / Material / StyleCard / VoiceSample 自动 pin 到草稿所属活跃项目；工作台级草稿创建的记录 `projectIds: []`，不自动 pin。Material 使用 `status: inbox`、`confidence: unverified`。接受一个依赖其他草稿的记录时，按 Source → Material → Link 的顺序递归接受其依赖并把引用重写到新 id。已接受的草稿从草稿集合移除，正式记录保留。返回给模型的写结果与项目作用域 `state` 只包含当前项目。
- 拒绝：删除该草稿以及依赖它的同范围草稿（例如拒绝 Source 草稿会移除引用它的 Material 草稿及依赖这些素材的 Link 草稿）。删除项目会清理其全部草稿；工作台级草稿不受项目归档影响，归档项目只拒绝其项目草稿的保存、接受和拒绝，取消归档后待确认草稿仍在。
- 溯源：Source/Material 通过 Source 草稿或现有 Source 与 locator 保存出处；StyleCard 增加可选 `sourceLocator`；VoiceSample 增加可选 `sourceTitle`、`sourceUrl`、`sourceLocator`。旧 Style/Voice 记录缺少这些字段时按空字符串读取，不影响已有数据。

### 对现有流程的落点

- **Brief**：增加读者当前知识状态、成功判据、主要风险/反方、本项目选择的主风格卡与声音样本。
- **Research**：素材入库时选形态、来源、位置、置信度和状态；重要判断用 `idea` 素材或明确 claim 进入图中；用 links 表达支持、反例、限定、定义、因果、部分-整体等关系；证据不足和未核实项必须可见。
- **Outline**：每节的判断和证据位置可回指 Library 中的素材 id；没有证据的节用待研究标记，不假装完成。
- **Review**：审稿报告按「事实/引文 → 论证与证据 → 结构 → 段落/句子 → 风格/排版」组织；每条发现带定位、理由、严重度、最小修复建议和状态；事实与风格分开，不用风格意见掩盖事实错误。审稿检查 claim 的 supports/contradicts/qualifies 关系与未核实素材。
- **Revise**：作者对每条发现选择接受/拒绝/暂缓并记录理由；大改前先做全局修订，再进入行文；任何 article 改动仍使旧批准失效。
- **Style / Publish**：风格卡与声音样本用于评审；确定性 `writing_audit` 检查机械问题，不能冒充结构/论证判断。发布前检查引用、链接、数字、图注和标题/摘要一致性。
- **Retro / Evolution**：写作复盘仍通过 review → rule candidates → Rules/Evolution；Library 不直接产生生效规则。只把反复出现的问题升级为用户确认的规则。

### 非目标

- 不做会议转录、read-it-later、网页全文抓取或完整知识库；
- 不做自动写作或自动把素材生成整篇文章；
- 不做知识图谱炫技：没有论证用途的节点/边不被鼓励；
- 不自动判断素材真假或对来源做可信度评分；
- 不替代 `sources/` 里的项目原始资料；Library 是可复用层，项目仍可保留自己的原始文件。

## 规则与自我演进

### 作用域

- **workbench**：跨项目共享，默认作用域。
- **project**：只对一个项目生效，明确显示为例外，不修改全局规则。
- **本次指令**：只对当前一次编辑生效，不进入规则库。

项目例外优先于工作台规则。多个项目反复出现同一个例外时，可以提出升级为工作台规则的候选。

### 规则条目

每条规则至少有：稳定的 id、一句话规则、类别（写作 / 审稿 / 流程 / 模板）、作用域、状态、来源证据、创建或更新时间。历史只增不改，回滚产生一条新记录。

### 候选流程

1. 审稿结束后，工作台检查可沉淀的反馈，最多提出 3 条候选。
2. 候选必须附上触发它的对话或修改前后对比，以及建议的作用域。
3. 候选不生效。用户确认后才写入规则库；也可拒绝或改为「只用于本文」。
4. 写入、修改、回滚都保留版本与变更记录。
5. 一次性的编辑指令不自动升级为规则；用户明确说「以后都这样」才进入候选。

工作台不自行判断「所有反馈都值得成为规则」。只考虑可复用的模式：用户明确说以后都这样、同一类问题在本轮重复出现、或同类问题在多次审稿中出现。

## v1 验收

- 左侧出现独立「写作工作台」入口，工作台首页能看到新建项目和项目列表。
- 可创建一个项目，进入项目页能看到阶段、下一步和已有交付物。
- 项目页能进入写作会话；会话通过 skill 读取和修改项目文件，更新阶段。
- 规则有 workbench / project 两种作用域，项目例外可被明确显示。
- 审稿能产生候选项；候选项在用户确认前不生效；确认后可回滚。
- 项目可归档和恢复，归档项目默认不出现在活跃列表且不可继续写。
- 只有已归档项目可删除。删除后目录进入回收站，项目不再列出，project 作用域规则与候选被清理并留下快照，项目 id 不复用。
- 工作台的「设置」页可更改工作目录并持久化配置，默认目录是 `~/writing-workbench`；旧默认目录的数据在升级时一次性迁移。
- Deliverables 的审稿循环显示轮次、状态、最新报告和审稿/修订/确认通过操作；审稿与修订循环直到作者确认通过，主动修订会使之前的通过失效。
- 微信流程能从 article.md 产出微信适配版、元信息、图片清单和 md.doocs.org 交接说明。
- 单元测试覆盖状态归并、作用域优先级、候选确认和回滚、路径安全。
- 安装验证与 GUI 验证分开记录；只做了单测的能力不能写成端到端已验证。

## Library 与风格参考验收

- Library 是工作台级入口，可创建、编辑、删除来源和素材；素材带概念形态、来源、原文位置、置信度、状态和标签；支持按搜索、形态、状态、项目过滤；来源和素材都可以独立关联到活跃项目，也可取消 pin。
- 两条素材之间可以添加、查看和移除有方向、有类型的关系；概念图按概念形态分组，节点可选中，关系以带箭头的边和关系文字显示；只绘制两端都在当前可见集合中的有效关系；最多渲染 80 个节点，超出时提示缩小过滤范围。
- Library 的「待复核」快捷过滤显示 `inbox` 或非 `verified`/`supported` 的素材；它是审稿前的核查入口，不是自动事实判定。
- 风格库可创建、编辑、删除风格卡和声音样本；风格卡包含维度、场景、效果、带来源的短摘录、注解、可迁移动作、反例/不适用场景、修改前后对照和项目 pin；声音样本包含语体 `register`。Styles 页的 Style cards 按 `dimension`、Voice samples 按 `register` 分组，显示数量并可折叠，各自的过滤和搜索作用于分组结果；两类区域独立；风格卡不自动变成规则。
- 项目页显示可见 Sources（直接 pin 或已 pin 素材引用的）、已 pin 的素材摘要和已 pin 的风格卡/声音样本，可跳到带项目过滤的 Library 或 Styles 视图；归档项目只读，删除项目会清理来源/素材/风格卡/声音样本上的 library pin 但不删除共享记录。
- 完整 overview 返回整个 Library；项目作用域 state 只返回直接 pin 到当前项目的来源、当前项目已 pin 素材引用的来源、当前项目已 pin 的素材、内部链接、风格卡和声音样本；其他项目和未 pin 内容不可见。
- 写作 skill 在 brief/research/outline/draft/review/revise 中使用 Library 与风格参考；review 使用带严重度的 rubric，finding 带定位、理由和最小修复；修订给出回应表；所有 AI 行为保留作者责任与人工 Approve。
- 新建、保存、更新、删除、删除级联（来源/素材/项目）、来源/素材/风格卡/声音样本的项目 pin 与 unpin、项目作用域隔离、旧 state 兼容（含缺少 `projectIds` 的 Source）、图布局/过滤和本地化键覆盖有自动化测试；关键 UI 路径在实际 DSH 中验证。
- AI 辅助提取草稿覆盖 Library 与 Styles：草稿在确认前不出现在正式 Library/Styles 或项目作用域记录中；作者可编辑、逐个接受、拒绝并级联清理；接受后带出处/定位进入正式记录并 pin 到项目；跨项目引用、归档、项目删除清理和旧 state 缺少 `extractionDrafts` 都有自动化测试；入口展示与编辑/接受/拒绝路径在实际 DSH 中验证，真实附件会话发起未点验。

## 尚未定下来的实现细节

- 项目与现有 DSH 工作区/会话之间的绑定方式（目前项目页按钮创建新会话，不保存 session id）。
- 工作台页面的视觉密度与具体组件形态，需要更多使用后再收敛。
