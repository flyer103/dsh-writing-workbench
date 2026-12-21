/**
 * Writing Workbench — Client half.
 *
 * A left-sidebar entry and a root main panel. The page reads/writes the host
 * state through /writing-workbench/api/*; article text stays in the normal
 * project files. "Continue writing" opens a normal DSH session with a prompt
 * that asks for the writing-workbench skill instead of reimplementing chat.
 */
window.__ModuleLoader__.load({
  id: '@flyer103/dsh-writing-workbench',
  factory: (require) => {
    const module = { exports: {} }
    const exports = module.exports
    const React = require('react')
    const h = React.createElement
    const NS = 'writing-workbench'
    const NAME = '@flyer103/dsh-writing-workbench'
    const PANEL_ID = 'writing-workbench'
    const STYLE_ID = 'dsh-writing-workbench-style'
    const API_STATE = '/writing-workbench/api/state'
    const API_ACTION = '/writing-workbench/api/action'
    const API_SETTINGS = '/writing-workbench/api/settings'

    const STAGES = ['brief', 'research', 'outline', 'draft', 'review', 'revise', 'wechat', 'done']
    const CATEGORIES = ['writing', 'review', 'workflow', 'template']
    const ARTIFACTS = [
      ['brief', 'BRIEF.md'],
      ['sources', 'sources/'],
      ['outline', 'OUTLINE.md'],
      ['article', 'article.md'],
      ['reviews', 'reviews/'],
      ['wechat', 'publish/wechat/'],
    ]

    const EN = {
      panel: 'Writing workbench',
      eyebrow: 'Writing workbench',
      title: 'Writing workbench',
      subtitle: 'Deep technical articles: write, review, evolve and hand off.',
      'tab.projects': 'Projects',
      'tab.rules': 'Rules',
      'tab.evolution': 'Evolution',
      'tab.settings': 'Settings',
      'root.label': 'Workbench folder',
      'root.save': 'Save folder',
      'root.saving': 'Saving…',
      'root.useDefault': 'Use default',
      'root.placeholder': 'For example: ~/writing-workbench',
      'root.hint': 'Use an absolute path or a path starting with ~/.',
      'root.browse': 'Choose folder…',
      'root.browse.title': 'Choose workbench folder',
      'root.browse.description': 'Browse folders on the workbench host and choose one as the workbench root.',
      'root.browse.home': 'Home',
      'root.browse.empty': 'No subfolders.',
      'root.browse.truncated': 'Showing the first 1,000 folders only.',
      'root.browse.select': 'Use this folder',
      'root.browse.loading': 'Reading folders…',
      'root.browse.unavailable': 'Could not open the folder picker. Enter the folder path directly.',
      'root.browse.loadError': 'Could not read this folder.',
      'root.path': 'Folder path',
      'root.close': 'Close',
      'root.dialog.title': 'Change workbench folder',
      'root.dialog.description': 'Projects and state.json are read from this folder. Changing it only switches where the workbench reads; files in the previous folder stay where they are.',
      'settings.section.workspace': 'Workspace',
      'settings.folder.title': 'Workbench folder',
      'settings.folder.description': 'Where projects and state.json are stored.',
      'settings.folder.change': 'Change folder…',
      'settings.folder.default': 'Default: {path}',
      'settings.folder.saved': 'Folder saved',
      loading: 'Reading the workbench…',
      'error.load': 'Could not read the workbench',
      'error.action': 'The workbench action failed',
      'error.noSession': 'No workspace is available for a new session. Open any workspace in a new session and ask for the writing-workbench skill.',
      retry: 'Try again',
      'action.create': 'New project',
      'form.title': 'Title',
      'form.titlePlaceholder': 'For example: Context compression under a 1M window',
      'form.description': 'Description (optional)',
      'form.descriptionPlaceholder': 'Who is it for, and what should it make clear?',
      'form.create': 'Create',
      'form.cancel': 'Cancel',
      'empty.projects.title': 'No writing projects yet',
      'empty.projects.body': 'Create a project to start with the brief. The article and evidence stay ordinary files.',
      'empty.rules': 'No workbench rules yet. A review can propose candidates; only your confirmation adds one here.',
      'empty.candidates': 'No pending candidates. After a review, reusable lessons can appear here for your decision.',
      'empty.history': 'No evolution records yet.',
      'project.back': 'All projects',
      'project.next': 'Next',
      'project.updated': 'Updated',
      'project.path': 'Project folder',
      'project.actions.continue': 'Continue writing',
      'project.actions.wechat': 'Prepare WeChat pack',
      'project.actions.archive': 'Archive project',
      'project.actions.restore': 'Restore project',
      'project.actions.delete': 'Delete project',
      'loop.title': 'Review loop',
      'loop.hint': 'Review, revise, then review again until you approve.',
      'loop.step.review': 'Review',
      'loop.step.revise': 'Revise',
      'loop.step.approve': 'Approve',
      'loop.round': 'Round {n}',
      'loop.latest': 'Latest report',
      'loop.none': 'No review report yet',
      'loop.action.review': 'Start review',
      'loop.action.reviewAgain': 'Review again',
      'loop.action.revise': 'Revise',
      'loop.action.approve': 'Approve',
      'loop.status.unavailable': 'Write the article first',
      'loop.status.unreviewed': 'Not reviewed',
      'loop.status.needs-re-review': 'Needs re-review',
      'loop.status.awaiting-confirmation': 'Awaiting your confirmation',
      'loop.status.approved': 'Approved',
      'project.archivedBadge': 'Archived',
      'project.archivedBanner': 'This project is archived and read-only. Restore it to continue writing, reviewing or preparing a WeChat pack.',
      'project.archivedOn': 'Archived',
      'project.deleteConfirm': 'Delete "{title}"? Its folder moves to the workbench trash folder. Project-only rules and pending project candidates are removed; shared rules and history stay.',
      'projects.archived': 'Archived projects',
      'projects.noActive': 'No active projects. Archived projects are kept below.',
      'action.showArchived': 'Show archived',
      'action.hideArchived': 'Hide archived',
      'project.files': 'Deliverables',
      'project.files.note': 'These are files in the project folder. Missing files mean the stage has not been reached.',
      'project.exceptions': 'Project exceptions',
      'project.exceptions.none': 'No project-only rules.',
      'project.currentRules': 'Shared rules applying here',
      'project.noSharedRules': 'No shared rules yet.',
      'artifact.present': 'Present',
      'artifact.missing': 'Not yet',
      'artifact.brief': 'Brief',
      'artifact.sources': 'Sources',
      'artifact.outline': 'Outline',
      'artifact.article': 'Article',
      'artifact.reviews': 'Reviews',
      'artifact.wechat': 'WeChat pack',
      'stage.brief': 'Brief',
      'stage.research': 'Research',
      'stage.outline': 'Outline',
      'stage.draft': 'Draft',
      'stage.review': 'Review',
      'stage.revise': 'Revise',
      'stage.wechat': 'WeChat pack',
      'stage.done': 'Done',
      'rule.scope.workbench': 'Shared',
      'rule.scope.project': 'Project',
      'rule.category.writing': 'Writing',
      'rule.category.review': 'Review',
      'rule.category.workflow': 'Workflow',
      'rule.category.template': 'Template',
      'rules.workbench': 'Workbench rules',
      'rules.exceptions': 'Project exceptions',
      'rules.group.none': 'None yet.',
      'rules.revoke': 'Revoke',
      'rules.revokeConfirm': 'Revoke this rule? The change is kept in the evolution record.',
      'rules.created': 'Added',
      'candidate.pending': 'Candidate',
      'candidate.created': 'Raised',
      'candidate.rationale': 'Why this can be reusable',
      'candidate.evidence': 'Triggering comment or excerpt',
      'candidate.confirm': 'Confirm and add',
      'candidate.reject': 'Ignore',
      'candidate.scopeHint': 'This candidate suggests its own scope. Confirm only after you agree.',
      'evolution.pending': 'Pending candidates',
      'evolution.history': 'Recent changes',
      'history.candidate-proposed': 'Rule candidate proposed',
      'history.candidate-accepted': 'Rule candidate accepted',
      'history.candidate-rejected': 'Rule candidate ignored',
      'history.rule-revoked': 'Rule revoked',
      'history.project-created': 'Project created',
      'history.project-archived': 'Project archived',
      'history.project-unarchived': 'Project restored',
      'history.project-deleted': 'Project deleted',
      'history.stage-changed': 'Stage changed',
      'history.other': 'Workbench change',
      noDate: '',
    }

    const ZH = {
      panel: '写作工作台',
      eyebrow: 'Writing Workbench',
      title: '写作工作台',
      subtitle: '深度技术文章：写作、审稿、规则演进与发布交接。',
      'tab.projects': '项目',
      'tab.rules': '规则',
      'tab.evolution': '演进',
      'tab.settings': '设置',
      'root.label': '工作台目录',
      'root.save': '保存目录',
      'root.saving': '保存中…',
      'root.useDefault': '使用默认目录',
      'root.placeholder': '例如：~/writing-workbench',
      'root.hint': '填写绝对路径或以 ~/ 开头的路径。',
      'root.browse': '选择目录…',
      'root.browse.title': '选择工作台目录',
      'root.browse.description': '浏览工作台所在机器上的文件夹，并选择其中一个作为工作台根目录。',
      'root.browse.home': '主目录',
      'root.browse.empty': '没有子文件夹。',
      'root.browse.truncated': '仅显示前 1,000 个文件夹。',
      'root.browse.select': '使用此目录',
      'root.browse.loading': '正在读取目录…',
      'root.browse.unavailable': '无法打开目录选择器，请直接输入路径。',
      'root.browse.loadError': '无法读取这个文件夹。',
      'root.path': '目录路径',
      'root.close': '关闭',
      'root.dialog.title': '更改工作台目录',
      'root.dialog.description': '项目和 state.json 从这个目录读取。更改目录只切换读取位置，原目录里的文件不会移动。',
      'settings.section.workspace': '工作区',
      'settings.folder.title': '工作台目录',
      'settings.folder.description': '项目和 state.json 的存放位置。',
      'settings.folder.change': '更改目录…',
      'settings.folder.default': '默认：{path}',
      'settings.folder.saved': '目录已保存',
      loading: '正在读取写作工作台…',
      'error.load': '读取写作工作台失败',
      'error.action': '操作失败',
      'error.noSession': '当前没有可用于新会话的工作区。请在任意工作区的新会话中要求使用 writing-workbench skill。',
      retry: '重试',
      'action.create': '新建项目',
      'form.title': '标题',
      'form.titlePlaceholder': '例如：Harness 的上下文压缩',
      'form.description': '说明（可选）',
      'form.descriptionPlaceholder': '写给谁、要讲清什么问题？',
      'form.create': '创建',
      'form.cancel': '取消',
      'empty.projects.title': '还没有写作项目',
      'empty.projects.body': '新建一个项目，从立项开始。正文和资料仍然是普通文件。',
      'empty.rules': '还没有工作台规则。审稿后可以提出候选，只有你确认才会写入这里。',
      'empty.candidates': '没有待确认的候选。一轮审稿之后，可复用的经验可以在这里等你决定。',
      'empty.history': '还没有演进记录。',
      'project.back': '全部项目',
      'project.next': '下一步',
      'project.updated': '更新于',
      'project.path': '项目目录',
      'project.actions.continue': '继续写作',
      'project.actions.wechat': '生成微信发布包',
      'project.actions.archive': '归档项目',
      'project.actions.restore': '恢复项目',
      'project.actions.delete': '删除项目',
      'loop.title': '审稿循环',
      'loop.hint': '审稿、修订，再复审，直到你确认通过。',
      'loop.step.review': '审稿',
      'loop.step.revise': '修订',
      'loop.step.approve': '确认通过',
      'loop.round': '第 {n} 轮',
      'loop.latest': '最新报告',
      'loop.none': '还没有审稿报告',
      'loop.action.review': '开始审稿',
      'loop.action.reviewAgain': '再次审稿',
      'loop.action.revise': '修订',
      'loop.action.approve': '确认通过',
      'loop.status.unavailable': '先完成正文',
      'loop.status.unreviewed': '待审稿',
      'loop.status.needs-re-review': '待复审',
      'loop.status.awaiting-confirmation': '待你确认通过',
      'loop.status.approved': '已通过',
      'project.archivedBadge': '已归档',
      'project.archivedBanner': '项目已归档，当前只读。恢复后才能继续写作、审稿或生成微信发布包。',
      'project.archivedOn': '归档于',
      'project.deleteConfirm': '确认删除「{title}」？项目目录会移入工作台回收站。项目专属规则和待确认的项目候选会被移除；共享规则与历史保留。',
      'projects.archived': '已归档项目',
      'projects.noActive': '没有活跃项目。已归档项目保留在下方。',
      'action.showArchived': '显示已归档',
      'action.hideArchived': '隐藏已归档',
      'project.files': '交付物',
      'project.files.note': '这里只显示项目目录中是否存在文件。缺失表示阶段尚未到达。',
      'project.exceptions': '项目例外',
      'project.exceptions.none': '没有项目专属规则。',
      'project.currentRules': '适用的共享规则',
      'project.noSharedRules': '还没有共享规则。',
      'artifact.present': '已有',
      'artifact.missing': '待生成',
      'artifact.brief': '立项',
      'artifact.sources': '资料',
      'artifact.outline': '提纲',
      'artifact.article': '正文',
      'artifact.reviews': '审稿',
      'artifact.wechat': '微信发布包',
      'stage.brief': '立项',
      'stage.research': '研究',
      'stage.outline': '提纲',
      'stage.draft': '写稿',
      'stage.review': '审稿',
      'stage.revise': '修订',
      'stage.wechat': '微信发布包',
      'stage.done': '完成',
      'rule.scope.workbench': '工作台',
      'rule.scope.project': '项目',
      'rule.category.writing': '写作',
      'rule.category.review': '审稿',
      'rule.category.workflow': '流程',
      'rule.category.template': '模板',
      'rules.workbench': '工作台规则',
      'rules.exceptions': '项目例外',
      'rules.group.none': '暂无。',
      'rules.revoke': '撤销',
      'rules.revokeConfirm': '确认撤销这条规则？变更会留在演进记录里。',
      'rules.created': '加入于',
      'candidate.pending': '候选',
      'candidate.created': '提出于',
      'candidate.rationale': '为什么可能可复用',
      'candidate.evidence': '触发它的反馈或原文对比',
      'candidate.confirm': '确认加入',
      'candidate.reject': '忽略',
      'candidate.scopeHint': '候选会建议一个作用域。同意后再确认加入。',
      'evolution.pending': '待确认候选',
      'evolution.history': '最近变更',
      'history.candidate-proposed': '提出规则候选',
      'history.candidate-accepted': '采纳规则候选',
      'history.candidate-rejected': '忽略规则候选',
      'history.rule-revoked': '撤销规则',
      'history.project-created': '创建项目',
      'history.project-archived': '归档项目',
      'history.project-unarchived': '恢复项目',
      'history.project-deleted': '删除项目',
      'history.stage-changed': '阶段变化',
      'history.other': '工作台变更',
      noDate: '',
    }

    const CSS = `
      .ww-root { box-sizing: border-box; height: 100%; min-height: 0; overflow: auto; padding: 28px clamp(20px, 4vw, 48px) 72px; color: var(--dsw-alias-label-primary, #20242a); background: var(--dsw-alias-bg-base, transparent); }
      .ww-root *, .ww-root *::before, .ww-root *::after { box-sizing: border-box; }
      .ww-page { width: 100%; max-width: 1080px; margin: 0 auto; }
      .ww-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; margin-bottom: 22px; }
      .ww-eyebrow { margin: 0 0 8px; color: var(--dsw-alias-brand-primary, #4b63d8); font-size: 12px; font-weight: 650; letter-spacing: .13em; text-transform: uppercase; }
      .ww-title { margin: 0; font-size: clamp(26px, 3.3vw, 34px); font-weight: 620; line-height: 1.2; letter-spacing: -.025em; }
      .ww-subtitle { margin: 9px 0 0; color: var(--dsw-alias-label-secondary, #68707c); font-size: 14px; line-height: 1.6; }
      .ww-settings { max-width: 820px; }
      .ww-settings-heading { margin: 2px 0 10px; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 12px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; }
      .ww-setting { display: flex; align-items: flex-start; justify-content: space-between; gap: 28px; padding: 20px 0; border-top: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.18)); }
      .ww-setting-copy { min-width: 0; max-width: 360px; }
      .ww-setting-title { margin: 0; font-size: 14px; font-weight: 600; line-height: 1.5; }
      .ww-setting-desc { margin: 5px 0 0; color: var(--dsw-alias-label-secondary, #68707c); font-size: 13px; line-height: 1.6; }
      .ww-setting-control { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; min-width: 0; max-width: 440px; }
      .ww-path-pill { max-width: 100%; padding: 6px 10px; overflow-wrap: anywhere; color: var(--dsw-alias-label-primary, #20242a); background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.08)); border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.22)); border-radius: 8px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 1.5; text-align: right; }
      .ww-setting-default { margin: 0; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11.5px; line-height: 1.5; overflow-wrap: anywhere; text-align: right; }
      .ww-settings-toast { color: var(--dsw-alias-state-success-primary, #29805d); font-size: 12.5px; line-height: 1.5; }
      .ww-modal-backdrop { position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center; padding: 24px; background: rgba(8, 10, 14, .55); }
      .ww-modal { width: min(540px, 100%); max-height: calc(100vh - 48px); overflow: auto; padding: 22px 24px 20px; background: var(--dsw-alias-bg-layer-1, #fff); border: 1px solid var(--dsw-alias-border-l2, rgba(127,135,148,.3)); border-radius: 16px; box-shadow: 0 24px 64px rgba(0, 0, 0, .35); }
      .ww-modal-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
      .ww-modal-title { margin: 0; font-size: 18px; font-weight: 620; line-height: 1.4; letter-spacing: -.01em; }
      .ww-modal-close { flex: none; width: 30px; height: 30px; margin: -4px -6px 0 0; padding: 0; color: var(--dsw-alias-label-tertiary, #8a919c); background: transparent; border: 0; border-radius: 8px; font: inherit; font-size: 20px; line-height: 1; cursor: pointer; }
      .ww-modal-close:hover { color: var(--dsw-alias-label-primary, #20242a); background: var(--dsw-alias-interactive-bg-hover, rgba(127,135,148,.1)); }
      .ww-modal-desc { margin: 10px 0 0; color: var(--dsw-alias-label-secondary, #68707c); font-size: 13px; line-height: 1.65; }
      .ww-modal-form { margin-top: 18px; }
      .ww-modal-label { display: block; margin-bottom: 6px; color: var(--dsw-alias-label-secondary, #68707c); font-size: 12.5px; }
      .ww-path-input-row { display: flex; gap: 8px; }
      .ww-path-input-row .ww-input { flex: 1; min-width: 0; }
      .ww-modal-alert { margin: 14px 0 0; }
      .ww-modal-actions { display: flex; align-items: center; gap: 8px; margin-top: 20px; }
      .ww-modal-spacer { flex: 1 1 auto; }
      .ww-modal-backdrop--top { z-index: 1001; }
      .ww-dir-browser { margin-top: 14px; }
      .ww-dir-crumbs { display: flex; align-items: center; gap: 2px; overflow-x: auto; padding-bottom: 4px; white-space: nowrap; }
      .ww-dir-crumb { flex: none; padding: 3px 6px; color: var(--dsw-alias-label-secondary, #68707c); background: transparent; border: 0; border-radius: 6px; font: inherit; font-size: 12px; cursor: pointer; }
      .ww-dir-crumb:hover { color: var(--dsw-alias-label-primary, #20242a); background: var(--dsw-alias-interactive-bg-hover, rgba(127,135,148,.1)); }
      .ww-dir-crumb:disabled { color: var(--dsw-alias-label-primary, #20242a); cursor: default; }
      .ww-dir-sep { flex: none; color: var(--dsw-alias-label-quaternary, #a9b0ba); font-size: 11px; }
      .ww-dir-current { margin: 6px 0 10px; overflow-wrap: anywhere; color: var(--dsw-alias-label-tertiary, #8a919c); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; line-height: 1.5; }
      .ww-dir-list { max-height: 260px; overflow-y: auto; background: var(--dsw-alias-bg-base, transparent); border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.22)); border-radius: 10px; }
      .ww-dir-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; padding: 8px 11px; color: var(--dsw-alias-label-primary, #20242a); background: transparent; border: 0; border-top: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.12)); font: inherit; font-size: 13px; text-align: left; cursor: pointer; }
      .ww-dir-row:first-child { border-top: 0; }
      .ww-dir-row:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(127,135,148,.08)); }
      .ww-dir-row-name { min-width: 0; overflow-wrap: anywhere; }
      .ww-dir-row-arrow { flex: none; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 13px; }
      .ww-dir-empty, .ww-dir-loading { padding: 24px 12px; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 12.5px; text-align: center; }
      .ww-dir-loading { margin-top: 14px; }
      .ww-tabs { display: flex; align-items: center; gap: 3px; margin: 0 0 26px; padding: 0; border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.22)); list-style: none; }
      .ww-tab { position: relative; display: inline-flex; align-items: center; gap: 7px; margin: 0 0 -1px; padding: 10px 14px 11px; color: var(--dsw-alias-label-secondary, #6f7784); background: transparent; border: 0; border-bottom: 2px solid transparent; border-radius: 8px 8px 0 0; font: inherit; font-size: 13.5px; cursor: pointer; }
      .ww-tab:hover { color: var(--dsw-alias-label-primary, #20242a); background: var(--dsw-alias-interactive-bg-hover, rgba(127,135,148,.1)); }
      .ww-tab[aria-selected="true"] { color: var(--dsw-alias-label-primary, #20242a); border-bottom-color: var(--dsw-alias-brand-primary, #4b63d8); font-weight: 600; }
      .ww-tab:focus-visible, .ww-button:focus-visible, .ww-input:focus-visible, .ww-textarea:focus-visible, .ww-linkbutton:focus-visible, .ww-project:focus-visible, .ww-modal-close:focus-visible, .ww-dir-row:focus-visible, .ww-dir-crumb:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, #4b63d8); outline-offset: 2px; }
      .ww-count { min-width: 18px; padding: 1px 5px; border-radius: 999px; background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.15)); color: var(--dsw-alias-label-secondary, #6f7784); font-size: 11px; line-height: 1.5; text-align: center; }
      .ww-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 16px; }
      .ww-section-title { margin: 0; font-size: 15px; font-weight: 620; letter-spacing: -.005em; }
      .ww-section-hint { margin: 7px 0 0; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 12.5px; line-height: 1.6; }
      .ww-button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 7px 13px; color: var(--dsw-alias-label-primary, #20242a); background: var(--dsw-alias-bg-layer-1, #fff); border: 1px solid var(--dsw-alias-border-l2, rgba(127,135,148,.3)); border-radius: 9px; font: inherit; font-size: 13px; line-height: 1.5; cursor: pointer; text-decoration: none; white-space: nowrap; }
      .ww-button:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(127,135,148,.1)); }
      .ww-button:disabled { opacity: .55; cursor: default; }
      .ww-button--primary { color: var(--dsw-alias-label-primary-inverted, #fff); background: var(--dsw-alias-button-primary-fill, #405bcf); border-color: transparent; }
      .ww-button--primary:hover { background: var(--dsw-alias-button-primary-hover, #3149b8); }
      .ww-button--quiet { padding-inline: 5px; border-color: transparent; background: transparent; color: var(--dsw-alias-label-secondary, #6f7784); font-size: 12px; }
      .ww-button--danger { color: var(--dsw-alias-state-error-primary, #c83c3c); }
      .ww-linkbutton { padding: 0; color: var(--dsw-alias-label-secondary, #6f7784); background: transparent; border: 0; font: inherit; font-size: 12.5px; cursor: pointer; }
      .ww-linkbutton:hover { color: var(--dsw-alias-label-primary, #20242a); }
      .ww-project-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 13px; }
      .ww-project { display: flex; flex-direction: column; width: 100%; min-height: 156px; padding: 18px 18px 15px; color: inherit; background: var(--dsw-alias-bg-layer-1, #fff); border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.22)); border-radius: 15px; font: inherit; text-align: left; cursor: pointer; }
      .ww-project:hover { border-color: var(--dsw-alias-border-l2, rgba(127,135,148,.36)); background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.04)); }
      .ww-project-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
      .ww-project-title { margin: 0; font-size: 16px; font-weight: 610; line-height: 1.4; letter-spacing: -.005em; }
      .ww-project-description { margin: 8px 0 0; color: var(--dsw-alias-label-secondary, #68707c); font-size: 13px; line-height: 1.65; }
      .ww-project-meta { margin-top: auto; padding-top: 15px; color: var(--dsw-alias-label-secondary, #68707c); font-size: 12.5px; line-height: 1.6; }
      .ww-project-date { display: block; margin-top: 4px; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11.5px; }
      .ww-project--archived { border-style: dashed; }
      .ww-project-badges { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 6px; }
      .ww-badge { display: inline-flex; align-items: center; flex: none; padding: 3px 8px; color: var(--dsw-alias-label-secondary, #68707c); background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.12)); border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.18)); border-radius: 999px; font-size: 11.5px; line-height: 1.45; white-space: nowrap; }
      .ww-badge--brand { color: var(--dsw-alias-brand-primary, #4b63d8); border-color: transparent; background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4b63d8) 10%, transparent); }
      .ww-empty { padding: 42px 24px; text-align: center; background: var(--dsw-alias-bg-layer-1, #fff); border: 1px dashed var(--dsw-alias-border-l2, rgba(127,135,148,.32)); border-radius: 15px; }
      .ww-empty-title { margin: 0; font-size: 15px; font-weight: 600; }
      .ww-empty-text { max-width: 540px; margin: 8px auto 0; color: var(--dsw-alias-label-secondary, #68707c); font-size: 13px; line-height: 1.7; }
      .ww-create { margin-bottom: 18px; padding: 18px 20px 20px; background: var(--dsw-alias-bg-layer-1, #fff); border: 1px solid var(--dsw-alias-border-l2, rgba(127,135,148,.3)); border-radius: 15px; }
      .ww-form-row { display: flex; flex-direction: column; gap: 6px; margin-top: 12px; }
      .ww-label { color: var(--dsw-alias-label-secondary, #68707c); font-size: 12.5px; }
      .ww-input, .ww-textarea { width: 100%; padding: 9px 11px; color: var(--dsw-alias-label-primary, #20242a); background: var(--dsw-alias-bg-base, transparent); border: 1px solid var(--dsw-alias-border-l2, rgba(127,135,148,.32)); border-radius: 9px; font: inherit; font-size: 14px; line-height: 1.5; }
      .ww-textarea { min-height: 72px; resize: vertical; }
      .ww-form-actions { display: flex; gap: 8px; margin-top: 16px; }
      .ww-alert { margin: 0 0 18px; padding: 11px 13px; color: var(--dsw-alias-state-error-primary, #c83c3c); background: var(--dsw-alias-state-error-secondary, rgba(200,60,60,.08)); border: 1px solid var(--dsw-alias-state-error-tertiary, rgba(200,60,60,.25)); border-radius: 10px; font-size: 13px; line-height: 1.55; }
      .ww-loading { padding: 50px 0; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 14px; }
      .ww-back { margin: 0 0 14px; }
      .ww-detail-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; margin-bottom: 15px; }
      .ww-detail-title { margin: 0; font-size: clamp(22px, 2.5vw, 28px); font-weight: 620; line-height: 1.3; letter-spacing: -.02em; }
      .ww-detail-next { margin: 8px 0 0; color: var(--dsw-alias-label-secondary, #68707c); font-size: 13.5px; line-height: 1.65; }
      .ww-archived-note { margin: 0 0 18px; padding: 11px 13px; color: var(--dsw-alias-label-secondary, #68707c); background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.08)); border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.22)); border-radius: 10px; font-size: 13px; line-height: 1.55; }
      .ww-archived-section { margin-top: 28px; }
      .ww-actions { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 24px; }
      .ww-detail-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(260px, .72fr); gap: 20px; align-items: start; }
      .ww-card { padding: 19px 20px; background: var(--dsw-alias-bg-layer-1, #fff); border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.22)); border-radius: 15px; }
      .ww-card + .ww-card { margin-top: 14px; }
      .ww-file-list, .ww-rule-list, .ww-history { display: flex; flex-direction: column; gap: 0; margin: 12px 0 0; padding: 0; list-style: none; }
      .ww-file-row { display: flex; align-items: center; gap: 10px; min-height: 38px; border-top: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.16)); font-size: 13px; }
      .ww-file-row:first-child { border-top: 0; }
      .ww-file-mark { width: 17px; flex: none; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 12px; text-align: center; }
      .ww-file-mark--present { color: var(--dsw-alias-state-success-primary, #29805d); }
      .ww-file-name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
      .ww-file-status { color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11.5px; white-space: nowrap; }
      .ww-file-path { color: var(--dsw-alias-label-tertiary, #8a919c); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; }
      .ww-loop-item { padding: 14px 0 6px; border-top: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.16)); list-style: none; }
      .ww-loop { padding: 14px 15px; background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.06)); border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.2)); border-radius: 12px; }
      .ww-loop-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px 12px; flex-wrap: wrap; }
      .ww-loop-title-wrap { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
      .ww-loop-title { margin: 0; font-size: 13.5px; font-weight: 600; line-height: 1.45; }
      .ww-loop-hint { color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11.5px; line-height: 1.5; }
      .ww-loop-badges { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
      .ww-loop-round { padding: 2px 7px; color: var(--dsw-alias-label-secondary, #68707c); background: var(--dsw-alias-bg-layer-1, #fff); border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.18)); border-radius: 999px; font-size: 11px; line-height: 1.45; white-space: nowrap; }
      .ww-loop-status { padding: 2px 8px; color: var(--dsw-alias-label-secondary, #68707c); background: var(--dsw-alias-bg-layer-1, #fff); border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.18)); border-radius: 999px; font-size: 11.5px; font-weight: 600; line-height: 1.45; white-space: nowrap; }
      .ww-loop-status--approved { color: var(--dsw-alias-state-success-primary, #29805d); border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary, #29805d) 30%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #29805d) 10%, transparent); }
      .ww-loop-status--awaiting-confirmation { color: var(--dsw-alias-brand-primary, #4b63d8); border-color: color-mix(in srgb, var(--dsw-alias-brand-primary, #4b63d8) 30%, transparent); background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4b63d8) 10%, transparent); }
      .ww-loop-status--needs-re-review { color: var(--dsw-alias-state-warning-primary, #a15c00); border-color: color-mix(in srgb, var(--dsw-alias-state-warning-primary, #a15c00) 30%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-warning-primary, #a15c00) 10%, transparent); }
      .ww-loop-flow { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-top: 12px; color: var(--dsw-alias-label-secondary, #68707c); font-size: 12px; }
      .ww-loop-step { padding: 3px 8px; background: var(--dsw-alias-bg-layer-1, #fff); border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.18)); border-radius: 6px; }
      .ww-loop-step--final { color: var(--dsw-alias-brand-primary, #4b63d8); border-color: color-mix(in srgb, var(--dsw-alias-brand-primary, #4b63d8) 25%, transparent); }
      .ww-loop-arrow { color: var(--dsw-alias-label-tertiary, #8a919c); }
      .ww-loop-report { margin-top: 10px; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11.5px; line-height: 1.5; overflow-wrap: anywhere; }
      .ww-loop-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
      .ww-rule { padding: 13px 0; border-top: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.16)); }
      .ww-rule:first-child { border-top: 0; padding-top: 3px; }
      .ww-rule-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
      .ww-rule-text { margin: 0; font-size: 13.5px; line-height: 1.65; }
      .ww-rule-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 9px; margin-top: 7px; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11.5px; }
      .ww-rule-project { color: var(--dsw-alias-label-secondary, #68707c); }
      .ww-rule-actions { flex: none; }
      .ww-candidate { padding: 18px 20px; margin-bottom: 13px; background: var(--dsw-alias-bg-layer-1, #fff); border: 1px solid var(--dsw-alias-border-l2, rgba(127,135,148,.3)); border-radius: 15px; }
      .ww-candidate-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; }
      .ww-candidate-text { margin: 0; font-size: 15px; font-weight: 600; line-height: 1.6; }
      .ww-candidate-meta { margin: 12px 0 0; padding-top: 11px; border-top: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.16)); color: var(--dsw-alias-label-secondary, #68707c); font-size: 12.5px; line-height: 1.65; }
      .ww-candidate-meta b { display: block; margin-bottom: 2px; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; }
      .ww-candidate-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 15px; }
      .ww-history-row { display: grid; grid-template-columns: 9px minmax(0, 1fr); gap: 9px; padding: 9px 0; border-top: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.16)); font-size: 12.5px; line-height: 1.55; }
      .ww-history-row:first-child { border-top: 0; }
      .ww-history-dot { width: 5px; height: 5px; margin-top: 7px; border-radius: 50%; background: var(--dsw-alias-label-quaternary, #a9b0ba); }
      .ww-history-kind { color: var(--dsw-alias-label-secondary, #68707c); }
      .ww-history-summary { margin-top: 1px; color: var(--dsw-alias-label-tertiary, #8a919c); overflow-wrap: anywhere; }
      .ww-date { white-space: nowrap; }
      @media (max-width: 760px) {
        .ww-root { padding-top: 20px; }
        .ww-header { flex-direction: column; gap: 10px; }
        .ww-setting { flex-direction: column; gap: 12px; }
        .ww-setting-copy { max-width: none; }
        .ww-setting-control { align-items: flex-start; max-width: 100%; }
        .ww-path-pill, .ww-setting-default { text-align: left; }
        .ww-project-grid { grid-template-columns: minmax(0, 1fr); }
        .ww-detail-grid { grid-template-columns: minmax(0, 1fr); }
        .ww-detail-head { flex-direction: column; gap: 9px; }
      }
      @media (prefers-reduced-motion: reduce) {
        .ww-root * { scroll-behavior: auto !important; transition: none !important; }
      }
    `

    function formatDate(value) {
      if (typeof value !== 'string' || value.length === 0) return ''
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return ''
      try {
        return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
      } catch {
        return ''
      }
    }

    async function readJsonResponse(response) {
      let data
      try {
        data = await response.json()
      } catch {
        throw new Error('HTTP ' + response.status)
      }
      if (!response.ok || data === null || typeof data !== 'object' || data.ok !== true) {
        const message = data && typeof data.message === 'string' ? data.message : 'HTTP ' + response.status
        throw new Error(message)
      }
      return data
    }

    async function loadState() {
      const response = await fetch(API_STATE, { credentials: 'same-origin', headers: { accept: 'application/json' } })
      const data = await readJsonResponse(response)
      return data.state
    }

    async function action(payload) {
      const response = await fetch(API_ACTION, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(payload),
      })
      return await readJsonResponse(response)
    }

    function Badge({ t, children, brand }) {
      return h('span', { className: 'ww-badge' + (brand ? ' ww-badge--brand' : '') }, children)
    }

    function StageBadge({ t, stage }) {
      return h(Badge, { t: t, brand: true }, t('stage.' + stage))
    }

    function RuleMeta({ t, rule }) {
      return h('div', { className: 'ww-rule-meta' },
        h(Badge, { t: t }, t('rule.category.' + rule.category)),
        h('span', null, t('rule.scope.' + rule.scope)),
        rule.createdAt ? h('span', null, t('rules.created') + ' ' + formatDate(rule.createdAt)) : null,
      )
    }

    function RuleList({ t, rules, projectsById, showProject, onRevoke }) {
      if (!rules || rules.length === 0) return h('p', { className: 'ww-section-hint' }, t('rules.group.none'))
      return h('ul', { className: 'ww-rule-list' }, rules.map((rule) =>
        h('li', { key: rule.id, className: 'ww-rule' },
          h('div', { className: 'ww-rule-head' },
            h('p', { className: 'ww-rule-text' }, rule.text),
            onRevoke ? h('div', { className: 'ww-rule-actions' },
              h('button', { type: 'button', className: 'ww-button ww-button--quiet ww-button--danger', onClick: () => onRevoke(rule), 'aria-label': t('rules.revoke') + ': ' + rule.text }, t('rules.revoke')),
            ) : null,
          ),
          h(RuleMeta, { t: t, rule: rule }),
          showProject && rule.projectId ? h('div', { className: 'ww-rule-meta ww-rule-project' }, projectsById[rule.projectId]?.title || rule.projectId) : null,
        ),
      ))
    }

    function HistoryList({ t, history }) {
      if (!history || history.length === 0) return h('p', { className: 'ww-section-hint' }, t('empty.history'))
      return h('ul', { className: 'ww-history' }, history.map((entry) =>
        h('li', { key: entry.id, className: 'ww-history-row' },
          h('span', { className: 'ww-history-dot', 'aria-hidden': 'true' }),
          h('div', null,
            h('div', { className: 'ww-history-kind' },
              t('history.' + entry.kind) === 'history.' + entry.kind ? t('history.other') : t('history.' + entry.kind),
              entry.at ? ' · ' + formatDate(entry.at) : '',
            ),
            entry.summary ? h('div', { className: 'ww-history-summary' }, entry.summary) : null,
          ),
        ),
      ))
    }

    function promptFor(kind, project) {
      const id = project.id
      const title = project.title
      const preface = '请加载 writing-workbench skill，打开写作工作台项目「' + title + '」（id: ' + id + '）。先调用 writing_workbench 的 state，传入 projectId: "' + id + '"，再读取最新项目文件和生效规则。只按返回的当前项目状态工作。'
      if (kind === 'review') {
        return preface + ' 做一轮审稿：先不改正文，写一份 reviews/ 报告，按 skill 在审稿后提出至多 3 条规则候选并等我确认。'
      }
      if (kind === 'revise') {
        return preface + ' 做一次修订：先读当前正文，如有最新审稿报告也读取它。以我这次给出的具体修订要求为准；如果我没有给出具体修改点且有最新审稿报告，就先把报告中的发现列出来让我选择，不要先改正文。只改我指定的部分，并按 skill 的 revise 阶段更新阶段与下一步。'
      }
      if (kind === 'wechat') {
        return preface + ' 从最新 article.md 生成微信公众号发布包到 publish/wechat/，保留事实与限定条件，给出 md.doocs.org 的排版交接步骤，不自动发布。'
      }
      return preface + ' 根据当前阶段和最新文件说明下一步，然后继续；遇到需要我确认的地方就停下来。'
    }

    function partitionProjects(projects) {
      const active = []
      const archived = []
      for (const project of projects || []) {
        if (!project) continue
        if (project.archivedAt) archived.push(project)
        else active.push(project)
      }
      return { active: active, archived: archived }
    }

    function isDirectoryPickerUnavailable(issue) {
      const code = issue && typeof issue.code === 'string' ? issue.code : ''
      const message = issue && issue.message ? String(issue.message) : ''
      return code === 'directory-picker/unavailable' || /directory-picker\/unavailable|needs the (?:browse|pick|native) capability/i.test(message)
    }

    function WorkbenchPage(props) {
      const t = props.t
      const [snapshot, setSnapshot] = React.useState(null)
      const [error, setError] = React.useState('')
      const [tab, setTab] = React.useState('projects')
      const [selectedId, setSelectedId] = React.useState(null)
      const [creating, setCreating] = React.useState(false)
      const [newTitle, setNewTitle] = React.useState('')
      const [newDescription, setNewDescription] = React.useState('')
      const [showArchived, setShowArchived] = React.useState(false)
      const [rootDialog, setRootDialog] = React.useState(false)
      const [rootInput, setRootInput] = React.useState('')
      const [rootError, setRootError] = React.useState('')
      const [rootNotice, setRootNotice] = React.useState('')
      const [rootBrowser, setRootBrowser] = React.useState(null)
      const [browserLoading, setBrowserLoading] = React.useState(false)
      const [browserError, setBrowserError] = React.useState('')
      const [busy, setBusy] = React.useState('')

      const reload = React.useCallback(function () {
        setError('')
        loadState().then(function (next) { setSnapshot(next) }).catch(function (issue) {
          setError((issue && issue.message) || t('error.load'))
        })
      }, [t])

      React.useEffect(function () { reload() }, [reload])
      React.useEffect(function () {
        if (!rootNotice) return undefined
        const timer = setTimeout(function () { setRootNotice('') }, 3000)
        return function () { clearTimeout(timer) }
      }, [rootNotice])

      function report(issue) {
        setError((issue && issue.message) || t('error.action'))
      }

      async function runAction(payload, label) {
        setBusy(label)
        setError('')
        try {
          const data = await action(payload)
          if (data.state) setSnapshot(data.state)
          return data
        } catch (issue) {
          report(issue)
          return null
        } finally {
          setBusy('')
        }
      }

      function startSession(kind, project) {
        const prompt = promptFor(kind, project)
        try {
          if (!props.onStartSession || props.onStartSession(prompt) === false) setError(t('error.noSession'))
        } catch (issue) {
          setError((issue && issue.message) || t('error.noSession'))
        }
      }

      async function approveReview(project) {
        await runAction({ action: 'approve-review', projectId: project.id }, 'approve:' + project.id)
      }

      async function archiveProject(project) {
        await runAction({ action: 'archive-project', projectId: project.id }, 'archive:' + project.id)
      }

      async function restoreProject(project) {
        await runAction({ action: 'unarchive-project', projectId: project.id }, 'restore:' + project.id)
      }

      async function deleteProject(project) {
        if (!window.confirm(t('project.deleteConfirm').replace('{title}', project.title))) return
        const data = await runAction({ action: 'delete-project', projectId: project.id }, 'delete:' + project.id)
        if (data) setSelectedId(null)
      }

      function openSettingsTab() {
        setRootNotice('')
        setRootDialog(false)
        setRootError('')
        setRootBrowser(null)
        setBrowserError('')
        setTab('settings')
        setError('')
      }

      function openRootDialog() {
        setRootInput(snapshot && snapshot.root ? snapshot.root : '')
        setRootError('')
        setRootNotice('')
        setRootBrowser(null)
        setBrowserError('')
        setRootDialog(true)
      }

      function closeRootDialog() {
        if (busy === 'root') return
        setRootDialog(false)
        setRootError('')
        setRootBrowser(null)
        setBrowserError('')
        setRootInput(snapshot && snapshot.root ? snapshot.root : '')
      }

      function closeDirectoryBrowser() {
        setRootBrowser(null)
        setBrowserError('')
        setBrowserLoading(false)
      }

      async function navigateBrowser(path) {
        if (browserLoading) return
        setBrowserLoading(true)
        setBrowserError('')
        try {
          setRootBrowser(await props.listDirectory(path))
        } catch {
          setBrowserError(t('root.browse.loadError'))
        } finally {
          setBrowserLoading(false)
        }
      }

      function useBrowserFolder() {
        if (!rootBrowser) return
        setRootInput(rootBrowser.path)
        setRootError('')
        closeDirectoryBrowser()
      }

      async function browseRootFolder() {
        if (browserLoading || busy === 'root') return
        setRootError('')
        setBrowserError('')
        setBrowserLoading(true)
        try {
          if (typeof props.listDirectory === 'function') {
            let listing = null
            try {
              listing = await props.listDirectory(rootInput.trim() || undefined)
            } catch (issue) {
              if (isDirectoryPickerUnavailable(issue)) {
                listing = null
              } else if (rootInput.trim()) {
                listing = await props.listDirectory(undefined)
              } else {
                throw issue
              }
            }
            if (listing) {
              setRootBrowser(listing)
              return
            }
          }
          if (typeof props.pickDirectory !== 'function') throw new Error(t('error.action'))
          const picked = await props.pickDirectory()
          if (picked) {
            setRootInput(picked)
            setRootError('')
          }
        } catch {
          setRootError(t('root.browse.unavailable'))
        } finally {
          setBrowserLoading(false)
        }
      }

      async function reloadAfterRootChange(expectedRoot) {
        let lastIssue = null
        for (let attempt = 0; attempt < 24; attempt += 1) {
          await new Promise(function (resolve) { setTimeout(resolve, attempt === 0 ? 150 : 250) })
          try {
            const next = await loadState()
            if (next && next.root === expectedRoot) {
              setSnapshot(next)
              return true
            }
          } catch (issue) {
            lastIssue = issue
          }
        }
        setError((lastIssue && lastIssue.message) || t('error.load'))
        return false
      }

      async function saveRoot(event) {
        if (event && event.preventDefault) event.preventDefault()
        if (busy !== '') return
        setBusy('root')
        setError('')
        try {
          const response = await fetch(API_SETTINGS, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ root: rootInput.trim() }),
          })
          const data = await readJsonResponse(response)
          setRootDialog(false)
          setRootError('')
          setRootNotice('')
          setSelectedId(null)
          const loaded = await reloadAfterRootChange(data.root)
          if (loaded) {
            setRootInput(data.root)
            setRootNotice(t('settings.folder.saved'))
          }
        } catch (issue) {
          setRootError((issue && issue.message) || t('error.action'))
        } finally {
          setBusy('')
        }
      }

      if (error && snapshot === null) {
        return h('div', { className: 'ww-root' }, h('div', { className: 'ww-page' },
          h('h1', { className: 'ww-title' }, t('title')),
          h('div', { className: 'ww-alert', role: 'alert' }, t('error.load') + ': ' + error),
          h('button', { type: 'button', className: 'ww-button ww-button--primary', onClick: reload }, t('retry')),
        ))
      }
      if (snapshot === null) {
        return h('div', { className: 'ww-root' }, h('div', { className: 'ww-page' },
          h('div', { className: 'ww-loading' }, t('loading')),
        ))
      }

      const projectsById = {}
      for (const project of snapshot.projects || []) projectsById[project.id] = project
      const selected = selectedId ? projectsById[selectedId] : null
      const candidates = snapshot.candidates || []
      const history = (snapshot.history || []).filter(function (entry) {
        return entry.kind !== 'project-created' && entry.kind !== 'stage-changed'
      }).slice(-12).reverse()
      const workbenchRules = (snapshot.rules || []).filter(function (rule) { return rule.scope === 'workbench' })
      const projectRules = (snapshot.rules || []).filter(function (rule) { return rule.scope === 'project' })

      async function revokeRule(rule) {
        if (!window.confirm(t('rules.revokeConfirm'))) return
        await runAction({ action: 'revoke-rule', ruleId: rule.id }, rule.id)
      }

      async function confirmCandidate(candidate) {
        await runAction({ action: 'confirm-rule', candidateId: candidate.id }, candidate.id)
      }

      async function rejectCandidate(candidate) {
        await runAction({ action: 'reject-rule', candidateId: candidate.id }, candidate.id)
      }

      async function submitProject(event) {
        if (event && event.preventDefault) event.preventDefault()
        if (newTitle.trim().length === 0) return
        const data = await runAction({ action: 'create-project', title: newTitle, description: newDescription }, 'create-project')
        if (data) {
          setNewTitle('')
          setNewDescription('')
          setCreating(false)
          setSelectedId(data.project && data.project.id ? data.project.id : null)
          setTab('projects')
        }
      }

      function renderTabs() {
        return h('div', { className: 'ww-tabs', role: 'tablist', 'aria-label': t('title') },
          h('button', { type: 'button', role: 'tab', className: 'ww-tab', 'aria-selected': tab === 'projects', onClick: function () { setTab('projects') } }, t('tab.projects')),
          h('button', { type: 'button', role: 'tab', className: 'ww-tab', 'aria-selected': tab === 'rules', onClick: function () { setTab('rules') } }, t('tab.rules')),
          h('button', { type: 'button', role: 'tab', className: 'ww-tab', 'aria-selected': tab === 'evolution', onClick: function () { setTab('evolution') } }, t('tab.evolution'),
            candidates.length > 0 ? h('span', { className: 'ww-count' }, String(candidates.length)) : null,
          ),
          h('button', { type: 'button', role: 'tab', className: 'ww-tab', 'aria-selected': tab === 'settings', onClick: openSettingsTab }, t('tab.settings')),
        )
      }

      function renderProjectCard(project) {
        return h('button', { key: project.id, type: 'button', className: 'ww-project' + (project.archivedAt ? ' ww-project--archived' : ''), onClick: function () { setSelectedId(project.id); setError('') } },
          h('div', { className: 'ww-project-top' },
            h('h3', { className: 'ww-project-title' }, project.title),
            h('div', { className: 'ww-project-badges' },
              project.archivedAt ? h(Badge, { t: t }, t('project.archivedBadge')) : null,
              h(StageBadge, { t: t, stage: project.stage }),
            ),
          ),
          project.description ? h('p', { className: 'ww-project-description' }, project.description) : null,
          h('div', { className: 'ww-project-meta' },
            t('project.next') + ': ' + (project.nextAction || '—'),
            h('span', { className: 'ww-project-date' }, t('project.updated') + ' ' + formatDate(project.updatedAt)),
          ),
        )
      }

      function renderHome() {
        const groups = partitionProjects(snapshot.projects)
        return h('div', null,
          h('div', { className: 'ww-toolbar' },
            h('h2', { className: 'ww-section-title' }, t('tab.projects')),
            h('button', { type: 'button', className: 'ww-button ww-button--primary', onClick: function () { setCreating(!creating) } }, t('action.create')),
          ),
          creating ? h('form', { className: 'ww-create', onSubmit: submitProject },
            h('div', { className: 'ww-form-row' },
              h('label', { className: 'ww-label', htmlFor: 'ww-new-title' }, t('form.title')),
              h('input', { id: 'ww-new-title', className: 'ww-input', value: newTitle, onChange: function (event) { setNewTitle(event.target.value) }, placeholder: t('form.titlePlaceholder'), autoFocus: true, maxLength: 120 }),
            ),
            h('div', { className: 'ww-form-row' },
              h('label', { className: 'ww-label', htmlFor: 'ww-new-description' }, t('form.description')),
              h('textarea', { id: 'ww-new-description', className: 'ww-textarea', value: newDescription, onChange: function (event) { setNewDescription(event.target.value) }, placeholder: t('form.descriptionPlaceholder'), maxLength: 2000 }),
            ),
            h('div', { className: 'ww-form-actions' },
              h('button', { type: 'submit', className: 'ww-button ww-button--primary', disabled: busy !== '' || newTitle.trim().length === 0 }, t('form.create')),
              h('button', { type: 'button', className: 'ww-button', onClick: function () { setCreating(false); setNewTitle(''); setNewDescription('') } }, t('form.cancel')),
            ),
          ) : null,
          (snapshot.projects || []).length === 0
            ? h('div', { className: 'ww-empty' },
              h('p', { className: 'ww-empty-title' }, t('empty.projects.title')),
              h('p', { className: 'ww-empty-text' }, t('empty.projects.body')),
            )
            : (groups.active.length === 0
              ? h('p', { className: 'ww-section-hint' }, t('projects.noActive'))
              : h('div', { className: 'ww-project-grid' }, groups.active.map(renderProjectCard))),
          groups.archived.length > 0 ? h('div', { className: 'ww-archived-section' },
            h('div', { className: 'ww-toolbar' },
              h('h2', { className: 'ww-section-title' }, t('projects.archived')),
              h('button', { type: 'button', className: 'ww-button ww-button--quiet', onClick: function () { setShowArchived(!showArchived) } }, (showArchived ? t('action.hideArchived') : t('action.showArchived')) + ' (' + groups.archived.length + ')'),
            ),
            showArchived ? h('div', { className: 'ww-project-grid' }, groups.archived.map(renderProjectCard)) : null,
          ) : null,
        )
      }

      function renderReviewLoop(project, artifacts) {
        const review = project.review || { status: 'unavailable', rounds: 0, latestReport: null }
        const status = review.status || 'unavailable'
        const rounds = Number.isInteger(review.rounds) ? review.rounds : 0
        const hasArticle = Boolean(artifacts.article)
        const canApprove = status === 'awaiting-confirmation'
        const reviewPrimary = status === 'unreviewed' || status === 'needs-re-review'
        return h('div', { className: 'ww-loop' },
          h('div', { className: 'ww-loop-head' },
            h('div', { className: 'ww-loop-title-wrap' },
              h('h4', { className: 'ww-loop-title' }, t('loop.title')),
              h('span', { className: 'ww-loop-hint' }, t('loop.hint')),
            ),
            h('div', { className: 'ww-loop-badges' },
              rounds > 0 ? h('span', { className: 'ww-loop-round' }, t('loop.round').replace('{n}', String(rounds))) : null,
              h('span', { className: 'ww-loop-status ww-loop-status--' + status }, t('loop.status.' + status)),
            ),
          ),
          h('div', { className: 'ww-loop-flow' },
            h('span', { className: 'ww-loop-step' }, t('loop.step.review')),
            h('span', { className: 'ww-loop-arrow', 'aria-hidden': 'true' }, '⇄'),
            h('span', { className: 'ww-loop-step' }, t('loop.step.revise')),
            h('span', { className: 'ww-loop-arrow', 'aria-hidden': 'true' }, '→'),
            h('span', { className: 'ww-loop-step ww-loop-step--final' }, t('loop.step.approve')),
          ),
          h('div', { className: 'ww-loop-report' }, review.latestReport ? t('loop.latest') + ': ' + review.latestReport : t('loop.none')),
          h('div', { className: 'ww-loop-actions' },
            h('button', { type: 'button', className: 'ww-button' + (reviewPrimary ? ' ww-button--primary' : ''), disabled: !hasArticle, onClick: function () { startSession('review', project) } }, rounds > 0 ? t('loop.action.reviewAgain') : t('loop.action.review')),
            h('button', { type: 'button', className: 'ww-button', disabled: !hasArticle, onClick: function () { startSession('revise', project) } }, t('loop.action.revise')),
            h('button', { type: 'button', className: 'ww-button' + (canApprove ? ' ww-button--primary' : ''), disabled: !canApprove || busy === 'approve:' + project.id, onClick: function () { approveReview(project) } }, t('loop.action.approve')),
          ),
        )
      }

      function renderProject(project) {
        const artifacts = project.artifacts || {}
        const sharedRules = workbenchRules
        const ownRules = projectRules.filter(function (rule) { return rule.projectId === project.id })
        const archived = Boolean(project.archivedAt)
        return h('div', null,
          h('button', { type: 'button', className: 'ww-linkbutton ww-back', onClick: function () { setSelectedId(null) } }, '← ' + t('project.back')),
          h('div', { className: 'ww-detail-head' },
            h('div', null,
              h('h2', { className: 'ww-detail-title' }, project.title),
              project.description ? h('p', { className: 'ww-detail-next' }, project.description) : null,
              h('p', { className: 'ww-detail-next' }, t('project.next') + ': ' + (project.nextAction || '—')),
            ),
            h('div', { className: 'ww-project-badges' },
              archived ? h(Badge, { t: t }, t('project.archivedBadge')) : null,
              h(StageBadge, { t: t, stage: project.stage }),
            ),
          ),
          archived ? h('div', { className: 'ww-archived-note', role: 'status' },
            t('project.archivedBanner') + (formatDate(project.archivedAt) ? ' ' + t('project.archivedOn') + ' ' + formatDate(project.archivedAt) : ''),
          ) : null,
          h('div', { className: 'ww-actions' },
            archived
              ? [
                  h('button', { key: 'restore', type: 'button', className: 'ww-button ww-button--primary', disabled: busy === 'restore:' + project.id, onClick: function () { restoreProject(project) } }, t('project.actions.restore')),
                  h('button', { key: 'delete', type: 'button', className: 'ww-button ww-button--danger', disabled: busy === 'delete:' + project.id, onClick: function () { deleteProject(project) } }, t('project.actions.delete')),
                ]
              : [
                  h('button', { key: 'continue', type: 'button', className: 'ww-button ww-button--primary', onClick: function () { startSession('continue', project) } }, t('project.actions.continue')),
                  h('button', { key: 'wechat', type: 'button', className: 'ww-button', onClick: function () { startSession('wechat', project) } }, t('project.actions.wechat')),
                  h('button', { key: 'archive', type: 'button', className: 'ww-button ww-button--quiet', disabled: busy === 'archive:' + project.id, onClick: function () { archiveProject(project) } }, t('project.actions.archive')),
                ],
          ),
          h('div', { className: 'ww-detail-grid' },
            h('div', null,
              h('section', { className: 'ww-card' },
                h('h3', { className: 'ww-section-title' }, t('project.files')),
                h('p', { className: 'ww-section-hint' }, t('project.files.note')),
                h('ul', { className: 'ww-file-list' }, (function () {
                  const rows = []
                  ARTIFACTS.forEach(function (item) {
                    const key = item[0]
                    const fileName = item[1]
                    const present = Boolean(artifacts[key])
                    rows.push(h('li', { key: key, className: 'ww-file-row' },
                      h('span', { className: 'ww-file-mark' + (present ? ' ww-file-mark--present' : ''), 'aria-hidden': 'true' }, present ? '✓' : '·'),
                      h('span', { className: 'ww-file-name' }, t('artifact.' + key), ' ', h('span', { className: 'ww-file-path' }, fileName)),
                      h('span', { className: 'ww-file-status' }, present ? t('artifact.present') : t('artifact.missing')),
                    ))
                    if (key === 'reviews' && !archived && (artifacts.article || artifacts.reviews)) {
                      rows.push(h('li', { key: 'review-loop', className: 'ww-loop-item' }, renderReviewLoop(project, artifacts)))
                    }
                  })
                  return rows
                })()),
                h('p', { className: 'ww-section-hint', style: { marginTop: '14px' } }, t('project.path') + ': ' + (snapshot.root || '') + '/projects/' + project.id + '/'),
              ),
            ),
            h('div', null,
              h('section', { className: 'ww-card' },
                h('h3', { className: 'ww-section-title' }, t('project.exceptions')),
                ownRules.length === 0
                  ? h('p', { className: 'ww-section-hint' }, t('project.exceptions.none'))
                  : h(RuleList, { t: t, rules: ownRules, projectsById: projectsById, showProject: false }),
              ),
              h('section', { className: 'ww-card' },
                h('h3', { className: 'ww-section-title' }, t('project.currentRules')),
                sharedRules.length === 0
                  ? h('p', { className: 'ww-section-hint' }, t('project.noSharedRules'))
                  : h(RuleList, { t: t, rules: sharedRules, projectsById: projectsById, showProject: false }),
              ),
            ),
          ),
        )
      }

      function renderRules() {
        return h('div', null,
          h('div', { className: 'ww-toolbar' }, h('h2', { className: 'ww-section-title' }, t('rules.workbench'))),
          workbenchRules.length === 0
            ? h('div', { className: 'ww-empty' }, h('p', { className: 'ww-empty-text' }, t('empty.rules')))
            : h('section', { className: 'ww-card' }, h(RuleList, { t: t, rules: workbenchRules, projectsById: projectsById, showProject: false, onRevoke: revokeRule })),
          h('div', { className: 'ww-toolbar', style: { marginTop: '26px' } }, h('h2', { className: 'ww-section-title' }, t('rules.exceptions'))),
          projectRules.length === 0
            ? h('p', { className: 'ww-section-hint' }, t('rules.group.none'))
            : h('section', { className: 'ww-card' }, h(RuleList, { t: t, rules: projectRules, projectsById: projectsById, showProject: true, onRevoke: revokeRule })),
        )
      }

      function renderEvolution() {
        return h('div', null,
          h('div', { className: 'ww-toolbar' },
            h('h2', { className: 'ww-section-title' }, t('evolution.pending')),
            h('span', { className: 'ww-section-hint', style: { margin: 0 } }, t('candidate.scopeHint')),
          ),
          candidates.length === 0
            ? h('div', { className: 'ww-empty' }, h('p', { className: 'ww-empty-text' }, t('empty.candidates')))
            : h('div', null, candidates.map(function (candidate) {
              const projectName = candidate.projectId ? (projectsById[candidate.projectId]?.title || candidate.projectId) : ''
              return h('article', { key: candidate.id, className: 'ww-candidate' },
                h('div', { className: 'ww-candidate-top' },
                  h('p', { className: 'ww-candidate-text' }, candidate.text),
                  h(Badge, { t: t, brand: true }, t('candidate.pending')),
                ),
                h('div', { className: 'ww-rule-meta' },
                  h(Badge, { t: t }, t('rule.category.' + candidate.category)),
                  h('span', null, t('rule.scope.' + candidate.scope) + (candidate.scope === 'project' ? (projectName ? ' · ' + projectName : '') : '')),
                  candidate.createdAt ? h('span', null, t('candidate.created') + ' ' + formatDate(candidate.createdAt)) : null,
                ),
                candidate.rationale ? h('p', { className: 'ww-candidate-meta' }, h('b', null, t('candidate.rationale')), candidate.rationale) : null,
                candidate.evidence ? h('p', { className: 'ww-candidate-meta' }, h('b', null, t('candidate.evidence')), candidate.evidence) : null,
                h('div', { className: 'ww-candidate-actions' },
                  h('button', { type: 'button', className: 'ww-button ww-button--primary', disabled: busy === candidate.id, onClick: function () { confirmCandidate(candidate) } }, t('candidate.confirm')),
                  h('button', { type: 'button', className: 'ww-button', disabled: busy === candidate.id, onClick: function () { rejectCandidate(candidate) } }, t('candidate.reject')),
                ),
              )
            })),
          h('div', { className: 'ww-toolbar', style: { marginTop: '27px' } }, h('h2', { className: 'ww-section-title' }, t('evolution.history'))),
          h('section', { className: 'ww-card' }, h(HistoryList, { t: t, history: history })),
        )
      }

      function renderRootDialog() {
        return h('div', { className: 'ww-modal-backdrop', onMouseDown: function (event) { if (event.target === event.currentTarget) closeRootDialog() } },
          h('div', { className: 'ww-modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ww-root-dialog-title', onKeyDown: function (event) { if (event.key === 'Escape') closeRootDialog() } },
            h('div', { className: 'ww-modal-head' },
              h('h2', { id: 'ww-root-dialog-title', className: 'ww-modal-title' }, t('root.dialog.title')),
              h('button', { type: 'button', className: 'ww-modal-close', 'aria-label': t('root.close'), onClick: closeRootDialog }, '×'),
            ),
            h('p', { className: 'ww-modal-desc' }, t('root.dialog.description')),
            h('form', { className: 'ww-modal-form', onSubmit: saveRoot },
              h('label', { className: 'ww-modal-label', htmlFor: 'ww-root-input' }, t('root.path')),
              h('div', { className: 'ww-path-input-row' },
                h('input', { id: 'ww-root-input', className: 'ww-input', value: rootInput, onChange: function (event) { setRootInput(event.target.value); setRootError('') }, placeholder: t('root.placeholder'), autoFocus: true, maxLength: 1000 }),
                h('button', { type: 'button', className: 'ww-button', disabled: busy === 'root' || browserLoading, onClick: browseRootFolder }, t('root.browse')),
              ),
              h('p', { className: 'ww-section-hint' }, t('root.hint')),
              rootError ? h('div', { className: 'ww-alert ww-modal-alert', role: 'alert' }, rootError) : null,
              h('div', { className: 'ww-modal-actions' },
                h('button', { type: 'button', className: 'ww-button', disabled: busy === 'root', onClick: function () { setRootInput(snapshot.defaultRoot || ''); setRootError('') } }, t('root.useDefault')),
                h('span', { className: 'ww-modal-spacer' }),
                h('button', { type: 'button', className: 'ww-button', disabled: busy === 'root', onClick: closeRootDialog }, t('form.cancel')),
                h('button', { type: 'submit', className: 'ww-button ww-button--primary', disabled: busy === 'root' }, busy === 'root' ? t('root.saving') : t('root.save')),
              ),
            ),
          ),
        )
      }

      function renderDirectoryBrowser() {
        const listing = rootBrowser
        const crumbs = []
        if (listing) {
          crumbs.push(h('button', { key: 'home', type: 'button', className: 'ww-dir-crumb', disabled: browserLoading || listing.home === listing.path, onClick: function () { navigateBrowser(listing.home) } }, t('root.browse.home')))
          listing.crumbs.forEach(function (crumb, index) {
            crumbs.push(h('span', { key: 'sep-' + index, className: 'ww-dir-sep', 'aria-hidden': 'true' }, '›'))
            crumbs.push(h('button', { key: 'crumb-' + index, type: 'button', className: 'ww-dir-crumb', disabled: browserLoading || crumb.path === listing.path, title: crumb.path, onClick: function () { navigateBrowser(crumb.path) } }, crumb.name))
          })
        }
        return h('div', { className: 'ww-modal-backdrop ww-modal-backdrop--top', onMouseDown: function (event) { if (event.target === event.currentTarget) closeDirectoryBrowser() } },
          h('div', { className: 'ww-modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ww-browser-title', onKeyDown: function (event) { if (event.key === 'Escape') closeDirectoryBrowser() } },
            h('div', { className: 'ww-modal-head' },
              h('h2', { id: 'ww-browser-title', className: 'ww-modal-title' }, t('root.browse.title')),
              h('button', { type: 'button', className: 'ww-modal-close', 'aria-label': t('root.close'), onClick: closeDirectoryBrowser }, '×'),
            ),
            h('p', { className: 'ww-modal-desc' }, t('root.browse.description')),
            browserError ? h('div', { className: 'ww-alert ww-modal-alert', role: 'alert' }, browserError) : null,
            !listing
              ? (browserLoading ? h('div', { className: 'ww-dir-loading' }, t('root.browse.loading')) : null)
              : h('div', { className: 'ww-dir-browser' },
                h('div', { className: 'ww-dir-crumbs' }, crumbs),
                h('div', { className: 'ww-dir-current', title: listing.path }, listing.path),
                listing.entries.length === 0
                  ? h('div', { className: 'ww-dir-empty' }, t('root.browse.empty'))
                  : h('div', { className: 'ww-dir-list' }, listing.entries.map(function (entry) {
                    return h('button', { key: entry.path, type: 'button', className: 'ww-dir-row', disabled: browserLoading, onClick: function () { navigateBrowser(entry.path) } },
                      h('span', { className: 'ww-dir-row-name' }, entry.name),
                      h('span', { className: 'ww-dir-row-arrow', 'aria-hidden': 'true' }, '›'),
                    )
                  })),
                listing.truncated ? h('p', { className: 'ww-section-hint' }, t('root.browse.truncated')) : null,
              ),
            h('div', { className: 'ww-modal-actions' },
              h('button', { type: 'button', className: 'ww-button', onClick: closeDirectoryBrowser }, t('form.cancel')),
              h('span', { className: 'ww-modal-spacer' }),
              h('button', { type: 'button', className: 'ww-button ww-button--primary', disabled: !listing || browserLoading, onClick: useBrowserFolder, autoFocus: true }, t('root.browse.select')),
            ),
          ),
        )
      }

      function renderSettings() {
        const defaultText = snapshot.defaultRoot ? t('settings.folder.default').replace('{path}', snapshot.defaultRoot) : ''
        return h('div', { className: 'ww-settings' },
          h('h2', { className: 'ww-settings-heading' }, t('settings.section.workspace')),
          h('div', { className: 'ww-setting' },
            h('div', { className: 'ww-setting-copy' },
              h('h3', { className: 'ww-setting-title' }, t('settings.folder.title')),
              h('p', { className: 'ww-setting-desc' }, t('settings.folder.description')),
            ),
            h('div', { className: 'ww-setting-control' },
              h('div', { className: 'ww-path-pill', title: snapshot.root || '' }, snapshot.root || '—'),
              h('button', { type: 'button', className: 'ww-button', onClick: openRootDialog }, t('settings.folder.change')),
              snapshot.defaultRoot && snapshot.defaultRoot !== snapshot.root ? h('p', { className: 'ww-setting-default' }, defaultText) : null,
              rootNotice ? h('div', { className: 'ww-settings-toast', role: 'status' }, '✓ ' + rootNotice) : null,
            ),
          ),
          rootDialog ? renderRootDialog() : null,
          rootBrowser || browserError ? renderDirectoryBrowser() : null,
        )
      }

      let content
      if (tab === 'rules') content = renderRules()
      else if (tab === 'evolution') content = renderEvolution()
      else if (tab === 'settings') content = renderSettings()
      else if (selected) content = renderProject(selected)
      else content = renderHome()

      return h('div', { className: 'ww-root' },
        h('div', { className: 'ww-page' },
          h('header', { className: 'ww-header' },
            h('div', null,
              h('div', { className: 'ww-eyebrow' }, t('eyebrow')),
              h('h1', { className: 'ww-title' }, t('title')),
              h('p', { className: 'ww-subtitle' }, t('subtitle')),
            ),
          ),
          renderTabs(),
          error ? h('div', { className: 'ww-alert', role: 'alert' }, error) : null,
          content,
        ),
      )
    }

    function WorkbenchIcon() {
      return h('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('path', { d: 'M5 4.5h9l5 5V20H5z' }),
        h('path', { d: 'M14 4.5v5h5' }),
        h('path', { d: 'M8 12h7M8 15h5' }),
        h('path', { d: 'M17.5 14.5l2 2-5.3 5.3-2.7.7.7-2.7z' }),
      )
    }

    function ensureStyles() {
      const existing = document.getElementById(STYLE_ID)
      if (existing) return existing
      const element = document.createElement('style')
      element.id = STYLE_ID
      element.textContent = CSS
      document.head.appendChild(element)
      return element
    }

    function apply(ctx) {
      ctx.effect(function () {
        const element = ensureStyles()
        return function () { element.remove() }
      }, 'writing-workbench: styles')
      ctx.effect(function () { return ctx.locale.register(NS, 'zh', ZH) }, 'writing-workbench: zh')
      ctx.effect(function () { return ctx.locale.register(NS, 'en', EN) }, 'writing-workbench: en')
      const t = ctx.locale.bind(NS)

      ctx.effect(function () {
        return ctx.slots.inject('main', function () {
          return ctx.slots.register({
            name: 'main',
            key: PANEL_ID,
            locale: NS,
            inject: function () {
              return {
                onStartSession: function (prompt) {
                  const workspace = ctx.get('uiWorkspace')
                  if (!workspace || typeof workspace.startSession !== 'function') return false
                  workspace.startSession(undefined, { prompt: prompt })
                  return true
                },
                pickDirectory: function () {
                  const workspace = ctx.get('uiWorkspace')
                  if (!workspace || typeof workspace.pickDirectory !== 'function') return Promise.resolve(null)
                  return workspace.pickDirectory()
                },
                listDirectory: function (path) {
                  const workspace = ctx.get('uiWorkspace')
                  if (!workspace || typeof workspace.listDirectory !== 'function') return Promise.reject(new Error('directory list is unavailable'))
                  return workspace.listDirectory(path)
                },
              }
            },
          }, WorkbenchPage)
        })
      }, 'writing-workbench: main panel')

      ctx.effect(function () {
        return ctx.slots.inject('sidebar.panellist', function () {
          return ctx.slots.register({
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: 40,
            locale: NS,
            label: function () { return t('panel') },
          }, WorkbenchIcon)
        })
      }, 'writing-workbench: sidebar entry')
    }

    exports.apply = apply
    exports.inject = ['slots', 'locale']
    exports.__internals = {
      NS: NS,
      PANEL_ID: PANEL_ID,
      STAGES: STAGES,
      CATEGORIES: CATEGORIES,
      ARTIFACTS: ARTIFACTS,
      promptFor: promptFor,
      partitionProjects: partitionProjects,
      isDirectoryPickerUnavailable: isDirectoryPickerUnavailable,
      formatDate: formatDate,
      readJsonResponse: readJsonResponse,
    }

    return module.exports
  },
})
