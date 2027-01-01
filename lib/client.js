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
    const API_DOCUMENT = '/writing-workbench/api/document'
    const API_ASSET = '/writing-workbench/api/asset'
    const API_WECHAT = '/writing-workbench/api/wechat'
    const API_X_ARTICLES = '/writing-workbench/api/x-articles'
    const API_X_AUTH = '/writing-workbench/api/x-auth'
    const API_X_DRAFT = '/writing-workbench/api/x-draft'

    const STAGES = ['brief', 'research', 'outline', 'draft', 'review', 'revise', 'wechat', 'x-articles', 'done']
    const CATEGORIES = ['writing', 'review', 'workflow', 'template']
    const SOURCE_KINDS = ['article', 'official', 'paper', 'book', 'data', 'interview', 'other']
    const MATERIAL_FORMS = ['fact', 'quote', 'data', 'example', 'counterexample', 'definition', 'question', 'idea', 'experience']
    const MATERIAL_STATUSES = ['inbox', 'processed', 'used', 'archived']
    const MATERIAL_CONFIDENCES = ['verified', 'supported', 'single-source', 'unverified', 'disputed']
    const LINK_KINDS = ['supports', 'contradicts', 'qualifies', 'example-of', 'defines', 'causes', 'part-of', 'related', 'responds-to']
    const STYLE_DIMENSIONS = ['structure', 'paragraph', 'sentence', 'tone', 'evidence', 'rhythm', 'other']
    const VOICE_REGISTERS = ['conversational', 'reflective', 'explaining', 'argumentative', 'narrative', 'other']
    const REVIEW_COMMENT_TARGETS = ['selection', 'article']
    const REVIEW_COMMENT_STATUSES = ['open', 'resolved']
    const LINK_COLORS = {
      supports: '#2e8b68',
      contradicts: '#c94c4c',
      qualifies: '#b57a1c',
      'example-of': '#4b63d8',
      defines: '#7a58c9',
      causes: '#1186a3',
      'part-of': '#64748b',
      related: '#8a95a5',
      'responds-to': '#b45b9e',
    }
    const EMPTY_LIBRARY = { sources: [], materials: [], links: [], styleCards: [], voiceSamples: [] }
    const MAX_MAP_NODES = 80
    const ARTIFACTS = [
      ['brief', 'BRIEF.md'],
      ['sources', 'sources/'],
      ['outline', 'OUTLINE.md'],
      ['article', 'article.md'],
      ['reviews', 'reviews/'],
      ['wechat', 'publish/wechat/'],
      ['xArticles', 'publish/x-articles/'],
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
      'project.stage': 'Stage',
      'project.actions.continue': 'Continue writing',
      'project.actions.wechat': 'Adapt for WeChat with AI',
      'project.actions.wechatPack': 'WeChat pack',
      'project.actions.xArticlesAi': 'Adapt for X Articles with AI',
      'project.actions.xArticlesPack': 'X Articles pack',
      'project.actions.archive': 'Archive project',
      'project.actions.restore': 'Restore project',
      'project.actions.delete': 'Delete project',
      'channels.title': 'Output channels',
      'channels.hint': 'Each channel has its own pack. Open or prepare one here; final publishing stays manual.',
      'channels.wechat': 'WeChat',
      'channels.xArticles': 'X Articles',
      'channels.ready': 'Pack ready',
      'channels.missing': 'Not prepared',
      'channels.open': 'Open pack',
      'channels.prepare': 'Prepare pack',
      'channels.adapt': 'Adapt with AI',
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
      'loop.action.read': 'Read & comment',
      'loop.comments.count': '{open} open · {total} comments',
      'loop.comments.block': 'Resolve open comments before approving.',
      'loop.comments.unavailable': 'Review comments file is invalid; approval is disabled.',
      'loop.status.unavailable': 'Write the article first',
      'loop.status.unreviewed': 'Not reviewed',
      'loop.status.needs-re-review': 'Needs re-review',
      'loop.status.awaiting-confirmation': 'Awaiting your confirmation',
      'loop.status.approved': 'Approved',
      'reader.back': 'Back to project',
      'reader.subtitle': 'Read the article and leave inline or whole-article comments.',
      'reader.loading': 'Loading article…',
      'reader.refresh': 'Refresh',
      'reader.archived': 'This project is archived. Review comments are read-only.',
      'reader.commentsUnavailable': 'Review comments could not be read: ',
      'reader.comments': 'Comments',
      'reader.selectHint': 'Select text in the article to add an inline comment.',
      'reader.addComment': 'Add comment',
      'reader.addWhole': 'Comment on whole article',
      'reader.wholeTitle': 'Whole-article comments',
      'reader.inlineTitle': 'Inline comments',
      'reader.empty': 'No open comments.',
      'reader.emptyHint': 'Select text for an inline comment, or comment on the whole article.',
      'reader.emptyResolved': 'No resolved comments.',
      'reader.emptyResolvedHint': 'Resolved comments appear here for reference.',
      'reader.emptyArticle': 'The article is empty.',
      'reader.author.user': 'You',
      'reader.author.ai': 'AI',
      'reader.status.open': 'Open',
      'reader.status.resolved': 'Resolved',
      'reader.resolvedBy.user': 'Resolved by you',
      'reader.resolvedBy.ai': 'Auto-resolved by AI',
      'reader.action.resolve': 'Resolve',
      'reader.action.reopen': 'Reopen',
      'reader.action.reply': 'Reply',
      'reader.action.edit': 'Edit',
      'reader.action.delete': 'Delete',
      'reader.action.deleteConfirm': 'Delete this comment?',
      'reader.editor.newSelection': 'New inline comment',
      'reader.editor.newArticle': 'Comment on whole article',
      'reader.editor.editTitle': 'Edit comment',
      'reader.editor.replyTitle': 'Reply to comment',
      'reader.editor.replyingTo': 'Original comment',
      'reader.editor.reply': 'Reply',
      'reader.editor.replyPlaceholder': 'Write a reply…',
      'reader.editor.sendReply': 'Send reply',
      'reader.editor.quote': 'Selected text',
      'reader.editor.note': 'Comment',
      'reader.editor.placeholder': 'What should change, or what do you notice?',
      'reader.editor.required': 'Write a comment first.',
      'reader.editor.save': 'Save comment',
      'reader.editor.saving': 'Saving…',
      'reader.editor.cancel': 'Cancel',
      'reader.notLocated': 'Not located in the current article',
      'reader.notLocatedHint': 'The original wording is preserved. Resolve or delete this comment when you have handled it.',
      'reader.marksTitle': '{n} comments',
      'reader.error.load': 'Could not load the article.',
      'reader.error.articleMissing': 'This project has no article.md yet.',
      'reader.wholeBadge': 'Whole article',
      'wechat.title': 'WeChat pack',
      'wechat.subtitle': 'Preview the WeChat adaptation and copy it into the official-account editor.',
      'wechat.loading': 'Loading WeChat pack…',
      'wechat.refresh': 'Refresh preview',
      'wechat.prepare': 'Generate WeChat pack',
      'wechat.reprepare': 'Refresh pack',
      'wechat.preparing': 'Generating…',
      'wechat.copy': 'Copy rich text',
      'wechat.copying': 'Copying…',
      'wechat.copied': 'Copied. Paste into the WeChat editor.',
      'wechat.copiedPartial': 'Copied, but some local images could not be embedded. Upload or replace them in the WeChat editor.',
      'wechat.copyFailed': 'Copy failed. Select the preview and copy manually.',
      'wechat.copyNote': 'Copies the article text, styles, tables, code and images. Local images are embedded in the copied rich text so the WeChat editor uploads them when you paste.',
      'wechat.emptyTitle': 'No WeChat pack yet.',
      'wechat.emptyBody': 'Generate the pack locally from article.md. The preview opens here for copying into the WeChat editor; md.doocs.org is not required.',
      'wechat.emptyStage': 'Generating the pack sets the project stage to WeChat pack. You can change the stage on the project page afterward.',
      'wechat.archived': 'This project is archived. The pack is read-only; restore the project to generate or adapt it.',
      'wechat.meta': 'Metadata (meta.json)',
      'wechat.meta.title': 'Title',
      'wechat.meta.digest': 'Digest',
      'wechat.meta.author': 'Author',
      'wechat.meta.cover': 'Cover',
      'wechat.meta.source': 'Source',
      'wechat.meta.note': 'Enter these fields in the WeChat editor. The pack preview only shows the article body.',
      'wechat.meta.missing': 'meta.json is missing or unreadable; showing defaults.',
      'wechat.images': 'Images',
      'wechat.images.count': '{n} images · {missing} missing',
      'wechat.images.none': 'This article has no images.',
      'wechat.images.missingLabel': 'Missing:',
      'wechat.images.unreadable': 'images.json is missing or unreadable.',
      'wechat.images.note': 'Local image paths are resolved inside the project and embedded into the copied rich text, including GIFs. Remote https images keep their URLs.',
      'wechat.images.gifLimit': '{n} GIF(s) exceed the WeChat paste limits (≤4.8 MB, ≤300 frames, width ≤1080) and will not display after pasting. Optimize them locally or upload the originals in the WeChat editor.',
      'wechat.images.frames': '{n} frames',
      'wechat.optimizeGifs': 'Optimize GIFs for WeChat',
      'wechat.optimizing': 'Optimizing GIFs…',
      'wechat.optimized': 'Optimized {n} GIF(s) into publish/wechat/figures and updated the pack image paths.',
      'wechat.optimizeNone': 'No GIF needed optimization.',
      'wechat.optimizeFailed': 'Could not optimize the GIFs. Check that the workbench host can run ffmpeg, or compress them manually.',
      'wechat.articleFile': 'Source file: publish/wechat/article.md',
      'wechat.previewLabel': 'Mobile preview',
      'wechat.error.load': 'Could not load the WeChat pack.',
      'xArticles.title': 'X Articles pack',
      'xArticles.subtitle': 'Preview the X Articles adaptation, create a draft through X, or copy it into the X Articles editor.',
      'xArticles.loading': 'Loading X Articles pack…',
      'xArticles.refresh': 'Refresh preview',
      'xArticles.prepare': 'Generate X Articles pack',
      'xArticles.reprepare': 'Refresh pack',
      'xArticles.preparing': 'Generating…',
      'xArticles.copy': 'Copy for X',
      'xArticles.copying': 'Copying…',
      'xArticles.copied': 'Copied the text with [Image N] placeholders. Upload each image from the Images list at its placeholder.',
      'xArticles.copyFailed': 'Copy failed. Select the preview and copy manually.',
      'xArticles.copyNote': 'Copy for X copies body text with [Image N] placeholders; X rich-text paste does not carry images or GIFs. When X is connected, Create X draft uploads the body images and GIFs through the X API. Tables become lists; code blocks become quotes.',
      'xArticles.emptyTitle': 'No X Articles pack yet.',
      'xArticles.emptyBody': 'Generate the pack locally from article.md. The preview opens here for copying into X or for creating a draft when X is connected; generating the pack sends nothing to X.',
      'xArticles.emptyStage': 'Generating the pack sets the project stage to X Articles. You can change the stage on the project page afterward.',
      'xArticles.archived': 'This project is archived. The pack is read-only; restore it to generate or adapt it.',
      'xArticles.meta': 'Metadata (meta.json)',
      'xArticles.meta.title': 'Title',
      'xArticles.meta.cover': 'Cover',
      'xArticles.meta.source': 'Source',
      'xArticles.meta.note': 'Create X draft uses this title and uploads a local cover when possible. With Copy for X, enter the title and upload the cover separately in X; the copied body does not include either.',
      'xArticles.meta.missing': 'meta.json is missing or unreadable; showing defaults.',
      'xArticles.images': 'Images',
      'xArticles.images.count': '{n} images · {missing} missing',
      'xArticles.images.none': 'This article has no images.',
      'xArticles.images.unreadable': 'images.json is missing or unreadable.',
      'xArticles.images.note': 'Create X draft uploads local images and GIFs through the X API and prepares GIFs that exceed X limits. Copy for X pastes text only; use Copy image or Download for manual insertion.',
      'xArticles.images.caption': 'Image {n}',
      'xArticles.images.missing': 'Missing image: the file was not found in the project.',
      'xArticles.images.copy': 'Copy image',
      'xArticles.images.copying': 'Copying image…',
      'xArticles.images.copied': 'Image {n} copied. Paste it at its placeholder, or use Insert → Media.',
      'xArticles.images.copyFailed': 'Could not copy this image. Use Download and insert it in X.',
      'xArticles.images.download': 'Download',
      'xArticles.images.downloading': 'Downloading…',
      'xArticles.images.downloaded': 'Image {n} download started.',
      'xArticles.images.downloadFailed': 'Could not download this image.',
      'xArticles.images.open': 'Open image',
      'xArticles.images.gifNote': 'GIF: use Download and X Insert → Media → Add photos or video if clipboard paste loses animation.',
      'xArticles.nativeNote': 'X paste may drop native tables, code blocks and dividers: tables are copied as lists, code blocks as quotes, and images as placeholders. Use X Insert → Code/Table/Divider when needed.',
      'xArticles.articleFile': 'Source file: publish/x-articles/article.md',
      'xArticles.previewLabel': 'X Articles preview',
      'xArticles.error.load': 'Could not load the X Articles pack.',
      'xArticles.auth.title': 'X connection',
      'xArticles.auth.loading': 'Checking X connection…',
      'xArticles.auth.connectedAs': 'Connected to X as @{account}',
      'xArticles.auth.connectedFallback': 'Connected to X',
      'xArticles.auth.connectedNote': 'The access token is stored only in x-auth.json in this workbench folder.',
      'xArticles.auth.notConnected': 'Connect an X developer app to upload images and GIFs and create an X Article draft.',
      'xArticles.auth.connect': 'Connect X',
      'xArticles.auth.disconnect': 'Disconnect',
      'xArticles.auth.disconnecting': 'Disconnecting…',
      'xArticles.auth.disconnected': 'Disconnected from X and removed the stored credentials.',
      'xArticles.auth.loadFailed': 'Could not read the X connection. You can still try to connect.',
      'xArticles.auth.connectSuccess': 'Connected to X. Create X draft is now available.',
      'xArticles.auth.modalTitle': 'Connect X',
      'xArticles.auth.modalDesc': 'Enter the Consumer Key and Secret from an X developer app that allows OAuth 1.0a and Read and write. The workbench contacts X only when you request authorization or create a draft.',
      'xArticles.auth.setup': 'In the X developer portal, enable OAuth 1.0a, set app permissions to Read and write, and set a callback URL (required even for PIN authorization). An API plan that permits user-context Articles requests is also required.',
      'xArticles.auth.portal': 'Open the X developer portal',
      'xArticles.auth.consumerKey': 'Consumer Key',
      'xArticles.auth.consumerSecret': 'Consumer Secret',
      'xArticles.auth.missing': 'Enter both the Consumer Key and Consumer Secret.',
      'xArticles.auth.start': 'Get X PIN',
      'xArticles.auth.starting': 'Contacting X…',
      'xArticles.auth.stepTwo': 'Open the X authorization page, approve the app, then enter the numeric PIN shown by X.',
      'xArticles.auth.open': 'Open X authorization',
      'xArticles.auth.pin': 'X PIN',
      'xArticles.auth.pinInvalid': 'Enter the numeric PIN shown by X.',
      'xArticles.auth.complete': 'Connect to X',
      'xArticles.auth.completing': 'Connecting…',
      'xArticles.auth.restart': 'Start over',
      'xArticles.auth.privacy': 'The Consumer Key/Secret and access tokens are stored only in x-auth.json in the workbench folder, readable by your local user. Disconnect removes that file. They are never added to project state or sent to the model.',
      'xArticles.draft.title': 'Create X draft',
      'xArticles.draft.hint': 'Uploads body images and GIFs to X and creates a private X Article draft. It never publishes.',
      'xArticles.draft.create': 'Create X draft',
      'xArticles.draft.again': 'Create another draft',
      'xArticles.draft.creating': 'Preparing media and creating draft…',
      'xArticles.draft.connectFirst': 'Connect X to upload images and GIFs automatically.',
      'xArticles.draft.archived': 'Restore the project to create an X draft.',
      'xArticles.draft.success': 'Draft created in X: {title}',
      'xArticles.draft.id': 'Draft ID: {id}',
      'xArticles.draft.open': 'Open X Articles',
      'xArticles.draft.publishedNote': 'Review the draft and its images/GIFs in X, then publish manually. The workbench did not publish it.',
      'xArticles.draft.summary': '{images} body image(s) uploaded, including {gifs} GIF(s); {optimized} GIF(s) were resized or recompressed for X. Cover: {cover}.',
      'xArticles.draft.coverUploaded': 'uploaded',
      'xArticles.draft.coverSkipped': 'not uploaded',
      'xArticles.draft.duplicate': 'Creating another draft may leave duplicates in X.',
      'xArticles.draft.warnings': 'Notes from draft creation',
      'xArticles.draft.warning.cover-remote': 'The cover is a remote URL and was not uploaded.',
      'xArticles.draft.warning.cover-missing': 'The cover file was not found in the project and was not uploaded.',
      'xArticles.draft.warning.cover-unsupported': 'The cover format is not supported and was not uploaded.',
      'xArticles.draft.warning.cover-gif': 'GIF covers were not uploaded; use a static PNG, JPEG or WebP cover.',
      'xArticles.draft.warning.cover-too-large': 'The cover is larger than 5 MB and was not uploaded.',
      'xArticles.draft.warning.cover-upload-failed': 'The cover could not be uploaded; the draft was created without it.',
      'project.archivedBadge': 'Archived',
      'project.archivedBanner': 'This project is archived and read-only. Restore it to continue writing, reviewing or preparing a publication pack.',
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
      'artifact.xArticles': 'X Articles pack',
      'stage.brief': 'Brief',
      'stage.research': 'Research',
      'stage.outline': 'Outline',
      'stage.draft': 'Draft',
      'stage.review': 'Review',
      'stage.revise': 'Revise',
      'stage.wechat': 'WeChat pack',
      'stage.x-articles': 'X Articles',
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
      'history.review-approved': 'Review approved',
      'history.other': 'Workbench change',
      'tab.library': 'Library',
      'tab.styles': 'Styles',
      'library.title': 'Library',
      'library.subtitle': 'Sources, materials and the links between them.',
      'library.stats.materials': 'Materials',
      'library.stats.links': 'Links',
      'library.stats.sources': 'Sources',
      'library.stats.attention': 'Review queue',
      'library.stats.attentionHint': 'Inbox materials plus single-source, unverified or disputed materials.',
      'library.action.newMaterial': 'New material',
      'library.action.newSource': 'New source',
      'library.filter.searchPlaceholder': 'Search title, content, tags…',
      'library.filter.allForms': 'All forms',
      'library.filter.allStatuses': 'All statuses',
      'library.filter.allProjects': 'All projects',
      'library.map.title': 'Concept map',
      'library.map.hint': 'Nodes are grouped by concept form. Arrows show directed relationships. Click a node to inspect it and its links. Click it again, click empty map space, or press Esc to clear the selection.',
      'library.map.empty': 'Add a material to start the concept map.',
      'library.map.truncated': 'Showing the first {n} matching materials. Narrow the filters to see the rest.',
      'library.map.legend.forms': 'Concept forms',
      'library.map.legend.links': 'Relations',
      'library.form.fact': 'Fact',
      'library.form.quote': 'Quote',
      'library.form.data': 'Data',
      'library.form.example': 'Example',
      'library.form.counterexample': 'Counterexample',
      'library.form.definition': 'Definition',
      'library.form.question': 'Question',
      'library.form.idea': 'Idea / claim',
      'library.form.experience': 'First-hand',
      'library.link.supports': 'supports',
      'library.link.contradicts': 'contradicts',
      'library.link.qualifies': 'qualifies',
      'library.link.example-of': 'example of',
      'library.link.defines': 'defines',
      'library.link.causes': 'causes',
      'library.link.part-of': 'part of',
      'library.link.related': 'related',
      'library.link.responds-to': 'responds to',
      'library.status.inbox': 'Inbox',
      'library.status.processed': 'Processed',
      'library.status.used': 'Used',
      'library.status.archived': 'Archived',
      'library.confidence.verified': 'Verified',
      'library.confidence.supported': 'Supported',
      'library.confidence.single-source': 'Single source',
      'library.confidence.unverified': 'Unverified',
      'library.confidence.disputed': 'Disputed',
      'library.sourceKind.article': 'Article',
      'library.sourceKind.official': 'Official',
      'library.sourceKind.paper': 'Paper',
      'library.sourceKind.book': 'Book',
      'library.sourceKind.data': 'Data',
      'library.sourceKind.interview': 'Interview',
      'library.sourceKind.other': 'Other',
      'library.detail.title': 'Selected material',
      'library.detail.empty': 'Select a node in the map or a material below.',
      'library.detail.clear': 'Clear selection',
      'library.detail.source': 'Source',
      'library.detail.sourceNone': 'No source linked',
      'library.detail.locator': 'Location',
      'library.detail.note': 'Note',
      'library.detail.tags': 'Tags',
      'library.detail.noTags': 'No tags',
      'library.detail.relations': 'Relations',
      'library.detail.noRelations': 'No links yet.',
      'library.detail.relation.remove': 'Remove',
      'library.detail.relation.removeConfirm': 'Remove this link?',
      'library.detail.relation.needOther': 'Add another material to create a link.',
      'library.detail.relation.to': 'Target material',
      'library.detail.relation.kind': 'Relation type',
      'library.detail.relation.note': 'Relation note',
      'library.detail.relation.notePlaceholder': 'Why are these materials related?',
      'library.detail.relation.addButton': 'Add link',
      'library.detail.relation.choose': 'Choose a material…',
      'library.detail.pin': 'Used in projects',
      'library.detail.pinHint': 'Pin this material to a project so its writing session can use it.',
      'library.source.pinHint': 'Pin this source to a project so its Research library and writing session can see it without a material.',
      'library.detail.noProjects': 'Create a project first.',
      'library.detail.edit': 'Edit',
      'library.detail.delete': 'Delete',
      'library.detail.deleteConfirm': 'Delete this material? Its links will be removed too.',
      'library.detail.sourceDeleteConfirm': 'Delete this source? Materials stay, but lose the source link.',
      'library.materials': 'Materials',
      'library.materials.empty': 'No materials match these filters.',
      'library.sources': 'Sources',
      'library.sources.empty': 'No sources yet.',
      'library.sources.materials': 'Materials: {n}',
      'library.card.links': 'Links: {n}',
      'library.card.unlinked': 'No links',
      'library.editor.source.title': 'New source',
      'library.editor.source.editTitle': 'Edit source',
      'library.editor.material.title': 'New material',
      'library.editor.material.editTitle': 'Edit material',
      'library.editor.title': 'Title',
      'library.editor.author': 'Author',
      'library.editor.url': 'URL',
      'library.editor.kind': 'Source type',
      'library.editor.note': 'Note',
      'library.editor.form': 'Concept form',
      'library.editor.body': 'Content',
      'library.editor.source': 'Source',
      'library.editor.noSource': 'No source',
      'library.editor.locator': 'Location in source',
      'library.editor.confidence': 'Confidence',
      'library.editor.status': 'Status',
      'library.editor.tags': 'Tags (comma separated)',
      'library.editor.tagsPlaceholder': 'e.g. evidence, China, rewrite',
      'library.editor.titlePlaceholder': 'A short, recognisable title',
      'library.editor.bodyPlaceholder': 'Quote, observation, data, example…',
      'library.editor.locatorPlaceholder': 'p. 42, section 3, paragraph 2…',
      'library.editor.save': 'Save',
      'library.editor.saving': 'Saving…',
      'library.editor.cancel': 'Cancel',
      'styles.title': 'Style references',
      'styles.subtitle': 'Annotated examples, transferable moves and voice samples.',
      'styles.action.newCard': 'New style card',
      'styles.action.newVoice': 'New voice sample',
      'styles.searchPlaceholder': 'Search style cards and voice samples…',
      'styles.filter.allDimensions': 'All dimensions',
      'styles.filter.allVoiceRegisters': 'All voice registers',
      'styles.cards': 'Style cards',
      'styles.cards.empty': 'No style cards yet.',
      'styles.voice': 'Voice samples',
      'styles.voice.empty': 'No voice samples yet.',
      'styles.card.context': 'When to use',
      'styles.card.effect': 'Reader effect',
      'styles.card.source': 'Source',
      'styles.card.annotation': 'Why it works',
      'styles.card.move': 'Transferable move',
      'styles.card.avoid': 'Avoid',
      'styles.card.whenNotToUse': 'When not to use',
      'styles.card.before': 'Before',
      'styles.card.after': 'After',
      'styles.card.pin': 'Used in projects',
      'styles.card.edit': 'Edit',
      'styles.card.delete': 'Delete',
      'styles.card.deleteConfirm': 'Delete this style card?',
      'styles.voice.note': 'Note',
      'styles.voice.deleteConfirm': 'Delete this voice sample?',
      'styles.editor.card.title': 'New style card',
      'styles.editor.card.editTitle': 'Edit style card',
      'styles.editor.voice.title': 'New voice sample',
      'styles.editor.voice.editTitle': 'Edit voice sample',
      'styles.editor.title': 'Title',
      'styles.editor.dimension': 'Dimension',
      'styles.editor.context': 'When to use',
      'styles.editor.effect': 'Reader effect',
      'styles.editor.excerpt': 'Excerpt',
      'styles.editor.sourceTitle': 'Source title',
      'styles.editor.sourceUrl': 'Source URL',
      'styles.editor.sourceLocator': 'Source location',
      'styles.editor.annotation': 'Why it works',
      'styles.editor.move': 'Transferable move',
      'styles.editor.avoid': 'Avoid',
      'styles.editor.whenNotToUse': 'When not to use',
      'styles.editor.before': 'Before text',
      'styles.editor.after': 'After text',
      'styles.editor.note': 'Note',
      'styles.editor.tags': 'Tags (comma separated)',
      'styles.editor.register': 'Voice register',
      'style.dimension.structure': 'Structure',
      'style.dimension.paragraph': 'Paragraph',
      'style.dimension.sentence': 'Sentence',
      'style.dimension.tone': 'Tone',
      'style.dimension.evidence': 'Evidence',
      'style.dimension.rhythm': 'Rhythm',
      'style.dimension.other': 'Other',
      'voice.register.conversational': 'Conversational',
      'voice.register.reflective': 'Reflective',
      'voice.register.explaining': 'Explaining',
      'voice.register.argumentative': 'Argumentative',
      'voice.register.narrative': 'Narrative',
      'voice.register.other': 'Other',
      'project.library': 'Research library',
      'project.library.hint': 'Pinned sources and materials, and their links, enter this project writing context.',
      'project.library.none': 'No sources or materials pinned yet. Open the Library to pin some.',
      'project.library.sources': 'Sources',
      'project.library.count': 'Sources: {sources} · materials: {materials} · links: {links}',
      'project.library.more': '+{n} more materials',
      'project.library.moreSources': '+{n} more sources',
      'project.library.open': 'Open in Library',
      'drafts.type.source': 'Source',
      'drafts.type.material': 'Material',
      'drafts.type.link': 'Link',
      'drafts.type.styleCard': 'Style card',
      'drafts.type.voiceSample': 'Voice sample',
      'drafts.extract.libraryTitle': 'AI extract research materials',
      'drafts.extract.styleTitle': 'AI extract style references',
      'drafts.extract.libraryHint': 'Opens a DSH session for the selected project. Attach research documents there; AI proposes source, material and link drafts. Nothing enters the Library until you accept it here.',
      'drafts.extract.styleHint': 'Opens a DSH session for the selected project. Attach your historical documents there; AI proposes style cards and voice samples with exact excerpts and provenance. Nothing enters Styles until you accept it here.',
      'drafts.extract.target': 'Extraction target project',
      'drafts.extract.chooseProject': 'Choose a project…',
      'drafts.extract.start': 'Start AI extraction',
      'drafts.title.library': 'AI extraction drafts · Library',
      'drafts.title.styles': 'AI extraction drafts · Styles',
      'drafts.hint': 'AI proposals only. Edit, accept or reject each item; accepted records are pinned to the project shown.',
      'drafts.accept': 'Accept',
      'drafts.edit': 'Edit',
      'drafts.reject': 'Reject',
      'drafts.rejectConfirm': 'Reject this draft? Pending drafts that depend on it will be removed too.',
      'drafts.project': 'Project',
      'drafts.scope.global': 'Workbench (no project)',
      'drafts.provenance': 'Provenance',
      'drafts.editor.heading': 'Edit draft',
      'drafts.editor.linkTitle': 'Edit link draft',
      'drafts.editor.chooseSource': 'Choose a source or source draft…',
      'drafts.editor.from': 'From material',
      'drafts.editor.to': 'To material',
      'drafts.editor.sourceDraftLabel': 'Draft: {title}',
      'drafts.editor.fixedMaterial': 'Accepted materials start as Inbox / Unverified.',
      'project.style': 'Style & voice',
      'project.style.hint': 'These references guide review and revision. They are not copied into the article.',
      'project.style.none': 'No style card or voice sample pinned yet.',
      'project.style.styleCards': 'Style cards',
      'project.style.voiceSamples': 'Voice samples',
      'project.style.open': 'Open styles',
      noDate: '',
    }

    const ZH = {
      panel: '写作工作台',
      eyebrow: 'Writing Workbench',
      title: '写作工作台',
      subtitle: '深度技术文章：写作、审稿、规则演进与发布交接。',
      'tab.projects': '项目',
      'tab.library': '素材库',
      'tab.styles': '风格库',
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
      'project.stage': '阶段',
      'project.actions.continue': '继续写作',
      'project.actions.wechat': 'AI 适配微信稿',
      'project.actions.wechatPack': '微信发布包',
      'project.actions.xArticlesAi': 'AI 适配 X Articles',
      'project.actions.xArticlesPack': 'X Articles 发布包',
      'project.actions.archive': '归档项目',
      'project.actions.restore': '恢复项目',
      'project.actions.delete': '删除项目',
      'channels.title': '输出渠道',
      'channels.hint': '每个渠道有独立的发布包；在这里打开或生成，最终发布仍需手动完成。',
      'channels.wechat': '微信公众号',
      'channels.xArticles': 'X Articles',
      'channels.ready': '发布包已生成',
      'channels.missing': '尚未生成',
      'channels.open': '打开发布包',
      'channels.prepare': '生成发布包',
      'channels.adapt': 'AI 适配',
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
      'loop.action.read': '阅读与批注',
      'loop.comments.count': '未解决 {open} · 共 {total} 条批注',
      'loop.comments.block': '请先解决未解决的批注，再确认通过。',
      'loop.comments.unavailable': '批注文件无效，暂不能确认通过。',
      'loop.status.unavailable': '先完成正文',
      'loop.status.unreviewed': '待审稿',
      'loop.status.needs-re-review': '待复审',
      'loop.status.awaiting-confirmation': '待你确认通过',
      'loop.status.approved': '已通过',
      'reader.back': '返回项目',
      'reader.subtitle': '阅读正文，留下选段或整篇批注。',
      'reader.loading': '正在加载正文…',
      'reader.refresh': '刷新',
      'reader.archived': '项目已归档，批注只读。',
      'reader.commentsUnavailable': '批注无法读取：',
      'reader.comments': '批注',
      'reader.selectHint': '在正文中选中文字可添加选段批注。',
      'reader.addComment': '添加批注',
      'reader.addWhole': '对整篇添加批注',
      'reader.wholeTitle': '整篇批注',
      'reader.inlineTitle': '选段批注',
      'reader.empty': '没有未解决的批注。',
      'reader.emptyHint': '选中正文可添加选段批注，或对整篇添加批注。',
      'reader.emptyResolved': '没有已解决的批注。',
      'reader.emptyResolvedHint': '已解决的批注会保留在这里，方便回看。',
      'reader.emptyArticle': '正文为空。',
      'reader.author.user': '我',
      'reader.author.ai': 'AI',
      'reader.status.open': '未解决',
      'reader.status.resolved': '已解决',
      'reader.resolvedBy.user': '由你解决',
      'reader.resolvedBy.ai': 'AI 自动解决',
      'reader.action.resolve': '标为解决',
      'reader.action.reopen': '重新打开',
      'reader.action.reply': '回复',
      'reader.action.edit': '编辑',
      'reader.action.delete': '删除',
      'reader.action.deleteConfirm': '确认删除这条批注？',
      'reader.editor.newSelection': '新建选段批注',
      'reader.editor.newArticle': '整篇批注',
      'reader.editor.editTitle': '编辑批注',
      'reader.editor.replyTitle': '回复批注',
      'reader.editor.replyingTo': '原批注',
      'reader.editor.reply': '回复内容',
      'reader.editor.replyPlaceholder': '写一条回复…',
      'reader.editor.sendReply': '发送回复',
      'reader.editor.quote': '选中文字',
      'reader.editor.note': '批注内容',
      'reader.editor.placeholder': '哪里需要改，或你注意到了什么？',
      'reader.editor.required': '请先填写批注内容。',
      'reader.editor.save': '保存批注',
      'reader.editor.saving': '正在保存…',
      'reader.editor.cancel': '取消',
      'reader.notLocated': '当前正文中找不到对应文字',
      'reader.notLocatedHint': '保留原引用。处理完成后请解决或删除这条批注。',
      'reader.marksTitle': '{n} 条批注',
      'reader.error.load': '正文加载失败。',
      'reader.error.articleMissing': '这个项目还没有 article.md。',
      'reader.wholeBadge': '整篇',
      'wechat.title': '微信发布包',
      'wechat.subtitle': '在本地预览微信适配稿，并复制到公众号编辑器。',
      'wechat.loading': '正在加载微信发布包…',
      'wechat.refresh': '刷新预览',
      'wechat.prepare': '生成微信发布包',
      'wechat.reprepare': '重新生成发布包',
      'wechat.preparing': '正在生成…',
      'wechat.copy': '复制富文本',
      'wechat.copying': '正在复制…',
      'wechat.copied': '已复制，可粘贴到公众号编辑器。',
      'wechat.copiedPartial': '已复制，但部分本地图片未能内嵌，请在公众号编辑器中手动上传或替换。',
      'wechat.copyFailed': '复制失败，请手动选中预览内容复制。',
      'wechat.copyNote': '会复制正文、样式、表格、代码和图片；本地图片（含 GIF）会内嵌进复制的富文本，粘贴到公众号编辑器后由编辑器上传。',
      'wechat.emptyTitle': '还没有微信发布包。',
      'wechat.emptyBody': '从 article.md 在本地生成发布包，随后在这里预览并复制到公众号编辑器，不再依赖 md.doocs.org。',
      'wechat.emptyStage': '生成后项目阶段会切换到「微信发布包」；之后可以在项目页调整阶段。',
      'wechat.archived': '这个项目已归档。发布包只读，恢复项目后才能生成或适配。',
      'wechat.meta': '元信息（meta.json）',
      'wechat.meta.title': '标题',
      'wechat.meta.digest': '摘要',
      'wechat.meta.author': '作者',
      'wechat.meta.cover': '封面',
      'wechat.meta.source': '原文链接',
      'wechat.meta.note': '这些字段在公众号编辑器中填写；发布包预览只显示正文。',
      'wechat.meta.missing': 'meta.json 缺失或无法读取，显示默认值。',
      'wechat.images': '图片',
      'wechat.images.count': '{n} 张图片 · 缺失 {missing} 张',
      'wechat.images.none': '这篇文章没有图片。',
      'wechat.images.missingLabel': '缺失：',
      'wechat.images.unreadable': 'images.json 缺失或无法读取。',
      'wechat.images.note': '本地图片路径按项目内文件解析，并内嵌到复制的富文本中（含 GIF）；公网 https 图片保留原地址。',
      'wechat.images.gifLimit': '{n} 张 GIF 超出公众号粘贴限制（单张 ≤4.8 MB、≤300 帧、宽度 ≤1080），粘贴后不会显示。请先优化，或在公众号编辑器里手动上传原图。',
      'wechat.images.frames': '{n} 帧',
      'wechat.optimizeGifs': '优化 GIF（适配公众号）',
      'wechat.optimizing': '正在优化 GIF…',
      'wechat.optimized': '已优化 {n} 张 GIF 到 publish/wechat/figures，并更新发布包中的图片引用。',
      'wechat.optimizeNone': '没有需要优化的 GIF。',
      'wechat.optimizeFailed': 'GIF 优化失败，请确认工作台主机能运行 ffmpeg，或手动压缩 GIF。',
      'wechat.articleFile': '源文件：publish/wechat/article.md',
      'wechat.previewLabel': '手机预览',
      'wechat.error.load': '微信发布包加载失败。',
      'xArticles.title': 'X Articles 发布包',
      'xArticles.subtitle': '本地预览 X Articles 适配稿；可连接 X 创建带图片/GIF 的草稿，也可复制到 X 编辑器。',
      'xArticles.loading': '正在加载 X Articles 发布包…',
      'xArticles.refresh': '刷新预览',
      'xArticles.prepare': '生成 X Articles 发布包',
      'xArticles.reprepare': '重新生成发布包',
      'xArticles.preparing': '正在生成…',
      'xArticles.copy': '复制给 X',
      'xArticles.copying': '正在复制…',
      'xArticles.copied': '已复制带 [图片 N] 占位符的正文。请在 X 中按占位符上传 Images 列表里的每张图片。',
      'xArticles.copyFailed': '复制失败，请手动选中预览内容复制。',
      'xArticles.copyNote': '「复制给 X」只复制带 [图片 N] 占位符的正文；X 的富文本粘贴不会携带图片或 GIF。连接 X 后，「创建 X 草稿」会通过 X API 上传正文图片和 GIF。表格转为列表，代码块转为引用文本。',
      'xArticles.emptyTitle': '还没有 X Articles 发布包。',
      'xArticles.emptyBody': '从 article.md 在本地生成发布包，随后可以在这里预览并复制到 X；连接 X 后也可直接创建草稿。生成发布包不会向 X 发送任何内容。',
      'xArticles.emptyStage': '生成后项目阶段会切换到「X Articles」；之后可以在项目页调整阶段。',
      'xArticles.archived': '这个项目已归档。发布包只读，恢复项目后才能生成或适配。',
      'xArticles.meta': '元信息（meta.json）',
      'xArticles.meta.title': '标题',
      'xArticles.meta.cover': '封面',
      'xArticles.meta.source': '原文链接',
      'xArticles.meta.note': '「创建 X 草稿」会使用此标题，并尽量上传项目内的封面。使用「复制给 X」时，仍需在 X 中单独填写标题和上传封面；复制的正文不包含这两项。',
      'xArticles.meta.missing': 'meta.json 缺失或无法读取，显示默认值。',
      'xArticles.images': '图片',
      'xArticles.images.count': '{n} 张图片 · 缺失 {missing} 张',
      'xArticles.images.none': '这篇文章没有图片。',
      'xArticles.images.unreadable': 'images.json 缺失或无法读取。',
      'xArticles.images.note': '「创建 X 草稿」会通过 X API 上传本地图片和 GIF，并处理超出 X 限制的 GIF。「复制给 X」只粘贴文字，图片需用「复制图片」或「下载」手动插入。',
      'xArticles.images.caption': '图片 {n}',
      'xArticles.images.missing': '图片缺失：项目内找不到文件。',
      'xArticles.images.copy': '复制图片',
      'xArticles.images.copying': '正在复制图片…',
      'xArticles.images.copied': '图片 {n} 已复制，可在 X 中粘贴到对应占位符，或用 Insert → Media 上传。',
      'xArticles.images.copyFailed': '图片复制失败，请点下载后在 X 中插入。',
      'xArticles.images.download': '下载',
      'xArticles.images.downloading': '正在下载…',
      'xArticles.images.downloaded': '图片 {n} 已开始下载。',
      'xArticles.images.downloadFailed': '图片下载失败。',
      'xArticles.images.open': '打开图片',
      'xArticles.images.gifNote': 'GIF：如剪贴板粘贴会丢失动画，请点「下载」后用 X 的 Insert → Media → Add photos or video 插入。',
      'xArticles.nativeNote': 'X 粘贴可能丢弃原生表格、代码块和分割线：本包会把表格复制为列表、代码块复制为引用、图片复制为占位符；需要原生格式时用 X 的 Insert → Code/Table/Divider 补充。',
      'xArticles.articleFile': '源文件：publish/x-articles/article.md',
      'xArticles.previewLabel': 'X Articles 预览',
      'xArticles.error.load': 'X Articles 发布包加载失败。',
      'xArticles.auth.title': 'X 连接',
      'xArticles.auth.loading': '正在检查 X 连接…',
      'xArticles.auth.connectedAs': '已连接 X：@{account}',
      'xArticles.auth.connectedFallback': '已连接 X',
      'xArticles.auth.connectedNote': '访问令牌只保存在此工作台目录的 x-auth.json 中。',
      'xArticles.auth.notConnected': '连接 X 开发者应用后，可自动上传图片和 GIF 并创建 X Article 草稿。',
      'xArticles.auth.connect': '连接 X',
      'xArticles.auth.disconnect': '断开连接',
      'xArticles.auth.disconnecting': '正在断开…',
      'xArticles.auth.disconnected': '已断开 X，并删除保存的凭据。',
      'xArticles.auth.loadFailed': '读取 X 连接失败；仍可尝试连接。',
      'xArticles.auth.connectSuccess': '已连接 X，现在可以创建 X 草稿。',
      'xArticles.auth.modalTitle': '连接 X',
      'xArticles.auth.modalDesc': '填写 X 开发者应用的 Consumer Key 和 Consumer Secret；应用需启用 OAuth 1.0a 和「Read and write」。只有在你请求授权或创建草稿时，工作台才会访问 X。',
      'xArticles.auth.setup': '在 X 开发者后台启用 OAuth 1.0a，将应用权限设为「Read and write」，并配置回调 URL（即使使用 PIN 授权也必须配置）；API 套餐还需允许用户上下文的 Articles 请求。',
      'xArticles.auth.portal': '打开 X 开发者后台',
      'xArticles.auth.consumerKey': 'Consumer Key',
      'xArticles.auth.consumerSecret': 'Consumer Secret',
      'xArticles.auth.missing': '请填写 Consumer Key 和 Consumer Secret。',
      'xArticles.auth.start': '获取 X PIN',
      'xArticles.auth.starting': '正在联系 X…',
      'xArticles.auth.stepTwo': '打开 X 授权页面并批准应用，然后填写 X 显示的数字 PIN。',
      'xArticles.auth.open': '打开 X 授权页面',
      'xArticles.auth.pin': 'X PIN',
      'xArticles.auth.pinInvalid': '请填写 X 显示的数字 PIN。',
      'xArticles.auth.complete': '连接 X',
      'xArticles.auth.completing': '正在连接…',
      'xArticles.auth.restart': '重新开始',
      'xArticles.auth.privacy': 'Consumer Key/Secret 和访问令牌只保存在工作台目录的 x-auth.json 中，仅当前系统用户可读；「断开连接」会删除该文件。它们不会进入项目状态，也不会发送给模型。',
      'xArticles.draft.title': '创建 X 草稿',
      'xArticles.draft.hint': '把正文图片和 GIF 上传到 X，并创建一篇私有的 X Article 草稿；不会自动发布。',
      'xArticles.draft.create': '创建 X 草稿',
      'xArticles.draft.again': '再创建一篇草稿',
      'xArticles.draft.creating': '正在准备媒体并创建草稿…',
      'xArticles.draft.connectFirst': '连接 X 后即可自动上传图片和 GIF。',
      'xArticles.draft.archived': '恢复项目后才能创建 X 草稿。',
      'xArticles.draft.success': '已在 X 创建草稿：{title}',
      'xArticles.draft.id': '草稿 ID：{id}',
      'xArticles.draft.open': '打开 X Articles',
      'xArticles.draft.publishedNote': '请在 X 中检查草稿及图片/GIF，然后手动发布。工作台没有执行发布。',
      'xArticles.draft.summary': '已上传 {images} 张正文图片（其中 GIF {gifs} 张）；为适配 X 重新缩放或压缩了 {optimized} 张 GIF。封面：{cover}。',
      'xArticles.draft.coverUploaded': '已上传',
      'xArticles.draft.coverSkipped': '未上传',
      'xArticles.draft.duplicate': '再次创建可能会在 X 中留下重复草稿。',
      'xArticles.draft.warnings': '创建草稿时的提示',
      'xArticles.draft.warning.cover-remote': '封面是公网 URL，未上传。',
      'xArticles.draft.warning.cover-missing': '项目内找不到封面文件，未上传。',
      'xArticles.draft.warning.cover-unsupported': '封面格式不支持，未上传。',
      'xArticles.draft.warning.cover-gif': '未上传 GIF 封面；请改用静态 PNG、JPEG 或 WebP 封面。',
      'xArticles.draft.warning.cover-too-large': '封面超过 5 MB，未上传。',
      'xArticles.draft.warning.cover-upload-failed': '封面上传失败，草稿已在没有封面的情况下创建。',
      'project.archivedBadge': '已归档',
      'project.archivedBanner': '项目已归档，当前只读。恢复后才能继续写作、审稿或生成发布包。',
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
      'artifact.xArticles': 'X Articles 发布包',
      'stage.brief': '立项',
      'stage.research': '研究',
      'stage.outline': '提纲',
      'stage.draft': '写稿',
      'stage.review': '审稿',
      'stage.revise': '修订',
      'stage.wechat': '微信发布包',
      'stage.x-articles': 'X Articles',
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
      'history.review-approved': '审稿通过',
      'history.other': '工作台变更',
      'library.title': '素材库',
      'library.subtitle': '来源、素材，以及它们之间的链接。',
      'library.stats.materials': '素材',
      'library.stats.links': '链接',
      'library.stats.sources': '来源',
      'library.stats.attention': '待复核',
      'library.stats.attentionHint': '收件箱，以及单一来源、待核实或有争议的素材。',
      'library.action.newMaterial': '新建素材',
      'library.action.newSource': '新建来源',
      'library.filter.searchPlaceholder': '搜索标题、内容、标签…',
      'library.filter.allForms': '全部形态',
      'library.filter.allStatuses': '全部状态',
      'library.filter.allProjects': '全部项目',
      'library.map.title': '概念图',
      'library.map.hint': '节点按概念形态分组，箭头表示有向关系。点击节点查看素材及其链接；再次点击该节点、点击空白区域或按 Esc 可取消选中。',
      'library.map.empty': '添加素材后，这里会出现概念图。',
      'library.map.truncated': '只显示前 {n} 个匹配素材。缩小筛选范围以查看其余素材。',
      'library.map.legend.forms': '概念形态',
      'library.map.legend.links': '关系',
      'library.form.fact': '事实',
      'library.form.quote': '引文',
      'library.form.data': '数据',
      'library.form.example': '例子',
      'library.form.counterexample': '反例',
      'library.form.definition': '定义',
      'library.form.question': '问题',
      'library.form.idea': '观点 / 假说',
      'library.form.experience': '亲历 / 观察',
      'library.link.supports': '支持',
      'library.link.contradicts': '反驳',
      'library.link.qualifies': '限定',
      'library.link.example-of': '举例',
      'library.link.defines': '定义',
      'library.link.causes': '因果',
      'library.link.part-of': '组成',
      'library.link.related': '相关',
      'library.link.responds-to': '回应',
      'library.status.inbox': '收件箱',
      'library.status.processed': '已处理',
      'library.status.used': '已使用',
      'library.status.archived': '已归档',
      'library.confidence.verified': '已核实',
      'library.confidence.supported': '有支持',
      'library.confidence.single-source': '单一来源',
      'library.confidence.unverified': '待核实',
      'library.confidence.disputed': '有争议',
      'library.sourceKind.article': '文章',
      'library.sourceKind.official': '官方资料',
      'library.sourceKind.paper': '论文',
      'library.sourceKind.book': '书籍',
      'library.sourceKind.data': '数据源',
      'library.sourceKind.interview': '访谈',
      'library.sourceKind.other': '其他',
      'library.detail.title': '选中的素材',
      'library.detail.empty': '在概念图或下方列表中选择一个素材。',
      'library.detail.clear': '取消选中',
      'library.detail.source': '来源',
      'library.detail.sourceNone': '未关联来源',
      'library.detail.locator': '原文位置',
      'library.detail.note': '备注',
      'library.detail.tags': '标签',
      'library.detail.noTags': '无标签',
      'library.detail.relations': '关系',
      'library.detail.noRelations': '还没有链接。',
      'library.detail.relation.remove': '移除',
      'library.detail.relation.removeConfirm': '确认移除这条链接？',
      'library.detail.relation.needOther': '还需要另一条素材才能建立链接。',
      'library.detail.relation.to': '目标素材',
      'library.detail.relation.kind': '关系类型',
      'library.detail.relation.note': '关系备注',
      'library.detail.relation.notePlaceholder': '为什么它们相关？',
      'library.detail.relation.addButton': '添加链接',
      'library.detail.relation.choose': '选择素材…',
      'library.detail.pin': '关联项目',
      'library.detail.pinHint': '把素材关联到项目，该项目的写作会话才能使用它。',
      'library.source.pinHint': '把来源直接关联到项目，该项目的 Research library 和写作会话无需素材也能看到它。',
      'library.detail.noProjects': '先创建一个项目。',
      'library.detail.edit': '编辑',
      'library.detail.delete': '删除',
      'library.detail.deleteConfirm': '删除这个素材？它的链接也会一起删除。',
      'library.detail.sourceDeleteConfirm': '删除这个来源？素材会保留，但会失去来源关联。',
      'library.materials': '素材',
      'library.materials.empty': '没有符合筛选条件的素材。',
      'library.sources': '来源',
      'library.sources.empty': '还没有来源。',
      'library.sources.materials': '{n} 条素材',
      'library.card.links': '{n} 条链接',
      'library.card.unlinked': '未连接',
      'library.editor.source.title': '新建来源',
      'library.editor.source.editTitle': '编辑来源',
      'library.editor.material.title': '新建素材',
      'library.editor.material.editTitle': '编辑素材',
      'library.editor.title': '标题',
      'library.editor.author': '作者',
      'library.editor.url': '链接',
      'library.editor.kind': '来源类型',
      'library.editor.note': '备注',
      'library.editor.form': '概念形态',
      'library.editor.body': '内容',
      'library.editor.source': '来源',
      'library.editor.noSource': '不关联来源',
      'library.editor.locator': '原文位置',
      'library.editor.confidence': '置信度',
      'library.editor.status': '状态',
      'library.editor.tags': '标签（逗号分隔）',
      'library.editor.tagsPlaceholder': '例如：证据、中文、重写',
      'library.editor.titlePlaceholder': '简短、好辨认的标题',
      'library.editor.bodyPlaceholder': '引文、观察、数据、例子…',
      'library.editor.locatorPlaceholder': '第 42 页、第 3 节、第 2 段…',
      'library.editor.save': '保存',
      'library.editor.saving': '保存中…',
      'library.editor.cancel': '取消',
      'styles.title': '风格参考',
      'styles.subtitle': '带注解的风格样例、可迁移动作和声音样本。',
      'styles.action.newCard': '新建风格卡',
      'styles.action.newVoice': '新建声音样本',
      'styles.searchPlaceholder': '搜索风格卡和声音样本…',
      'styles.filter.allDimensions': '全部维度',
      'styles.filter.allVoiceRegisters': '全部语体',
      'styles.cards': '风格卡',
      'styles.cards.empty': '还没有风格卡。',
      'styles.voice': '声音样本',
      'styles.voice.empty': '还没有声音样本。',
      'styles.card.context': '适用场景',
      'styles.card.effect': '目标效果',
      'styles.card.source': '来源',
      'styles.card.annotation': '为什么有效',
      'styles.card.move': '可迁移动作',
      'styles.card.avoid': '避免',
      'styles.card.whenNotToUse': '不适用场景',
      'styles.card.before': '修改前',
      'styles.card.after': '修改后',
      'styles.card.pin': '关联项目',
      'styles.card.edit': '编辑',
      'styles.card.delete': '删除',
      'styles.card.deleteConfirm': '删除这张风格卡？',
      'styles.voice.note': '注解',
      'styles.voice.deleteConfirm': '删除这个声音样本？',
      'styles.editor.card.title': '新建风格卡',
      'styles.editor.card.editTitle': '编辑风格卡',
      'styles.editor.voice.title': '新建声音样本',
      'styles.editor.voice.editTitle': '编辑声音样本',
      'styles.editor.title': '标题',
      'styles.editor.dimension': '维度',
      'styles.editor.context': '适用场景',
      'styles.editor.effect': '目标效果',
      'styles.editor.excerpt': '摘录',
      'styles.editor.sourceTitle': '来源标题',
      'styles.editor.sourceUrl': '来源链接',
      'styles.editor.sourceLocator': '来源位置',
      'styles.editor.annotation': '为什么有效',
      'styles.editor.move': '可迁移动作',
      'styles.editor.avoid': '避免',
      'styles.editor.whenNotToUse': '不适用场景',
      'styles.editor.before': '修改前',
      'styles.editor.after': '修改后',
      'styles.editor.note': '注解',
      'styles.editor.tags': '标签（逗号分隔）',
      'styles.editor.register': '语体类型',
      'style.dimension.structure': '结构',
      'style.dimension.paragraph': '段落',
      'style.dimension.sentence': '句子',
      'style.dimension.tone': '语气',
      'style.dimension.evidence': '证据',
      'style.dimension.rhythm': '节奏',
      'style.dimension.other': '其他',
      'voice.register.conversational': '口语随笔',
      'voice.register.reflective': '复盘反思',
      'voice.register.explaining': '解释说明',
      'voice.register.argumentative': '判断论证',
      'voice.register.narrative': '叙事',
      'voice.register.other': '其他',
      'project.library': '素材库',
      'project.library.hint': '关联的来源、素材及其链接会进入本项目的写作上下文。',
      'project.library.none': '还没有关联来源或素材。打开素材库添加关联。',
      'project.library.sources': '来源',
      'project.library.count': '{sources} 个来源 · {materials} 条素材 · {links} 条链接',
      'project.library.more': '还有 {n} 条素材',
      'project.library.moreSources': '还有 {n} 个来源',
      'project.library.open': '在素材库中查看',
      'drafts.type.source': '来源',
      'drafts.type.material': '素材',
      'drafts.type.link': '链接',
      'drafts.type.styleCard': '风格卡',
      'drafts.type.voiceSample': '声音样本',
      'drafts.extract.libraryTitle': 'AI 提取研究素材',
      'drafts.extract.styleTitle': 'AI 提取风格参考',
      'drafts.extract.libraryHint': '会为所选项目打开 DSH 会话。在会话中附上研究资料，AI 只提交来源、素材和链接草稿；你在这里接受后才进入素材库。',
      'drafts.extract.styleHint': '会为所选项目打开 DSH 会话。在会话中附上历史文档，AI 只提交带逐字摘录和出处的风格卡、声音样本草稿；你在这里接受后才进入风格库。',
      'drafts.extract.target': '提取到项目',
      'drafts.extract.chooseProject': '选择项目…',
      'drafts.extract.start': '开始 AI 提取',
      'drafts.title.library': 'AI 提取草稿 · 素材库',
      'drafts.title.styles': 'AI 提取草稿 · 风格库',
      'drafts.hint': '这里只是 AI 提议。逐条编辑、接受或拒绝；接受的记录会 pin 到所示项目。',
      'drafts.accept': '接受',
      'drafts.edit': '编辑',
      'drafts.reject': '拒绝',
      'drafts.rejectConfirm': '拒绝这条草稿？依赖它的其他待确认草稿也会一并移除。',
      'drafts.project': '项目',
      'drafts.scope.global': '仅工作台（不关联项目）',
      'drafts.provenance': '出处',
      'drafts.editor.heading': '编辑草稿',
      'drafts.editor.linkTitle': '编辑链接草稿',
      'drafts.editor.chooseSource': '选择来源或来源草稿…',
      'drafts.editor.from': '起点素材',
      'drafts.editor.to': '终点素材',
      'drafts.editor.sourceDraftLabel': '草稿：{title}',
      'drafts.editor.fixedMaterial': '接受的素材默认为收件箱 / 待核实。',
      'project.style': '风格与声音',
      'project.style.hint': '这些参考用于审稿和修订，不会被复制进正文。',
      'project.style.none': '还没有关联风格卡或声音样本。',
      'project.style.styleCards': '风格卡',
      'project.style.voiceSamples': '声音样本',
      'project.style.open': '打开风格库',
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
      .ww-tabs { display: flex; align-items: center; gap: 3px; margin: 0 0 26px; padding: 0; overflow-x: auto; border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.22)); list-style: none; }
      .ww-tab { position: relative; display: inline-flex; flex: none; align-items: center; gap: 7px; margin: 0 0 -1px; padding: 10px 14px 11px; color: var(--dsw-alias-label-secondary, #6f7784); background: transparent; border: 0; border-bottom: 2px solid transparent; border-radius: 8px 8px 0 0; font: inherit; font-size: 13.5px; cursor: pointer; }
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
      .ww-stage-control { display: inline-flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11.5px; line-height: 1.4; }
      .ww-stage-select { width: auto; min-width: 118px; padding: 4px 8px; font-size: 12px; line-height: 1.4; }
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
      .ww-channel-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px; margin-top: 12px; }
      .ww-channel-card { display: flex; flex-direction: column; gap: 9px; min-width: 0; padding: 13px 14px; background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.05)); border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.18)); border-radius: 12px; }
      .ww-channel-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .ww-channel-name { font-size: 13.5px; font-weight: 620; line-height: 1.4; }
      .ww-channel-path { color: var(--dsw-alias-label-tertiary, #8a919c); font-family: Menlo, Monaco, Consolas, "Liberation Mono", monospace; font-size: 11px; line-height: 1.5; overflow-wrap: anywhere; }
      .ww-channel-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: auto; }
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
      .ww-page-section-title { font-size: 19px; }
      .ww-library-toolbar { align-items: flex-start; margin-bottom: 14px; }
      .ww-button-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
      .ww-stats { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 16px; }
      .ww-stat { display: flex; flex-direction: column; min-width: 88px; padding: 10px 15px; background: var(--dsw-alias-bg-layer-1, #fff); border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.22)); border-radius: 12px; }
      .ww-stat strong { font-size: 22px; font-weight: 620; line-height: 1.2; }
      .ww-stat span { margin-top: 4px; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11px; }
      .ww-stat--action { color: inherit; font: inherit; text-align: left; cursor: pointer; }
      .ww-stat--action:hover { border-color: var(--dsw-alias-border-l2, rgba(127,135,148,.36)); background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.06)); }
      .ww-stat--action:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, #4b63d8); outline-offset: 2px; }
      .ww-stat--active { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary, #4b63d8) 45%, transparent); background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4b63d8) 9%, transparent); }
      .ww-filter-row { display: grid; grid-template-columns: minmax(180px, 1fr) repeat(3, minmax(120px, auto)); align-items: center; gap: 8px; margin-bottom: 16px; }
      .ww-filter-row .ww-input { min-width: 0; }
      .ww-filter-select { padding-right: 24px; }
      .ww-select { appearance: auto; }
      .ww-map-card { overflow: hidden; }
      .ww-map-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 12px; margin-top: 10px; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11px; line-height: 1.5; }
      .ww-map-legend--links { margin-top: 7px; }
      .ww-legend-chip { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
      .ww-legend-line { display: inline-block; width: 16px; height: 2px; border-radius: 2px; }
      .ww-form-dot { display: inline-block; width: 8px; height: 8px; flex: none; border-radius: 50%; }
      .ww-form-fill--fact { fill: #4b63d8; background: #4b63d8; }
      .ww-form-fill--quote { fill: #8b5cf6; background: #8b5cf6; }
      .ww-form-fill--data { fill: #0f8a9d; background: #0f8a9d; }
      .ww-form-fill--example { fill: #2e8b68; background: #2e8b68; }
      .ww-form-fill--counterexample { fill: #c94c4c; background: #c94c4c; }
      .ww-form-fill--definition { fill: #b57a1c; background: #b57a1c; }
      .ww-form-fill--question { fill: #d06a2f; background: #d06a2f; }
      .ww-form-fill--idea { fill: #b45b9e; background: #b45b9e; }
      .ww-form-fill--experience { fill: #64748b; background: #64748b; }
      .ww-map-scroll { margin: 6px -2px 0; padding: 4px 0 2px; overflow-x: auto; }
      .ww-map { display: block; font-family: inherit; }
      .ww-map-lane { fill: color-mix(in srgb, var(--dsw-alias-bg-layer-2, #f5f6f8) 72%, transparent); }
      .ww-map-lane--alt { fill: color-mix(in srgb, var(--dsw-alias-bg-layer-2, #f5f6f8) 44%, transparent); }
      .ww-map-group-label { fill: var(--dsw-alias-label-secondary, #68707c); font-size: 10.5px; font-weight: 600; }
      .ww-map-group-count { fill: var(--dsw-alias-label-tertiary, #8a919c); font-size: 10px; }
      .ww-map-edge { fill: none; stroke-linecap: round; transition: opacity .15s ease; }
      .ww-map-edge-label { font-size: 9.5px; paint-order: stroke; stroke: var(--dsw-alias-bg-base, #fff); stroke-width: 3px; stroke-linejoin: round; pointer-events: none; }
      .ww-map-node { cursor: pointer; outline: none; }
      .ww-map-node-box { fill: var(--dsw-alias-bg-layer-1, #fff); stroke: var(--dsw-alias-border-l2, rgba(127,135,148,.3)); stroke-width: 1.2px; }
      .ww-map-node:hover .ww-map-node-box { stroke: var(--dsw-alias-brand-primary, #4b63d8); }
      .ww-map-node--selected .ww-map-node-box { stroke: var(--dsw-alias-brand-primary, #4b63d8); stroke-width: 2.4px; }
      .ww-map-node:focus-visible .ww-map-node-box { stroke: var(--dsw-alias-brand-primary, #4b63d8); stroke-width: 2.4px; }
      .ww-map-node--dim { opacity: .25; }
      .ww-map-node-label { fill: var(--dsw-alias-label-primary, #20242a); font-size: 10.5px; font-weight: 500; pointer-events: none; }
      .ww-map-empty { margin-top: 10px; padding: 32px 14px; color: var(--dsw-alias-label-tertiary, #8a919c); background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.06)); border: 1px dashed var(--dsw-alias-border-l2, rgba(127,135,148,.32)); border-radius: 10px; font-size: 12.5px; text-align: center; }
      .ww-material-list { display: flex; flex-direction: column; margin-top: 8px; }
      .ww-material-row { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px 5px; color: inherit; background: transparent; border: 0; border-top: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.16)); font: inherit; text-align: left; cursor: pointer; }
      .ww-material-row:first-child { border-top: 0; }
      .ww-material-row:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(127,135,148,.08)); }
      .ww-material-row--selected { background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4b63d8) 8%, transparent); }
      .ww-material-row-main { display: flex; flex-direction: column; flex: 1; min-width: 0; gap: 2px; }
      .ww-material-row-title { font-size: 13px; font-weight: 600; line-height: 1.45; overflow-wrap: anywhere; }
      .ww-material-row-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11px; line-height: 1.45; }
      .ww-material-row-source { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 260px; }
      .ww-material-row-link { flex: none; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11px; white-space: nowrap; }
      .ww-dot-sep { color: var(--dsw-alias-label-quaternary, #a9b0ba); }
      .ww-library-detail-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 10px; }
      .ww-detail-head-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }
      .ww-library-detail-title { margin: 0; font-size: 18px; font-weight: 620; line-height: 1.45; overflow-wrap: anywhere; }
      .ww-badges { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
      .ww-material-body { margin: 14px 0 0; font-size: 14px; line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; }
      .ww-detail-facts { display: flex; flex-direction: column; gap: 6px; margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.16)); color: var(--dsw-alias-label-secondary, #68707c); font-size: 12.5px; line-height: 1.6; }
      .ww-detail-facts > div { display: flex; flex-wrap: wrap; align-items: baseline; gap: 7px; }
      .ww-fact-label { flex: none; min-width: 52px; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11.5px; }
      .ww-tag-list { display: inline-flex; flex-wrap: wrap; gap: 5px; }
      .ww-tag { padding: 1px 7px; color: var(--dsw-alias-label-secondary, #68707c); background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.1)); border-radius: 999px; font-size: 11px; line-height: 1.6; }
      .ww-detail-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
      .ww-pin-section { margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.16)); }
      .ww-field-label { margin-bottom: 5px; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11.5px; font-weight: 600; line-height: 1.5; }
      .ww-field-hint { margin: 0 0 8px; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11.5px; line-height: 1.55; }
      .ww-pin-list { display: flex; flex-wrap: wrap; gap: 6px 14px; }
      .ww-pin-choice { display: inline-flex; align-items: center; gap: 5px; color: var(--dsw-alias-label-secondary, #68707c); font-size: 12px; line-height: 1.5; cursor: pointer; }
      .ww-subsection-title { margin: 0 0 6px; font-size: 13px; font-weight: 600; line-height: 1.5; }
      .ww-relations-section { margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.16)); }
      .ww-relation-list { display: flex; flex-direction: column; gap: 8px; margin: 8px 0 0; padding: 0; list-style: none; }
      .ww-relation-row { padding: 8px 10px; background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.06)); border-radius: 10px; }
      .ww-relation-text { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px; font-size: 12.5px; line-height: 1.55; }
      .ww-relation-end { font-weight: 500; overflow-wrap: anywhere; }
      .ww-relation-arrow { color: var(--dsw-alias-label-tertiary, #8a919c); }
      .ww-relation-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin-top: 4px; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11.5px; line-height: 1.45; }
      .ww-relation-kind { font-weight: 600; }
      .ww-relation-note { color: var(--dsw-alias-label-secondary, #68707c); }
      .ww-relation-add { display: grid; grid-template-columns: minmax(120px, 1fr) minmax(100px, auto) minmax(120px, 1fr) auto; align-items: center; gap: 6px; margin-top: 12px; }
      .ww-relation-add .ww-input { min-width: 0; padding: 7px 9px; font-size: 12px; }
      .ww-linkbutton--danger { color: var(--dsw-alias-state-error-primary, #c83c3c); }
      .ww-source-list { display: flex; flex-direction: column; margin-top: 8px; }
      .ww-source-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 10px 0; border-top: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.16)); }
      .ww-source-row:first-child { border-top: 0; }
      .ww-source-main { min-width: 0; }
      .ww-source-title { font-size: 13px; font-weight: 600; line-height: 1.5; overflow-wrap: anywhere; }
      .ww-source-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 10px; margin-top: 3px; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11.5px; line-height: 1.5; }
      .ww-source-link { overflow-wrap: anywhere; }
      .ww-source-note { margin: 5px 0 0; color: var(--dsw-alias-label-secondary, #68707c); font-size: 12px; line-height: 1.55; }
      .ww-source-actions { display: flex; flex: none; flex-wrap: wrap; align-items: center; gap: 8px; }
      .ww-source-pins { margin-top: 8px; }
      .ww-source-pins .ww-field-hint { margin: 2px 0 6px; }
      .ww-source-count { color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11px; white-space: nowrap; }
      .ww-external { color: var(--dsw-alias-brand-primary, #4b63d8); text-decoration: none; overflow-wrap: anywhere; }
      .ww-external:hover { text-decoration: underline; }
      .ww-section-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 18px 0 10px; }
      .ww-section-head--spaced { margin-top: 28px; }
      .ww-modal--wide { width: min(700px, 100%); }
      .ww-style-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
      .ww-style-groups { display: flex; flex-direction: column; gap: 10px; }
      .ww-style-group { border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.2)); border-radius: 13px; background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.04)); }
      .ww-style-group-head { display: flex; width: 100%; align-items: center; gap: 8px; padding: 11px 13px; color: var(--dsw-alias-label-primary, #20242a); font: inherit; text-align: left; background: transparent; border: 0; border-radius: 12px; cursor: pointer; }
      .ww-style-group-head:hover { background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.08)); }
      .ww-style-group-head:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, #4b63d8); outline-offset: -2px; }
      .ww-style-group-caret { width: 14px; flex: none; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 12px; line-height: 1; }
      .ww-style-group-title { font-size: 13px; font-weight: 620; line-height: 1.4; }
      .ww-style-group-count { display: inline-flex; align-items: center; justify-content: center; min-width: 22px; padding: 1px 7px; color: var(--dsw-alias-label-secondary, #68707c); background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.1)); border-radius: 999px; font-size: 11px; line-height: 1.6; }
      .ww-style-grid--grouped { padding: 0 12px 12px; }
      .ww-style-card, .ww-voice-card { display: flex; flex-direction: column; min-width: 0; padding: 18px 18px 14px; background: var(--dsw-alias-bg-layer-1, #fff); border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.22)); border-radius: 15px; }
      .ww-style-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
      .ww-style-card-title { margin: 0; font-size: 15px; font-weight: 610; line-height: 1.45; overflow-wrap: anywhere; }
      .ww-style-field { margin-top: 10px; }
      .ww-style-field-label { color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11px; font-weight: 600; line-height: 1.5; }
      .ww-style-field-text { margin: 3px 0 0; color: var(--dsw-alias-label-secondary, #68707c); font-size: 12.5px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
      .ww-style-excerpt { margin: 12px 0 0; padding: 12px 14px; color: var(--dsw-alias-label-primary, #20242a); background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.06)); border-left: 3px solid var(--dsw-alias-brand-primary, #4b63d8); border-radius: 0 9px 9px 0; font-size: 13px; line-height: 1.75; white-space: pre-wrap; overflow-wrap: anywhere; }
      .ww-style-source { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px; margin-top: 10px; font-size: 12px; line-height: 1.55; }
      .ww-style-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 12px; }
      .ww-style-pair-col { min-width: 0; padding: 10px; background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.06)); border-radius: 10px; }
      .ww-style-pair-text { color: var(--dsw-alias-label-primary, #20242a); }
      .ww-style-pin { margin-top: 14px; padding-top: 10px; }
      .ww-style-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 10px; margin-top: 12px; }
      .ww-extract-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin: 14px 0; padding: 12px 14px; border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.16)); border-radius: 12px; background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.05)); }
      .ww-extract-copy { flex: 1 1 320px; min-width: 240px; }
      .ww-extract-title { margin: 0; color: var(--dsw-alias-label-primary, #20242a); font-size: 13px; font-weight: 600; }
      .ww-extract-copy .ww-section-hint { margin: 4px 0 0; }
      .ww-extract-controls { display: flex; flex: 1 1 360px; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }
      .ww-extract-controls .ww-select { min-width: 220px; max-width: 100%; }
      .ww-drafts { border-color: var(--dsw-alias-brand-primary, #4b63d8); }
      .ww-draft-list { display: flex; flex-direction: column; gap: 10px; margin-top: 10px; }
      .ww-draft-card { padding: 12px; border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.16)); border-radius: 10px; background: var(--dsw-alias-bg-layer-1, rgba(127,135,148,.03)); }
      .ww-draft-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
      .ww-draft-head-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
      .ww-draft-body { margin-top: 8px; }
      .ww-draft-title { color: var(--dsw-alias-label-primary, #20242a); font-size: 13.5px; font-weight: 600; line-height: 1.5; overflow-wrap: anywhere; }
      .ww-draft-meta { margin-top: 3px; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 12px; line-height: 1.55; overflow-wrap: anywhere; }
      .ww-draft-quote { margin: 8px 0 0; padding: 8px 11px; color: var(--dsw-alias-label-primary, #20242a); background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.06)); border-left: 3px solid var(--dsw-alias-brand-primary, #4b63d8); border-radius: 0 8px 8px 0; font-size: 12.5px; line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; }
      .ww-draft-field { margin-top: 6px; font-size: 12.5px; line-height: 1.6; }
      .ww-draft-field-label { color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11px; font-weight: 600; margin-right: 6px; }
      .ww-draft-field-text { color: var(--dsw-alias-label-secondary, #68707c); white-space: pre-wrap; overflow-wrap: anywhere; }
      .ww-draft-provenance { display: flex; flex-wrap: wrap; gap: 5px 10px; margin-top: 8px; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 12px; line-height: 1.55; overflow-wrap: anywhere; }
      .ww-draft-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; margin-top: 10px; }
      .ww-project-material-list { display: flex; flex-direction: column; gap: 6px; margin: 10px 0 0; padding: 0; list-style: none; }
      .ww-project-material { display: flex; align-items: center; gap: 7px; color: var(--dsw-alias-label-secondary, #68707c); font-size: 12.5px; line-height: 1.5; }
      .ww-project-material-title { overflow-wrap: anywhere; }
      .ww-project-source-group { margin: 10px 0; }
      .ww-project-source-link { overflow-wrap: anywhere; }
      .ww-form-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
      .ww-form-chip { display: inline-flex; align-items: center; gap: 5px; padding: 2px 7px; color: var(--dsw-alias-label-secondary, #68707c); background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.1)); border-radius: 999px; font-size: 11px; line-height: 1.6; }
      .ww-project-style-group { margin-top: 10px; }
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
        .ww-library-toolbar { flex-direction: column; align-items: stretch; }
        .ww-filter-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .ww-filter-search { grid-column: 1 / -1; }
        .ww-style-grid { grid-template-columns: minmax(0, 1fr); }
        .ww-style-pair { grid-template-columns: minmax(0, 1fr); }
        .ww-relation-add { grid-template-columns: minmax(0, 1fr); }
      }
      @media (prefers-reduced-motion: reduce) {
        .ww-root * { scroll-behavior: auto !important; transition: none !important; }
      }
      .ww-loop-comments { margin-top: 6px; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11.5px; line-height: 1.5; }
      .ww-loop-comments--blocked { color: var(--dsw-alias-state-warning-primary, #a15c00); }
      .ww-reader { max-width: 1120px; }
      .ww-reader-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 16px; }
      .ww-reader-grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 18px; align-items: start; }
      .ww-reader-article { padding: 28px clamp(18px, 3vw, 34px); }
      .ww-reader-side { position: sticky; top: 16px; display: flex; flex-direction: column; gap: 10px; max-height: calc(100vh - 32px); overflow-y: auto; padding-right: 2px; }
      .ww-reader-side-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
      .ww-comment-tabs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; padding: 3px; background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.08)); border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.18)); border-radius: 10px; }
      .ww-comment-tab { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-width: 0; padding: 6px 8px; color: var(--dsw-alias-label-secondary, #68707c); background: transparent; border: 0; border-radius: 7px; font: inherit; font-size: 12.5px; line-height: 1.5; cursor: pointer; }
      .ww-comment-tab:hover { color: var(--dsw-alias-label-primary, #20242a); }
      .ww-comment-tab[aria-selected="true"] { color: var(--dsw-alias-label-primary, #20242a); background: var(--dsw-alias-bg-layer-1, #fff); font-weight: 600; box-shadow: 0 1px 2px rgba(0, 0, 0, .08); }
      .ww-comment-tab:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, #4b63d8); outline-offset: 2px; }
      .ww-reader-select-hint { margin-top: 2px; }
      .ww-reader-empty { padding: 18px 14px; background: var(--dsw-alias-bg-layer-1, #fff); border: 1px dashed var(--dsw-alias-border-l2, rgba(127,135,148,.32)); border-radius: 12px; }
      .ww-reader-empty-title { margin: 0; font-size: 13px; font-weight: 600; }
      .ww-reader-float { position: fixed; z-index: 20; padding: 6px 12px; color: var(--dsw-alias-label-primary-inverted, #fff); background: var(--dsw-alias-button-primary-fill, #405bcf); border: 0; border-radius: 999px; box-shadow: 0 6px 18px rgba(0, 0, 0, .25); font: inherit; font-size: 12.5px; line-height: 1.5; cursor: pointer; }
      .ww-reader-float:hover { background: var(--dsw-alias-button-primary-hover, #3149b8); }
      .ww-reader-float:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, #4b63d8); outline-offset: 2px; }
      .ww-reader-editor-quote { margin-top: 14px; }
      .ww-reader-editor-quote .ww-comment-quote { margin-top: 5px; -webkit-line-clamp: 6; }
      .ww-comment-group { display: flex; flex-direction: column; gap: 8px; }
      .ww-comment-group-title { margin: 6px 0 2px; color: var(--dsw-alias-label-secondary, #68707c); font-size: 11.5px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; }
      .ww-comment-card { padding: 12px 13px; background: var(--dsw-alias-bg-layer-1, #fff); border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.22)); border-radius: 12px; }
      .ww-comment-card--inline { cursor: pointer; }
      .ww-comment-card--active { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary, #4b63d8) 55%, transparent); box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary, #4b63d8) 14%, transparent); }
      .ww-comment-card--resolved { opacity: .72; }
      .ww-comment-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
      .ww-comment-badges { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; }
      .ww-comment-date { flex: none; color: var(--dsw-alias-label-quaternary, #a9b0ba); font-size: 10.5px; line-height: 1.5; white-space: nowrap; }
      .ww-comment-quote { display: -webkit-box; margin: 0 0 8px; padding: 6px 9px; overflow: hidden; border-left: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary, #4b63d8) 45%, transparent); background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.06)); color: var(--dsw-alias-label-secondary, #68707c); font-size: 12px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 4; }
      .ww-comment-note { margin: 0; color: var(--dsw-alias-label-primary, #20242a); font-size: 13px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
      .ww-comment-resolved-by { color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 10.5px; line-height: 1.4; }
      .ww-comment-replies { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; padding-left: 10px; border-left: 2px solid var(--dsw-alias-border-l1, rgba(127,135,148,.2)); }
      .ww-comment-reply-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 3px; }
      .ww-comment-reply-note { margin: 0; color: var(--dsw-alias-label-primary, #20242a); font-size: 12.5px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
      .ww-comment-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 10px; }
      .ww-comment-actions .ww-linkbutton:disabled { opacity: .5; cursor: default; }
      .ww-wechat { max-width: 1120px; }
      .ww-wechat-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 16px; }
      .ww-wechat-actions { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 16px; }
      .ww-wechat-layout { display: grid; grid-template-columns: minmax(0, 1fr) 430px; gap: 18px; align-items: start; }
      .ww-wechat-side { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
      .ww-wechat-preview-wrap { min-width: 0; padding: 18px; background: var(--dsw-alias-bg-layer-1, #fff); border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.22)); border-radius: 18px; }
      .ww-wechat-preview-label { margin: 0 0 10px; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11.5px; font-weight: 600; letter-spacing: .04em; text-align: center; text-transform: uppercase; }
      .ww-wechat-phone { min-height: 360px; max-height: calc(100vh - 300px); overflow: auto; padding: 20px 18px; color: #333; background: #fff; border: 1px solid rgba(0, 0, 0, .08); border-radius: 14px; box-shadow: 0 8px 28px rgba(0, 0, 0, .08); }
      .ww-wechat-preview { outline: none; }
      .ww-wechat-meta-list { display: flex; flex-direction: column; gap: 8px; margin: 0; }
      .ww-wechat-meta-row { display: grid; grid-template-columns: 72px minmax(0, 1fr); gap: 8px; align-items: baseline; }
      .ww-wechat-meta-label { color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11px; font-weight: 600; }
      .ww-wechat-meta-value { margin: 0; color: var(--dsw-alias-label-primary, #20242a); font-size: 12.5px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
      .ww-wechat-note { margin: 8px 0 0; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11.5px; line-height: 1.6; }
      .ww-wechat-warning { margin: 8px 0 0; padding: 8px 10px; color: var(--dsw-alias-state-warning-primary, #a15c00); background: rgba(161, 92, 0, .08); border: 1px solid rgba(161, 92, 0, .2); border-radius: 8px; font-size: 11.5px; line-height: 1.55; overflow-wrap: anywhere; }
      .ww-wechat-image-list { margin: 8px 0 0; padding-left: 18px; color: var(--dsw-alias-state-warning-primary, #a15c00); font-size: 11.5px; line-height: 1.6; overflow-wrap: anywhere; }
      .ww-wechat-empty { max-width: 720px; padding: 28px; }
      .ww-wechat-empty-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
      .ww-wechat-copy-state { margin: 8px 0 0; color: var(--dsw-alias-brand-primary, #4b63d8); font-size: 12px; line-height: 1.5; }
      .ww-wechat-copy-state--failed { color: var(--dsw-alias-state-error-primary, #c83c3c); }
      .ww-wechat-copy-state--warning { color: var(--dsw-alias-state-warning-primary, #a15c00); }
      .ww-x-image-list { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
      .ww-x-image-row { padding: 10px; background: var(--dsw-alias-bg-layer-1, rgba(127,135,148,.03)); border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.18)); border-radius: 10px; }
      .ww-x-image-row-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .ww-x-image-name { font-size: 11.5px; font-weight: 600; line-height: 1.5; overflow-wrap: anywhere; }
      .ww-x-image-tag { flex: none; padding: 1px 6px; color: var(--dsw-alias-label-secondary, #68707c); background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.1)); border-radius: 999px; font-size: 10px; font-weight: 600; }
      .ww-x-image-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
      .ww-x-auth-account { margin: 0 0 4px; color: var(--dsw-alias-label-primary, #20242a); font-size: 13px; font-weight: 620; line-height: 1.5; overflow-wrap: anywhere; }
      .ww-x-auth-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
      .ww-x-auth-link { color: var(--dsw-alias-brand-primary, #4b63d8); overflow-wrap: anywhere; }
      .ww-x-draft-result { margin-top: 12px; padding: 11px 12px; background: var(--dsw-alias-bg-layer-1, rgba(127,135,148,.03)); border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.18)); border-radius: 10px; }
      .ww-x-draft-success { margin: 0; color: var(--dsw-alias-label-primary, #20242a); font-size: 12.5px; font-weight: 620; line-height: 1.55; overflow-wrap: anywhere; }
      .ww-x-draft-id { margin: 4px 0 0; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11px; line-height: 1.5; overflow-wrap: anywhere; }
      .ww-x-warning-list { margin: 8px 0 0; padding-left: 18px; color: var(--dsw-alias-state-warning-primary, #a15c00); font-size: 11.5px; line-height: 1.6; overflow-wrap: anywhere; }
      @media (max-width: 860px) {
        .ww-wechat-layout { grid-template-columns: minmax(0, 1fr); }
        .ww-wechat-preview-wrap { width: 100%; max-width: 430px; margin: 0 auto; }
        .ww-wechat-phone { max-height: none; }
      }
      .ww-comment-lost { color: var(--dsw-alias-state-warning-primary, #a15c00); font-size: 10.5px; line-height: 1.5; }
      .ww-comment-lost-hint { margin: 6px 0 0; color: var(--dsw-alias-label-tertiary, #8a919c); font-size: 11px; line-height: 1.55; }
      .ww-doc { color: var(--dsw-alias-label-primary, #20242a); font-size: 15px; line-height: 1.85; }
      .ww-doc * { max-width: 100%; }
      .ww-doc-heading { margin: 1.35em 0 .55em; font-weight: 650; line-height: 1.35; letter-spacing: -.01em; }
      .ww-doc-heading:first-child { margin-top: 0; }
      .ww-doc-heading--1 { font-size: 26px; }
      .ww-doc-heading--2 { font-size: 20px; }
      .ww-doc-heading--3 { font-size: 17px; }
      .ww-doc-heading--4, .ww-doc-heading--5, .ww-doc-heading--6 { font-size: 15.5px; }
      .ww-doc-p { margin: 0 0 1em; }
      .ww-doc-p:last-child { margin-bottom: 0; }
      .ww-doc-footnote { color: var(--dsw-alias-label-secondary, #68707c); font-size: 12.5px; line-height: 1.65; }
      .ww-doc-list { margin: 0 0 1em; padding-left: 1.5em; }
      .ww-doc-li { margin: .35em 0; }
      .ww-doc-quote { margin: 0 0 1em; padding: 10px 14px; background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.06)); border-left: 3px solid var(--dsw-alias-border-l2, rgba(127,135,148,.3)); color: var(--dsw-alias-label-secondary, #68707c); }
      .ww-doc-quote p { margin: 0; }
      .ww-doc-code { margin: 0 0 1em; padding: 12px 14px; overflow-x: auto; background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.08)); border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.18)); border-radius: 10px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; line-height: 1.65; white-space: pre; }
      .ww-doc-inline-code { padding: 1px 5px; background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.1)); border-radius: 5px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: .88em; }
      .ww-doc-link { color: var(--dsw-alias-brand-primary, #4b63d8); text-decoration: underline; text-underline-offset: 2px; word-break: break-word; }
      .ww-doc-table-wrap { margin: 0 0 1em; overflow-x: auto; }
      .ww-doc-table { width: 100%; border-collapse: collapse; font-size: 13px; line-height: 1.65; }
      .ww-doc-td { padding: 8px 10px; border: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.2)); vertical-align: top; text-align: left; }
      .ww-doc-tr-head .ww-doc-td { background: var(--dsw-alias-bg-layer-2, rgba(127,135,148,.08)); font-weight: 600; }
      .ww-doc-figure { margin: 0 0 1em; text-align: center; }
      .ww-doc-image { max-width: 100%; height: auto; border-radius: 8px; }
      .ww-doc-image-missing { color: var(--dsw-alias-label-tertiary, #8a919c); }
      .ww-doc-rule { border: 0; border-top: 1px solid var(--dsw-alias-border-l1, rgba(127,135,148,.22)); margin: 1.4em 0; }
      .ww-doc-mark { padding: 0; color: inherit; background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4b63d8) 16%, transparent); border-radius: 3px; cursor: pointer; }
      .ww-doc-mark--active { background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4b63d8) 34%, transparent); }
      .ww-doc-mark--resolved { background: color-mix(in srgb, var(--dsw-alias-label-tertiary, #8a919c) 24%, transparent); }
      .ww-doc-mark--resolved.ww-doc-mark--active { background: color-mix(in srgb, var(--dsw-alias-label-secondary, #68707c) 36%, transparent); }
      @media (max-width: 900px) {
        .ww-reader-grid { grid-template-columns: minmax(0, 1fr); }
        .ww-reader-side { position: static; max-height: none; overflow: visible; }
      }
      @media (max-width: 760px) {
        .ww-reader-head { flex-direction: column; gap: 10px; }
        .ww-reader-article { padding: 20px 16px; }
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

    function FormField({ id, label, value, onChange, placeholder, multiline, rows, options, hint, required, maxLength }) {
      let control
      if (options) {
        control = h('select', { id: id, className: 'ww-input ww-select', value: value == null ? '' : value, required: Boolean(required), onChange: function (event) { onChange(event.target.value) } },
          options.map(function (option) { return h('option', { key: option.value, value: option.value }, option.label) }),
        )
      } else if (multiline) {
        control = h('textarea', { id: id, className: 'ww-textarea', value: value == null ? '' : value, onChange: function (event) { onChange(event.target.value) }, placeholder: placeholder || '', rows: rows || 4, maxLength: maxLength || 6000, required: Boolean(required) })
      } else {
        control = h('input', { id: id, className: 'ww-input', value: value == null ? '' : value, onChange: function (event) { onChange(event.target.value) }, placeholder: placeholder || '', maxLength: maxLength || 2000, required: Boolean(required) })
      }
      return h('div', { className: 'ww-form-row' },
        h('label', { className: 'ww-label', htmlFor: id }, label, required ? ' *' : ''),
        control,
        hint ? h('p', { className: 'ww-field-hint' }, hint) : null,
      )
    }

    function ConceptMap({ t, materials, links, selectedId, onSelect }) {
      const layout = layoutConceptMap(materials, links)
      if (layout.nodes.length === 0) return h('div', { className: 'ww-map-empty' }, t('library.map.empty'))
      const connected = {}
      if (selectedId) {
        layout.edges.forEach(function (edge) {
          if (edge.fromMaterialId === selectedId) connected[edge.toMaterialId] = true
          if (edge.toMaterialId === selectedId) connected[edge.fromMaterialId] = true
        })
      }
      const hasSelection = layout.nodes.some(function (node) { return node.id === selectedId })
      return h('div', { className: 'ww-map-scroll' },
        h('svg', {
          className: 'ww-map',
          width: layout.width,
          height: layout.height,
          viewBox: '0 0 ' + layout.width + ' ' + layout.height,
          role: 'group',
          'aria-label': t('library.map.title'),
          onClick: function (event) { if (event.target === event.currentTarget) onSelect(null) },
        },
          h('defs', null, LINK_KINDS.map(function (kind) {
            return h('marker', { key: kind, id: 'ww-arrow-' + kind, viewBox: '0 0 8 8', refX: 7, refY: 3, markerWidth: 7, markerHeight: 7, orient: 'auto' },
              h('path', { d: 'M0,0 L0,6 L8,3 z', fill: LINK_COLORS[kind] }),
            )
          })),
          layout.groups.map(function (group, index) {
            return h('rect', {
              key: 'lane-' + group.form,
              x: group.x - 4,
              y: 0,
              width: layout.nodeW + 8,
              height: layout.height - 8,
              rx: 12,
              className: 'ww-map-lane' + (index % 2 === 1 ? ' ww-map-lane--alt' : ''),
              onClick: function () { onSelect(null) },
            })
          }),
          layout.groups.map(function (group) {
            return h('g', { key: 'label-' + group.form },
              h('text', { x: group.x + 2, y: 22, className: 'ww-map-group-label' }, t('library.form.' + group.form)),
              h('text', { x: group.x + layout.nodeW - 2, y: 22, textAnchor: 'end', className: 'ww-map-group-count' }, String(group.count)),
            )
          }),
          layout.edges.map(function (edge) {
            const active = !hasSelection || edge.fromMaterialId === selectedId || edge.toMaterialId === selectedId
            const color = LINK_COLORS[edge.kind] || LINK_COLORS.related
            const label = t('library.link.' + edge.kind)
            return h('g', { key: edge.id, className: 'ww-map-edge-group' },
              h('path', {
                d: edge.d,
                className: 'ww-map-edge',
                style: { stroke: color, opacity: active ? 0.95 : 0.18, strokeWidth: active ? 2 : 1.3 },
                markerEnd: 'url(#ww-arrow-' + edge.kind + ')',
              }, h('title', null, label + (edge.link.note ? ': ' + edge.link.note : ''))),
              hasSelection && active ? h('text', { x: edge.labelX, y: edge.labelY, textAnchor: 'middle', className: 'ww-map-edge-label', style: { fill: color } }, shortLabel(label, 10)) : null,
            )
          }),
          layout.nodes.map(function (node) {
            const selected = node.id === selectedId
            const active = !hasSelection || selected || Boolean(connected[node.id])
            const material = node.material
            return h('g', {
              key: node.id,
              className: 'ww-map-node' + (selected ? ' ww-map-node--selected' : '') + (active ? '' : ' ww-map-node--dim'),
              transform: 'translate(' + node.x + ',' + node.y + ')',
              role: 'button',
              tabIndex: 0,
              'aria-label': material.title + ' · ' + t('library.form.' + node.form),
              onClick: function () { onSelect(node.id) },
              onKeyDown: function (event) {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  onSelect(node.id)
                }
              },
            },
              h('title', null, material.title),
              h('rect', { x: 0, y: 0, width: node.w, height: node.h, rx: 9, className: 'ww-map-node-box' }),
              h('rect', { x: 0, y: 0, width: 4, height: node.h, rx: 2, className: 'ww-form-fill ww-form-fill--' + node.form }),
              h('text', { x: 12, y: 23, className: 'ww-map-node-label' }, shortLabel(material.title, 10)),
            )
          }),
        ),
      )
    }

    function PinChecks({ t, kind, item, projects, onToggle }) {
      const live = (projects || []).filter(function (project) { return !project.archivedAt && !project.deletedAt })
      if (live.length === 0) return h('p', { className: 'ww-section-hint' }, t('library.detail.noProjects'))
      const selected = item.projectIds || []
      return h('div', { className: 'ww-pin-list' }, live.map(function (project) {
        return h('label', { key: project.id, className: 'ww-pin-choice' },
          h('input', { type: 'checkbox', checked: selected.includes(project.id), onChange: function (event) { onToggle(kind, item.id, project.id, event.target.checked) } }),
          h('span', null, project.title),
        )
      }))
    }

    function promptFor(kind, project) {
      if (kind === 'extract-style-global') {
        return '请加载 writing-workbench skill，做一次工作台级 AI Style 提取，不关联任何 Project。不要读取其他项目的私有 Library、Styles 或候选，只分析我在本次会话附上的历史文档或指定的可读文件。如果还没有可读附件，先等我提供。只使用 writing_workbench 的 save-extraction-draft，并且不要传 projectId；不要直接调用 save-style-card、save-voice-sample，也不要接受或拒绝草稿。只把我自己的历史写作提炼为 recordType: "voiceSample"（逐字 excerpt、sourceTitle、sourceLocator，并按语体填写 register：conversational、reflective、explaining、argumentative、narrative 或 other）；所有可迁移写法用 recordType: "styleCard"，每张卡必须有逐字 excerpt、title、sourceTitle、sourceLocator，并按实际内容填写 dimension、context、effect、annotation、move、avoid、whenNotToUse；没有真实的 before/after 对照就不要填。外部作者的文章只能生成 styleCard，不能生成 voiceSample。不要猜测原文、不要逐句拆卡、不要把整篇文档写入草稿。这些是工作台级草稿，不 pin 任何项目；保存后告诉我数量和内容，让我在工作台的 Styles 页确认。'
      }
      if (kind === 'extract-library-global') {
        return '请加载 writing-workbench skill，做一次工作台级 AI Library 提取，不关联任何 Project。不要读取其他项目的私有 Library、Styles、候选或历史，只分析我在本次会话附上的研究资料或指定的可读文件。如果还没有可读附件，先等我提供。只使用 writing_workbench 的 save-extraction-draft，并且不要传 projectId；不要直接调用 save-source、save-material、link-materials，也不要接受或拒绝草稿。做自包含的工作台级草稿：先为文档创建 recordType: "source" 草稿；再为可复用证据创建 recordType: "material" 草稿，必须填写 title、body、locator，并只使用 sourceDraftId 引用刚创建的来源草稿，不要引用任何项目记录，form、note、tags 按实际内容填写；接受前它们只是草稿，status/confidence 固定为 inbox/unverified，不要声称已核实。需要表达关系时创建 recordType: "link" 草稿，使用 linkKind 和 fromDraftId/toDraftId 引用刚创建的素材草稿，不要引用项目素材。不要把整篇文档逐句拆成素材，也不要把整篇文档写入草稿。这些是工作台级草稿，不 pin 任何项目；保存后告诉我数量和内容，让我在工作台的 Library 页确认。'
      }
      const id = project.id
      const title = project.title
      const preface = '请加载 writing-workbench skill，打开写作工作台项目「' + title + '」（id: ' + id + '）。先调用 writing_workbench 的 state，传入 projectId: "' + id + '"，再读取最新项目文件和生效规则。只按返回的当前项目状态工作。'
      if (kind === 'extract-style') {
        return preface + ' 做一次 AI Style 提取。先用 state 读取当前项目的风格库和待确认草稿；如果这次会话还没有可读的附件或文件，就先等我在会话中附上我的历史文档。只从附件/指定文档中提取，不要猜测原文。只使用 writing_workbench 的 save-extraction-draft（不要直接调用 save-style-card、save-voice-sample，也不要接受或拒绝草稿），projectId 用上面的 id。只把我自己的历史写作提炼为 recordType: "voiceSample"（逐字 excerpt、sourceTitle、sourceLocator，并按语体填写 register：conversational、reflective、explaining、argumentative、narrative 或 other）；所有可迁移写法用 recordType: "styleCard"，每张卡必须有逐字 excerpt、title、sourceTitle、sourceLocator，并按实际内容填写 dimension、context、effect、annotation、move、avoid、whenNotToUse；没有真实的 before/after 对照就不要填。外部作者的文章只能生成 styleCard，不能生成 voiceSample。聚焦高价值且不重复的卡片，不要逐句拆卡，也不要把整篇文档写入草稿。每张草稿保存后，告诉我数量并让我在工作台的 Styles 页确认。'
      }
      if (kind === 'extract-library') {
        return preface + ' 做一次 AI Library 提取。先用 state 读取当前项目的 Library 和待确认草稿；如果这次会话还没有可读的附件或文件，就先等我在会话中附上研究资料。只从附件/指定文档中提取，不要编造引文、来源或定位。只使用 writing_workbench 的 save-extraction-draft（不要直接调用 save-source、save-material、link-materials，也不要接受或拒绝草稿），projectId 用上面的 id。先为文档创建 recordType: "source" 草稿（或引用当前项目可见的现有 sourceId）；再为可复用证据创建 recordType: "material" 草稿，必须填写 title、body、locator，并只使用 sourceId 或 sourceDraftId 之一，form、note、tags 按实际内容填写；接受前它们只是草稿，status/confidence 固定为 inbox/unverified，不要声称已核实。需要表达关系时创建 recordType: "link" 草稿，使用 linkKind 和 fromMaterialId/fromDraftId、toMaterialId/toDraftId（现有素材必须已 pin 到本项目；草稿端点用 save-extraction-draft 返回的素材草稿 id）。不要把整篇文档逐句拆成素材，也不要把整篇文档写入草稿。保存后在会话中告诉我数量和内容，让我在工作台的 Library 页确认。'
      }
      if (kind === 'review') {
        return preface + ' 做一轮审稿：先读本项目关联的 Library 素材、链接和风格卡，以及 reviews/comments.json（如存在）；先不改正文，按 skill 的 Review rubric 写一份 reviews/ 报告，事实与风格分开，每条发现带定位、严重度、理由和最小修复。按 skill 用 writing_workbench 的 save-review-comment 创建少量 AI 批注：高影响且有具体原文位置的发现用 target: "selection" + 逐字纯文本 quote，最多一条整篇总结用 target: "article"；不要重复已有未解决批注，不要逐句批注。审稿阶段不要修改或删除我的批注，不要回复或解决任何已有批注；只能创建 AI 批注，必要时用 save-review-comment 的 id 修正你自己的 AI 批注。按 skill 在审稿后提出至多 3 条规则候选并等我确认。'
      }
      if (kind === 'revise') {
        return preface + ' 做一次修订：先读当前正文、reviews/comments.json（如存在）和最新审稿报告，并查看本项目 pin 的素材和风格参考。未解决的批注（包括我写的和 AI 写的）就是我已经给出的具体修订要求：逐条处理并回应，不要再等我逐条挑选；如果我这次也写了具体修订说明，以我这次的要求加上未解决批注为准。如果我既没有给出具体修订要求、也没有未解决批注，而只有最新审稿报告，就先把报告中的发现列出来让我选择，不要先改正文。处理每条未解决批注后，用 writing_workbench 的 save-review-comment 回写结果：已实际改正文并解决该批注的，传 id 和 commentStatus: "resolved"（可附 reply 说明改动）；拒绝或暂缓的，传 id 和 reply 说明理由，但不要传 commentStatus，让它保持未解决。不要创建或删除批注，不要重新打开已解决的批注，也不要修改别人的批注内容。只改对应部分，先做结构/证据层修订再做句子层，给我回应表，并按 skill 的 revise 阶段更新阶段与下一步。'
      }
      if (kind === 'wechat') {
        return preface + ' 从最新 article.md 生成微信公众号发布包到 publish/wechat/，保留事实与限定条件，把 publish/wechat/article.md 适配成适合手机阅读的公众号稿（不降低技术深度）。完成后提示我在工作台项目页打开「微信发布包」本地预览，检查并复制到公众号编辑器；不要声称自动发布，md.doocs.org 仅作为可选备选。'
      }
      if (kind === 'x-articles') {
        return preface + ' 从最新 article.md 生成 X Articles 发布包到 publish/x-articles/，保留事实与限定条件，把 publish/x-articles/article.md 适配成适合 X Articles 阅读的长文（不降低技术深度），并确认 meta.json 的 title/cover/source。完成后提示我在工作台项目页打开「X Articles 发布包」本地预览，检查后复制到 X Articles 编辑器，并在 X 中人工补充封面、图片和原生代码块/表格；不要声称自动发布到 X。'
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

    function shortLabel(value, max) {
      const characters = Array.from(String(value || '').replace(/\s+/g, ' ').trim())
      if (characters.length <= max) return characters.join('')
      return characters.slice(0, max - 1).join('') + '…'
    }

    function safeExternalUrl(value) {
      const text = String(value || '').trim()
      return /^(?:https?:\/\/|mailto:)/i.test(text) ? text : ''
    }

    function toggleSelectedId(previous, id) {
      return !id || previous === id ? null : id
    }

    function tagsFromText(value) {
      return String(value || '').split(/[,，\n]+/).map(function (tag) { return tag.trim() }).filter(Boolean).slice(0, 50)
    }

    function materialNeedsAttention(material) {
      if (!material) return false
      return material.status === 'inbox' || ['single-source', 'unverified', 'disputed'].includes(material.confidence)
    }

    function sourcesForProject(sources, materials, projectId) {
      const referenced = new Set()
      for (const material of materials || []) {
        if (material && material.sourceId && (material.projectIds || []).includes(projectId)) referenced.add(material.sourceId)
      }
      return (sources || []).filter(function (source) {
        return source && ((source.projectIds || []).includes(projectId) || referenced.has(source.id))
      })
    }

    function filterMaterials(materials, filters) {
      const search = String(filters && filters.search ? filters.search : '').trim().toLowerCase()
      const form = filters && filters.form && filters.form !== 'all' ? filters.form : ''
      const status = filters && filters.status && filters.status !== 'all' ? filters.status : ''
      const projectId = filters && filters.projectId && filters.projectId !== 'all' ? filters.projectId : ''
      const attentionOnly = Boolean(filters && filters.attentionOnly)
      return (materials || []).filter(function (material) {
        if (!material || typeof material !== 'object') return false
        if (form && material.form !== form) return false
        if (status && material.status !== status) return false
        if (projectId && !(material.projectIds || []).includes(projectId)) return false
        if (attentionOnly && !materialNeedsAttention(material)) return false
        if (!search) return true
        const haystack = [
          material.title, material.body, material.note, material.locator,
          (material.tags || []).join(' '),
        ].join(' ').toLowerCase()
        return haystack.includes(search)
      })
    }

    function filterStyleCards(cards, filters) {
      const search = String(filters && filters.search ? filters.search : '').trim().toLowerCase()
      const dimension = filters && filters.dimension && filters.dimension !== 'all' ? filters.dimension : ''
      const projectId = filters && filters.projectId && filters.projectId !== 'all' ? filters.projectId : ''
      return (cards || []).filter(function (card) {
        if (!card || typeof card !== 'object') return false
        if (dimension && card.dimension !== dimension) return false
        if (projectId && !(card.projectIds || []).includes(projectId)) return false
        if (!search) return true
        const haystack = [
          card.title, card.context, card.effect, card.excerpt, card.sourceTitle,
          card.annotation, card.move, card.avoid, card.whenNotToUse,
          card.beforeText, card.afterText, (card.tags || []).join(' '),
        ].join(' ').toLowerCase()
        return haystack.includes(search)
      })
    }

    function groupStyleCardsByDimension(cards) {
      const groups = STYLE_DIMENSIONS.map(function (dimension) { return { dimension: dimension, cards: [] } })
      const byDimension = {}
      groups.forEach(function (group) { byDimension[group.dimension] = group })
      ;(cards || []).forEach(function (card) {
        if (!card || typeof card !== 'object') return
        const dimension = STYLE_DIMENSIONS.includes(card.dimension) ? card.dimension : 'other'
        byDimension[dimension].cards.push(card)
      })
      return groups.filter(function (group) { return group.cards.length > 0 })
    }

    function groupVoiceSamplesByRegister(samples) {
      const groups = VOICE_REGISTERS.map(function (register) { return { register: register, samples: [] } })
      const byRegister = {}
      groups.forEach(function (group) { byRegister[group.register] = group })
      ;(samples || []).forEach(function (sample) {
        if (!sample || typeof sample !== 'object') return
        const register = VOICE_REGISTERS.includes(sample.register) ? sample.register : 'other'
        byRegister[register].samples.push(sample)
      })
      return groups.filter(function (group) { return group.samples.length > 0 })
    }

    function reviewNormalizeText(value) {
      return String(value || '').replace(/\s+/g, ' ').trim()
    }

    function appendReviewSegments(target, segments) {
      ;(segments || []).forEach(function (segment) {
        if (!segment || !segment.text) return
        const last = target[target.length - 1]
        if (last && last.bold === segment.bold && last.italic === segment.italic && last.code === segment.code && last.strike === segment.strike && last.href === segment.href) {
          last.text += segment.text
        } else {
          target.push({
            text: segment.text,
            bold: Boolean(segment.bold),
            italic: Boolean(segment.italic),
            code: Boolean(segment.code),
            strike: Boolean(segment.strike),
            href: segment.href || '',
          })
        }
      })
    }

    function reviewBracketEnd(text, openIndex, openChar, closeChar) {
      let depth = 0
      for (let index = openIndex; index < text.length; index++) {
        if (text[index] === '\\') {
          index += 1
          continue
        }
        if (text[index] === openChar) depth += 1
        else if (text[index] === closeChar) {
          depth -= 1
          if (depth === 0) return index
        }
      }
      return -1
    }

    function readReviewLink(text, start) {
      if (text[start] !== '[') return null
      const closeLabel = reviewBracketEnd(text, start, '[', ']')
      if (closeLabel < 0 || text[closeLabel + 1] !== '(') return null
      const closeUrl = reviewBracketEnd(text, closeLabel + 1, '(', ')')
      if (closeUrl < 0) return null
      let url = text.slice(closeLabel + 2, closeUrl).trim()
      if (url.startsWith('<') && url.endsWith('>')) url = url.slice(1, -1)
      return { label: text.slice(start + 1, closeLabel), url: url, end: closeUrl + 1 }
    }

    function reviewFindSingleAsterisk(text, from) {
      for (let index = from; index < text.length; index++) {
        if (text[index] === '\\') {
          index += 1
          continue
        }
        if (text[index] === '*' && text[index - 1] !== '*' && text[index + 1] !== '*') return index
      }
      return -1
    }

    function parseReviewInline(text, style) {
      const base = style || {}
      const source = String(text || '')
      const out = []
      let buffer = ''
      let index = 0
      function flush() {
        if (!buffer) return
        appendReviewSegments(out, [{
          text: buffer,
          bold: Boolean(base.bold),
          italic: Boolean(base.italic),
          code: Boolean(base.code),
          strike: Boolean(base.strike),
          href: base.href || '',
        }])
        buffer = ''
      }
      function nested(inner, extra) {
        flush()
        appendReviewSegments(out, parseReviewInline(inner, Object.assign({}, base, extra)))
      }
      while (index < source.length) {
        const ch = source[index]
        if (ch === '\\' && index + 1 < source.length) {
          buffer += source[index + 1]
          index += 2
          continue
        }
        if (ch === '`') {
          let run = 1
          while (source[index + run] === '`') run += 1
          const marker = source.slice(index, index + run)
          const close = source.indexOf(marker, index + run)
          if (close >= 0) {
            flush()
            appendReviewSegments(out, [{
              text: source.slice(index + run, close),
              bold: Boolean(base.bold),
              italic: Boolean(base.italic),
              code: true,
              strike: Boolean(base.strike),
              href: base.href || '',
            }])
            index = close + run
            continue
          }
          buffer += marker
          index += run
          continue
        }
        if (ch === '!' && source[index + 1] === '[') {
          const image = readReviewLink(source, index + 1)
          if (image) {
            flush()
            appendReviewSegments(out, parseReviewInline(image.label, base))
            index = image.end
            continue
          }
        }
        if (ch === '[') {
          const link = readReviewLink(source, index)
          if (link) {
            const href = safeExternalUrl(link.url)
            nested(link.label, { href: href || base.href || '' })
            index = link.end
            continue
          }
        }
        if (ch === '*' && source[index + 1] === '*' && source[index + 2] !== '*') {
          const close = source.indexOf('**', index + 2)
          if (close > index + 2) {
            nested(source.slice(index + 2, close), { bold: true })
            index = close + 2
            continue
          }
        }
        if (ch === '*' && source[index + 1] !== '*') {
          const close = reviewFindSingleAsterisk(source, index + 1)
          if (close > index + 1) {
            nested(source.slice(index + 1, close), { italic: true })
            index = close + 1
            continue
          }
        }
        if (ch === '~' && source[index + 1] === '~' && source[index + 2] !== '~') {
          const close = source.indexOf('~~', index + 2)
          if (close > index + 2) {
            nested(source.slice(index + 2, close), { strike: true })
            index = close + 2
            continue
          }
        }
        buffer += ch
        index += 1
      }
      flush()
      return out
    }

    function reviewTableCells(line) {
      let text = String(line || '').trim()
      if (text.startsWith('|')) text = text.slice(1)
      if (text.endsWith('|') && !text.endsWith('\\|')) text = text.slice(0, -1)
      const cells = []
      let current = ''
      let inCode = false
      for (let index = 0; index < text.length; index++) {
        const ch = text[index]
        if (ch === '\\' && index + 1 < text.length) {
          current += ch + text[index + 1]
          index += 1
          continue
        }
        if (ch === '`') {
          inCode = !inCode
          current += ch
          continue
        }
        if (ch === '|' && !inCode) {
          cells.push(current.trim())
          current = ''
          continue
        }
        current += ch
      }
      cells.push(current.trim())
      return cells
    }

    function reviewIsTableSeparator(line) {
      if (String(line || '').indexOf('|') < 0) return false
      const cells = reviewTableCells(line)
      return cells.length > 0 && cells.every(function (cell) { return /^:?-{3,}:?$/.test(cell) })
    }

    function reviewStandaloneImage(line) {
      const match = String(line || '').trim().match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)$/)
      if (!match) return null
      return { alt: match[1], src: match[2] }
    }

    function reviewLineStartsBlock(lines, at) {
      const line = lines[at]
      if (!line || !line.trim()) return false
      if (/^\s*(```+|~~~+)/.test(line)) return true
      if (/^#{1,6}\s+/.test(line)) return true
      if (/^\s*>/.test(line)) return true
      if (/^\s*([-*+]|\d+\.)\s+/.test(line)) return true
      if (/^\s*\[\^[^\]]+\]:/.test(line)) return true
      if (/^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line)) return true
      if (reviewStandaloneImage(line)) return true
      if (line.includes('|') && at + 1 < lines.length && reviewIsTableSeparator(lines[at + 1])) return true
      return false
    }

    function parseReviewDocument(markdown) {
      const lines = String(markdown || '').replace(/\r\n?/g, '\n').split('\n')
      const nodes = []
      const blocks = []
      let cursor = 0
      function addBlock(type, text, segments, extra) {
        const block = Object.assign({ index: blocks.length, type: type, text: text, segments: segments, start: 0, end: 0 }, extra || {})
        blocks.push(block)
        return block
      }
      function addTextBlock(blockType, raw, extra) {
        const segments = parseReviewInline(reviewNormalizeText(raw), {})
        const plain = segments.map(function (segment) { return segment.text }).join('')
        return addBlock(blockType, plain, segments, extra)
      }
      function addInlineNode(nodeType, blockType, raw, extraNode) {
        const block = addTextBlock(blockType, raw)
        nodes.push(Object.assign({ type: nodeType, block: block }, extraNode || {}))
        return block
      }
      while (cursor < lines.length) {
        const line = lines[cursor]
        if (!line.trim()) {
          cursor += 1
          continue
        }
        const fence = line.match(/^\s*(```+|~~~+)\s*(.*)$/)
        if (fence) {
          const marker = fence[1][0]
          const markerLength = fence[1].length
          const closePattern = new RegExp('^\\s*' + marker + '{' + markerLength + ',}\\s*$')
          const codeLines = []
          cursor += 1
          while (cursor < lines.length && !closePattern.test(lines[cursor])) {
            codeLines.push(lines[cursor])
            cursor += 1
          }
          if (cursor < lines.length) cursor += 1
          const codeBlock = addBlock('code', codeLines.join('\n'), null)
          nodes.push({ type: 'code', block: codeBlock, language: fence[2].trim() })
          continue
        }
        const heading = line.match(/^(#{1,6})\s+(.+?)\s*$/)
        if (heading) {
          let title = heading[2]
          if (/\s#+\s*$/.test(title)) title = title.replace(/\s+#+\s*$/, '')
          addInlineNode('heading', 'heading', title, { level: heading[1].length })
          cursor += 1
          continue
        }
        if (/^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
          nodes.push({ type: 'rule' })
          cursor += 1
          continue
        }
        const image = reviewStandaloneImage(line)
        if (image) {
          nodes.push({ type: 'image', alt: image.alt, src: image.src })
          cursor += 1
          continue
        }
        if (line.includes('|') && cursor + 1 < lines.length && reviewIsTableSeparator(lines[cursor + 1])) {
          const headerCells = reviewTableCells(line)
          const separatorCells = reviewTableCells(lines[cursor + 1])
          const columnCount = Math.max(headerCells.length, separatorCells.length)
          const align = []
          for (let column = 0; column < columnCount; column++) {
            const marker = separatorCells[column] || ''
            const left = marker.startsWith(':')
            const right = marker.endsWith(':')
            align.push(left && right ? 'center' : right ? 'right' : left ? 'left' : '')
          }
          function addRow(cells, header) {
            const rowCells = []
            for (let column = 0; column < columnCount; column++) {
              const raw = cells[column] === undefined ? '' : cells[column]
              rowCells.push(addTextBlock('table-cell', raw, { header: header, align: align[column] || '' }))
            }
            return { header: header, cells: rowCells }
          }
          const rows = [addRow(headerCells, true)]
          cursor += 2
          while (cursor < lines.length && lines[cursor].trim() && lines[cursor].includes('|')) {
            rows.push(addRow(reviewTableCells(lines[cursor]), false))
            cursor += 1
          }
          nodes.push({ type: 'table', rows: rows })
          continue
        }
        if (/^\s*>/.test(line)) {
          const quoteLines = []
          while (cursor < lines.length && /^\s*>/.test(lines[cursor])) {
            quoteLines.push(lines[cursor].replace(/^\s*>\s?/, ''))
            cursor += 1
          }
          const text = reviewNormalizeText(quoteLines.join(' '))
          if (text) addInlineNode('quote', 'quote', text, {})
          continue
        }
        if (/^\s*\[\^[^\]]+\]:/.test(line)) {
          addInlineNode('paragraph', 'paragraph', line, { footnote: true })
          cursor += 1
          continue
        }
        const listMatch = line.match(/^\s*([-*+]|(\d+)\.)\s+(.*)$/)
        if (listMatch) {
          const ordered = Boolean(listMatch[2])
          const items = []
          while (cursor < lines.length) {
            const itemMatch = lines[cursor].match(/^\s*([-*+]|(\d+)\.)\s+(.*)$/)
            if (!itemMatch || Boolean(itemMatch[2]) !== ordered) break
            items.push(addTextBlock('list-item', itemMatch[3]))
            cursor += 1
          }
          nodes.push({ type: 'list', ordered: ordered, items: items })
          continue
        }
        const paragraph = [line]
        cursor += 1
        while (cursor < lines.length && lines[cursor].trim() && !reviewLineStartsBlock(lines, cursor)) {
          paragraph.push(lines[cursor])
          cursor += 1
        }
        const text = reviewNormalizeText(paragraph.join(' '))
        if (text) addInlineNode('paragraph', 'paragraph', text, {})
      }
      let offset = 0
      blocks.forEach(function (block, blockIndex) {
        if (blockIndex > 0) offset += 2
        block.start = offset
        block.end = offset + block.text.length
        offset = block.end
      })
      const plainText = blocks.map(function (block) { return block.text }).join('\n\n')
      return { nodes: nodes, blocks: blocks, plainText: plainText }
    }

    function reviewFindOccurrences(text, needle) {
      if (!needle) return []
      const out = []
      let position = 0
      while (position <= text.length - needle.length) {
        const found = text.indexOf(needle, position)
        if (found < 0) break
        out.push(found)
        position = found + 1
        if (out.length >= 200) break
      }
      return out
    }

    function reviewLongestPrefixMatch(plainText, start, prefix) {
      let matched = 0
      while (matched < prefix.length && start - 1 - matched >= 0 && prefix[prefix.length - 1 - matched] === plainText[start - 1 - matched]) matched += 1
      return matched
    }

    function reviewLongestSuffixMatch(plainText, end, suffix) {
      let matched = 0
      while (matched < suffix.length && end + matched < plainText.length && suffix[matched] === plainText[end + matched]) matched += 1
      return matched
    }

    function locateReviewComment(comment, plainText) {
      if (!comment || comment.target !== 'selection') return { located: true, start: null, end: null }
      const text = String(plainText || '')
      const rawQuote = String(comment.quote || '')
      if (!rawQuote) return { located: false, start: null, end: null }
      let needle = rawQuote
      let candidates = reviewFindOccurrences(text, needle)
      if (candidates.length === 0) {
        const parsed = parseReviewDocument(rawQuote)
        if (parsed.plainText && parsed.plainText !== needle) {
          needle = parsed.plainText
          candidates = reviewFindOccurrences(text, needle)
        }
      }
      if (candidates.length === 0) {
        const collapsed = reviewNormalizeText(rawQuote)
        if (collapsed && collapsed !== needle) {
          needle = collapsed
          candidates = reviewFindOccurrences(text, needle)
        }
      }
      if (candidates.length === 0) return { located: false, start: null, end: null }
      let bestStart = candidates[0]
      if (candidates.length > 1) {
        const prefix = typeof comment.prefix === 'string' ? comment.prefix : ''
        const suffix = typeof comment.suffix === 'string' ? comment.suffix : ''
        let bestScore = -1
        let bestDistance = Infinity
        candidates.forEach(function (start) {
          const end = start + needle.length
          const score = reviewLongestPrefixMatch(text, start, prefix) + reviewLongestSuffixMatch(text, end, suffix)
          const distance = typeof comment.start === 'number' ? Math.abs(start - comment.start) : Infinity
          if (score > bestScore || (score === bestScore && distance < bestDistance)) {
            bestStart = start
            bestScore = score
            bestDistance = distance
          }
        })
      }
      return { located: true, start: bestStart, end: bestStart + needle.length }
    }

    function resolveReviewComments(comments, plainText) {
      return (Array.isArray(comments) ? comments : []).map(function (comment) {
        const range = locateReviewComment(comment, plainText)
        return { comment: comment, located: Boolean(range.located), start: range.start, end: range.end }
      })
    }

    function reviewCommentCounts(comments) {
      const counts = { open: 0, resolved: 0, total: 0 }
      ;(Array.isArray(comments) ? comments : []).forEach(function (comment) {
        if (!comment || typeof comment !== 'object') return
        if (comment.status === 'open') counts.open += 1
        else if (comment.status === 'resolved') counts.resolved += 1
      })
      counts.total = counts.open + counts.resolved
      return counts
    }

    function reviewRangesForBlock(block, resolved, status) {
      const wanted = status || 'open'
      const ranges = []
      if (!block || !(block.end > block.start)) return ranges
      ;(resolved || []).forEach(function (entry) {
        if (!entry || !entry.located || entry.comment.status !== wanted) return
        if (entry.start === null || entry.start === undefined) return
        const start = Math.max(entry.start, block.start)
        const end = Math.min(entry.end, block.end)
        if (end > start) {
          ranges.push({
            id: entry.comment.id,
            status: entry.comment.status,
            start: start - block.start,
            end: end - block.start,
          })
        }
      })
      return ranges
    }

    function reviewImageUrl(projectId, src) {
      const value = String(src || '').trim()
      if (!value) return ''
      if (/^https?:\/\//i.test(value)) return value
      if (/^\/\//.test(value)) return ''
      if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return ''
      if (value.startsWith('/')) return ''
      const relative = value.replace(/^\.\//, '')
      if (relative.split(/[\\/]+/).some(function (segment) { return segment === '..' })) return ''
      return API_ASSET + '?projectId=' + encodeURIComponent(projectId) + '&path=' + encodeURIComponent(relative)
    }

    function reviewSelectionAnchor(root, selectedRange, plainText) {
      if (!root || !selectedRange || selectedRange.collapsed) return null
      function pointAt(node, offset) {
        if (!node || !root.contains(node)) return null
        const element = node.nodeType === 1 ? node : node.parentElement
        const block = element && element.closest ? element.closest('[data-block-start]') : null
        if (!block || !root.contains(block)) return null
        const blockStart = Number(block.getAttribute('data-block-start'))
        if (!Number.isFinite(blockStart)) return null
        const probe = document.createRange()
        probe.setStart(block, 0)
        try {
          probe.setEnd(node, offset)
        } catch (error) {
          return null
        }
        return blockStart + probe.toString().length
      }
      const first = pointAt(selectedRange.startContainer, selectedRange.startOffset)
      const last = pointAt(selectedRange.endContainer, selectedRange.endOffset)
      if (first === null || last === null || last <= first) return null
      let start = first
      let end = last
      let quote = String(plainText || '').slice(start, end)
      while (quote.length > 0 && /\s/.test(quote[0])) {
        start += 1
        quote = quote.slice(1)
      }
      while (quote.length > 0 && /\s/.test(quote[quote.length - 1])) {
        end -= 1
        quote = quote.slice(0, quote.length - 1)
      }
      if (!quote) return null
      return {
        start: start,
        end: end,
        quote: quote,
        prefix: String(plainText || '').slice(Math.max(0, start - 80), start),
        suffix: String(plainText || '').slice(end, Math.min(String(plainText || '').length, end + 80)),
      }
    }

    function reviewStyledPiece(text, segment) {
      if (segment.code) return h('code', { className: 'ww-doc-inline-code' }, text)
      let content = text
      if (segment.strike) content = h('s', null, content)
      if (segment.italic) content = h('em', null, content)
      if (segment.bold) content = h('strong', null, content)
      if (segment.href) content = h('a', { href: segment.href, target: '_blank', rel: 'noreferrer noopener', className: 'ww-doc-link' }, content)
      return content
    }

    function renderReviewBlockText(block, ranges, activeId, t, onActivate) {
      if (!block) return []
      const localRanges = ranges || []
      const segments = block.segments && block.segments.length > 0
        ? block.segments
        : (block.text ? [{ text: block.text, bold: false, italic: false, code: false, strike: false, href: '' }] : [])
      const out = []
      let cursor = 0
      segments.forEach(function (segment, segmentIndex) {
        const segStart = cursor
        const segEnd = cursor + segment.text.length
        cursor = segEnd
        const cuts = { 0: true }
        cuts[segment.text.length] = true
        localRanges.forEach(function (range) {
          const start = range.start - segStart
          const end = range.end - segStart
          if (start > 0 && start < segment.text.length) cuts[start] = true
          if (end > 0 && end < segment.text.length) cuts[end] = true
        })
        const positions = Object.keys(cuts).map(Number).sort(function (left, right) { return left - right })
        for (let position = 0; position < positions.length - 1; position++) {
          const from = positions[position]
          const to = positions[position + 1]
          if (to <= from) continue
          const text = segment.text.slice(from, to)
          if (!text) continue
          const pieceStart = segStart + from
          const pieceEnd = segStart + to
          const covering = localRanges.filter(function (range) { return range.start < pieceEnd && range.end > pieceStart })
          const key = segmentIndex + ':' + from
          if (covering.length > 0) {
            const ids = []
            covering.forEach(function (range) { if (!ids.includes(range.id)) ids.push(range.id) })
            const resolvedMark = covering.every(function (range) { return range.status === 'resolved' })
            out.push(h('mark', {
              key: key,
              className: 'ww-doc-mark' + (resolvedMark ? ' ww-doc-mark--resolved' : '') + (activeId && ids.includes(activeId) ? ' ww-doc-mark--active' : ''),
              'data-comment-ids': ids.join(' '),
              title: t('reader.marksTitle').replace('{n}', String(ids.length)),
              onClick: function (event) { if (onActivate) onActivate(ids.join(' '), event) },
            }, reviewStyledPiece(text, segment)))
          } else {
            const styled = reviewStyledPiece(text, segment)
            if (typeof styled === 'string') out.push(styled)
            else out.push(h('span', { key: key }, styled))
          }
        }
      })
      return out
    }

    function renderReviewNode(node, resolved, activeId, t, onActivate, projectId, commentStatus, key) {
      if (!node) return null
      if (node.type === 'heading') {
        const level = Math.min(6, Math.max(1, Number(node.level) || 2))
        return h('h' + level, {
          key: key,
          className: 'ww-doc-heading ww-doc-heading--' + level,
          'data-block-start': String(node.block.start),
        }, renderReviewBlockText(node.block, reviewRangesForBlock(node.block, resolved, commentStatus), activeId, t, onActivate))
      }
      if (node.type === 'paragraph') {
        return h('p', {
          key: key,
          className: 'ww-doc-p' + (node.footnote ? ' ww-doc-footnote' : ''),
          'data-block-start': String(node.block.start),
        }, renderReviewBlockText(node.block, reviewRangesForBlock(node.block, resolved, commentStatus), activeId, t, onActivate))
      }
      if (node.type === 'list') {
        return h(node.ordered ? 'ol' : 'ul', { key: key, className: 'ww-doc-list' + (node.ordered ? ' ww-doc-list--ordered' : '') },
          node.items.map(function (block) {
            return h('li', {
              key: block.index,
              className: 'ww-doc-li',
              'data-block-start': String(block.start),
            }, renderReviewBlockText(block, reviewRangesForBlock(block, resolved, commentStatus), activeId, t, onActivate))
          }))
      }
      if (node.type === 'quote') {
        return h('blockquote', { key: key, className: 'ww-doc-quote' },
          h('p', { 'data-block-start': String(node.block.start) }, renderReviewBlockText(node.block, reviewRangesForBlock(node.block, resolved, commentStatus), activeId, t, onActivate)))
      }
      if (node.type === 'code') {
        return h('pre', { key: key, className: 'ww-doc-code' },
          h('code', { 'data-block-start': String(node.block.start) }, renderReviewBlockText(node.block, reviewRangesForBlock(node.block, resolved, commentStatus), activeId, t, onActivate)))
      }
      if (node.type === 'table') {
        const headRows = node.rows.filter(function (row) { return row.header })
        const bodyRows = node.rows.filter(function (row) { return !row.header })
        function renderRow(row, rowIndex) {
          const cellTag = row.header ? 'th' : 'td'
          return h('tr', { key: rowIndex, className: row.header ? 'ww-doc-tr-head' : '' }, row.cells.map(function (block, cellIndex) {
            return h(cellTag, {
              key: block.index,
              className: 'ww-doc-td',
              style: block.align ? { textAlign: block.align } : undefined,
            }, h('span', {
              className: 'ww-doc-cell',
              'data-block-start': String(block.start),
            }, renderReviewBlockText(block, reviewRangesForBlock(block, resolved, commentStatus), activeId, t, onActivate)))
          }))
        }
        return h('div', { key: key, className: 'ww-doc-table-wrap' },
          h('table', { className: 'ww-doc-table' },
            headRows.length > 0 ? h('thead', null, headRows.map(renderRow)) : null,
            h('tbody', null, bodyRows.map(renderRow)),
          ))
      }
      if (node.type === 'image') {
        const src = reviewImageUrl(projectId, node.src)
        if (!src) {
          return h('p', { key: key, className: 'ww-doc-image-missing' }, node.alt || node.src || '')
        }
        const external = /^https?:\/\//i.test(src)
        return h('figure', { key: key, className: 'ww-doc-figure' },
          h('img', {
            className: 'ww-doc-image',
            src: src,
            alt: node.alt || '',
            loading: 'lazy',
            referrerPolicy: external ? 'no-referrer' : undefined,
          }))
      }
      if (node.type === 'rule') return h('hr', { key: key, className: 'ww-doc-rule' })
      return null
    }

    function ArticleReader(props) {
      const t = props.t
      const project = props.project
      const onBack = props.onBack
      const onState = props.onState
      const archived = Boolean(project.archivedAt)
      const [articleDoc, setArticleDoc] = React.useState(null)
      const [loading, setLoading] = React.useState(true)
      const [loadError, setLoadError] = React.useState('')
      const [reloadKey, setReloadKey] = React.useState(0)
      const [busy, setBusy] = React.useState('')
      const [actionError, setActionError] = React.useState('')
      const [editor, setEditor] = React.useState(null)
      const [editorError, setEditorError] = React.useState('')
      const [activeId, setActiveId] = React.useState(null)
      const [selection, setSelection] = React.useState(null)
      const [commentTab, setCommentTab] = React.useState('open')
      const articleRef = React.useRef(null)
      const editorOpenRef = React.useRef(false)

      React.useEffect(function () {
        let alive = true
        setLoading(true)
        setLoadError('')
        setActionError('')
        setSelection(null)
        setActiveId(null)
        setCommentTab('open')
        editorOpenRef.current = false
        setEditor(null)
        setEditorError('')
        fetch(API_DOCUMENT + '?projectId=' + encodeURIComponent(project.id), {
          credentials: 'same-origin',
          headers: { accept: 'application/json' },
        })
          .then(readJsonResponse)
          .then(function (data) {
            if (!alive) return
            const documentValue = data.document || {}
            const article = typeof documentValue.article === 'string' ? documentValue.article : ''
            setArticleDoc({
              parsed: parseReviewDocument(article),
              article: article,
              comments: Array.isArray(documentValue.comments) ? documentValue.comments : [],
              commentsAvailable: documentValue.commentsAvailable !== false,
              commentsError: typeof documentValue.commentsError === 'string' ? documentValue.commentsError : '',
            })
          })
          .catch(function (issue) {
            if (!alive) return
            setLoadError((issue && issue.message) || t('reader.error.load'))
          })
          .finally(function () {
            if (alive) setLoading(false)
          })
        return function () { alive = false }
      }, [project.id, reloadKey, t])

      React.useEffect(function () {
        if (!articleDoc || archived || articleDoc.commentsAvailable === false) return undefined
        function readSelection() {
          setTimeout(function () {
            if (editorOpenRef.current) return
            const root = articleRef.current
            if (!root) return
            const windowSelection = window.getSelection ? window.getSelection() : null
            if (!windowSelection || windowSelection.rangeCount === 0 || windowSelection.isCollapsed) {
              setSelection(null)
              return
            }
            const range = windowSelection.getRangeAt(0)
            if (!root.contains(range.commonAncestorContainer)) {
              setSelection(null)
              return
            }
            const anchor = reviewSelectionAnchor(root, range, articleDoc.parsed.plainText)
            if (!anchor) {
              setSelection(null)
              return
            }
            let rect = null
            try {
              rect = range.getBoundingClientRect()
            } catch (error) {
              rect = null
            }
            if (!rect) {
              setSelection(null)
              return
            }
            const viewportWidth = window.innerWidth || 1024
            const viewportHeight = window.innerHeight || 768
            setSelection(Object.assign({}, anchor, {
              left: Math.max(8, Math.min(rect.left, viewportWidth - 170)),
              top: Math.max(8, Math.min(rect.bottom + 8, viewportHeight - 52)),
            }))
          }, 0)
        }
        document.addEventListener('mouseup', readSelection)
        document.addEventListener('keyup', readSelection)
        return function () {
          document.removeEventListener('mouseup', readSelection)
          document.removeEventListener('keyup', readSelection)
        }
      }, [articleDoc, archived])

      React.useEffect(function () {
        if (!activeId) return
        const card = document.getElementById('ww-comment-card-' + activeId)
        if (card && card.scrollIntoView) card.scrollIntoView({ block: 'nearest' })
        const marks = document.querySelectorAll('[data-comment-ids]')
        let mark = null
        for (let index = 0; index < marks.length; index += 1) {
          const value = marks[index].getAttribute('data-comment-ids') || ''
          if (value.split(/\s+/).includes(activeId)) {
            mark = marks[index]
            break
          }
        }
        if (mark && mark.scrollIntoView) mark.scrollIntoView({ block: 'center' })
      }, [activeId])

      const parsedDoc = articleDoc ? articleDoc.parsed : { nodes: [], blocks: [], plainText: '' }
      const plainText = parsedDoc.plainText
      const comments = articleDoc ? articleDoc.comments : []
      const resolved = articleDoc ? resolveReviewComments(comments, plainText) : []
      const commentCounts = reviewCommentCounts(comments)
      const openCount = commentCounts.open
      const resolvedCount = commentCounts.resolved
      const canEdit = Boolean(!archived && articleDoc && articleDoc.commentsAvailable !== false)
      const inlineEntries = resolved.filter(function (entry) {
        return entry.comment && entry.comment.target === 'selection' && entry.comment.status === commentTab
      })
      inlineEntries.sort(function (left, right) {
        const leftLocated = left.located ? 0 : 1
        const rightLocated = right.located ? 0 : 1
        if (leftLocated !== rightLocated) return leftLocated - rightLocated
        if (leftLocated === 0 && left.start !== right.start) return left.start - right.start
        return String(left.comment.createdAt || '').localeCompare(String(right.comment.createdAt || ''))
      })
      const wholeEntries = comments
        .filter(function (comment) { return comment.target === 'article' && comment.status === commentTab })
        .map(function (comment) { return { comment: comment } })
      wholeEntries.sort(function (left, right) {
        return String(right.comment.createdAt || '').localeCompare(String(left.comment.createdAt || ''))
      })

      function switchCommentTab(next) {
        if (next !== 'open' && next !== 'resolved') return
        if (next === commentTab) return
        setCommentTab(next)
        setActiveId(null)
        setSelection(null)
      }

      function openEditor(next) {
        editorOpenRef.current = true
        setEditor(next)
        setEditorError('')
        setActionError('')
        setSelection(null)
      }

      function closeEditor() {
        editorOpenRef.current = false
        setEditor(null)
        setEditorError('')
      }

      function openSelectionEditor() {
        if (!canEdit || !selection || commentTab !== 'open') return
        openEditor({
          mode: 'create',
          target: 'selection',
          quote: selection.quote,
          prefix: selection.prefix,
          suffix: selection.suffix,
          start: selection.start,
          note: '',
        })
      }

      function openWholeEditor() {
        if (!canEdit || commentTab !== 'open') return
        openEditor({ mode: 'create', target: 'article', note: '' })
      }

      function openEditEditor(comment) {
        if (!canEdit) return
        openEditor({
          mode: 'edit',
          id: comment.id,
          target: comment.target,
          author: comment.author,
          status: comment.status,
          quote: comment.quote || '',
          prefix: comment.prefix || '',
          suffix: comment.suffix || '',
          start: comment.start === undefined ? null : comment.start,
          note: comment.note || '',
        })
      }

      function openReplyEditor(comment) {
        if (!canEdit) return
        openEditor({
          mode: 'reply',
          id: comment.id,
          target: comment.target,
          quote: comment.quote || '',
          commentNote: comment.note || '',
          note: '',
        })
      }

      function activateFromMarks(ids, event) {
        if (event) event.stopPropagation()
        const list = String(ids || '').split(/\s+/).filter(Boolean)
        if (list.length === 0) return
        const current = list.indexOf(activeId)
        setActiveId(list[(current + 1) % list.length])
      }

      function selectComment(id, event) {
        if (event) event.stopPropagation()
        setActiveId(id)
      }

      function upsertComment(comment) {
        setArticleDoc(function (previous) {
          if (!previous) return previous
          const exists = previous.comments.some(function (item) { return item.id === comment.id })
          const commentList = exists
            ? previous.comments.map(function (item) { return item.id === comment.id ? comment : item })
            : previous.comments.concat([comment])
          return Object.assign({}, previous, { comments: commentList })
        })
      }

      async function saveComment(payload, busyLabel) {
        if (!canEdit) return { error: t('error.action') }
        setBusy(busyLabel)
        setActionError('')
        try {
          const data = await action(Object.assign({ action: 'save-review-comment', projectId: project.id }, payload))
          if (data.comment) upsertComment(data.comment)
          if (data.state && typeof onState === 'function') onState(data.state)
          return data
        } catch (issue) {
          const message = (issue && issue.message) || t('error.action')
          setActionError(message)
          return { error: message }
        } finally {
          setBusy('')
        }
      }

      async function submitEditor(event) {
        if (event && event.preventDefault) event.preventDefault()
        if (!editor) return
        const note = String(editor.note || '').trim()
        if (!note) {
          setEditorError(t('reader.editor.required'))
          return
        }
        let payload
        if (editor.mode === 'reply') {
          payload = { id: editor.id, reply: note }
        } else if (editor.mode === 'edit') {
          payload = { id: editor.id, note: note }
        } else if (editor.target === 'article') {
          payload = { target: 'article', note: note }
        } else {
          payload = {
            target: 'selection',
            note: note,
            quote: editor.quote,
            prefix: editor.prefix,
            suffix: editor.suffix,
            start: editor.start,
          }
        }
        const data = await saveComment(payload, 'comment-save')
        if (!data || data.error) {
          if (data && data.error) setEditorError(data.error)
          return
        }
        closeEditor()
        if (editor.mode === 'create') setCommentTab('open')
        if (data.comment && data.comment.id) setActiveId(data.comment.id)
      }

      async function toggleCommentStatus(comment, event) {
        if (event) event.stopPropagation()
        if (!canEdit) return
        const data = await saveComment({ id: comment.id, status: comment.status === 'open' ? 'resolved' : 'open' }, 'comment-status:' + comment.id)
        if (data && data.comment && data.comment.id === activeId) setActiveId(null)
      }

      async function deleteComment(comment, event) {
        if (event) event.stopPropagation()
        if (!canEdit) return
        if (!window.confirm(t('reader.action.deleteConfirm'))) return
        setBusy('comment-delete:' + comment.id)
        setActionError('')
        try {
          const data = await action({ action: 'delete-review-comment', projectId: project.id, id: comment.id })
          setArticleDoc(function (previous) {
            if (!previous) return previous
            return Object.assign({}, previous, {
              comments: previous.comments.filter(function (item) { return item.id !== comment.id }),
            })
          })
          if (data.state && typeof onState === 'function') onState(data.state)
          if (activeId === comment.id) setActiveId(null)
        } catch (issue) {
          setActionError((issue && issue.message) || t('error.action'))
        } finally {
          setBusy('')
        }
      }

      function renderCommentCard(entry, inline) {
        const comment = entry.comment
        const active = activeId === comment.id
        const located = entry.located !== false
        const quote = inline
          ? (located && entry.start !== null && entry.start !== undefined ? plainText.slice(entry.start, entry.end) : comment.quote)
          : ''
        return h('article', {
          key: comment.id,
          id: 'ww-comment-card-' + comment.id,
          className: 'ww-comment-card' + (active ? ' ww-comment-card--active' : '') + (comment.status === 'resolved' ? ' ww-comment-card--resolved' : '') + (inline ? ' ww-comment-card--inline' : ''),
          onClick: inline ? function (event) { selectComment(comment.id, event) } : undefined,
        },
          h('div', { className: 'ww-comment-top' },
            h('div', { className: 'ww-comment-badges' },
              h(Badge, { t: t, brand: comment.author === 'ai' }, t('reader.author.' + comment.author)),
              h(Badge, { t: t, brand: comment.status === 'open' }, t('reader.status.' + comment.status)),
              comment.status === 'resolved' && comment.resolvedBy ? h('span', { className: 'ww-comment-resolved-by' }, t('reader.resolvedBy.' + comment.resolvedBy)) : null,
              !located && inline ? h('span', { className: 'ww-comment-lost' }, t('reader.notLocated')) : null,
            ),
            h('span', { className: 'ww-comment-date' }, formatDate(comment.updatedAt || comment.createdAt)),
          ),
          inline ? h('blockquote', { className: 'ww-comment-quote', title: quote }, quote) : null,
          h('p', { className: 'ww-comment-note' }, comment.note),
          !located && inline ? h('p', { className: 'ww-comment-lost-hint' }, t('reader.notLocatedHint')) : null,
          comment.replies && comment.replies.length > 0 ? h('div', { className: 'ww-comment-replies' },
            comment.replies.map(function (reply) {
              return h('div', { key: reply.id, className: 'ww-comment-reply' },
                h('div', { className: 'ww-comment-reply-head' },
                  h(Badge, { t: t, brand: reply.author === 'ai' }, t('reader.author.' + reply.author)),
                  h('span', { className: 'ww-comment-date' }, formatDate(reply.createdAt)),
                ),
                h('p', { className: 'ww-comment-reply-note' }, reply.note),
              )
            }),
          ) : null,
          canEdit ? h('div', { className: 'ww-comment-actions' },
            h('button', { type: 'button', className: 'ww-linkbutton', disabled: busy !== '', onClick: function (event) { toggleCommentStatus(comment, event) } }, t(comment.status === 'open' ? 'reader.action.resolve' : 'reader.action.reopen')),
            h('button', { type: 'button', className: 'ww-linkbutton', disabled: busy !== '', onClick: function (event) { event.stopPropagation(); openReplyEditor(comment) } }, t('reader.action.reply')),
            h('button', { type: 'button', className: 'ww-linkbutton', disabled: busy !== '', onClick: function (event) { event.stopPropagation(); openEditEditor(comment) } }, t('reader.action.edit')),
            h('button', { type: 'button', className: 'ww-linkbutton ww-linkbutton--danger', disabled: busy !== '', onClick: function (event) { deleteComment(comment, event) } }, t('reader.action.delete')),
          ) : null,
        )
      }

      function renderSidebar() {
        const visibleEmpty = wholeEntries.length === 0 && inlineEntries.length === 0
        return h('aside', { className: 'ww-reader-side' },
          h('div', { className: 'ww-reader-side-head' },
            h('h3', { className: 'ww-section-title' }, t('reader.comments')),
            canEdit && commentTab === 'open' ? h('button', { type: 'button', className: 'ww-button', disabled: busy !== '', onClick: openWholeEditor }, t('reader.addWhole')) : null,
          ),
          h('div', { className: 'ww-comment-tabs', role: 'tablist', 'aria-label': t('reader.comments') },
            h('button', {
              type: 'button',
              role: 'tab',
              className: 'ww-comment-tab',
              'aria-selected': commentTab === 'open',
              onClick: function () { switchCommentTab('open') },
            }, t('reader.status.open'), h('span', { className: 'ww-count' }, String(openCount))),
            h('button', {
              type: 'button',
              role: 'tab',
              className: 'ww-comment-tab',
              'aria-selected': commentTab === 'resolved',
              onClick: function () { switchCommentTab('resolved') },
            }, t('reader.status.resolved'), h('span', { className: 'ww-count' }, String(resolvedCount))),
          ),
          commentTab === 'open' && canEdit ? h('p', { className: 'ww-section-hint ww-reader-select-hint' }, t('reader.selectHint')) : null,
          visibleEmpty ? h('div', { className: 'ww-reader-empty' },
            h('p', { className: 'ww-reader-empty-title' }, t(commentTab === 'open' ? 'reader.empty' : 'reader.emptyResolved')),
            h('p', { className: 'ww-section-hint' }, t(commentTab === 'open' ? 'reader.emptyHint' : 'reader.emptyResolvedHint')),
          ) : null,
          wholeEntries.length > 0 ? h('section', { className: 'ww-comment-group' },
            h('h4', { className: 'ww-comment-group-title' }, t('reader.wholeTitle')),
            wholeEntries.map(function (entry) { return renderCommentCard(entry, false) }),
          ) : null,
          inlineEntries.length > 0 ? h('section', { className: 'ww-comment-group' },
            h('h4', { className: 'ww-comment-group-title' }, t('reader.inlineTitle')),
            inlineEntries.map(function (entry) { return renderCommentCard(entry, true) }),
          ) : null,
        )
      }

      function renderEditor() {
        if (!editor) return null
        const title = editor.mode === 'edit'
          ? t('reader.editor.editTitle')
          : editor.mode === 'reply'
            ? t('reader.editor.replyTitle')
            : (editor.target === 'article' ? t('reader.editor.newArticle') : t('reader.editor.newSelection'))
        return h('div', { className: 'ww-modal-backdrop', onMouseDown: function (event) { if (event.target === event.currentTarget) closeEditor() } },
          h('div', { className: 'ww-modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ww-comment-editor-title', onKeyDown: function (event) { if (event.key === 'Escape') closeEditor() } },
            h('div', { className: 'ww-modal-head' },
              h('h2', { id: 'ww-comment-editor-title', className: 'ww-modal-title' }, title),
              h('button', { type: 'button', className: 'ww-modal-close', 'aria-label': t('reader.editor.cancel'), onClick: closeEditor }, '×'),
            ),
            editor.target === 'selection' && editor.quote ? h('div', { className: 'ww-reader-editor-quote' },
              h('div', { className: 'ww-style-field-label' }, t('reader.editor.quote')),
              h('blockquote', { className: 'ww-comment-quote' }, editor.quote),
            ) : null,
            editor.mode === 'reply' ? h('div', { className: 'ww-reader-editor-quote' },
              h('div', { className: 'ww-style-field-label' }, t('reader.editor.replyingTo')),
              h('p', { className: 'ww-comment-note' }, editor.commentNote || ''),
            ) : null,
            h('form', { className: 'ww-modal-form', onSubmit: submitEditor },
              h('label', { className: 'ww-modal-label', htmlFor: 'ww-comment-note' }, t(editor.mode === 'reply' ? 'reader.editor.reply' : 'reader.editor.note')),
              h('textarea', {
                id: 'ww-comment-note',
                className: 'ww-textarea',
                value: editor.note || '',
                onChange: function (event) {
                  const value = event.target.value
                  setEditor(function (previous) { return previous ? Object.assign({}, previous, { note: value }) : previous })
                },
                placeholder: t(editor.mode === 'reply' ? 'reader.editor.replyPlaceholder' : 'reader.editor.placeholder'),
                rows: 6,
                maxLength: 4000,
                autoFocus: true,
              }),
              editorError ? h('div', { className: 'ww-alert ww-modal-alert', role: 'alert' }, editorError) : null,
              h('div', { className: 'ww-modal-actions' },
                h('span', { className: 'ww-modal-spacer' }),
                h('button', { type: 'button', className: 'ww-button', onClick: closeEditor }, t('reader.editor.cancel')),
                h('button', { type: 'submit', className: 'ww-button ww-button--primary', disabled: busy === 'comment-save' }, busy === 'comment-save' ? t('reader.editor.saving') : t(editor.mode === 'reply' ? 'reader.editor.sendReply' : 'reader.editor.save')),
              ),
            ),
          ),
        )
      }

      function retry() {
        setReloadKey(function (previous) { return previous + 1 })
      }

      function renderBody() {
        if (loading) return h('div', { className: 'ww-loading' }, t('reader.loading'))
        if (loadError) {
          return h('div', null,
            h('div', { className: 'ww-alert', role: 'alert' }, t('reader.error.load') + ' ' + loadError),
            h('button', { type: 'button', className: 'ww-button', onClick: retry }, t('retry')),
          )
        }
        if (!articleDoc) return null
        return h('div', { className: 'ww-reader-grid' },
          h('section', { className: 'ww-card ww-reader-article' },
            parsedDoc.nodes.length === 0
              ? h('p', { className: 'ww-section-hint' }, t('reader.emptyArticle'))
              : h('div', { className: 'ww-doc', ref: articleRef }, parsedDoc.nodes.map(function (node, index) {
                return renderReviewNode(node, resolved, activeId, t, activateFromMarks, project.id, commentTab, index)
              })),
          ),
          renderSidebar(),
        )
      }

      return h('div', { className: 'ww-reader' },
        h('button', { type: 'button', className: 'ww-linkbutton ww-back', onClick: onBack }, '← ' + t('reader.back')),
        h('div', { className: 'ww-reader-head' },
          h('div', null,
            h('h2', { className: 'ww-detail-title' }, project.title),
            h('p', { className: 'ww-detail-next' }, t('reader.subtitle')),
          ),
          h('div', { className: 'ww-button-row' },
            h('button', { type: 'button', className: 'ww-button', disabled: loading, onClick: retry }, t('reader.refresh')),
          ),
        ),
        archived ? h('div', { className: 'ww-archived-note', role: 'status' }, t('reader.archived')) : null,
        articleDoc && articleDoc.commentsAvailable === false ? h('div', { className: 'ww-alert', role: 'alert' }, t('reader.commentsUnavailable') + (articleDoc.commentsError || '')) : null,
        actionError ? h('div', { className: 'ww-alert', role: 'alert' }, actionError) : null,
        renderBody(),
        selection && !editor && canEdit && commentTab === 'open' ? h('button', {
          type: 'button',
          className: 'ww-reader-float',
          style: { left: selection.left + 'px', top: selection.top + 'px' },
          onMouseDown: function (event) { event.preventDefault() },
          onClick: openSelectionEditor,
        }, t('reader.addComment')) : null,
        editor ? renderEditor() : null,
      )
    }

    function layoutConceptMap(materials, links, options) {
      const source = Array.isArray(materials) ? materials : []
      const limit = options && Number.isInteger(options.limit) ? options.limit : MAX_MAP_NODES
      const visible = source.slice(0, limit)
      const nodeW = 112
      const nodeH = 38
      const colW = 118
      const top = 52
      const gap = 10
      const left = 12
      const grouped = {}
      MATERIAL_FORMS.forEach(function (form) { grouped[form] = [] })
      visible.forEach(function (material) {
        const form = MATERIAL_FORMS.includes(material.form) ? material.form : 'fact'
        grouped[form].push(material)
      })
      let maxRows = 0
      const nodes = []
      const groups = []
      MATERIAL_FORMS.forEach(function (form, column) {
        const items = grouped[form]
        maxRows = Math.max(maxRows, items.length)
        groups.push({ form: form, count: items.length, x: left + column * colW, y: 14 })
        items.forEach(function (material, row) {
          nodes.push({
            id: material.id,
            material: material,
            title: material.title,
            form: form,
            x: left + column * colW,
            y: top + row * (nodeH + gap),
            w: nodeW,
            h: nodeH,
          })
        })
      })
      const byId = {}
      nodes.forEach(function (node) { byId[node.id] = node })
      const edges = []
      ;(links || []).forEach(function (link) {
        const from = byId[link.fromMaterialId]
        const to = byId[link.toMaterialId]
        if (!from || !to || from.id === to.id) return
        const y1 = from.y + nodeH / 2
        const y2 = to.y + nodeH / 2
        let x1
        let x2
        let c1
        let c2
        if (from.x === to.x) {
          x1 = from.x + nodeW
          x2 = to.x + nodeW
          c1 = x1 + 18
          c2 = x2 + 18
        } else {
          const direction = from.x < to.x ? 1 : -1
          x1 = direction > 0 ? from.x + nodeW : from.x
          x2 = direction > 0 ? to.x : to.x + nodeW
          const bend = Math.max(28, Math.min(70, Math.abs(x2 - x1) / 2))
          c1 = x1 + direction * bend
          c2 = x2 - direction * bend
        }
        edges.push({
          id: link.id,
          link: link,
          kind: link.kind,
          fromMaterialId: link.fromMaterialId,
          toMaterialId: link.toMaterialId,
          d: 'M ' + x1 + ' ' + y1 + ' C ' + c1 + ' ' + y1 + ' ' + c2 + ' ' + y2 + ' ' + x2 + ' ' + y2,
          labelX: (x1 + x2) / 2,
          labelY: (y1 + y2) / 2 - 5,
        })
      })
      return {
        width: left * 2 + MATERIAL_FORMS.length * colW,
        height: Math.max(190, top + maxRows * (nodeH + gap) + 16),
        nodes: nodes,
        edges: edges,
        groups: groups,
        total: source.length,
        truncated: source.length > visible.length,
        nodeW: nodeW,
        nodeH: nodeH,
      }
    }

    function isDirectoryPickerUnavailable(issue) {
      const code = issue && typeof issue.code === 'string' ? issue.code : ''
      const message = issue && issue.message ? String(issue.message) : ''
      return code === 'directory-picker/unavailable' || /directory-picker\/unavailable|needs the (?:browse|pick|native) capability/i.test(message)
    }

    function formatFileSize(bytes) {
      if (!Number.isFinite(bytes) || bytes <= 0) return ''
      if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
      return Math.max(1, Math.round(bytes / 1024)) + ' KB'
    }

    function channelImageUrl(baseDir, projectId, src) {
      const value = String(src || '').trim()
      if (!value) return ''
      if (/^https?:\/\//i.test(value)) return value
      if (/^\/\//.test(value) || /^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith('/')) return ''
      let decoded = value.replace(/[?#].*$/, '')
      try { decoded = decodeURIComponent(decoded) } catch (error) { /* use literal */ }
      const stack = []
      for (const segment of (baseDir + decoded).replace(/\\/g, '/').split('/')) {
        if (!segment || segment === '.') continue
        if (segment === '..') {
          if (stack.length === 0) return ''
          stack.pop()
          continue
        }
        stack.push(segment)
      }
      if (stack.length === 0) return ''
      return API_ASSET + '?projectId=' + encodeURIComponent(projectId) + '&path=' + encodeURIComponent(stack.join('/'))
    }

    function wechatImageUrl(projectId, src) {
      return channelImageUrl('publish/wechat/', projectId, src)
    }

    function xArticlesImageUrl(projectId, src) {
      return channelImageUrl('publish/x-articles/', projectId, src)
    }

    function isLocalWechatAsset(src) {
      return typeof src === 'string' && src.indexOf(API_ASSET + '?') === 0
    }

    async function embedWechatImages(root, loadDataUrl) {
      const images = root && typeof root.querySelectorAll === 'function'
        ? Array.prototype.slice.call(root.querySelectorAll('img'))
        : []
      let embedded = 0
      let failed = 0
      for (const image of images) {
        const src = image.getAttribute('src') || ''
        if (!isLocalWechatAsset(src)) continue
        let dataUrl = ''
        try {
          dataUrl = await loadDataUrl(src)
        } catch (issue) {
          dataUrl = ''
        }
        if (dataUrl) {
          image.setAttribute('src', dataUrl)
          image.removeAttribute('loading')
          image.removeAttribute('referrerpolicy')
          embedded += 1
        } else {
          failed += 1
        }
      }
      return { images: images.length, embedded: embedded, failed: failed }
    }

    async function loadWechatAssetDataUrl(src) {
      const response = await fetch(src, { credentials: 'same-origin' })
      if (!response || !response.ok) throw new Error('HTTP ' + (response ? response.status : 'error'))
      const blob = await response.blob()
      return await new Promise(function (resolve, reject) {
        const reader = new window.FileReader()
        reader.onload = function () { resolve(typeof reader.result === 'string' ? reader.result : '') }
        reader.onerror = function () { reject(reader.error || new Error('image read failed')) }
        reader.readAsDataURL(blob)
      })
    }

    const WECHAT_INLINE_CODE_STYLE = { padding: '2px 5px', color: '#c7254e', backgroundColor: '#f3f4f6', borderRadius: '3px', fontFamily: 'Menlo, Monaco, Consolas, "Liberation Mono", monospace', fontSize: '0.9em' }
    const WECHAT_LINK_STYLE = { color: '#576b95', textDecoration: 'none', borderBottom: '1px solid rgba(87, 107, 149, .35)' }
    const WECHAT_CONTAINER_STYLE = { margin: 0, padding: 0, color: '#333', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif', fontSize: '15px', lineHeight: 1.85, letterSpacing: '0.3px', textAlign: 'left', wordBreak: 'break-word' }
    const WECHAT_PARAGRAPH_STYLE = { margin: '0 0 16px', color: '#333', fontSize: '15px', lineHeight: 1.85, letterSpacing: '0.3px', textAlign: 'justify', wordBreak: 'break-word' }
    const WECHAT_LIST_STYLE = { margin: '0 0 16px', paddingLeft: '22px', color: '#333', fontSize: '15px', lineHeight: 1.85, letterSpacing: '0.3px', wordBreak: 'break-word' }
    const WECHAT_LIST_ITEM_STYLE = { margin: '0 0 6px', color: '#333', fontSize: '15px', lineHeight: 1.85, letterSpacing: '0.3px', wordBreak: 'break-word' }
    const WECHAT_PRE_STYLE = { margin: '0 0 16px', padding: '14px 16px', overflowX: 'auto', color: '#e2e8f0', backgroundColor: '#1e293b', borderRadius: '6px', fontFamily: 'Menlo, Monaco, Consolas, "Liberation Mono", monospace', fontSize: '12.5px', lineHeight: 1.65, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }

    function wechatHeadingStyle(level) {
      if (level === 1) return { margin: '0 0 20px', color: '#1a1a1a', fontSize: '23px', lineHeight: 1.4, fontWeight: 700, textAlign: 'left' }
      if (level === 2) return { margin: '28px 0 14px', paddingLeft: '10px', color: '#1a1a1a', fontSize: '19px', lineHeight: 1.45, fontWeight: 700, borderLeft: '4px solid #07c160' }
      if (level === 3) return { margin: '22px 0 12px', color: '#1a1a1a', fontSize: '17px', lineHeight: 1.5, fontWeight: 700 }
      return { margin: '18px 0 10px', color: '#1a1a1a', fontSize: '15.5px', lineHeight: 1.55, fontWeight: 700 }
    }

    function renderWechatInline(block) {
      const segments = block && Array.isArray(block.segments) && block.segments.length > 0
        ? block.segments
        : [{ text: block && typeof block.text === 'string' ? block.text : '' }]
      return segments.map(function (segment, index) {
        const text = segment && typeof segment.text === 'string' ? segment.text : ''
        if (!text) return null
        if (segment.code) {
          const codeStyle = Object.assign({}, WECHAT_INLINE_CODE_STYLE)
          if (segment.bold) codeStyle.fontWeight = 700
          if (segment.italic) codeStyle.fontStyle = 'italic'
          if (segment.strike) codeStyle.textDecoration = 'line-through'
          return h('code', { key: index, style: codeStyle }, text)
        }
        const style = {}
        if (segment.bold) style.fontWeight = 700
        if (segment.italic) style.fontStyle = 'italic'
        if (segment.strike) style.textDecoration = 'line-through'
        if (segment.href) {
          Object.assign(style, WECHAT_LINK_STYLE)
          return h('a', { key: index, href: segment.href, target: '_blank', rel: 'noreferrer noopener', style: style }, text)
        }
        if (Object.keys(style).length === 0) return text
        return h('span', { key: index, style: style }, text)
      })
    }

    function wechatBodyNodes(nodes) {
      const list = Array.isArray(nodes) ? nodes : []
      const first = list[0]
      if (first && first.type === 'heading' && Number(first.level) === 1) return list.slice(1)
      return list
    }

    function renderWechatNode(node, projectId, key) {
      if (!node) return null
      if (node.type === 'heading') {
        const level = Math.min(6, Math.max(1, Number(node.level) || 2))
        return h('h' + level, { key: key, style: wechatHeadingStyle(level) }, renderWechatInline(node.block))
      }
      if (node.type === 'paragraph') {
        const style = Object.assign({}, WECHAT_PARAGRAPH_STYLE)
        if (node.footnote) {
          style.color = '#666'
          style.fontSize = '13px'
          style.textAlign = 'left'
        }
        return h('p', { key: key, style: style }, renderWechatInline(node.block))
      }
      if (node.type === 'list') {
        return h(node.ordered ? 'ol' : 'ul', { key: key, style: WECHAT_LIST_STYLE },
          node.items.map(function (block) {
            return h('li', { key: block.index, style: WECHAT_LIST_ITEM_STYLE }, renderWechatInline(block))
          }))
      }
      if (node.type === 'quote') {
        return h('blockquote', { key: key, style: { margin: '0 0 16px', padding: '10px 14px', color: '#57606a', backgroundColor: '#f6f8fa', borderLeft: '3px solid #d0d7de', fontSize: '14px', lineHeight: 1.75 } },
          h('p', { style: { margin: 0 } }, renderWechatInline(node.block)))
      }
      if (node.type === 'code') {
        return h('pre', { key: key, style: WECHAT_PRE_STYLE },
          h('code', { style: { margin: 0, padding: 0, color: 'inherit', backgroundColor: 'transparent', fontFamily: 'inherit', fontSize: 'inherit', whiteSpace: 'inherit' } }, node.block.text))
      }
      if (node.type === 'table') {
        const headRows = node.rows.filter(function (row) { return row.header })
        const bodyRows = node.rows.filter(function (row) { return !row.header })
        function renderRow(row, rowIndex) {
          const cellTag = row.header ? 'th' : 'td'
          return h('tr', { key: rowIndex }, row.cells.map(function (block) {
            const style = { padding: '6px 8px', color: '#333', border: '1px solid #dfe2e5', textAlign: block.align || 'left', verticalAlign: 'top' }
            if (row.header) {
              style.backgroundColor = '#f6f8fa'
              style.fontWeight = 600
            }
            return h(cellTag, { key: block.index, style: style }, renderWechatInline(block))
          }))
        }
        return h('div', { key: key, style: { margin: '0 0 16px', overflowX: 'auto' } },
          h('table', { style: { width: '100%', borderCollapse: 'collapse', fontSize: '13px', lineHeight: 1.6, color: '#333' } },
            headRows.length > 0 ? h('thead', null, headRows.map(renderRow)) : null,
            h('tbody', null, bodyRows.map(renderRow)),
          ))
      }
      if (node.type === 'image') {
        const src = wechatImageUrl(projectId, node.src)
        if (!src) {
          return h('p', { key: key, style: { margin: '0 0 16px', color: '#8a919c', fontSize: '13px', textAlign: 'center' } }, node.alt || node.src || '')
        }
        const external = /^https?:\/\//i.test(src)
        return h('figure', { key: key, style: { margin: '0 0 16px', textAlign: 'center' } },
          h('img', {
            src: src,
            alt: node.alt || '',
            loading: 'lazy',
            referrerPolicy: external ? 'no-referrer' : undefined,
            style: { display: 'block', maxWidth: '100%', height: 'auto', margin: '0 auto', borderRadius: '4px' },
          }),
          node.alt ? h('figcaption', { style: { margin: '6px 0 0', color: '#888', fontSize: '12px', lineHeight: 1.5, textAlign: 'center' } }, node.alt) : null,
        )
      }
      if (node.type === 'rule') return h('hr', { key: key, style: { margin: '24px 0', border: 0, borderTop: '1px solid #e5e7eb' } })
      return null
    }

    function WechatPreview(props) {
      const t = props.t
      const project = props.project
      const onBack = props.onBack
      const onState = props.onState
      const onAdapt = props.onAdapt
      const archived = Boolean(project.archivedAt)
      const [wechatDoc, setWechatDoc] = React.useState(null)
      const [loading, setLoading] = React.useState(true)
      const [loadError, setLoadError] = React.useState('')
      const [reloadKey, setReloadKey] = React.useState(0)
      const [busy, setBusy] = React.useState('')
      const [actionError, setActionError] = React.useState('')
      const [copyState, setCopyState] = React.useState('')
      const [optimizeNotice, setOptimizeNotice] = React.useState('')
      const previewRef = React.useRef(null)

      React.useEffect(function () {
        let alive = true
        setLoading(true)
        setLoadError('')
        setActionError('')
        setCopyState('')
        fetch(API_WECHAT + '?projectId=' + encodeURIComponent(project.id), {
          credentials: 'same-origin',
          headers: { accept: 'application/json' },
        })
          .then(readJsonResponse)
          .then(function (data) {
            if (!alive) return
            const documentValue = data.document || {}
            const article = typeof documentValue.article === 'string' ? documentValue.article : ''
            const meta = documentValue.meta && typeof documentValue.meta === 'object' ? documentValue.meta : {}
            setWechatDoc({
              available: documentValue.available !== false,
              parsed: parseReviewDocument(article),
              article: article,
              meta: {
                title: typeof meta.title === 'string' ? meta.title : '',
                digest: typeof meta.digest === 'string' ? meta.digest : '',
                author: typeof meta.author === 'string' ? meta.author : '',
                cover: typeof meta.cover === 'string' ? meta.cover : '',
                source: typeof meta.source === 'string' ? meta.source : '',
              },
              metaReadable: documentValue.metaReadable !== false,
              images: Array.isArray(documentValue.images) ? documentValue.images.map(function (image) {
                const value = image && typeof image === 'object' ? image : {}
                return {
                  alt: typeof value.alt === 'string' ? value.alt : '',
                  target: typeof value.target === 'string' ? value.target : '',
                  line: Number.isInteger(value.line) ? value.line : null,
                  exists: value.exists === true,
                  bytes: Number.isFinite(value.bytes) ? value.bytes : null,
                  width: Number.isFinite(value.width) ? value.width : null,
                  height: Number.isFinite(value.height) ? value.height : null,
                  frames: Number.isFinite(value.frames) ? value.frames : null,
                  isGif: value.isGif === true,
                  wechatIssues: Array.isArray(value.wechatIssues) ? value.wechatIssues.filter(function (issue) { return typeof issue === 'string' }) : [],
                }
              }) : [],
              imageCount: Number.isFinite(documentValue.imageCount) ? documentValue.imageCount : 0,
              missingCount: Number.isFinite(documentValue.missingCount) ? documentValue.missingCount : 0,
              imagesReadable: documentValue.imagesReadable !== false,
            })
          })
          .catch(function (issue) {
            if (alive) setLoadError((issue && issue.message) || t('wechat.error.load'))
          })
          .finally(function () {
            if (alive) setLoading(false)
          })
        return function () { alive = false }
      }, [project.id, reloadKey, t])

      function retry() {
        setReloadKey(function (previous) { return previous + 1 })
      }

      async function preparePack() {
        if (busy || archived) return
        setBusy('prepare')
        setActionError('')
        setCopyState('')
        setOptimizeNotice('')
        try {
          const data = await action({ action: 'prepare-wechat', projectId: project.id })
          if (data.state && typeof onState === 'function') onState(data.state)
          setReloadKey(function (previous) { return previous + 1 })
        } catch (issue) {
          setActionError((issue && issue.message) || t('error.action'))
        } finally {
          setBusy('')
        }
      }

      async function optimizeGifs() {
        if (busy || archived) return
        setBusy('optimize')
        setActionError('')
        setCopyState('')
        setOptimizeNotice('')
        try {
          const data = await action({ action: 'optimize-wechat-gifs', projectId: project.id })
          if (data.state && typeof onState === 'function') onState(data.state)
          const count = data.optimization && Array.isArray(data.optimization.optimized) ? data.optimization.optimized.length : 0
          setOptimizeNotice(count > 0 ? t('wechat.optimized').replace('{n}', String(count)) : t('wechat.optimizeNone'))
          setReloadKey(function (previous) { return previous + 1 })
        } catch (issue) {
          setActionError((issue && issue.message) || t('wechat.optimizeFailed'))
        } finally {
          setBusy('')
        }
      }

      async function copyRich() {
        if (!previewRef.current || busy) return
        setBusy('copy')
        setCopyState('')
        const node = previewRef.current
        let embed = { images: 0, embedded: 0, failed: 0 }
        try {
          embed = await embedWechatImages(node, loadWechatAssetDataUrl)
        } catch (issue) {
          embed = { images: 0, embedded: 0, failed: 1 }
        }
        const html = node.innerHTML
        const text = node.innerText || node.textContent || ''
        let copied = false
        try {
          if (navigator.clipboard && typeof navigator.clipboard.write === 'function' && typeof window.ClipboardItem === 'function') {
            await navigator.clipboard.write([new window.ClipboardItem({
              'text/html': new Blob([html], { type: 'text/html' }),
              'text/plain': new Blob([text], { type: 'text/plain' }),
            })])
            copied = true
          }
        } catch (issue) {
          copied = false
        }
        if (!copied) {
          try {
            const selection = window.getSelection ? window.getSelection() : null
            if (selection) {
              const range = document.createRange()
              range.selectNodeContents(node)
              selection.removeAllRanges()
              selection.addRange(range)
              copied = document.execCommand('copy')
              selection.removeAllRanges()
            }
          } catch (issue) {
            copied = false
          }
        }
        setCopyState(copied ? (embed.failed > 0 ? 'copiedPartial' : 'copied') : 'failed')
        setBusy('')
      }

      function renderMetaRow(label, value) {
        return h('div', { className: 'ww-wechat-meta-row', key: label },
          h('span', { className: 'ww-wechat-meta-label' }, label),
          h('p', { className: 'ww-wechat-meta-value' }, value || '—'),
        )
      }

      function renderBody() {
        if (loading) return h('div', { className: 'ww-loading' }, t('wechat.loading'))
        if (loadError) {
          return h('div', null,
            h('div', { className: 'ww-alert', role: 'alert' }, t('wechat.error.load') + ' ' + loadError),
            h('button', { type: 'button', className: 'ww-button', onClick: retry }, t('retry')),
          )
        }
        if (!wechatDoc || !wechatDoc.available) {
          return h('section', { className: 'ww-card ww-wechat-empty' },
            h('h3', { className: 'ww-section-title' }, t('wechat.emptyTitle')),
            h('p', { className: 'ww-section-hint' }, t('wechat.emptyBody')),
            h('p', { className: 'ww-section-hint' }, t('wechat.emptyStage')),
            archived ? h('div', { className: 'ww-archived-note' }, t('wechat.archived')) : null,
            archived ? null : h('div', { className: 'ww-wechat-empty-actions' },
              h('button', { type: 'button', className: 'ww-button ww-button--primary', disabled: busy !== '', onClick: preparePack }, busy === 'prepare' ? t('wechat.preparing') : t('wechat.prepare')),
            ),
          )
        }
        const doc = wechatDoc
        const missingImages = doc.images.filter(function (image) { return !image.exists })
        const gifIssues = doc.images.filter(function (image) { return Array.isArray(image.wechatIssues) && image.wechatIssues.length > 0 })
        const imagesHint = !doc.imagesReadable
          ? t('wechat.images.unreadable')
          : doc.imageCount === 0
            ? t('wechat.images.none')
            : t('wechat.images.count').replace('{n}', String(doc.imageCount)).replace('{missing}', String(doc.missingCount))
        return h('div', { className: 'ww-wechat-layout' },
          h('div', { className: 'ww-wechat-side' },
            archived ? h('div', { className: 'ww-archived-note' }, t('wechat.archived')) : null,
            h('section', { className: 'ww-card' },
              h('h3', { className: 'ww-section-title' }, t('wechat.meta')),
              h('div', { className: 'ww-wechat-meta-list' },
                renderMetaRow(t('wechat.meta.title'), doc.meta.title),
                renderMetaRow(t('wechat.meta.digest'), doc.meta.digest),
                renderMetaRow(t('wechat.meta.author'), doc.meta.author),
                renderMetaRow(t('wechat.meta.cover'), doc.meta.cover),
                renderMetaRow(t('wechat.meta.source'), doc.meta.source),
              ),
              !doc.metaReadable ? h('p', { className: 'ww-wechat-warning' }, t('wechat.meta.missing')) : null,
              h('p', { className: 'ww-wechat-note' }, t('wechat.meta.note')),
            ),
            h('section', { className: 'ww-card' },
              h('h3', { className: 'ww-section-title' }, t('wechat.images')),
              !doc.imagesReadable
                ? h('p', { className: 'ww-wechat-warning' }, imagesHint)
                : h('p', { className: 'ww-section-hint' }, imagesHint),
              missingImages.length > 0 ? h('ul', { className: 'ww-wechat-image-list' }, missingImages.slice(0, 12).map(function (image, index) {
                return h('li', { key: index }, image.target)
              })) : null,
              missingImages.length > 12 ? h('p', { className: 'ww-wechat-note' }, '… ' + String(missingImages.length - 12)) : null,
              gifIssues.length > 0 ? h('div', { className: 'ww-wechat-warning' },
                h('p', { style: { margin: 0 } }, t('wechat.images.gifLimit').replace('{n}', String(gifIssues.length))),
                h('ul', { style: { margin: '6px 0 0', paddingLeft: '18px' } }, gifIssues.slice(0, 12).map(function (image, index) {
                  const parts = []
                  if (Number.isFinite(image.bytes)) parts.push(formatFileSize(image.bytes))
                  if (Number.isFinite(image.frames)) parts.push(t('wechat.images.frames').replace('{n}', String(image.frames)))
                  if (Number.isFinite(image.width)) parts.push(String(image.width) + 'px')
                  return h('li', { key: index }, image.target + (parts.length > 0 ? ' · ' + parts.join(' · ') : ''))
                })),
              ) : null,
              gifIssues.length > 0 && !archived ? h('div', { style: { marginTop: '10px' } },
                h('button', { type: 'button', className: 'ww-button ww-button--primary', disabled: busy !== '', onClick: optimizeGifs }, busy === 'optimize' ? t('wechat.optimizing') : t('wechat.optimizeGifs')),
              ) : null,
              h('p', { className: 'ww-wechat-note' }, t('wechat.images.note')),
              h('p', { className: 'ww-wechat-note' }, t('wechat.articleFile')),
            ),
          ),
          h('div', { className: 'ww-wechat-preview-wrap' },
            h('p', { className: 'ww-wechat-preview-label' }, t('wechat.previewLabel')),
            h('div', { className: 'ww-wechat-phone' },
              h('div', { ref: previewRef, className: 'ww-wechat-preview', style: WECHAT_CONTAINER_STYLE },
                wechatBodyNodes(doc.parsed.nodes).map(function (node, index) { return renderWechatNode(node, project.id, index) }),
              ),
            ),
          ),
        )
      }

      const available = Boolean(wechatDoc && wechatDoc.available && !loading && !loadError)
      return h('div', { className: 'ww-wechat' },
        h('button', { type: 'button', className: 'ww-linkbutton ww-back', onClick: onBack }, '← ' + t('reader.back')),
        h('div', { className: 'ww-wechat-head' },
          h('div', null,
            h('h2', { className: 'ww-detail-title' }, t('wechat.title')),
            h('p', { className: 'ww-detail-next' }, project.title),
            h('p', { className: 'ww-section-hint' }, t('wechat.subtitle')),
          ),
        ),
        h('div', { className: 'ww-wechat-actions' },
          h('button', { type: 'button', className: 'ww-button', disabled: loading || busy !== '', onClick: retry }, t('wechat.refresh')),
          available ? h('button', { type: 'button', className: 'ww-button ww-button--primary', disabled: busy !== '', onClick: copyRich }, busy === 'copy' ? t('wechat.copying') : t('wechat.copy')) : null,
          available && !archived ? h('button', { type: 'button', className: 'ww-button', disabled: busy !== '', onClick: preparePack }, busy === 'prepare' ? t('wechat.preparing') : t('wechat.reprepare')) : null,
          !archived ? h('button', { type: 'button', className: 'ww-button', disabled: busy !== '', onClick: onAdapt }, t('project.actions.wechat')) : null,
        ),
        available ? h('p', { className: 'ww-wechat-note' }, t('wechat.copyNote')) : null,
        actionError ? h('div', { className: 'ww-alert', role: 'alert' }, actionError) : null,
        optimizeNotice ? h('p', { className: 'ww-wechat-copy-state', role: 'status' }, optimizeNotice) : null,
        copyState ? h('p', { className: 'ww-wechat-copy-state' + (copyState === 'failed' ? ' ww-wechat-copy-state--failed' : copyState === 'copiedPartial' ? ' ww-wechat-copy-state--warning' : ''), role: 'status' }, t(copyState === 'copied' ? 'wechat.copied' : copyState === 'copiedPartial' ? 'wechat.copiedPartial' : 'wechat.copyFailed')) : null,
        renderBody(),
      )
    }

    const X_INLINE_CODE_STYLE = { padding: '2px 5px', color: '#0f1419', backgroundColor: '#eff1f3', borderRadius: '3px', fontFamily: 'Menlo, Monaco, Consolas, "Liberation Mono", monospace', fontSize: '0.9em' }
    const X_LINK_STYLE = { color: '#1d9bf0', textDecoration: 'none' }
    const X_CONTAINER_STYLE = { margin: 0, padding: 0, color: '#0f1419', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif', fontSize: '17px', lineHeight: 1.55, letterSpacing: '0px', textAlign: 'left', wordBreak: 'break-word' }
    const X_PARAGRAPH_STYLE = { margin: '0 0 16px', color: '#0f1419', fontSize: '17px', lineHeight: 1.55, textAlign: 'left', wordBreak: 'break-word' }
    const X_LIST_STYLE = { margin: '0 0 16px', paddingLeft: '24px', color: '#0f1419', fontSize: '17px', lineHeight: 1.55, wordBreak: 'break-word' }
    const X_LIST_ITEM_STYLE = { margin: '0 0 6px', color: '#0f1419', fontSize: '17px', lineHeight: 1.55, wordBreak: 'break-word' }
    const X_QUOTE_STYLE = { margin: '0 0 16px', padding: '10px 14px', color: '#536471', backgroundColor: '#f7f9f9', borderLeft: '3px solid #1d9bf0', fontSize: '16px', lineHeight: 1.55 }
    const X_CODE_BLOCK_STYLE = { margin: '0 0 16px', padding: '12px 14px', color: '#0f1419', backgroundColor: '#f7f9f9', borderLeft: '3px solid #1d9bf0', borderRadius: '6px', fontSize: '13px', lineHeight: 1.6, overflowX: 'auto' }

    function xHeadingStyle(level) {
      if (level <= 2) return { margin: '28px 0 12px', color: '#0f1419', fontSize: '22px', lineHeight: 1.35, fontWeight: 700 }
      return { margin: '22px 0 10px', color: '#0f1419', fontSize: '18px', lineHeight: 1.4, fontWeight: 700 }
    }

    function renderXInline(block) {
      const segments = block && Array.isArray(block.segments) && block.segments.length > 0
        ? block.segments
        : [{ text: block && typeof block.text === 'string' ? block.text : '' }]
      return segments.map(function (segment, index) {
        const text = segment && typeof segment.text === 'string' ? segment.text : ''
        if (!text) return null
        if (segment.code) {
          const codeStyle = Object.assign({}, X_INLINE_CODE_STYLE)
          if (segment.bold) codeStyle.fontWeight = 700
          if (segment.italic) codeStyle.fontStyle = 'italic'
          if (segment.strike) codeStyle.textDecoration = 'line-through'
          return h('code', { key: index, style: codeStyle }, text)
        }
        const style = {}
        if (segment.bold) style.fontWeight = 700
        if (segment.italic) style.fontStyle = 'italic'
        if (segment.strike) style.textDecoration = 'line-through'
        if (segment.href) {
          Object.assign(style, X_LINK_STYLE)
          return h('a', { key: index, href: segment.href, target: '_blank', rel: 'noreferrer noopener', style: style }, text)
        }
        if (Object.keys(style).length === 0) return text
        return h('span', { key: index, style: style }, text)
      })
    }

    function xTableCells(row) {
      const out = []
      row.cells.forEach(function (block, index) {
        if (index > 0) out.push(' | ')
        out.push(h('span', { key: block.index }, renderXInline(block)))
      })
      return out
    }

    function renderXNode(node, projectId, key, options) {
      if (!node) return null
      const opts = options || {}
      if (node.type === 'heading') {
        const rawLevel = Math.min(6, Math.max(1, Number(node.level) || 2))
        if (rawLevel <= 3) {
          const level = rawLevel === 3 ? 3 : 2
          return h('h' + level, { key: key, style: xHeadingStyle(level) }, renderXInline(node.block))
        }
        return h('p', { key: key, style: Object.assign({}, X_PARAGRAPH_STYLE, { fontWeight: 700, marginTop: '20px', marginBottom: '8px' }) }, renderXInline(node.block))
      }
      if (node.type === 'paragraph') {
        const style = Object.assign({}, X_PARAGRAPH_STYLE)
        if (node.footnote) {
          style.color = '#536471'
          style.fontSize = '14px'
        }
        return h('p', { key: key, style: style }, renderXInline(node.block))
      }
      if (node.type === 'list') {
        return h(node.ordered ? 'ol' : 'ul', { key: key, style: X_LIST_STYLE },
          node.items.map(function (block) {
            return h('li', { key: block.index, style: X_LIST_ITEM_STYLE }, renderXInline(block))
          }))
      }
      if (node.type === 'quote') {
        return h('blockquote', { key: key, style: X_QUOTE_STYLE },
          h('p', { style: { margin: 0 } }, renderXInline(node.block)))
      }
      if (node.type === 'code') {
        return h('blockquote', { key: key, 'data-x-code': '1', style: X_CODE_BLOCK_STYLE },
          h('code', { style: { display: 'block', margin: 0, padding: 0, color: 'inherit', backgroundColor: 'transparent', fontFamily: 'Menlo, Monaco, Consolas, "Liberation Mono", monospace', fontSize: '13px', lineHeight: 1.6, whiteSpace: 'pre-wrap', wordBreak: 'break-all' } }, node.block.text))
      }
      if (node.type === 'table') {
        const headRows = node.rows.filter(function (row) { return row.header })
        const bodyRows = node.rows.filter(function (row) { return !row.header })
        const items = []
        headRows.forEach(function (row, index) {
          items.push(h('li', { key: 'head-' + index, style: X_LIST_ITEM_STYLE }, h('strong', null, xTableCells(row))))
        })
        bodyRows.forEach(function (row, index) {
          items.push(h('li', { key: 'row-' + index, style: X_LIST_ITEM_STYLE }, xTableCells(row)))
        })
        return h('ul', { key: key, 'data-x-table': '1', style: X_LIST_STYLE }, items)
      }
      if (node.type === 'image') {
        const number = typeof opts.nextImage === 'function' ? opts.nextImage() : 0
        const label = typeof opts.imageLabel === 'function' ? opts.imageLabel(number) : 'Image ' + number
        const alt = node.alt || ''
        const src = xArticlesImageUrl(projectId, node.src)
        if (!src) {
          return h('figure', { key: key, 'data-x-image': String(number), 'data-x-alt': alt, style: { margin: '0 0 16px', textAlign: 'center', color: '#536471', fontSize: '13px' } },
            h('figcaption', null, label + (alt ? ' · ' + alt : '')))
        }
        return h('figure', { key: key, 'data-x-image': String(number), 'data-x-alt': alt, style: { margin: '0 0 16px', textAlign: 'center' } },
          h('img', {
            src: src,
            alt: alt,
            loading: 'lazy',
            style: { display: 'block', maxWidth: '100%', height: 'auto', margin: '0 auto', borderRadius: '8px' },
          }),
          h('figcaption', { style: { margin: '6px 0 0', color: '#536471', fontSize: '12px', lineHeight: 1.5, textAlign: 'center' } }, label + (alt ? ' · ' + alt : '')),
        )
      }
      if (node.type === 'rule') return h('hr', { key: key, style: { margin: '24px 0', border: 0, borderTop: '1px solid #eff3f4' } })
      return null
    }

    async function xImageBlobToPng(blob) {
      const bitmap = await window.createImageBitmap(blob)
      try {
        const canvas = document.createElement('canvas')
        canvas.width = bitmap.width
        canvas.height = bitmap.height
        const context = canvas.getContext('2d')
        if (!context) throw new Error('canvas unavailable')
        context.drawImage(bitmap, 0, 0)
        const png = await new Promise(function (resolve) { canvas.toBlob(resolve, 'image/png') })
        if (!png) throw new Error('PNG conversion failed')
        return png
      } finally {
        if (bitmap && typeof bitmap.close === 'function') bitmap.close()
      }
    }

    function xImageFileName(target, index) {
      const base = String(target || '').split(/[\\/]/).pop().split(/[?#]/)[0]
      return 'x-image-' + index + (base ? '-' + base : '.png')
    }

    function xAuthFrom(value) {
      const source = value && typeof value === 'object' ? value : {}
      return {
        connected: source.connected === true,
        handle: typeof source.handle === 'string' ? source.handle : '',
        name: typeof source.name === 'string' ? source.name : '',
        userId: typeof source.userId === 'string' ? source.userId : '',
      }
    }

    function XArticlesPreview(props) {
      const t = props.t
      const project = props.project
      const onBack = props.onBack
      const onState = props.onState
      const onAdapt = props.onAdapt
      const archived = Boolean(project.archivedAt)
      const [xDoc, setXDoc] = React.useState(null)
      const [loading, setLoading] = React.useState(true)
      const [loadError, setLoadError] = React.useState('')
      const [reloadKey, setReloadKey] = React.useState(0)
      const [busy, setBusy] = React.useState('')
      const [actionError, setActionError] = React.useState('')
      const [copyState, setCopyState] = React.useState('')
      const [imageNotice, setImageNotice] = React.useState('')
      const [imageNoticeError, setImageNoticeError] = React.useState(false)
      const [xAuth, setXAuth] = React.useState({ connected: false, handle: '', name: '', userId: '' })
      const [xAuthLoading, setXAuthLoading] = React.useState(true)
      const [xAuthLoadFailed, setXAuthLoadFailed] = React.useState(false)
      const [xAuthOpen, setXAuthOpen] = React.useState(false)
      const [xAuthBusy, setXAuthBusy] = React.useState('')
      const [xAuthError, setXAuthError] = React.useState('')
      const [xAuthNotice, setXAuthNotice] = React.useState('')
      const [consumerKey, setConsumerKey] = React.useState('')
      const [consumerSecret, setConsumerSecret] = React.useState('')
      const [pin, setPin] = React.useState('')
      const [authorizeUrl, setAuthorizeUrl] = React.useState('')
      const [draftResult, setDraftResult] = React.useState(null)
      const [draftNotice, setDraftNotice] = React.useState('')
      const [draftNoticeError, setDraftNoticeError] = React.useState(false)
      const previewRef = React.useRef(null)

      React.useEffect(function () {
        let alive = true
        setLoading(true)
        setLoadError('')
        setActionError('')
        setCopyState('')
        setImageNotice('')
        setImageNoticeError(false)
        setDraftNotice('')
        setDraftNoticeError(false)
        fetch(API_X_ARTICLES + '?projectId=' + encodeURIComponent(project.id), {
          credentials: 'same-origin',
          headers: { accept: 'application/json' },
        })
          .then(readJsonResponse)
          .then(function (data) {
            if (!alive) return
            const documentValue = data.document || {}
            const article = typeof documentValue.article === 'string' ? documentValue.article : ''
            const meta = documentValue.meta && typeof documentValue.meta === 'object' ? documentValue.meta : {}
            setXDoc({
              available: documentValue.available !== false,
              parsed: parseReviewDocument(article),
              meta: {
                title: typeof meta.title === 'string' ? meta.title : '',
                cover: typeof meta.cover === 'string' ? meta.cover : '',
                source: typeof meta.source === 'string' ? meta.source : '',
              },
              metaReadable: documentValue.metaReadable !== false,
              images: Array.isArray(documentValue.images) ? documentValue.images.map(function (image) {
                const value = image && typeof image === 'object' ? image : {}
                return {
                  alt: typeof value.alt === 'string' ? value.alt : '',
                  target: typeof value.target === 'string' ? value.target : '',
                  line: Number.isInteger(value.line) ? value.line : null,
                  exists: value.exists === true,
                }
              }) : [],
              imageCount: Number.isFinite(documentValue.imageCount) ? documentValue.imageCount : 0,
              missingCount: Number.isFinite(documentValue.missingCount) ? documentValue.missingCount : 0,
              imagesReadable: documentValue.imagesReadable !== false,
            })
          })
          .catch(function (issue) {
            if (alive) setLoadError((issue && issue.message) || t('xArticles.error.load'))
          })
          .finally(function () {
            if (alive) setLoading(false)
          })
        return function () { alive = false }
      }, [project.id, reloadKey, t])

      React.useEffect(function () {
        let alive = true
        setXAuthLoading(true)
        setXAuthLoadFailed(false)
        fetch(API_X_AUTH, {
          credentials: 'same-origin',
          headers: { accept: 'application/json' },
        })
          .then(readJsonResponse)
          .then(function (data) {
            if (alive) setXAuth(xAuthFrom(data.auth))
          })
          .catch(function () {
            if (alive) setXAuthLoadFailed(true)
          })
          .finally(function () {
            if (alive) setXAuthLoading(false)
          })
        return function () { alive = false }
      }, [project.id, t])

      function retry() {
        setDraftResult(null)
        setDraftNotice('')
        setDraftNoticeError(false)
        setReloadKey(function (previous) { return previous + 1 })
      }

      async function preparePack() {
        if (busy || archived) return
        setBusy('prepare')
        setActionError('')
        setCopyState('')
        setImageNotice('')
        setImageNoticeError(false)
        setDraftResult(null)
        setDraftNotice('')
        setDraftNoticeError(false)
        try {
          const data = await action({ action: 'prepare-x-articles', projectId: project.id })
          if (data.state && typeof onState === 'function') onState(data.state)
          setReloadKey(function (previous) { return previous + 1 })
        } catch (issue) {
          setActionError((issue && issue.message) || t('error.action'))
        } finally {
          setBusy('')
        }
      }

      async function copyForX() {
        if (!previewRef.current || busy) return
        setBusy('copy')
        setCopyState('')
        const source = previewRef.current.cloneNode(true)
        const figures = source.querySelectorAll ? Array.prototype.slice.call(source.querySelectorAll('[data-x-image]')) : []
        figures.forEach(function (figure) {
          const number = figure.getAttribute('data-x-image') || ''
          const alt = figure.getAttribute('data-x-alt') || ''
          const placeholder = document.createElement('p')
          placeholder.textContent = '[' + t('xArticles.images.caption').replace('{n}', number) + ']' + (alt ? ' ' + alt : '')
          figure.replaceWith(placeholder)
        })
        const holder = document.createElement('div')
        holder.setAttribute('aria-hidden', 'true')
        holder.style.cssText = 'position:fixed;left:-10000px;top:0;width:600px;pointer-events:none;opacity:0;'
        holder.appendChild(source)
        document.body.appendChild(holder)
        const plain = source.innerText || source.textContent || ''
        const html = source.innerHTML
        let copied = false
        try {
          if (navigator.clipboard && typeof navigator.clipboard.write === 'function' && typeof window.ClipboardItem === 'function') {
            await navigator.clipboard.write([new window.ClipboardItem({
              'text/html': new Blob([html], { type: 'text/html' }),
              'text/plain': new Blob([plain], { type: 'text/plain' }),
            })])
            copied = true
          }
        } catch (issue) {
          copied = false
        }
        if (!copied) {
          try {
            const selection = window.getSelection ? window.getSelection() : null
            if (selection) {
              const range = document.createRange()
              range.selectNodeContents(source)
              selection.removeAllRanges()
              selection.addRange(range)
              copied = document.execCommand('copy')
              selection.removeAllRanges()
            }
          } catch (issue) {
            copied = false
          }
        }
        if (holder.parentNode) holder.parentNode.removeChild(holder)
        setCopyState(copied ? 'copied' : 'failed')
        setBusy('')
      }

      async function copyImage(image, index) {
        if (busy || archived) return
        setBusy('image-copy:' + index)
        setImageNotice('')
        setImageNoticeError(false)
        try {
          const response = await fetch(xArticlesImageUrl(project.id, image.target), { credentials: 'same-origin' })
          if (!response || !response.ok) throw new Error('HTTP ' + (response ? response.status : 'error'))
          const blob = await response.blob()
          const type = String(blob.type || '').toLowerCase()
          const clipboardType = type === 'image/gif' ? 'image/gif' : 'image/png'
          const clipboardBlob = clipboardType === 'image/png' && type !== 'image/png' ? await xImageBlobToPng(blob) : blob
          if (!navigator.clipboard || typeof navigator.clipboard.write !== 'function' || typeof window.ClipboardItem !== 'function') {
            throw new Error('clipboard image unavailable')
          }
          await navigator.clipboard.write([new window.ClipboardItem({ [clipboardType]: clipboardBlob })])
          setImageNotice(t('xArticles.images.copied').replace('{n}', String(index + 1)))
        } catch (issue) {
          setImageNotice(t('xArticles.images.copyFailed'))
          setImageNoticeError(true)
        } finally {
          setBusy('')
        }
      }

      async function downloadImage(image, index) {
        if (busy) return
        setBusy('image-download:' + index)
        setImageNotice('')
        setImageNoticeError(false)
        try {
          const response = await fetch(xArticlesImageUrl(project.id, image.target), { credentials: 'same-origin' })
          if (!response || !response.ok) throw new Error('HTTP ' + (response ? response.status : 'error'))
          const blob = await response.blob()
          const url = window.URL.createObjectURL(blob)
          const link = document.createElement('a')
          link.href = url
          link.download = xImageFileName(image.target, index + 1)
          link.style.display = 'none'
          document.body.appendChild(link)
          link.click()
          link.remove()
          window.setTimeout(function () { window.URL.revokeObjectURL(url) }, 1500)
          setImageNotice(t('xArticles.images.downloaded').replace('{n}', String(index + 1)))
        } catch (issue) {
          setImageNotice(t('xArticles.images.downloadFailed'))
          setImageNoticeError(true)
        } finally {
          setBusy('')
        }
      }

      async function postX(endpoint, payload) {
        const response = await fetch(endpoint, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { accept: 'application/json', 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        })
        return readJsonResponse(response)
      }

      function openAuthModal() {
        if (xAuthBusy) return
        setXAuthError('')
        setXAuthNotice('')
        setConsumerKey('')
        setConsumerSecret('')
        setPin('')
        setAuthorizeUrl('')
        setXAuthOpen(true)
      }

      function closeAuthModal() {
        if (xAuthBusy) return
        setXAuthOpen(false)
        setXAuthError('')
        setConsumerKey('')
        setConsumerSecret('')
        setPin('')
        setAuthorizeUrl('')
      }

      async function startAuthorization(event) {
        if (event && typeof event.preventDefault === 'function') event.preventDefault()
        if (xAuthBusy) return
        const key = consumerKey.trim()
        const secret = consumerSecret.trim()
        if (!key || !secret) {
          setXAuthError(t('xArticles.auth.missing'))
          return
        }
        setXAuthBusy('start')
        setXAuthError('')
        try {
          const data = await postX(API_X_AUTH, { action: 'start', consumerKey: key, consumerSecret: secret })
          const url = safeExternalUrl(data.authorizeUrl)
          if (!url) throw new Error(t('error.action'))
          setAuthorizeUrl(url)
          setPin('')
        } catch (issue) {
          setXAuthError((issue && issue.message) || t('error.action'))
        } finally {
          setXAuthBusy('')
        }
      }

      function restartAuthorization() {
        if (xAuthBusy) return
        setAuthorizeUrl('')
        setPin('')
        setXAuthError('')
      }

      async function completeAuthorization(event) {
        if (event && typeof event.preventDefault === 'function') event.preventDefault()
        if (xAuthBusy) return
        const value = pin.trim()
        if (!/^\d{4,10}$/.test(value)) {
          setXAuthError(t('xArticles.auth.pinInvalid'))
          return
        }
        setXAuthBusy('complete')
        setXAuthError('')
        try {
          const data = await postX(API_X_AUTH, { action: 'complete', pin: value })
          setXAuth(xAuthFrom(data.auth))
          setXAuthOpen(false)
          setAuthorizeUrl('')
          setPin('')
          setConsumerKey('')
          setConsumerSecret('')
          setXAuthNotice(t('xArticles.auth.connectSuccess') + (data.warning ? ' ' + data.warning : ''))
        } catch (issue) {
          setXAuthError((issue && issue.message) || t('error.action'))
        } finally {
          setXAuthBusy('')
        }
      }

      async function disconnectAuthorization() {
        if (xAuthBusy) return
        setXAuthBusy('disconnect')
        setActionError('')
        setXAuthNotice('')
        try {
          const data = await postX(API_X_AUTH, { action: 'disconnect' })
          setXAuth(xAuthFrom(data.auth))
          setXAuthNotice(t('xArticles.auth.disconnected'))
        } catch (issue) {
          setActionError((issue && issue.message) || t('error.action'))
        } finally {
          setXAuthBusy('')
        }
      }

      async function createDraft() {
        if (busy || archived) return
        if (!xAuth.connected) {
          openAuthModal()
          return
        }
        setBusy('draft')
        setActionError('')
        setDraftResult(null)
        setDraftNotice('')
        setDraftNoticeError(false)
        try {
          const data = await postX(API_X_DRAFT, { projectId: project.id })
          setDraftResult(data || {})
        } catch (issue) {
          setDraftNotice((issue && issue.message) || t('error.action'))
          setDraftNoticeError(true)
        } finally {
          setBusy('')
        }
      }

      function draftWarningText(warning) {
        const value = warning && typeof warning === 'object' ? warning : {}
        const code = typeof value.code === 'string' ? value.code : ''
        const key = code ? 'xArticles.draft.warning.' + code : ''
        const translated = key ? t(key) : ''
        if (translated && translated !== key) {
          return translated + (code === 'cover-upload-failed' && typeof value.message === 'string' ? ' ' + value.message : '')
        }
        return typeof value.message === 'string' ? value.message : ''
      }

      function renderAuthCard() {
        const connected = Boolean(xAuth && xAuth.connected)
        return h('section', { className: 'ww-card ww-x-auth-card' },
          h('h3', { className: 'ww-section-title' }, t('xArticles.auth.title')),
          xAuthLoading
            ? h('p', { className: 'ww-wechat-note' }, t('xArticles.auth.loading'))
            : connected
              ? h('div', null,
                  h('p', { className: 'ww-x-auth-account' }, xAuth.handle ? t('xArticles.auth.connectedAs').replace('{account}', xAuth.handle) : t('xArticles.auth.connectedFallback')),
                  xAuth.name ? h('p', { className: 'ww-wechat-note' }, xAuth.name) : null,
                  h('p', { className: 'ww-wechat-note' }, t('xArticles.auth.connectedNote')),
                  h('div', { className: 'ww-x-auth-actions' },
                    h('button', { type: 'button', className: 'ww-button', disabled: xAuthBusy !== '', onClick: disconnectAuthorization }, xAuthBusy === 'disconnect' ? t('xArticles.auth.disconnecting') : t('xArticles.auth.disconnect')),
                  ),
                )
              : h('div', null,
                  xAuthLoadFailed ? h('p', { className: 'ww-wechat-warning' }, t('xArticles.auth.loadFailed')) : null,
                  h('p', { className: 'ww-section-hint' }, t('xArticles.auth.notConnected')),
                  h('div', { className: 'ww-x-auth-actions' },
                    h('button', { type: 'button', className: 'ww-button ww-button--primary', disabled: xAuthBusy !== '', onClick: openAuthModal }, t('xArticles.auth.connect')),
                  ),
                ),
          xAuthNotice ? h('p', { className: 'ww-wechat-copy-state', role: 'status' }, xAuthNotice) : null,
        )
      }

      function renderDraftCard() {
        const connected = Boolean(xAuth && xAuth.connected)
        let resultNode = null
        if (draftResult) {
          const draft = draftResult.draft && typeof draftResult.draft === 'object' ? draftResult.draft : {}
          const media = draftResult.media && typeof draftResult.media === 'object' ? draftResult.media : {}
          const warnings = Array.isArray(draftResult.warnings) ? draftResult.warnings.map(draftWarningText).filter(Boolean) : []
          const images = Number.isFinite(media.images) ? media.images : 0
          const gifs = Number.isFinite(media.gifs) ? media.gifs : 0
          const optimized = Number.isFinite(media.optimized) ? media.optimized : 0
          const coverLabel = media.cover === true ? t('xArticles.draft.coverUploaded') : t('xArticles.draft.coverSkipped')
          const summary = t('xArticles.draft.summary')
            .replace('{images}', String(images))
            .replace('{gifs}', String(gifs))
            .replace('{optimized}', String(optimized))
            .replace('{cover}', coverLabel)
          const draftUrl = safeExternalUrl(draft.composeUrl) || 'https://x.com/compose/articles'
          resultNode = h('div', { className: 'ww-x-draft-result', role: 'status' },
            h('p', { className: 'ww-x-draft-success' }, t('xArticles.draft.success').replace('{title}', draft.title || project.title)),
            draft.id ? h('p', { className: 'ww-x-draft-id' }, t('xArticles.draft.id').replace('{id}', String(draft.id))) : null,
            h('p', { className: 'ww-wechat-note' }, summary),
            h('div', { className: 'ww-x-auth-actions' },
              h('a', { href: draftUrl, target: '_blank', rel: 'noreferrer noopener', className: 'ww-button', style: { textDecoration: 'none' } }, t('xArticles.draft.open')),
            ),
            h('p', { className: 'ww-wechat-note' }, t('xArticles.draft.publishedNote')),
            warnings.length > 0
              ? h('div', null,
                  h('p', { className: 'ww-wechat-warning' }, t('xArticles.draft.warnings')),
                  h('ul', { className: 'ww-x-warning-list' }, warnings.map(function (warning, index) { return h('li', { key: index }, warning) })),
                )
              : null,
          )
        }
        return h('section', { className: 'ww-card ww-x-draft-card' },
          h('h3', { className: 'ww-section-title' }, t('xArticles.draft.title')),
          h('p', { className: 'ww-section-hint' }, t('xArticles.draft.hint')),
          archived
            ? h('p', { className: 'ww-wechat-warning' }, t('xArticles.draft.archived'))
            : connected
              ? h('div', null,
                  h('div', { className: 'ww-x-auth-actions' },
                    h('button', { type: 'button', className: 'ww-button ww-button--primary', disabled: busy !== '' || xAuthBusy !== '', onClick: createDraft }, busy === 'draft' ? t('xArticles.draft.creating') : draftResult ? t('xArticles.draft.again') : t('xArticles.draft.create')),
                  ),
                  draftNotice ? h('p', { className: 'ww-wechat-copy-state' + (draftNoticeError ? ' ww-wechat-copy-state--failed' : ''), role: 'status' }, draftNotice) : null,
                  resultNode,
                  draftResult ? h('p', { className: 'ww-wechat-note' }, t('xArticles.draft.duplicate')) : null,
                )
              : h('div', null,
                  h('p', { className: 'ww-wechat-note' }, t('xArticles.draft.connectFirst')),
                  h('div', { className: 'ww-x-auth-actions' },
                    h('button', { type: 'button', className: 'ww-button', disabled: xAuthBusy !== '', onClick: openAuthModal }, t('xArticles.auth.connect')),
                  ),
                ),
        )
      }

      function renderAuthModal() {
        if (!xAuthOpen) return null
        const safeAuthorize = safeExternalUrl(authorizeUrl)
        return h('div', { className: 'ww-modal-backdrop', onMouseDown: function (event) { if (event.target === event.currentTarget) closeAuthModal() } },
          h('div', { className: 'ww-modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ww-x-auth-title', onKeyDown: function (event) { if (event.key === 'Escape') closeAuthModal() } },
            h('div', { className: 'ww-modal-head' },
              h('h2', { id: 'ww-x-auth-title', className: 'ww-modal-title' }, t('xArticles.auth.modalTitle')),
              h('button', { type: 'button', className: 'ww-modal-close', 'aria-label': t('root.close'), onClick: closeAuthModal }, '×'),
            ),
            h('p', { className: 'ww-modal-desc' }, t('xArticles.auth.modalDesc')),
            safeAuthorize
              ? h('div', { className: 'ww-modal-form' },
                  h('p', { className: 'ww-wechat-note' }, t('xArticles.auth.stepTwo')),
                  h('div', { className: 'ww-x-auth-actions' },
                    h('a', { href: safeAuthorize, target: '_blank', rel: 'noreferrer noopener', className: 'ww-button ww-button--primary', style: { textDecoration: 'none' } }, t('xArticles.auth.open')),
                  ),
                  h('form', { className: 'ww-modal-form', onSubmit: completeAuthorization },
                    h('label', { className: 'ww-modal-label', htmlFor: 'ww-x-pin' }, t('xArticles.auth.pin')),
                    h('input', {
                      id: 'ww-x-pin',
                      className: 'ww-input',
                      type: 'text',
                      inputMode: 'numeric',
                      autoComplete: 'one-time-code',
                      value: pin,
                      onChange: function (event) { setPin(String(event.target.value || '').replace(/\D/g, '').slice(0, 10)) },
                      spellCheck: false,
                      required: true,
                    }),
                    h('div', { className: 'ww-modal-actions' },
                      h('button', { type: 'button', className: 'ww-button', disabled: xAuthBusy !== '', onClick: restartAuthorization }, t('xArticles.auth.restart')),
                      h('span', { className: 'ww-modal-spacer' }),
                      h('button', { type: 'submit', className: 'ww-button ww-button--primary', disabled: xAuthBusy !== '' }, xAuthBusy === 'complete' ? t('xArticles.auth.completing') : t('xArticles.auth.complete')),
                    ),
                  ),
                )
              : h('form', { className: 'ww-modal-form', onSubmit: startAuthorization },
                  h('label', { className: 'ww-modal-label', htmlFor: 'ww-x-consumer-key' }, t('xArticles.auth.consumerKey')),
                  h('input', {
                    id: 'ww-x-consumer-key',
                    className: 'ww-input',
                    type: 'text',
                    autoComplete: 'off',
                    value: consumerKey,
                    onChange: function (event) { setConsumerKey(String(event.target.value || '')) },
                    spellCheck: false,
                    required: true,
                  }),
                  h('label', { className: 'ww-modal-label', htmlFor: 'ww-x-consumer-secret' }, t('xArticles.auth.consumerSecret')),
                  h('input', {
                    id: 'ww-x-consumer-secret',
                    className: 'ww-input',
                    type: 'password',
                    autoComplete: 'new-password',
                    value: consumerSecret,
                    onChange: function (event) { setConsumerSecret(String(event.target.value || '')) },
                    spellCheck: false,
                    required: true,
                  }),
                  h('p', { className: 'ww-wechat-note' }, t('xArticles.auth.setup')),
                  h('p', { className: 'ww-wechat-note' },
                    h('a', { href: 'https://developer.x.com/en/portal/dashboard', target: '_blank', rel: 'noreferrer noopener', className: 'ww-x-auth-link' }, t('xArticles.auth.portal')),
                  ),
                  h('div', { className: 'ww-modal-actions' },
                    h('button', { type: 'button', className: 'ww-button', disabled: xAuthBusy !== '', onClick: closeAuthModal }, t('reader.editor.cancel')),
                    h('span', { className: 'ww-modal-spacer' }),
                    h('button', { type: 'submit', className: 'ww-button ww-button--primary', disabled: xAuthBusy !== '' }, xAuthBusy === 'start' ? t('xArticles.auth.starting') : t('xArticles.auth.start')),
                  ),
                ),
            xAuthError ? h('div', { className: 'ww-alert ww-modal-alert', role: 'alert' }, xAuthError) : null,
            h('p', { className: 'ww-wechat-note' }, t('xArticles.auth.privacy')),
          ),
        )
      }

      function renderImageRows(doc) {
        if (!doc.images.length) return null
        return h('div', { className: 'ww-x-image-list' }, doc.images.map(function (image, index) {
          const number = index + 1
          const isGif = /\.gif(?:[?#]|$)/i.test(image.target)
          const remote = /^https?:\/\//i.test(image.target)
          return h('div', { key: index, className: 'ww-x-image-row' },
            h('div', { className: 'ww-x-image-row-head' },
              h('span', { className: 'ww-x-image-name' }, t('xArticles.images.caption').replace('{n}', String(number)) + (image.alt ? ' · ' + image.alt : '')),
              isGif ? h('span', { className: 'ww-x-image-tag' }, 'GIF') : null,
            ),
            !image.exists
              ? h('p', { className: 'ww-wechat-warning' }, t('xArticles.images.missing'))
              : remote
                ? h('div', { className: 'ww-x-image-actions' },
                    h('a', { href: image.target, target: '_blank', rel: 'noreferrer noopener', className: 'ww-button', style: { textDecoration: 'none' } }, t('xArticles.images.open')),
                  )
                : h('div', { className: 'ww-x-image-actions' },
                    h('button', { type: 'button', className: 'ww-button', disabled: busy !== '', onClick: function () { copyImage(image, index) } }, busy === 'image-copy:' + index ? t('xArticles.images.copying') : t('xArticles.images.copy')),
                    h('button', { type: 'button', className: 'ww-button', disabled: busy !== '', onClick: function () { downloadImage(image, index) } }, busy === 'image-download:' + index ? t('xArticles.images.downloading') : t('xArticles.images.download')),
                  ),
            isGif && image.exists ? h('p', { className: 'ww-wechat-note' }, t('xArticles.images.gifNote')) : null,
          )
        }))
      }

      function renderMetaRow(label, value) {
        return h('div', { className: 'ww-wechat-meta-row', key: label },
          h('span', { className: 'ww-wechat-meta-label' }, label),
          h('p', { className: 'ww-wechat-meta-value' }, value || '—'),
        )
      }

      function renderBody() {
        if (loading) return h('div', { className: 'ww-loading' }, t('xArticles.loading'))
        if (loadError) {
          return h('div', null,
            h('div', { className: 'ww-alert', role: 'alert' }, t('xArticles.error.load') + ' ' + loadError),
            h('button', { type: 'button', className: 'ww-button', onClick: retry }, t('retry')),
          )
        }
        if (!xDoc || !xDoc.available) {
          return h('section', { className: 'ww-card ww-wechat-empty' },
            h('h3', { className: 'ww-section-title' }, t('xArticles.emptyTitle')),
            h('p', { className: 'ww-section-hint' }, t('xArticles.emptyBody')),
            h('p', { className: 'ww-section-hint' }, t('xArticles.emptyStage')),
            archived ? h('div', { className: 'ww-archived-note' }, t('xArticles.archived')) : null,
            archived ? null : h('div', { className: 'ww-wechat-empty-actions' },
              h('button', { type: 'button', className: 'ww-button ww-button--primary', disabled: busy !== '', onClick: preparePack }, busy === 'prepare' ? t('xArticles.preparing') : t('xArticles.prepare')),
            ),
          )
        }
        const doc = xDoc
        const imagesHint = !doc.imagesReadable
          ? t('xArticles.images.unreadable')
          : doc.imageCount === 0
            ? t('xArticles.images.none')
            : t('xArticles.images.count').replace('{n}', String(doc.imageCount)).replace('{missing}', String(doc.missingCount))
        let imageIndex = 0
        const nodes = wechatBodyNodes(doc.parsed.nodes).map(function (node, index) {
          return renderXNode(node, project.id, index, {
            imageLabel: function (number) { return t('xArticles.images.caption').replace('{n}', String(number)) },
            nextImage: function () { imageIndex += 1; return imageIndex },
          })
        })
        return h('div', { className: 'ww-wechat-layout' },
          h('div', { className: 'ww-wechat-side' },
            archived ? h('div', { className: 'ww-archived-note' }, t('xArticles.archived')) : null,
            renderAuthCard(),
            renderDraftCard(),
            h('section', { className: 'ww-card' },
              h('h3', { className: 'ww-section-title' }, t('xArticles.meta')),
              h('div', { className: 'ww-wechat-meta-list' },
                renderMetaRow(t('xArticles.meta.title'), doc.meta.title),
                renderMetaRow(t('xArticles.meta.cover'), doc.meta.cover),
                renderMetaRow(t('xArticles.meta.source'), doc.meta.source),
              ),
              !doc.metaReadable ? h('p', { className: 'ww-wechat-warning' }, t('xArticles.meta.missing')) : null,
              h('p', { className: 'ww-wechat-note' }, t('xArticles.meta.note')),
            ),
            h('section', { className: 'ww-card' },
              h('h3', { className: 'ww-section-title' }, t('xArticles.images')),
              !doc.imagesReadable
                ? h('p', { className: 'ww-wechat-warning' }, imagesHint)
                : h('p', { className: 'ww-section-hint' }, imagesHint),
              h('p', { className: 'ww-wechat-note' }, t('xArticles.images.note')),
              renderImageRows(doc),
              h('p', { className: 'ww-wechat-warning' }, t('xArticles.nativeNote')),
              h('p', { className: 'ww-wechat-note' }, t('xArticles.articleFile')),
            ),
          ),
          h('div', { className: 'ww-wechat-preview-wrap' },
            h('p', { className: 'ww-wechat-preview-label' }, t('xArticles.previewLabel')),
            h('div', { className: 'ww-wechat-phone' },
              h('div', { ref: previewRef, className: 'ww-wechat-preview', style: X_CONTAINER_STYLE }, nodes),
            ),
          ),
        )
      }

        const available = Boolean(xDoc && xDoc.available && !loading && !loadError)
      return h('div', { className: 'ww-wechat' },
        h('button', { type: 'button', className: 'ww-linkbutton ww-back', onClick: onBack }, '← ' + t('reader.back')),
        h('div', { className: 'ww-wechat-head' },
          h('div', null,
            h('h2', { className: 'ww-detail-title' }, t('xArticles.title')),
            h('p', { className: 'ww-detail-next' }, project.title),
            h('p', { className: 'ww-section-hint' }, t('xArticles.subtitle')),
          ),
        ),
        h('div', { className: 'ww-wechat-actions' },
          h('button', { type: 'button', className: 'ww-button', disabled: loading || busy !== '', onClick: retry }, t('xArticles.refresh')),
          available ? h('button', { type: 'button', className: 'ww-button ww-button--primary', disabled: busy !== '', onClick: copyForX }, busy === 'copy' ? t('xArticles.copying') : t('xArticles.copy')) : null,
          available && !archived ? h('button', { type: 'button', className: 'ww-button', disabled: busy !== '', onClick: preparePack }, busy === 'prepare' ? t('xArticles.preparing') : t('xArticles.reprepare')) : null,
          !archived ? h('button', { type: 'button', className: 'ww-button', disabled: busy !== '', onClick: onAdapt }, t('project.actions.xArticlesAi')) : null,
        ),
        available ? h('p', { className: 'ww-wechat-note' }, t('xArticles.copyNote')) : null,
        actionError ? h('div', { className: 'ww-alert', role: 'alert' }, actionError) : null,
        copyState ? h('p', { className: 'ww-wechat-copy-state' + (copyState === 'failed' ? ' ww-wechat-copy-state--failed' : ''), role: 'status' }, t(copyState === 'copied' ? 'xArticles.copied' : 'xArticles.copyFailed')) : null,
        imageNotice ? h('p', { className: 'ww-wechat-copy-state' + (imageNoticeError ? ' ww-wechat-copy-state--failed' : ''), role: 'status' }, imageNotice) : null,
        renderAuthModal(),
        renderBody(),
      )
    }

    function WorkbenchPage(props) {
      const t = props.t
      const [snapshot, setSnapshot] = React.useState(null)
      const [error, setError] = React.useState('')
      const [tab, setTab] = React.useState('projects')
      const [selectedId, setSelectedId] = React.useState(null)
      const [readerProjectId, setReaderProjectId] = React.useState(null)
      const [wechatProjectId, setWechatProjectId] = React.useState(null)
      const [xArticlesProjectId, setXArticlesProjectId] = React.useState(null)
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
      const [libEditor, setLibEditor] = React.useState(null)
      const [libDraft, setLibDraft] = React.useState({})
      const [libSelected, setLibSelected] = React.useState(null)
      const [libSearch, setLibSearch] = React.useState('')
      const [libFormFilter, setLibFormFilter] = React.useState('all')
      const [libStatusFilter, setLibStatusFilter] = React.useState('all')
      const [libProjectFilter, setLibProjectFilter] = React.useState('all')
      const [libAttentionOnly, setLibAttentionOnly] = React.useState(false)
      const [linkTargetId, setLinkTargetId] = React.useState('')
      const [linkKind, setLinkKind] = React.useState('supports')
      const [linkNote, setLinkNote] = React.useState('')
      const [styleSearch, setStyleSearch] = React.useState('')
      const [styleDimensionFilter, setStyleDimensionFilter] = React.useState('all')
      const [voiceRegisterFilter, setVoiceRegisterFilter] = React.useState('all')
      const [styleProjectFilter, setStyleProjectFilter] = React.useState('all')
      const [collapsedStyleGroups, setCollapsedStyleGroups] = React.useState(function () {
        const initial = {}
        STYLE_DIMENSIONS.forEach(function (dimension) { initial[dimension] = true })
        return initial
      })
      const [collapsedVoiceGroups, setCollapsedVoiceGroups] = React.useState(function () {
        const initial = {}
        VOICE_REGISTERS.forEach(function (register) { initial[register] = true })
        return initial
      })
      const [extractProjectId, setExtractProjectId] = React.useState('')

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
      React.useEffect(function () {
        if (tab !== 'library' || !libSelected || libEditor) return undefined
        function onKeyDown(event) {
          if (event.key !== 'Escape') return
          setLibSelected(null)
          setLinkTargetId('')
          setLinkNote('')
        }
        document.addEventListener('keydown', onKeyDown)
        return function () { document.removeEventListener('keydown', onKeyDown) }
      }, [tab, libSelected, libEditor])
      React.useEffect(function () {
        if (!styleSearch.trim()) return
        setCollapsedStyleGroups(function (previous) {
          let changed = false
          const next = Object.assign({}, previous)
          STYLE_DIMENSIONS.forEach(function (dimension) {
            if (next[dimension]) {
              next[dimension] = false
              changed = true
            }
          })
          return changed ? next : previous
        })
        setCollapsedVoiceGroups(function (previous) {
          let changed = false
          const next = Object.assign({}, previous)
          VOICE_REGISTERS.forEach(function (register) {
            if (next[register]) {
              next[register] = false
              changed = true
            }
          })
          return changed ? next : previous
        })
      }, [styleSearch])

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

      function updateLibDraft(field, value) {
        setLibDraft(function (previous) { return Object.assign({}, previous, { [field]: value }) })
      }

      function selectMaterial(id) {
        setLibSelected(function (previous) { return toggleSelectedId(previous, id) })
        setLinkTargetId('')
        setLinkNote('')
      }

      function openEditor(kind, item) {
        let draft
        if (kind === 'source') {
          draft = {
            id: item && item.id ? item.id : undefined,
            title: (item && item.title) || '',
            author: (item && item.author) || '',
            url: (item && item.url) || '',
            kind: (item && item.kind) || 'article',
            note: (item && item.note) || '',
          }
        } else if (kind === 'material') {
          draft = {
            id: item && item.id ? item.id : undefined,
            title: (item && item.title) || '',
            form: (item && item.form) || 'fact',
            body: (item && item.body) || '',
            sourceId: (item && item.sourceId) || '',
            locator: (item && item.locator) || '',
            note: (item && item.note) || '',
            confidence: (item && item.confidence) || 'unverified',
            status: (item && item.status) || 'inbox',
            tagsText: ((item && item.tags) || []).join(', '),
          }
        } else if (kind === 'style') {
          draft = {
            id: item && item.id ? item.id : undefined,
            title: (item && item.title) || '',
            dimension: (item && item.dimension) || 'other',
            context: (item && item.context) || '',
            effect: (item && item.effect) || '',
            excerpt: (item && item.excerpt) || '',
            sourceTitle: (item && item.sourceTitle) || '',
            sourceUrl: (item && item.sourceUrl) || '',
            sourceLocator: (item && item.sourceLocator) || '',
            annotation: (item && item.annotation) || '',
            move: (item && item.move) || '',
            avoid: (item && item.avoid) || '',
            whenNotToUse: (item && item.whenNotToUse) || '',
            beforeText: (item && item.beforeText) || '',
            afterText: (item && item.afterText) || '',
            tagsText: ((item && item.tags) || []).join(', '),
          }
        } else {
          draft = {
            id: item && item.id ? item.id : undefined,
            title: (item && item.title) || '',
            excerpt: (item && item.excerpt) || '',
            note: (item && item.note) || '',
            register: (item && item.register) || 'other',
            sourceTitle: (item && item.sourceTitle) || '',
            sourceUrl: (item && item.sourceUrl) || '',
            sourceLocator: (item && item.sourceLocator) || '',
            tagsText: ((item && item.tags) || []).join(', '),
          }
        }
        setLibDraft(draft)
        setLibEditor({ kind: kind })
      }

      function openDraftEditor(draft) {
        const payload = draft.payload || {}
        let kind
        let draftState
        if (draft.recordType === 'source') {
          kind = 'source'
          draftState = {
            title: payload.title || '',
            author: payload.author || '',
            url: payload.url || '',
            kind: payload.kind || 'article',
            note: payload.note || '',
          }
        } else if (draft.recordType === 'material') {
          kind = 'material'
          draftState = {
            title: payload.title || '',
            form: payload.form || 'fact',
            body: payload.body || '',
            sourceId: payload.sourceId || '',
            sourceRef: payload.sourceDraftId ? 'draft:' + payload.sourceDraftId : (payload.sourceId || ''),
            locator: payload.locator || '',
            note: payload.note || '',
            confidence: 'unverified',
            status: 'inbox',
            tagsText: (payload.tags || []).join(', '),
          }
        } else if (draft.recordType === 'styleCard') {
          kind = 'style'
          draftState = {
            title: payload.title || '',
            dimension: payload.dimension || 'other',
            context: payload.context || '',
            effect: payload.effect || '',
            excerpt: payload.excerpt || '',
            sourceTitle: payload.sourceTitle || '',
            sourceUrl: payload.sourceUrl || '',
            sourceLocator: payload.sourceLocator || '',
            annotation: payload.annotation || '',
            move: payload.move || '',
            avoid: payload.avoid || '',
            whenNotToUse: payload.whenNotToUse || '',
            beforeText: payload.beforeText || '',
            afterText: payload.afterText || '',
            tagsText: (payload.tags || []).join(', '),
          }
        } else if (draft.recordType === 'voiceSample') {
          kind = 'voice'
          draftState = {
            title: payload.title || '',
            excerpt: payload.excerpt || '',
            note: payload.note || '',
            register: payload.register || 'other',
            sourceTitle: payload.sourceTitle || '',
            sourceUrl: payload.sourceUrl || '',
            sourceLocator: payload.sourceLocator || '',
            tagsText: (payload.tags || []).join(', '),
          }
        } else {
          kind = 'draft-link'
          draftState = {
            fromRef: payload.fromDraftId ? 'draft:' + payload.fromDraftId : (payload.fromMaterialId || ''),
            toRef: payload.toDraftId ? 'draft:' + payload.toDraftId : (payload.toMaterialId || ''),
            linkKind: payload.linkKind || 'related',
            note: payload.note || '',
          }
        }
        setLibDraft(draftState)
        setLibEditor({
          kind: kind,
          isDraft: true,
          draftId: draft.id,
          projectId: draft.projectId,
          recordType: draft.recordType,
        })
      }

      function closeEditor() {
        setLibEditor(null)
        setLibDraft({})
      }

      async function saveLibraryEditor(event) {
        if (event && event.preventDefault) event.preventDefault()
        if (!libEditor) return
        if (libEditor.isDraft) {
          const base = {
            action: 'save-extraction-draft',
            draftId: libEditor.draftId,
            projectId: libEditor.projectId,
            recordType: libEditor.recordType,
          }
          let payload
          if (libEditor.recordType === 'source') {
            payload = Object.assign(base, { title: libDraft.title, author: libDraft.author, url: libDraft.url, kind: libDraft.kind, note: libDraft.note })
          } else if (libEditor.recordType === 'material') {
            payload = Object.assign(base, {
              title: libDraft.title, form: libDraft.form, body: libDraft.body,
              locator: libDraft.locator, note: libDraft.note, tags: tagsFromText(libDraft.tagsText),
            })
            if (String(libDraft.sourceRef || '').startsWith('draft:')) payload.sourceDraftId = libDraft.sourceRef.slice(6)
            else payload.sourceId = libDraft.sourceRef || ''
          } else if (libEditor.recordType === 'styleCard') {
            payload = Object.assign(base, {
              title: libDraft.title, dimension: libDraft.dimension,
              context: libDraft.context, effect: libDraft.effect, excerpt: libDraft.excerpt,
              sourceTitle: libDraft.sourceTitle, sourceUrl: libDraft.sourceUrl, sourceLocator: libDraft.sourceLocator,
              annotation: libDraft.annotation, move: libDraft.move, avoid: libDraft.avoid,
              whenNotToUse: libDraft.whenNotToUse, beforeText: libDraft.beforeText, afterText: libDraft.afterText,
              tags: tagsFromText(libDraft.tagsText),
            })
          } else if (libEditor.recordType === 'voiceSample') {
            payload = Object.assign(base, {
              title: libDraft.title, excerpt: libDraft.excerpt, note: libDraft.note,
              register: libDraft.register,
              sourceTitle: libDraft.sourceTitle, sourceUrl: libDraft.sourceUrl, sourceLocator: libDraft.sourceLocator,
              tags: tagsFromText(libDraft.tagsText),
            })
          } else {
            payload = Object.assign(base, { linkKind: libDraft.linkKind, note: libDraft.note })
            if (String(libDraft.fromRef || '').startsWith('draft:')) payload.fromDraftId = libDraft.fromRef.slice(6)
            else payload.fromMaterialId = libDraft.fromRef || ''
            if (String(libDraft.toRef || '').startsWith('draft:')) payload.toDraftId = libDraft.toRef.slice(6)
            else payload.toMaterialId = libDraft.toRef || ''
          }
          const data = await runAction(payload, 'draft-save')
          if (data) closeEditor()
          return
        }
        let payload
        if (libEditor.kind === 'source') {
          payload = { action: 'save-source', id: libDraft.id, title: libDraft.title, author: libDraft.author, url: libDraft.url, kind: libDraft.kind, note: libDraft.note }
        } else if (libEditor.kind === 'material') {
          payload = {
            action: 'save-material', id: libDraft.id, title: libDraft.title, form: libDraft.form,
            body: libDraft.body, sourceId: libDraft.sourceId, locator: libDraft.locator, note: libDraft.note,
            confidence: libDraft.confidence, status: libDraft.status, tags: tagsFromText(libDraft.tagsText),
          }
        } else if (libEditor.kind === 'style') {
          payload = {
            action: 'save-style-card', id: libDraft.id, title: libDraft.title, dimension: libDraft.dimension,
            context: libDraft.context, effect: libDraft.effect, excerpt: libDraft.excerpt,
            sourceTitle: libDraft.sourceTitle, sourceUrl: libDraft.sourceUrl, sourceLocator: libDraft.sourceLocator, annotation: libDraft.annotation,
            move: libDraft.move, avoid: libDraft.avoid, whenNotToUse: libDraft.whenNotToUse,
            beforeText: libDraft.beforeText, afterText: libDraft.afterText, tags: tagsFromText(libDraft.tagsText),
          }
        } else {
          payload = {
            action: 'save-voice-sample', id: libDraft.id, title: libDraft.title, excerpt: libDraft.excerpt, note: libDraft.note,
            register: libDraft.register,
            sourceTitle: libDraft.sourceTitle, sourceUrl: libDraft.sourceUrl, sourceLocator: libDraft.sourceLocator,
            tags: tagsFromText(libDraft.tagsText),
          }
        }
        const data = await runAction(payload, 'library-save')
        if (!data) return
        if (libEditor.kind === 'material' && data.material) setLibSelected(data.material.id)
        closeEditor()
      }

      async function deleteSourceById(source) {
        if (!window.confirm(t('library.detail.sourceDeleteConfirm'))) return
        await runAction({ action: 'delete-source', id: source.id }, 'library-delete')
      }

      async function deleteMaterialById(material) {
        if (!window.confirm(t('library.detail.deleteConfirm'))) return
        const data = await runAction({ action: 'delete-material', id: material.id }, 'library-delete')
        if (data && libSelected === material.id) setLibSelected(null)
      }

      async function deleteStyleCardById(card) {
        if (!window.confirm(t('styles.card.deleteConfirm'))) return
        await runAction({ action: 'delete-style-card', id: card.id }, 'style-delete')
      }

      async function deleteVoiceSampleById(sample) {
        if (!window.confirm(t('styles.voice.deleteConfirm'))) return
        await runAction({ action: 'delete-voice-sample', id: sample.id }, 'voice-delete')
      }

      async function acceptExtractionDraft(draft) {
        await runAction({ action: 'accept-extraction-draft', draftId: draft.id }, 'draft-accept')
      }

      async function rejectExtractionDraft(draft) {
        if (!window.confirm(t('drafts.rejectConfirm'))) return
        await runAction({ action: 'reject-extraction-draft', draftId: draft.id }, 'draft-reject')
      }

      async function addMaterialLink() {
        if (!libSelected || !linkTargetId) return
        const data = await runAction({
          action: 'link-materials',
          fromMaterialId: libSelected,
          toMaterialId: linkTargetId,
          linkKind: linkKind,
          note: linkNote,
        }, 'library-link')
        if (!data) return
        setLinkTargetId('')
        setLinkNote('')
      }

      async function removeMaterialLink(link) {
        if (!window.confirm(t('library.detail.relation.removeConfirm'))) return
        await runAction({ action: 'delete-link', id: link.id }, 'library-unlink')
      }

      async function toggleLibraryPin(kind, id, projectId, pinned) {
        await runAction({ action: 'pin-library-item', kind: kind, id: id, projectId: projectId, pinned: pinned }, 'library-pin')
      }

      function openLibraryForProject(project) {
        setLibProjectFilter(project.id)
        setLibFormFilter('all')
        setLibStatusFilter('all')
        setLibSearch('')
        setLibAttentionOnly(false)
        setLibSelected(null)
        setTab('library')
        setError('')
      }

      function openStylesForProject(project) {
        setStyleProjectFilter(project.id)
        setStyleDimensionFilter('all')
        setStyleSearch('')
        setTab('styles')
      }

      function openReader(project) {
        setWechatProjectId(null)
        setXArticlesProjectId(null)
        setReaderProjectId(project.id)
        setError('')
        reload()
      }

      function closeReader() {
        setReaderProjectId(null)
        reload()
      }

      function closeWechat() {
        setWechatProjectId(null)
        setError('')
      }

      function closeXArticles() {
        setXArticlesProjectId(null)
        setError('')
      }

      async function changeStage(project, stage) {
        if (!stage || stage === project.stage) return
        await runAction({ action: 'set-stage', projectId: project.id, stage: stage }, 'stage:' + project.id)
      }

      async function openWechatPack(project) {
        setError('')
        setXArticlesProjectId(null)
        if (project.artifacts && project.artifacts.wechat) {
          setWechatProjectId(project.id)
          return
        }
        const data = await runAction({ action: 'prepare-wechat', projectId: project.id }, 'wechat:' + project.id)
        if (data) setWechatProjectId(project.id)
      }

      async function openXArticlesPack(project) {
        setError('')
        setWechatProjectId(null)
        if (project.artifacts && project.artifacts.xArticles) {
          setXArticlesProjectId(project.id)
          return
        }
        const data = await runAction({ action: 'prepare-x-articles', projectId: project.id }, 'x-articles:' + project.id)
        if (data) setXArticlesProjectId(project.id)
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
        if (data) {
          setSelectedId(null)
          setReaderProjectId(null)
          setWechatProjectId(null)
          setXArticlesProjectId(null)
          const remaining = (data.state && data.state.projects) || []
          if (libProjectFilter === project.id && !remaining.some(function (item) { return item.id === project.id })) setLibProjectFilter('all')
          if (styleProjectFilter === project.id && !remaining.some(function (item) { return item.id === project.id })) setStyleProjectFilter('all')
        }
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
          setReaderProjectId(null)
          setWechatProjectId(null)
          setXArticlesProjectId(null)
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
      const library = snapshot.library || EMPTY_LIBRARY
      const libraryMaterials = Array.isArray(library.materials) ? library.materials : []
      const librarySources = Array.isArray(library.sources) ? library.sources : []
      const libraryLinks = Array.isArray(library.links) ? library.links : []
      const libraryStyleCards = Array.isArray(library.styleCards) ? library.styleCards : []
      const libraryVoiceSamples = Array.isArray(library.voiceSamples) ? library.voiceSamples : []
      const extractionDrafts = Array.isArray(snapshot.extractionDrafts) ? snapshot.extractionDrafts : []
      const draftById = {}
      extractionDrafts.forEach(function (draft) { draftById[draft.id] = draft })
      const sourceById = {}
      librarySources.forEach(function (source) { sourceById[source.id] = source })
      const materialById = {}
      libraryMaterials.forEach(function (material) { materialById[material.id] = material })
      const filteredMaterials = filterMaterials(libraryMaterials, { search: libSearch, form: libFormFilter, status: libStatusFilter, projectId: libProjectFilter, attentionOnly: libAttentionOnly })
      const displayedSources = libProjectFilter === 'all' ? librarySources : sourcesForProject(librarySources, libraryMaterials, libProjectFilter)
      const attentionCount = filterMaterials(libraryMaterials, { projectId: libProjectFilter, attentionOnly: true }).length
      const visibleMaterialIds = {}
      filteredMaterials.forEach(function (material) { visibleMaterialIds[material.id] = true })
      const visibleLinks = libraryLinks.filter(function (link) { return visibleMaterialIds[link.fromMaterialId] && visibleMaterialIds[link.toMaterialId] })
      const selectedMaterial = libSelected ? materialById[libSelected] : null
      const selectedRelations = selectedMaterial
        ? libraryLinks.filter(function (link) { return link.fromMaterialId === selectedMaterial.id || link.toMaterialId === selectedMaterial.id })
        : []
      const selectedLinkTargets = libraryMaterials.filter(function (material) { return material.id !== libSelected })
      const filteredStyleCards = filterStyleCards(libraryStyleCards, { search: styleSearch, dimension: styleDimensionFilter, projectId: styleProjectFilter })
      const filteredVoiceSamples = libraryVoiceSamples.filter(function (sample) {
        if (styleProjectFilter !== 'all' && !(sample.projectIds || []).includes(styleProjectFilter)) return false
        if (voiceRegisterFilter !== 'all' && (sample.register || 'other') !== voiceRegisterFilter) return false
        if (!styleSearch.trim()) return true
        return [sample.title, sample.excerpt, sample.note, sample.register, (sample.tags || []).join(' ')].join(' ').toLowerCase().includes(styleSearch.trim().toLowerCase())
      })
      const candidates = snapshot.candidates || []
      const history = (snapshot.history || []).filter(function (entry) {
        return entry.kind !== 'project-created' && entry.kind !== 'stage-changed'
      }).slice(-12).reverse()
      const workbenchRules = (snapshot.rules || []).filter(function (rule) { return rule.scope === 'workbench' })
      const projectRules = (snapshot.rules || []).filter(function (rule) { return rule.scope === 'project' })

      function draftProjectTitle(projectId) {
        if (projectId === null) return t('drafts.scope.global')
        const project = projectsById[projectId]
        return project ? project.title : projectId
      }

      function draftMaterialTitle(draftId, materialId) {
        if (draftId) {
          const materialDraft = draftById[draftId]
          return materialDraft && materialDraft.payload ? (materialDraft.payload.title || draftId) : draftId
        }
        const material = materialId ? materialById[materialId] : null
        return material ? material.title : (materialId || '')
      }

      function draftSourceTitle(draft) {
        const payload = draft.payload || {}
        if (draft.recordType === 'source') return payload.title || ''
        if (payload.sourceDraftId) {
          const sourceDraft = draftById[payload.sourceDraftId]
          return sourceDraft && sourceDraft.payload ? (sourceDraft.payload.title || payload.sourceDraftId) : payload.sourceDraftId
        }
        if (payload.sourceId) {
          const source = sourceById[payload.sourceId]
          return source ? source.title : payload.sourceId
        }
        return ''
      }

      function draftField(label, text) {
        if (!text) return null
        return h('div', { className: 'ww-draft-field' },
          h('span', { className: 'ww-draft-field-label' }, label),
          h('span', { className: 'ww-draft-field-text' }, text),
        )
      }

      function draftProvenance(payload, includeUrl) {
        const url = safeExternalUrl(payload.sourceUrl)
        if (!payload.sourceTitle && !payload.sourceLocator && !url) return null
        return h('div', { className: 'ww-draft-provenance' },
          h('span', { className: 'ww-draft-field-label' }, t('drafts.provenance')),
          payload.sourceTitle ? h('span', null, payload.sourceTitle) : null,
          includeUrl && url ? h('a', { href: url, target: '_blank', rel: 'noreferrer noopener', className: 'ww-external' }, shortLabel(payload.sourceUrl, 42)) : null,
          payload.sourceLocator ? h('span', null, payload.sourceLocator) : null,
        )
      }

      function renderDraftBody(draft) {
        const payload = draft.payload || {}
        if (draft.recordType === 'source') {
          const url = safeExternalUrl(payload.url)
          return [
            h('div', { key: 'title', className: 'ww-draft-title' }, payload.title),
            h('div', { key: 'meta', className: 'ww-draft-meta' }, [
              payload.author,
              payload.kind ? t('library.sourceKind.' + payload.kind) : '',
              url ? h('a', { key: 'url', href: url, target: '_blank', rel: 'noreferrer noopener', className: 'ww-external' }, shortLabel(payload.url, 48)) : payload.url,
            ].filter(Boolean)),
            payload.note ? h('p', { key: 'note', className: 'ww-draft-field-text' }, payload.note) : null,
          ]
        }
        if (draft.recordType === 'material') {
          const sourceTitle = draftSourceTitle(draft)
          return [
            h('div', { key: 'title', className: 'ww-draft-title' }, payload.title),
            h('div', { key: 'meta', className: 'ww-draft-meta' }, [
              payload.form ? t('library.form.' + payload.form) : '',
              t('library.status.inbox'),
              t('library.confidence.unverified'),
              sourceTitle ? t('library.editor.source') + ': ' + sourceTitle : '',
              payload.locator || '',
            ].filter(Boolean).join(' · ')),
            h('blockquote', { key: 'body', className: 'ww-draft-quote' }, payload.body),
            draftField(t('library.editor.note'), payload.note),
          ]
        }
        if (draft.recordType === 'link') {
          const from = draftMaterialTitle(payload.fromDraftId, payload.fromMaterialId)
          const to = draftMaterialTitle(payload.toDraftId, payload.toMaterialId)
          return [
            h('div', { key: 'title', className: 'ww-draft-title' }, from + ' → ' + to),
            h('div', { key: 'meta', className: 'ww-draft-meta' }, payload.linkKind ? t('library.link.' + payload.linkKind) : ''),
            draftField(t('library.editor.note'), payload.note),
          ]
        }
        if (draft.recordType === 'styleCard') {
          return [
            h('div', { key: 'title', className: 'ww-draft-title' }, payload.title),
            h('div', { key: 'meta', className: 'ww-draft-meta' }, t('style.dimension.' + (payload.dimension || 'other'))),
            h('blockquote', { key: 'excerpt', className: 'ww-draft-quote' }, payload.excerpt),
            draftField(t('styles.card.annotation'), payload.annotation),
            draftField(t('styles.card.move'), payload.move),
            draftField(t('styles.card.avoid'), payload.avoid),
            draftField(t('styles.card.whenNotToUse'), payload.whenNotToUse),
            draftProvenance(payload, true),
          ]
        }
        return [
          h('div', { key: 'title', className: 'ww-draft-title' }, payload.title),
          h('div', { key: 'meta', className: 'ww-draft-meta' }, t('voice.register.' + (payload.register || 'other'))),
          h('blockquote', { key: 'excerpt', className: 'ww-draft-quote' }, payload.excerpt),
          draftField(t('styles.voice.note'), payload.note),
          draftProvenance(payload, true),
        ]
      }

      function renderExtractionDrafts(mode) {
        const types = mode === 'library'
          ? ['source', 'material', 'link']
          : ['styleCard', 'voiceSample']
        const projectFilter = mode === 'library' ? libProjectFilter : styleProjectFilter
        const visibleDrafts = extractionDrafts.filter(function (draft) {
          return types.includes(draft.recordType) && (projectFilter === 'all' || draft.projectId === projectFilter)
        })
        if (visibleDrafts.length === 0) return null
        return h('section', { className: 'ww-card ww-drafts' },
          h('div', { className: 'ww-section-head' },
            h('h3', { className: 'ww-section-title' }, t(mode === 'library' ? 'drafts.title.library' : 'drafts.title.styles')),
            h('span', { className: 'ww-count' }, String(visibleDrafts.length)),
          ),
          h('p', { className: 'ww-section-hint' }, t('drafts.hint')),
          h('div', { className: 'ww-draft-list' }, visibleDrafts.map(function (draft) {
            const archived = Boolean(projectsById[draft.projectId] && projectsById[draft.projectId].archivedAt)
            return h('article', { key: draft.id, className: 'ww-draft-card' },
              h('div', { className: 'ww-draft-head' },
                h('div', { className: 'ww-draft-head-meta' },
                  h('span', { className: 'ww-tag' }, t('drafts.type.' + draft.recordType)),
                  h('span', { className: 'ww-draft-meta' }, t('drafts.project') + ': ' + draftProjectTitle(draft.projectId)),
                ),
                h('div', { className: 'ww-draft-head-meta' },
                  h('button', { type: 'button', className: 'ww-button ww-button--primary', disabled: archived || busy === 'draft-accept', onClick: function () { acceptExtractionDraft(draft) } }, t('drafts.accept')),
                  h('button', { type: 'button', className: 'ww-button', disabled: archived || busy === 'draft-save', onClick: function () { openDraftEditor(draft) } }, t('drafts.edit')),
                  h('button', { type: 'button', className: 'ww-linkbutton ww-linkbutton--danger', disabled: archived || busy === 'draft-reject', onClick: function () { rejectExtractionDraft(draft) } }, t('drafts.reject')),
                ),
              ),
              h('div', { className: 'ww-draft-body' }, renderDraftBody(draft)),
            )
          })),
        )
      }

      function renderExtractBar(mode) {
        const liveProjects = (snapshot.projects || []).filter(function (project) { return !project.archivedAt && !project.deletedAt })
        const selectedProject = extractProjectId ? projectsById[extractProjectId] : null
        const globalSelected = extractProjectId === '__global__'
        return h('div', { className: 'ww-extract-bar' },
          h('div', { className: 'ww-extract-copy' },
            h('h3', { className: 'ww-extract-title' }, t(mode === 'library' ? 'drafts.extract.libraryTitle' : 'drafts.extract.styleTitle')),
            h('p', { className: 'ww-section-hint' }, t(mode === 'library' ? 'drafts.extract.libraryHint' : 'drafts.extract.styleHint')),
          ),
          h('div', { className: 'ww-extract-controls' },
            h('select', {
              className: 'ww-input ww-select',
              value: extractProjectId,
              'aria-label': t('drafts.extract.target'),
              onChange: function (event) { setExtractProjectId(event.target.value) },
            },
              h('option', { value: '' }, t('drafts.extract.chooseProject')),
              h('option', { value: '__global__' }, t('drafts.scope.global')),
              liveProjects.map(function (project) { return h('option', { key: project.id, value: project.id }, project.title) }),
            ),
            h('button', {
              type: 'button',
              className: 'ww-button',
              disabled: busy !== '' || (!globalSelected && (!selectedProject || Boolean(selectedProject.archivedAt))),
              onClick: function () {
                if (globalSelected) startSession(mode === 'library' ? 'extract-library-global' : 'extract-style-global', null)
                else if (selectedProject) startSession(mode === 'library' ? 'extract-library' : 'extract-style', selectedProject)
              },
            }, t('drafts.extract.start')),
          ),
        )
      }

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
          h('button', { type: 'button', role: 'tab', className: 'ww-tab', 'aria-selected': tab === 'library', onClick: function () { setTab('library') } }, t('tab.library'),
            libraryMaterials.length > 0 ? h('span', { className: 'ww-count' }, String(libraryMaterials.length)) : null,
          ),
          h('button', { type: 'button', role: 'tab', className: 'ww-tab', 'aria-selected': tab === 'styles', onClick: function () { setTab('styles') } },
            t('tab.styles'),
            (libraryStyleCards.length + libraryVoiceSamples.length) > 0 ? h('span', { className: 'ww-count' }, String(libraryStyleCards.length + libraryVoiceSamples.length)) : null,
          ),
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

      function renderLibrary() {
        const projectOptions = [{ value: 'all', label: t('library.filter.allProjects') }].concat((snapshot.projects || []).map(function (project) { return { value: project.id, label: project.title } }))
        const formOptions = [{ value: 'all', label: t('library.filter.allForms') }].concat(MATERIAL_FORMS.map(function (form) { return { value: form, label: t('library.form.' + form) } }))
        const statusOptions = [{ value: 'all', label: t('library.filter.allStatuses') }].concat(MATERIAL_STATUSES.map(function (status) { return { value: status, label: t('library.status.' + status) } }))
        const sourceCounts = {}
        filteredMaterials.forEach(function (material) {
          if (material.sourceId) sourceCounts[material.sourceId] = (sourceCounts[material.sourceId] || 0) + 1
        })
        const linkCounts = {}
        visibleLinks.forEach(function (link) {
          linkCounts[link.fromMaterialId] = (linkCounts[link.fromMaterialId] || 0) + 1
          linkCounts[link.toMaterialId] = (linkCounts[link.toMaterialId] || 0) + 1
        })
        const sortedMaterials = filteredMaterials.slice().sort(function (left, right) {
          return String(right.updatedAt || '').localeCompare(String(left.updatedAt || ''))
        })
        let detail = h('section', { className: 'ww-card ww-library-detail' },
          h('h3', { className: 'ww-section-title' }, t('library.detail.title')),
          h('p', { className: 'ww-section-hint' }, t('library.detail.empty')),
        )
        if (selectedMaterial) {
          const source = selectedMaterial.sourceId ? sourceById[selectedMaterial.sourceId] : null
          const sourceLabel = source ? (source.title || source.url || t('library.detail.sourceNone')) : t('library.detail.sourceNone')
          detail = h('section', { className: 'ww-card ww-library-detail' },
            h('div', { className: 'ww-library-detail-head' },
              h('h3', { className: 'ww-library-detail-title' }, selectedMaterial.title),
              h('div', { className: 'ww-detail-head-actions' },
                h('div', { className: 'ww-badges' },
                  h(Badge, { t: t, brand: true }, t('library.form.' + selectedMaterial.form)),
                  h(Badge, { t: t }, t('library.status.' + selectedMaterial.status)),
                  h(Badge, { t: t }, t('library.confidence.' + selectedMaterial.confidence)),
                ),
                h('button', { type: 'button', className: 'ww-button ww-button--quiet', onClick: function () { selectMaterial(null) } }, t('library.detail.clear')),
              ),
            ),
            selectedMaterial.body ? h('p', { className: 'ww-material-body' }, selectedMaterial.body) : null,
            h('div', { className: 'ww-detail-facts' },
              h('div', null, h('span', { className: 'ww-fact-label' }, t('library.detail.source')),
                source
                  ? (safeExternalUrl(source.url) ? h('a', { href: safeExternalUrl(source.url), target: '_blank', rel: 'noreferrer noopener', className: 'ww-external' }, sourceLabel) : h('span', null, sourceLabel))
                  : h('span', null, sourceLabel)),
              selectedMaterial.locator ? h('div', null, h('span', { className: 'ww-fact-label' }, t('library.detail.locator')), h('span', null, selectedMaterial.locator)) : null,
              selectedMaterial.note ? h('div', null, h('span', { className: 'ww-fact-label' }, t('library.detail.note')), h('span', null, selectedMaterial.note)) : null,
              h('div', null, h('span', { className: 'ww-fact-label' }, t('library.detail.tags')),
                (selectedMaterial.tags || []).length === 0
                  ? h('span', null, t('library.detail.noTags'))
                  : h('span', { className: 'ww-tag-list' }, selectedMaterial.tags.map(function (tag) { return h('span', { key: tag, className: 'ww-tag' }, tag) }))),
            ),
            h('div', { className: 'ww-detail-actions' },
              h('button', { type: 'button', className: 'ww-button', onClick: function () { openEditor('material', selectedMaterial) } }, t('library.detail.edit')),
              h('button', { type: 'button', className: 'ww-button ww-button--quiet ww-button--danger', disabled: busy === 'library-delete', onClick: function () { deleteMaterialById(selectedMaterial) } }, t('library.detail.delete')),
            ),
            h('div', { className: 'ww-pin-section' },
              h('div', { className: 'ww-field-label' }, t('library.detail.pin')),
              h('p', { className: 'ww-field-hint' }, t('library.detail.pinHint')),
              h(PinChecks, { t: t, kind: 'material', item: selectedMaterial, projects: snapshot.projects, onToggle: toggleLibraryPin }),
            ),
            h('div', { className: 'ww-relations-section' },
              h('h4', { className: 'ww-subsection-title' }, t('library.detail.relations')),
              selectedRelations.length === 0
                ? h('p', { className: 'ww-section-hint' }, t('library.detail.noRelations'))
                : h('ul', { className: 'ww-relation-list' }, selectedRelations.map(function (link) {
                    const from = materialById[link.fromMaterialId]
                    const to = materialById[link.toMaterialId]
                    return h('li', { key: link.id, className: 'ww-relation-row' },
                      h('div', { className: 'ww-relation-text' },
                        h('span', { className: 'ww-relation-end' }, from ? from.title : link.fromMaterialId),
                        h('span', { className: 'ww-relation-arrow', 'aria-hidden': 'true' }, '→'),
                        h('span', { className: 'ww-relation-end' }, to ? to.title : link.toMaterialId),
                      ),
                      h('div', { className: 'ww-relation-meta' },
                        h('span', { className: 'ww-relation-kind', style: { color: LINK_COLORS[link.kind] || LINK_COLORS.related } }, t('library.link.' + link.kind)),
                        link.note ? h('span', { className: 'ww-relation-note' }, link.note) : null,
                        h('button', { type: 'button', className: 'ww-linkbutton', onClick: function () { removeMaterialLink(link) } }, t('library.detail.relation.remove')),
                      ),
                    )
                  })),
              selectedLinkTargets.length === 0
                ? h('p', { className: 'ww-section-hint' }, t('library.detail.relation.needOther'))
                : h('div', { className: 'ww-relation-add' },
                    h('select', { className: 'ww-input ww-select', value: linkTargetId, 'aria-label': t('library.detail.relation.to'), onChange: function (event) { setLinkTargetId(event.target.value) } },
                      h('option', { value: '' }, t('library.detail.relation.choose')),
                      selectedLinkTargets.map(function (material) { return h('option', { key: material.id, value: material.id }, material.title) }),
                    ),
                    h('select', { className: 'ww-input ww-select', value: linkKind, 'aria-label': t('library.detail.relation.kind'), onChange: function (event) { setLinkKind(event.target.value) } },
                      LINK_KINDS.map(function (kind) { return h('option', { key: kind, value: kind }, t('library.link.' + kind)) }),
                    ),
                    h('input', { className: 'ww-input', value: linkNote, placeholder: t('library.detail.relation.notePlaceholder'), 'aria-label': t('library.detail.relation.note'), maxLength: 2000, onChange: function (event) { setLinkNote(event.target.value) } }),
                    h('button', { type: 'button', className: 'ww-button', disabled: !linkTargetId || busy === 'library-link', onClick: addMaterialLink }, t('library.detail.relation.addButton')),
                  ),
            ),
          )
        }
        let sourceList
        if (displayedSources.length === 0) {
          sourceList = h('p', { className: 'ww-section-hint' }, t('library.sources.empty'))
        } else {
          sourceList = h('div', { className: 'ww-source-list' }, displayedSources.map(function (source) {
            return h('div', { key: source.id, className: 'ww-source-row' },
              h('div', { className: 'ww-source-main' },
                h('div', { className: 'ww-source-title' }, source.title),
                h('div', { className: 'ww-source-meta' },
                  source.author ? h('span', null, source.author) : null,
                  h('span', { className: 'ww-source-kind' }, t('library.sourceKind.' + source.kind)),
                  safeExternalUrl(source.url) ? h('a', { href: safeExternalUrl(source.url), target: '_blank', rel: 'noreferrer noopener', className: 'ww-external ww-source-link' }, shortLabel(source.url, 58)) : null,
                ),
                source.note ? h('p', { className: 'ww-source-note' }, source.note) : null,
                h('div', { className: 'ww-source-pins' },
                  h('div', { className: 'ww-field-label' }, t('library.detail.pin')),
                  h('p', { className: 'ww-field-hint' }, t('library.source.pinHint')),
                  h(PinChecks, { t: t, kind: 'source', item: source, projects: snapshot.projects, onToggle: toggleLibraryPin }),
                ),
              ),
              h('div', { className: 'ww-source-actions' },
                sourceCounts[source.id] ? h('span', { className: 'ww-source-count' }, t('library.sources.materials').replace('{n}', String(sourceCounts[source.id]))) : null,
                h('button', { type: 'button', className: 'ww-linkbutton', onClick: function () { openEditor('source', source) } }, t('library.detail.edit')),
                h('button', { type: 'button', className: 'ww-linkbutton ww-linkbutton--danger', onClick: function () { deleteSourceById(source) } }, t('library.detail.delete')),
              ),
            )
          }))
        }
        return h('div', { className: 'ww-library' },
          h('div', { className: 'ww-toolbar ww-library-toolbar' },
            h('div', null,
              h('h2', { className: 'ww-section-title ww-page-section-title' }, t('library.title')),
              h('p', { className: 'ww-section-hint' }, t('library.subtitle')),
            ),
            h('div', { className: 'ww-button-row' },
              h('button', { type: 'button', className: 'ww-button ww-button--primary', onClick: function () { openEditor('material') } }, t('library.action.newMaterial')),
              h('button', { type: 'button', className: 'ww-button', onClick: function () { openEditor('source') } }, t('library.action.newSource')),
            ),
          ),
          renderExtractBar('library'),
          renderExtractionDrafts('library'),
          h('div', { className: 'ww-stats' },
            h('div', { className: 'ww-stat' }, h('strong', null, String(libraryMaterials.length)), h('span', null, t('library.stats.materials'))),
            h('div', { className: 'ww-stat' }, h('strong', null, String(libraryLinks.length)), h('span', null, t('library.stats.links'))),
            h('div', { className: 'ww-stat' }, h('strong', null, String(librarySources.length)), h('span', null, t('library.stats.sources'))),
            h('button', {
              type: 'button',
              className: 'ww-stat ww-stat--action' + (libAttentionOnly ? ' ww-stat--active' : ''),
              'aria-pressed': libAttentionOnly,
              title: t('library.stats.attentionHint'),
              onClick: function () { setLibAttentionOnly(!libAttentionOnly) },
            }, h('strong', null, String(attentionCount)), h('span', null, t('library.stats.attention'))),
          ),
          h('div', { className: 'ww-filter-row' },
            h('input', { className: 'ww-input ww-filter-search', value: libSearch, placeholder: t('library.filter.searchPlaceholder'), 'aria-label': t('library.filter.searchPlaceholder'), onChange: function (event) { setLibSearch(event.target.value) } }),
            h('select', { className: 'ww-input ww-select ww-filter-select', value: libFormFilter, 'aria-label': t('library.filter.allForms'), onChange: function (event) { setLibFormFilter(event.target.value) } },
              formOptions.map(function (option) { return h('option', { key: option.value, value: option.value }, option.label) })),
            h('select', { className: 'ww-input ww-select ww-filter-select', value: libStatusFilter, 'aria-label': t('library.filter.allStatuses'), onChange: function (event) { setLibStatusFilter(event.target.value) } },
              statusOptions.map(function (option) { return h('option', { key: option.value, value: option.value }, option.label) })),
            h('select', { className: 'ww-input ww-select ww-filter-select', value: libProjectFilter, 'aria-label': t('library.filter.allProjects'), onChange: function (event) { setLibProjectFilter(event.target.value) } },
              projectOptions.map(function (option) { return h('option', { key: option.value, value: option.value }, option.label) })),
          ),
          h('section', { className: 'ww-card ww-map-card' },
            h('h3', { className: 'ww-section-title' }, t('library.map.title')),
            h('p', { className: 'ww-section-hint' }, t('library.map.hint')),
            h('div', { className: 'ww-map-legend', 'aria-label': t('library.map.legend.forms') },
              MATERIAL_FORMS.map(function (form) {
                return h('span', { key: form, className: 'ww-legend-chip' }, h('span', { className: 'ww-form-dot ww-form-fill--' + form, 'aria-hidden': 'true' }), t('library.form.' + form))
              })),
            h('div', { className: 'ww-map-legend ww-map-legend--links', 'aria-label': t('library.map.legend.links') },
              LINK_KINDS.map(function (kind) {
                return h('span', { key: kind, className: 'ww-legend-chip' }, h('span', { className: 'ww-legend-line', style: { background: LINK_COLORS[kind] }, 'aria-hidden': 'true' }), t('library.link.' + kind))
              })),
            h(ConceptMap, { t: t, materials: sortedMaterials, links: visibleLinks, selectedId: libSelected, onSelect: selectMaterial }),
            filteredMaterials.length > MAX_MAP_NODES
              ? h('p', { className: 'ww-section-hint' }, t('library.map.truncated').replace('{n}', String(MAX_MAP_NODES)))
              : null,
          ),
          filteredMaterials.length === 0
            ? h('p', { className: 'ww-section-hint' }, t('library.materials.empty'))
            : null,
          detail,
          h('section', { className: 'ww-card' },
            h('h3', { className: 'ww-section-title' }, t('library.materials')),
            sortedMaterials.length === 0
              ? h('p', { className: 'ww-section-hint' }, t('library.materials.empty'))
              : h('div', { className: 'ww-material-list' }, sortedMaterials.map(function (material) {
                  const source = material.sourceId ? sourceById[material.sourceId] : null
                  return h('button', {
                    key: material.id,
                    type: 'button',
                    className: 'ww-material-row' + (libSelected === material.id ? ' ww-material-row--selected' : ''),
                    onClick: function () { selectMaterial(material.id) },
                  },
                    h('span', { className: 'ww-form-dot ww-form-fill--' + material.form, 'aria-hidden': 'true' }),
                    h('span', { className: 'ww-material-row-main' },
                      h('span', { className: 'ww-material-row-title' }, material.title),
                      h('span', { className: 'ww-material-row-meta' },
                        h('span', { className: 'ww-form-label' }, t('library.form.' + material.form)),
                        h('span', { className: 'ww-dot-sep', 'aria-hidden': 'true' }, '·'),
                        h('span', null, t('library.confidence.' + material.confidence)),
                        source ? h('span', { className: 'ww-material-row-source' }, ' · ' + source.title) : null,
                      ),
                    ),
                    h('span', { className: 'ww-material-row-link' }, linkCounts[material.id] ? t('library.card.links').replace('{n}', String(linkCounts[material.id])) : t('library.card.unlinked')),
                  )
                })),
          ),
          h('section', { className: 'ww-card' },
            h('h3', { className: 'ww-section-title' }, t('library.sources')),
            sourceList,
          ),
          libEditor ? renderLibraryEditor() : null,
        )
      }

      function renderLibraryEditor() {
        if (!libEditor) return null
        const kind = libEditor.kind
        const drafting = Boolean(libEditor.isDraft)
        const draftPrefix = drafting ? t('drafts.editor.heading') + ' · ' : ''
        const saveBusy = drafting ? 'draft-save' : 'library-save'
        const field = function (name) { return function (value) { updateLibDraft(name, value) } }
        const formOptions = MATERIAL_FORMS.map(function (form) { return { value: form, label: t('library.form.' + form) } })
        const confidenceOptions = MATERIAL_CONFIDENCES.map(function (value) { return { value: value, label: t('library.confidence.' + value) } })
        const statusOptions = MATERIAL_STATUSES.map(function (value) { return { value: value, label: t('library.status.' + value) } })
        const sourceKindOptions = SOURCE_KINDS.map(function (value) { return { value: value, label: t('library.sourceKind.' + value) } })
        const dimensionOptions = STYLE_DIMENSIONS.map(function (value) { return { value: value, label: t('style.dimension.' + value) } })
        const sourceOptions = (drafting
          ? [{ value: '', label: t('drafts.editor.chooseSource') }].concat(
              extractionDrafts.filter(function (draft) { return draft.projectId === libEditor.projectId && draft.recordType === 'source' }).map(function (draft) {
                return { value: 'draft:' + draft.id, label: t('drafts.editor.sourceDraftLabel').replace('{title}', draft.payload.title || draft.id) }
              }),
              (libEditor.projectId === null
                ? librarySources.filter(function (source) { return (source.projectIds || []).length === 0 })
                : sourcesForProject(librarySources, libraryMaterials, libEditor.projectId)
              ).map(function (source) { return { value: source.id, label: source.title } }),
            )
          : [{ value: '', label: t('library.editor.noSource') }].concat(librarySources.map(function (source) { return { value: source.id, label: source.title } })))
        const linkEndpointOptions = (drafting && kind === 'draft-link')
          ? [{ value: '', label: t('library.detail.relation.choose') }].concat(
              extractionDrafts.filter(function (draft) { return draft.projectId === libEditor.projectId && draft.recordType === 'material' }).map(function (draft) {
                return { value: 'draft:' + draft.id, label: t('drafts.editor.sourceDraftLabel').replace('{title}', draft.payload.title || draft.id) }
              }),
              libraryMaterials.filter(function (material) {
                return libEditor.projectId === null ? (material.projectIds || []).length === 0 : (material.projectIds || []).includes(libEditor.projectId)
              }).map(function (material) {
                return { value: material.id, label: material.title }
              }),
            )
          : []
        let heading
        let fields
        let canSave
        if (kind === 'draft-link') {
          heading = t('drafts.editor.linkTitle')
          canSave = Boolean(libDraft.fromRef && libDraft.toRef)
          fields = [
            h(FormField, { key: 'fromRef', id: 'ww-draft-link-from', label: t('drafts.editor.from'), value: libDraft.fromRef, onChange: field('fromRef'), options: linkEndpointOptions, required: true }),
            h(FormField, { key: 'toRef', id: 'ww-draft-link-to', label: t('drafts.editor.to'), value: libDraft.toRef, onChange: field('toRef'), options: linkEndpointOptions, required: true }),
            h(FormField, { key: 'linkKind', id: 'ww-draft-link-kind', label: t('library.detail.relation.kind'), value: libDraft.linkKind, onChange: field('linkKind'), options: LINK_KINDS.map(function (value) { return { value: value, label: t('library.link.' + value) } }) }),
            h(FormField, { key: 'note', id: 'ww-draft-link-note', label: t('library.editor.note'), value: libDraft.note, onChange: field('note'), multiline: true, rows: 2, maxLength: 2000 }),
          ]
        } else if (kind === 'source') {
          heading = draftPrefix + (libDraft.id || drafting ? t('library.editor.source.editTitle') : t('library.editor.source.title'))
          canSave = Boolean(libDraft.title && libDraft.title.trim())
          fields = [
            h(FormField, { key: 'title', id: 'ww-lib-edit-title', label: t('library.editor.title'), value: libDraft.title, onChange: field('title'), placeholder: t('library.editor.titlePlaceholder'), required: true, maxLength: 120 }),
            h(FormField, { key: 'author', id: 'ww-lib-edit-author', label: t('library.editor.author'), value: libDraft.author, onChange: field('author'), maxLength: 300 }),
            h(FormField, { key: 'url', id: 'ww-lib-edit-url', label: t('library.editor.url'), value: libDraft.url, onChange: field('url'), maxLength: 2000 }),
            h(FormField, { key: 'kind', id: 'ww-lib-edit-kind', label: t('library.editor.kind'), value: libDraft.kind, onChange: field('kind'), options: sourceKindOptions }),
            h(FormField, { key: 'note', id: 'ww-lib-edit-note', label: t('library.editor.note'), value: libDraft.note, onChange: field('note'), multiline: true, rows: 3, maxLength: 4000 }),
          ]
        } else if (kind === 'material') {
          heading = draftPrefix + (libDraft.id || drafting ? t('library.editor.material.editTitle') : t('library.editor.material.title'))
          canSave = Boolean(libDraft.title && libDraft.title.trim() && (!drafting || (libDraft.body && libDraft.body.trim() && libDraft.locator && libDraft.locator.trim() && libDraft.sourceRef)))
          fields = [
            h(FormField, { key: 'title', id: 'ww-lib-edit-title', label: t('library.editor.title'), value: libDraft.title, onChange: field('title'), placeholder: t('library.editor.titlePlaceholder'), required: true, maxLength: 120 }),
            h(FormField, { key: 'form', id: 'ww-lib-edit-form', label: t('library.editor.form'), value: libDraft.form, onChange: field('form'), options: formOptions }),
            h(FormField, { key: 'body', id: 'ww-lib-edit-body', label: t('library.editor.body'), value: libDraft.body, onChange: field('body'), multiline: true, rows: 6, placeholder: t('library.editor.bodyPlaceholder'), maxLength: 12000, required: drafting }),
            h(FormField, { key: 'source', id: 'ww-lib-edit-source', label: t('library.editor.source'), value: drafting ? libDraft.sourceRef : libDraft.sourceId, onChange: field(drafting ? 'sourceRef' : 'sourceId'), options: sourceOptions, required: drafting }),
            h(FormField, { key: 'locator', id: 'ww-lib-edit-locator', label: t('library.editor.locator'), value: libDraft.locator, onChange: field('locator'), placeholder: t('library.editor.locatorPlaceholder'), maxLength: 500, required: drafting }),
            drafting ? null : h(FormField, { key: 'confidence', id: 'ww-lib-edit-confidence', label: t('library.editor.confidence'), value: libDraft.confidence, onChange: field('confidence'), options: confidenceOptions }),
            drafting ? null : h(FormField, { key: 'status', id: 'ww-lib-edit-status', label: t('library.editor.status'), value: libDraft.status, onChange: field('status'), options: statusOptions }),
            drafting ? h('p', { key: 'fixed', className: 'ww-field-hint' }, t('drafts.editor.fixedMaterial')) : null,
            h(FormField, { key: 'tags', id: 'ww-lib-edit-tags', label: t('library.editor.tags'), value: libDraft.tagsText, onChange: field('tagsText'), placeholder: t('library.editor.tagsPlaceholder'), maxLength: 2000 }),
            h(FormField, { key: 'note', id: 'ww-lib-edit-note', label: t('library.editor.note'), value: libDraft.note, onChange: field('note'), multiline: true, rows: 3, maxLength: 4000 }),
          ]
        } else if (kind === 'style') {
          heading = draftPrefix + (libDraft.id || drafting ? t('styles.editor.card.editTitle') : t('styles.editor.card.title'))
          canSave = Boolean(libDraft.title && libDraft.title.trim() && (!drafting || (libDraft.excerpt && libDraft.excerpt.trim() && libDraft.sourceTitle && libDraft.sourceTitle.trim() && libDraft.sourceLocator && libDraft.sourceLocator.trim())))
          fields = [
            h(FormField, { key: 'title', id: 'ww-style-edit-title', label: t('styles.editor.title'), value: libDraft.title, onChange: field('title'), required: true, maxLength: 120 }),
            h(FormField, { key: 'dimension', id: 'ww-style-edit-dimension', label: t('styles.editor.dimension'), value: libDraft.dimension, onChange: field('dimension'), options: dimensionOptions }),
            h(FormField, { key: 'context', id: 'ww-style-edit-context', label: t('styles.editor.context'), value: libDraft.context, onChange: field('context'), maxLength: 1000 }),
            h(FormField, { key: 'effect', id: 'ww-style-edit-effect', label: t('styles.editor.effect'), value: libDraft.effect, onChange: field('effect'), maxLength: 1000 }),
            h(FormField, { key: 'excerpt', id: 'ww-style-edit-excerpt', label: t('styles.editor.excerpt'), value: libDraft.excerpt, onChange: field('excerpt'), multiline: true, rows: 4, maxLength: 6000, required: drafting }),
            h(FormField, { key: 'sourceTitle', id: 'ww-style-edit-source-title', label: t('styles.editor.sourceTitle'), value: libDraft.sourceTitle, onChange: field('sourceTitle'), maxLength: 300, required: drafting }),
            h(FormField, { key: 'sourceUrl', id: 'ww-style-edit-source-url', label: t('styles.editor.sourceUrl'), value: libDraft.sourceUrl, onChange: field('sourceUrl'), maxLength: 2000 }),
            h(FormField, { key: 'sourceLocator', id: 'ww-style-edit-source-locator', label: t('styles.editor.sourceLocator'), value: libDraft.sourceLocator, onChange: field('sourceLocator'), maxLength: 500, required: drafting }),
            h(FormField, { key: 'annotation', id: 'ww-style-edit-annotation', label: t('styles.editor.annotation'), value: libDraft.annotation, onChange: field('annotation'), multiline: true, rows: 3, maxLength: 4000 }),
            h(FormField, { key: 'move', id: 'ww-style-edit-move', label: t('styles.editor.move'), value: libDraft.move, onChange: field('move'), multiline: true, rows: 2, maxLength: 1000 }),
            h(FormField, { key: 'avoid', id: 'ww-style-edit-avoid', label: t('styles.editor.avoid'), value: libDraft.avoid, onChange: field('avoid'), multiline: true, rows: 2, maxLength: 2000 }),
            h(FormField, { key: 'whenNotToUse', id: 'ww-style-edit-when', label: t('styles.editor.whenNotToUse'), value: libDraft.whenNotToUse, onChange: field('whenNotToUse'), multiline: true, rows: 2, maxLength: 2000 }),
            h(FormField, { key: 'beforeText', id: 'ww-style-edit-before', label: t('styles.editor.before'), value: libDraft.beforeText, onChange: field('beforeText'), multiline: true, rows: 3, maxLength: 6000 }),
            h(FormField, { key: 'afterText', id: 'ww-style-edit-after', label: t('styles.editor.after'), value: libDraft.afterText, onChange: field('afterText'), multiline: true, rows: 3, maxLength: 6000 }),
            h(FormField, { key: 'tags', id: 'ww-style-edit-tags', label: t('styles.editor.tags'), value: libDraft.tagsText, onChange: field('tagsText'), maxLength: 2000 }),
          ]
        } else {
          heading = draftPrefix + (libDraft.id || drafting ? t('styles.editor.voice.editTitle') : t('styles.editor.voice.title'))
          canSave = Boolean(libDraft.title && libDraft.title.trim() && libDraft.excerpt && libDraft.excerpt.trim() && (!drafting || (libDraft.sourceTitle && libDraft.sourceTitle.trim() && libDraft.sourceLocator && libDraft.sourceLocator.trim())))
          fields = [
            h(FormField, { key: 'title', id: 'ww-voice-edit-title', label: t('styles.editor.title'), value: libDraft.title, onChange: field('title'), required: true, maxLength: 120 }),
            h(FormField, { key: 'register', id: 'ww-voice-edit-register', label: t('styles.editor.register'), value: libDraft.register || 'other', onChange: field('register'), options: VOICE_REGISTERS.map(function (register) { return { value: register, label: t('voice.register.' + register) } }) }),
            h(FormField, { key: 'excerpt', id: 'ww-voice-edit-excerpt', label: t('styles.editor.excerpt'), value: libDraft.excerpt, onChange: field('excerpt'), multiline: true, rows: 6, maxLength: 6000, required: true }),
            h(FormField, { key: 'sourceTitle', id: 'ww-voice-edit-source-title', label: t('styles.editor.sourceTitle'), value: libDraft.sourceTitle, onChange: field('sourceTitle'), maxLength: 300, required: drafting }),
            h(FormField, { key: 'sourceUrl', id: 'ww-voice-edit-source-url', label: t('styles.editor.sourceUrl'), value: libDraft.sourceUrl, onChange: field('sourceUrl'), maxLength: 2000 }),
            h(FormField, { key: 'sourceLocator', id: 'ww-voice-edit-source-locator', label: t('styles.editor.sourceLocator'), value: libDraft.sourceLocator, onChange: field('sourceLocator'), maxLength: 500, required: drafting }),
            h(FormField, { key: 'note', id: 'ww-voice-edit-note', label: t('styles.editor.note'), value: libDraft.note, onChange: field('note'), multiline: true, rows: 3, maxLength: 4000 }),
            h(FormField, { key: 'tags', id: 'ww-voice-edit-tags', label: t('styles.editor.tags'), value: libDraft.tagsText, onChange: field('tagsText'), maxLength: 2000 }),
          ]
        }
        return h('div', { className: 'ww-modal-backdrop', onMouseDown: function (event) { if (event.target === event.currentTarget) closeEditor() } },
          h('div', { className: 'ww-modal ww-modal--wide', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ww-library-editor-title', onKeyDown: function (event) { if (event.key === 'Escape') closeEditor() } },
            h('div', { className: 'ww-modal-head' },
              h('h2', { id: 'ww-library-editor-title', className: 'ww-modal-title' }, heading),
              h('button', { type: 'button', className: 'ww-modal-close', 'aria-label': t('root.close'), onClick: closeEditor }, '×'),
            ),
            h('form', { className: 'ww-modal-form ww-editor-form', onSubmit: saveLibraryEditor },
              fields,
              h('div', { className: 'ww-modal-actions' },
                h('button', { type: 'button', className: 'ww-button', disabled: busy === saveBusy, onClick: closeEditor }, t('library.editor.cancel')),
                h('span', { className: 'ww-modal-spacer' }),
                h('button', { type: 'submit', className: 'ww-button ww-button--primary', disabled: !canSave || busy === saveBusy }, busy === saveBusy ? t('library.editor.saving') : t('library.editor.save')),
              ),
            ),
          ),
        )
      }

      function renderStyles() {
        const projectOptions = [{ value: 'all', label: t('library.filter.allProjects') }].concat((snapshot.projects || []).map(function (project) { return { value: project.id, label: project.title } }))
        const dimensionOptions = [{ value: 'all', label: t('styles.filter.allDimensions') }].concat(STYLE_DIMENSIONS.map(function (dimension) { return { value: dimension, label: t('style.dimension.' + dimension) } }))
        const voiceRegisterOptions = [{ value: 'all', label: t('styles.filter.allVoiceRegisters') }].concat(VOICE_REGISTERS.map(function (register) { return { value: register, label: t('voice.register.' + register) } }))
        const groupedStyleCards = groupStyleCardsByDimension(filteredStyleCards)
        const groupedVoiceSamples = groupVoiceSamplesByRegister(filteredVoiceSamples)
        function toggleStyleGroup(dimension) {
          setCollapsedStyleGroups(function (previous) {
            return Object.assign({}, previous, { [dimension]: !previous[dimension] })
          })
        }
        function changeStyleDimension(event) {
          const value = event.target.value
          setStyleDimensionFilter(value)
          if (value !== 'all') {
            setCollapsedStyleGroups(function (previous) {
              if (!previous[value]) return previous
              return Object.assign({}, previous, { [value]: false })
            })
          }
        }
        function toggleVoiceGroup(register) {
          setCollapsedVoiceGroups(function (previous) {
            return Object.assign({}, previous, { [register]: !previous[register] })
          })
        }
        function changeVoiceRegister(event) {
          const value = event.target.value
          setVoiceRegisterFilter(value)
          if (value !== 'all') {
            setCollapsedVoiceGroups(function (previous) {
              if (!previous[value]) return previous
              return Object.assign({}, previous, { [value]: false })
            })
          }
        }
        function styleField(label, text) {
          if (!text) return null
          return h('div', { className: 'ww-style-field' },
            h('div', { className: 'ww-style-field-label' }, label),
            h('p', { className: 'ww-style-field-text' }, text),
          )
        }
        function tagList(tags) {
          if (!tags || tags.length === 0) return null
          return h('div', { className: 'ww-tag-list' }, tags.map(function (tag) { return h('span', { key: tag, className: 'ww-tag' }, tag) }))
        }
        function renderStyleCard(card) {
          const sourceUrl = safeExternalUrl(card.sourceUrl)
          const source = sourceUrl
            ? h('a', { href: sourceUrl, target: '_blank', rel: 'noreferrer noopener', className: 'ww-external' }, card.sourceTitle || card.sourceUrl)
            : (card.sourceTitle ? h('span', null, card.sourceTitle) : null)
          return h('article', { key: card.id, className: 'ww-style-card' },
            h('div', { className: 'ww-style-card-head' },
              h('h3', { className: 'ww-style-card-title' }, card.title),
              h(Badge, { t: t, brand: true }, t('style.dimension.' + (card.dimension || 'other'))),
            ),
            styleField(t('styles.card.context'), card.context),
            styleField(t('styles.card.effect'), card.effect),
            card.excerpt ? h('blockquote', { className: 'ww-style-excerpt' }, card.excerpt) : null,
            source || card.sourceLocator ? h('div', { className: 'ww-style-source' },
              h('span', { className: 'ww-fact-label' }, t('styles.card.source')),
              source || null,
              card.sourceLocator ? h('span', { className: 'ww-source-locator' }, card.sourceLocator) : null,
            ) : null,
            styleField(t('styles.card.annotation'), card.annotation),
            styleField(t('styles.card.move'), card.move),
            styleField(t('styles.card.avoid'), card.avoid),
            styleField(t('styles.card.whenNotToUse'), card.whenNotToUse),
            (card.beforeText || card.afterText) ? h('div', { className: 'ww-style-pair' },
              h('div', { className: 'ww-style-pair-col' },
                h('div', { className: 'ww-style-field-label' }, t('styles.card.before')),
                h('p', { className: 'ww-style-field-text ww-style-pair-text' }, card.beforeText || '—'),
              ),
              h('div', { className: 'ww-style-pair-col' },
                h('div', { className: 'ww-style-field-label' }, t('styles.card.after')),
                h('p', { className: 'ww-style-field-text ww-style-pair-text' }, card.afterText || '—'),
              ),
            ) : null,
            tagList(card.tags),
            h('div', { className: 'ww-pin-section ww-style-pin' },
              h('div', { className: 'ww-field-label' }, t('styles.card.pin')),
              h(PinChecks, { t: t, kind: 'style', item: card, projects: snapshot.projects, onToggle: toggleLibraryPin }),
            ),
            h('div', { className: 'ww-style-actions' },
              h('button', { type: 'button', className: 'ww-linkbutton', onClick: function () { openEditor('style', card) } }, t('styles.card.edit')),
              h('button', { type: 'button', className: 'ww-linkbutton ww-linkbutton--danger', disabled: busy === 'style-delete', onClick: function () { deleteStyleCardById(card) } }, t('styles.card.delete')),
            ),
          )
        }
        function renderVoiceSample(sample) {
          const sourceUrl = safeExternalUrl(sample.sourceUrl)
          const source = sourceUrl
            ? h('a', { href: sourceUrl, target: '_blank', rel: 'noreferrer noopener', className: 'ww-external' }, sample.sourceTitle || sample.sourceUrl)
            : (sample.sourceTitle ? h('span', null, sample.sourceTitle) : null)
          return h('article', { key: sample.id, className: 'ww-voice-card' },
            h('div', { className: 'ww-style-card-head' },
              h('h3', { className: 'ww-style-card-title' }, sample.title),
              h(Badge, { t: t, brand: true }, t('voice.register.' + (sample.register || 'other'))),
            ),
            h('blockquote', { className: 'ww-style-excerpt ww-voice-excerpt' }, sample.excerpt),
            styleField(t('styles.voice.note'), sample.note),
            source || sample.sourceLocator ? h('div', { className: 'ww-style-source' },
              h('span', { className: 'ww-fact-label' }, t('styles.card.source')),
              source || null,
              sample.sourceLocator ? h('span', { className: 'ww-source-locator' }, sample.sourceLocator) : null,
            ) : null,
            tagList(sample.tags),
            h('div', { className: 'ww-pin-section ww-style-pin' },
              h('div', { className: 'ww-field-label' }, t('styles.card.pin')),
              h(PinChecks, { t: t, kind: 'voice', item: sample, projects: snapshot.projects, onToggle: toggleLibraryPin }),
            ),
            h('div', { className: 'ww-style-actions' },
              h('button', { type: 'button', className: 'ww-linkbutton', onClick: function () { openEditor('voice', sample) } }, t('styles.card.edit')),
              h('button', { type: 'button', className: 'ww-linkbutton ww-linkbutton--danger', disabled: busy === 'voice-delete', onClick: function () { deleteVoiceSampleById(sample) } }, t('styles.card.delete')),
            ),
          )
        }
        return h('div', { className: 'ww-styles' },
          h('div', { className: 'ww-toolbar ww-library-toolbar' },
            h('div', null,
              h('h2', { className: 'ww-section-title ww-page-section-title' }, t('styles.title')),
              h('p', { className: 'ww-section-hint' }, t('styles.subtitle')),
            ),
            h('div', { className: 'ww-button-row' },
              h('button', { type: 'button', className: 'ww-button ww-button--primary', onClick: function () { openEditor('style') } }, t('styles.action.newCard')),
              h('button', { type: 'button', className: 'ww-button', onClick: function () { openEditor('voice') } }, t('styles.action.newVoice')),
            ),
          ),
          renderExtractBar('style'),
          renderExtractionDrafts('style'),
          h('div', { className: 'ww-stats' },
            h('div', { className: 'ww-stat' }, h('strong', null, String(libraryStyleCards.length)), h('span', null, t('styles.cards'))),
            h('div', { className: 'ww-stat' }, h('strong', null, String(libraryVoiceSamples.length)), h('span', null, t('styles.voice'))),
          ),
          h('div', { className: 'ww-filter-row' },
            h('input', { className: 'ww-input ww-filter-search', value: styleSearch, placeholder: t('styles.searchPlaceholder'), 'aria-label': t('styles.searchPlaceholder'), onChange: function (event) { setStyleSearch(event.target.value) } }),
            h('select', { className: 'ww-input ww-select ww-filter-select', value: styleDimensionFilter, 'aria-label': t('styles.filter.allDimensions'), onChange: changeStyleDimension },
              dimensionOptions.map(function (option) { return h('option', { key: option.value, value: option.value }, option.label) })),
            h('select', { className: 'ww-input ww-select ww-filter-select', value: voiceRegisterFilter, 'aria-label': t('styles.filter.allVoiceRegisters'), onChange: changeVoiceRegister },
              voiceRegisterOptions.map(function (option) { return h('option', { key: option.value, value: option.value }, option.label) })),
            h('select', { className: 'ww-input ww-select ww-filter-select', value: styleProjectFilter, 'aria-label': t('library.filter.allProjects'), onChange: function (event) { setStyleProjectFilter(event.target.value) } },
              projectOptions.map(function (option) { return h('option', { key: option.value, value: option.value }, option.label) })),
          ),
          h('div', { className: 'ww-section-head' }, h('h3', { className: 'ww-section-title' }, t('styles.cards'))),
          filteredStyleCards.length === 0
            ? h('div', { className: 'ww-empty' }, h('p', { className: 'ww-empty-text' }, t('styles.cards.empty')))
            : h('div', { className: 'ww-style-groups' }, groupedStyleCards.map(function (group) {
                const collapsed = Boolean(collapsedStyleGroups[group.dimension])
                return h('section', { key: group.dimension, className: 'ww-style-group' },
                  h('button', {
                    type: 'button',
                    className: 'ww-style-group-head',
                    'aria-expanded': !collapsed,
                    onClick: function () { toggleStyleGroup(group.dimension) },
                  },
                    h('span', { className: 'ww-style-group-caret', 'aria-hidden': 'true' }, collapsed ? '▸' : '▾'),
                    h('span', { className: 'ww-style-group-title' }, t('style.dimension.' + group.dimension)),
                    h('span', { className: 'ww-style-group-count' }, String(group.cards.length)),
                  ),
                  collapsed ? null : h('div', { className: 'ww-style-grid ww-style-grid--grouped' }, group.cards.map(renderStyleCard)),
                )
              })),
          h('div', { className: 'ww-section-head ww-section-head--spaced' }, h('h3', { className: 'ww-section-title' }, t('styles.voice'))),
          filteredVoiceSamples.length === 0
            ? h('div', { className: 'ww-empty' }, h('p', { className: 'ww-empty-text' }, t('styles.voice.empty')))
            : h('div', { className: 'ww-style-groups' }, groupedVoiceSamples.map(function (group) {
                const collapsed = Boolean(collapsedVoiceGroups[group.register])
                return h('section', { key: group.register, className: 'ww-style-group' },
                  h('button', {
                    type: 'button',
                    className: 'ww-style-group-head',
                    'aria-expanded': !collapsed,
                    onClick: function () { toggleVoiceGroup(group.register) },
                  },
                    h('span', { className: 'ww-style-group-caret', 'aria-hidden': 'true' }, collapsed ? '▸' : '▾'),
                    h('span', { className: 'ww-style-group-title' }, t('voice.register.' + group.register)),
                    h('span', { className: 'ww-style-group-count' }, String(group.samples.length)),
                  ),
                  collapsed ? null : h('div', { className: 'ww-style-grid ww-style-grid--grouped' }, group.samples.map(renderVoiceSample)),
                )
              })),
          libEditor ? renderLibraryEditor() : null,
        )
      }

      function renderReviewLoop(project, artifacts) {
        const review = project.review || { status: 'unavailable', rounds: 0, latestReport: null, comments: { open: 0, total: 0, available: true } }
        const status = review.status || 'unavailable'
        const rounds = Number.isInteger(review.rounds) ? review.rounds : 0
        const hasArticle = Boolean(artifacts.article)
        const commentSummary = review.comments || { open: 0, total: 0, available: true }
        const openComments = Number.isInteger(commentSummary.open) ? commentSummary.open : 0
        const totalComments = Number.isInteger(commentSummary.total) ? commentSummary.total : 0
        const commentsAvailable = commentSummary.available !== false
        const canApprove = status === 'awaiting-confirmation' && openComments === 0 && commentsAvailable
        const reviewPrimary = (status === 'unreviewed' || status === 'needs-re-review') && openComments === 0
        const readPrimary = openComments > 0
        const blockedHint = !commentsAvailable ? t('loop.comments.unavailable') : (openComments > 0 ? t('loop.comments.block') : '')
        const readLabel = t('loop.action.read') + (openComments > 0 ? ' (' + openComments + ')' : '')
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
          h('div', { className: 'ww-loop-comments' + (blockedHint ? ' ww-loop-comments--blocked' : '') },
            t('loop.comments.count').replace('{open}', String(openComments)).replace('{total}', String(totalComments)) + (blockedHint ? ' · ' + blockedHint : ''),
          ),
          h('div', { className: 'ww-loop-actions' },
            h('button', { type: 'button', className: 'ww-button' + (reviewPrimary ? ' ww-button--primary' : ''), disabled: !hasArticle, onClick: function () { startSession('review', project) } }, rounds > 0 ? t('loop.action.reviewAgain') : t('loop.action.review')),
            h('button', { type: 'button', className: 'ww-button' + (readPrimary ? ' ww-button--primary' : ''), disabled: !hasArticle, onClick: function () { openReader(project) } }, readLabel),
            h('button', { type: 'button', className: 'ww-button', disabled: !hasArticle, onClick: function () { startSession('revise', project) } }, t('loop.action.revise')),
            h('button', { type: 'button', className: 'ww-button' + (canApprove ? ' ww-button--primary' : ''), disabled: !canApprove || busy === 'approve:' + project.id, title: blockedHint || undefined, onClick: function () { approveReview(project) } }, t('loop.action.approve')),
          ),
        )
      }

      function renderOutputChannels(project) {
        const archived = Boolean(project.archivedAt)
        const artifacts = project.artifacts || {}
        const channels = [
          {
            key: 'wechat',
            labelKey: 'channels.wechat',
            artifactKey: 'wechat',
            path: 'publish/wechat/',
            open: function () { openWechatPack(project) },
            busyLabel: 'wechat:' + project.id,
            preparingKey: 'wechat.preparing',
            adaptKind: 'wechat',
          },
          {
            key: 'x-articles',
            labelKey: 'channels.xArticles',
            artifactKey: 'xArticles',
            path: 'publish/x-articles/',
            open: function () { openXArticlesPack(project) },
            busyLabel: 'x-articles:' + project.id,
            preparingKey: 'xArticles.preparing',
            adaptKind: 'x-articles',
          },
        ]
        return h('section', { className: 'ww-card' },
          h('div', { className: 'ww-section-head' },
            h('h3', { className: 'ww-section-title' }, t('channels.title')),
          ),
          h('p', { className: 'ww-section-hint' }, t('channels.hint')),
          h('div', { className: 'ww-channel-grid' }, channels.map(function (channel) {
            const ready = Boolean(artifacts[channel.artifactKey])
            return h('div', { key: channel.key, className: 'ww-channel-card' },
              h('div', { className: 'ww-channel-head' },
                h('span', { className: 'ww-channel-name' }, t(channel.labelKey)),
                h(Badge, { t: t, brand: ready }, t(ready ? 'channels.ready' : 'channels.missing')),
              ),
              h('span', { className: 'ww-channel-path' }, channel.path),
              archived
                ? (ready ? h('div', { className: 'ww-channel-actions' },
                    h('button', { type: 'button', className: 'ww-button', onClick: channel.open }, t('channels.open')),
                  ) : null)
                : h('div', { className: 'ww-channel-actions' },
                    h('button', { type: 'button', className: 'ww-button' + (ready ? '' : ' ww-button--primary'), disabled: !artifacts.article || busy === channel.busyLabel, onClick: channel.open }, busy === channel.busyLabel ? t(channel.preparingKey) : t(ready ? 'channels.open' : 'channels.prepare')),
                    h('button', { type: 'button', className: 'ww-button', disabled: !artifacts.article, onClick: function () { startSession(channel.adaptKind, project) } }, t('channels.adapt')),
                  ),
            )
          })),
        )
      }

      function renderProject(project) {
        const artifacts = project.artifacts || {}
        const sharedRules = workbenchRules
        const ownRules = projectRules.filter(function (rule) { return rule.projectId === project.id })
        const archived = Boolean(project.archivedAt)
        const projectMaterials = libraryMaterials.filter(function (material) { return (material.projectIds || []).includes(project.id) })
        const projectSources = sourcesForProject(librarySources, libraryMaterials, project.id)
        const projectMaterialIds = {}
        projectMaterials.forEach(function (material) { projectMaterialIds[material.id] = true })
        const projectLibraryLinks = libraryLinks.filter(function (link) { return projectMaterialIds[link.fromMaterialId] && projectMaterialIds[link.toMaterialId] })
        const projectStyleCards = libraryStyleCards.filter(function (card) { return (card.projectIds || []).includes(project.id) })
        const projectVoiceSamples = libraryVoiceSamples.filter(function (sample) { return (sample.projectIds || []).includes(project.id) })
        const projectFormCounts = {}
        projectMaterials.forEach(function (material) { projectFormCounts[material.form] = (projectFormCounts[material.form] || 0) + 1 })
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
              archived ? null : h('label', { className: 'ww-stage-control' },
                h('span', null, t('project.stage')),
                h('select', {
                  className: 'ww-input ww-select ww-stage-select',
                  value: project.stage,
                  disabled: busy === 'stage:' + project.id,
                  'aria-label': t('project.stage'),
                  onChange: function (event) { changeStage(project, event.target.value) },
                }, STAGES.map(function (stage) {
                  return h('option', { key: stage, value: stage }, t('stage.' + stage))
                })),
              ),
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
              renderOutputChannels(project),
              h('section', { className: 'ww-card' },
                h('div', { className: 'ww-section-head' },
                  h('h3', { className: 'ww-section-title' }, t('project.library')),
                  h('span', { className: 'ww-count' }, String(projectSources.length + projectMaterials.length)),
                ),
                h('p', { className: 'ww-section-hint' }, t('project.library.hint')),
                projectSources.length === 0 && projectMaterials.length === 0
                  ? h('p', { className: 'ww-section-hint' }, t('project.library.none'))
                  : h('div', null,
                      projectSources.length > 0 ? h('div', { className: 'ww-project-source-group' },
                        h('div', { className: 'ww-field-label' }, t('project.library.sources')),
                        h('ul', { className: 'ww-project-material-list' }, projectSources.slice(0, 4).map(function (source) {
                          return h('li', { key: source.id, className: 'ww-project-material' },
                            h('span', { className: 'ww-project-material-title' }, source.title),
                            safeExternalUrl(source.url) ? h('a', { href: safeExternalUrl(source.url), target: '_blank', rel: 'noreferrer noopener', className: 'ww-external ww-project-source-link' }, shortLabel(source.url, 36)) : null,
                          )
                        })),
                        projectSources.length > 4 ? h('p', { className: 'ww-section-hint' }, t('project.library.moreSources').replace('{n}', String(projectSources.length - 4))) : null,
                      ) : null,
                      h('div', { className: 'ww-form-chips' }, MATERIAL_FORMS.filter(function (form) { return projectFormCounts[form] }).map(function (form) {
                        return h('span', { key: form, className: 'ww-form-chip' },
                          h('span', { className: 'ww-form-dot ww-form-fill--' + form, 'aria-hidden': 'true' }),
                          t('library.form.' + form) + ' ' + projectFormCounts[form],
                        )
                      })),
                      h('p', { className: 'ww-section-hint' }, t('project.library.count').replace('{sources}', String(projectSources.length)).replace('{materials}', String(projectMaterials.length)).replace('{links}', String(projectLibraryLinks.length))),
                      h('ul', { className: 'ww-project-material-list' }, projectMaterials.slice(0, 4).map(function (material) {
                        return h('li', { key: material.id, className: 'ww-project-material' },
                          h('span', { className: 'ww-form-dot ww-form-fill--' + material.form, 'aria-hidden': 'true' }),
                          h('span', { className: 'ww-project-material-title' }, material.title),
                        )
                      })),
                      projectMaterials.length > 4 ? h('p', { className: 'ww-section-hint' }, t('project.library.more').replace('{n}', String(projectMaterials.length - 4))) : null,
                    ),
                h('div', { className: 'ww-detail-actions' },
                  h('button', { type: 'button', className: 'ww-button', onClick: function () { openLibraryForProject(project) } }, t('project.library.open')),
                ),
              ),
            ),
            h('div', null,
              h('section', { className: 'ww-card' },
                h('div', { className: 'ww-section-head' },
                  h('h3', { className: 'ww-section-title' }, t('project.style')),
                  h('span', { className: 'ww-count' }, String(projectStyleCards.length + projectVoiceSamples.length)),
                ),
                h('p', { className: 'ww-section-hint' }, t('project.style.hint')),
                projectStyleCards.length === 0 && projectVoiceSamples.length === 0
                  ? h('p', { className: 'ww-section-hint' }, t('project.style.none'))
                  : h('div', null,
                      projectStyleCards.length > 0 ? h('div', { className: 'ww-project-style-group' },
                        h('div', { className: 'ww-field-label' }, t('project.style.styleCards')),
                        h('ul', { className: 'ww-project-material-list' }, projectStyleCards.map(function (card) {
                          return h('li', { key: card.id, className: 'ww-project-material' },
                            h('span', { className: 'ww-project-material-title' }, card.title),
                          )
                        })),
                      ) : null,
                      projectVoiceSamples.length > 0 ? h('div', { className: 'ww-project-style-group' },
                        h('div', { className: 'ww-field-label' }, t('project.style.voiceSamples')),
                        h('ul', { className: 'ww-project-material-list' }, projectVoiceSamples.map(function (sample) {
                          return h('li', { key: sample.id, className: 'ww-project-material' },
                            h('span', { className: 'ww-project-material-title' }, sample.title),
                          )
                        })),
                      ) : null,
                    ),
                h('div', { className: 'ww-detail-actions' },
                  h('button', { type: 'button', className: 'ww-button', onClick: function () { openStylesForProject(project) } }, t('project.style.open')),
                ),
              ),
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
      if (tab === 'library') content = renderLibrary()
      else if (tab === 'styles') content = renderStyles()
      else if (tab === 'rules') content = renderRules()
      else if (tab === 'evolution') content = renderEvolution()
      else if (tab === 'settings') content = renderSettings()
      else if (selected && readerProjectId === selected.id) content = h(ArticleReader, {
        key: selected.id,
        t: t,
        project: selected,
        onBack: closeReader,
        onState: setSnapshot,
      })
      else if (selected && wechatProjectId === selected.id) content = h(WechatPreview, {
        key: selected.id,
        t: t,
        project: selected,
        onBack: closeWechat,
        onState: setSnapshot,
        onAdapt: function () { startSession('wechat', selected) },
      })
      else if (selected && xArticlesProjectId === selected.id) content = h(XArticlesPreview, {
        key: selected.id,
        t: t,
        project: selected,
        onBack: closeXArticles,
        onState: setSnapshot,
        onAdapt: function () { startSession('x-articles', selected) },
      })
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
      filterMaterials: filterMaterials,
      sourcesForProject: sourcesForProject,
      filterStyleCards: filterStyleCards,
      groupStyleCardsByDimension: groupStyleCardsByDimension,
      groupVoiceSamplesByRegister: groupVoiceSamplesByRegister,
      parseReviewDocument: parseReviewDocument,
      parseReviewInline: parseReviewInline,
      locateReviewComment: locateReviewComment,
      resolveReviewComments: resolveReviewComments,
      reviewCommentCounts: reviewCommentCounts,
      reviewRangesForBlock: reviewRangesForBlock,
      reviewImageUrl: reviewImageUrl,
      wechatImageUrl: wechatImageUrl,
      xArticlesImageUrl: xArticlesImageUrl,
      renderXNode: renderXNode,
      xImageFileName: xImageFileName,
      xAuthFrom: xAuthFrom,
      WECHAT_PARAGRAPH_STYLE: WECHAT_PARAGRAPH_STYLE,
      WECHAT_LIST_STYLE: WECHAT_LIST_STYLE,
      WECHAT_LIST_ITEM_STYLE: WECHAT_LIST_ITEM_STYLE,
      formatFileSize: formatFileSize,
      isLocalWechatAsset: isLocalWechatAsset,
      embedWechatImages: embedWechatImages,
      wechatBodyNodes: wechatBodyNodes,
      reviewSelectionAnchor: reviewSelectionAnchor,
      layoutConceptMap: layoutConceptMap,
      tagsFromText: tagsFromText,
      shortLabel: shortLabel,
      safeExternalUrl: safeExternalUrl,
      toggleSelectedId: toggleSelectedId,
      SOURCE_KINDS: SOURCE_KINDS,
      MATERIAL_FORMS: MATERIAL_FORMS,
      MATERIAL_STATUSES: MATERIAL_STATUSES,
      MATERIAL_CONFIDENCES: MATERIAL_CONFIDENCES,
      LINK_KINDS: LINK_KINDS,
      STYLE_DIMENSIONS: STYLE_DIMENSIONS,
      REVIEW_COMMENT_TARGETS: REVIEW_COMMENT_TARGETS,
      REVIEW_COMMENT_STATUSES: REVIEW_COMMENT_STATUSES,
      isDirectoryPickerUnavailable: isDirectoryPickerUnavailable,
      formatDate: formatDate,
      readJsonResponse: readJsonResponse,
    }

    return module.exports
  },
})
