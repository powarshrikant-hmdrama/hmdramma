import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import type {
  AppNotification,
  AutomationRun,
  AutomationWorkflow,
  CalendarEntry,
  ChannelSettings,
  ContentPlanItem,
  DramaCategory,
  DramaStory,
  LanguageOption,
  PrivacyStatus,
  SeoPack,
  ThumbnailConcept,
  WorkflowStatus,
} from '../src/types.ts';

let dbInstance: Database.Database | null = null;

export function getDbPath(): string {
  const configured = process.env.SQLITE_DB_PATH?.trim();
  if (configured) {
    return path.resolve(process.cwd(), configured);
  }
  return path.resolve(process.cwd(), 'data', 'hm_drama.db');
}

export function getDb(): Database.Database {
  if (dbInstance) {
    return dbInstance;
  }

  const dbPath = getDbPath();
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  initializeSchema(db);
  dbInstance = db;
  return db;
}

export function resetDbForTests(customDbPath = ':memory:'): Database.Database {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
  const db = new Database(customDbPath);
  db.pragma('foreign_keys = ON');
  initializeSchema(db);
  dbInstance = db;
  return db;
}

function initializeSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS oauth_tokens (
      id TEXT PRIMARY KEY,
      channel_id TEXT,
      channel_title TEXT,
      channel_custom_url TEXT,
      channel_thumbnail TEXT,
      access_token TEXT NOT NULL,
      refresh_token TEXT,
      expiry_date INTEGER,
      scope TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS channel_settings (
      id TEXT PRIMARY KEY,
      channel_name TEXT NOT NULL,
      default_language TEXT NOT NULL,
      default_privacy TEXT NOT NULL,
      weekly_target_videos INTEGER NOT NULL,
      preferred_categories TEXT NOT NULL,
      notify_approval_required INTEGER NOT NULL DEFAULT 1,
      notify_weekly_report INTEGER NOT NULL DEFAULT 1,
      notify_upload_status INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS drama_stories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      language TEXT NOT NULL,
      category TEXT NOT NULL,
      duration TEXT NOT NULL,
      scene_count INTEGER NOT NULL,
      mood TEXT NOT NULL,
      ending_type TEXT NOT NULL,
      target_audience TEXT NOT NULL,
      concept TEXT NOT NULL,
      hook TEXT NOT NULL,
      ending_summary TEXT NOT NULL,
      characters_json TEXT NOT NULL,
      scenes_json TEXT NOT NULL,
      script_text TEXT NOT NULL,
      thumbnail_prompt TEXT NOT NULL,
      youtube_metadata_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS seo_packs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      topic TEXT NOT NULL,
      category TEXT NOT NULL,
      language TEXT NOT NULL,
      format TEXT NOT NULL,
      titles_json TEXT NOT NULL,
      ab_titles_json TEXT NOT NULL,
      description TEXT NOT NULL,
      tags_json TEXT NOT NULL,
      hashtags_json TEXT NOT NULL,
      thumbnail_text_json TEXT NOT NULL,
      keywords_json TEXT NOT NULL,
      disclaimer TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS thumbnail_concepts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      aspect_ratio TEXT NOT NULL,
      category TEXT NOT NULL,
      language TEXT NOT NULL,
      overlay_text TEXT NOT NULL,
      expression TEXT NOT NULL,
      composition TEXT NOT NULL,
      colors_json TEXT NOT NULL,
      background TEXT NOT NULL,
      ai_prompt TEXT NOT NULL,
      preview_preset TEXT NOT NULL DEFAULT 'family',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS publishing_calendar (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      tags_json TEXT NOT NULL,
      hashtags_json TEXT NOT NULL,
      category TEXT NOT NULL,
      language TEXT NOT NULL,
      privacy_status TEXT NOT NULL DEFAULT 'private',
      scheduled_for TEXT NOT NULL,
      youtube_video_id TEXT,
      youtube_scheduled_active INTEGER NOT NULL DEFAULT 0,
      approval_status TEXT NOT NULL DEFAULT 'pending_approval',
      story_id INTEGER,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS content_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      week_label TEXT NOT NULL,
      topic TEXT NOT NULL,
      category TEXT NOT NULL,
      language TEXT NOT NULL,
      format TEXT NOT NULL,
      recommended_day TEXT NOT NULL,
      hook_suggestion TEXT NOT NULL,
      retention_tip TEXT NOT NULL,
      rationale TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS automation_workflows (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      requires_approval INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'not_started',
      last_run_at TEXT,
      last_output_summary TEXT,
      last_error TEXT
    );

    CREATE TABLE IF NOT EXISTS automation_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workflow_key TEXT NOT NULL,
      status TEXT NOT NULL,
      summary TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      is_read INTEGER NOT NULL DEFAULT 0,
      action_tab TEXT,
      created_at TEXT NOT NULL
    );
  `);

  const now = new Date().toISOString();

  // Seed default channel settings if missing
  const settingsRow = db.prepare('SELECT id FROM channel_settings WHERE id = ?').get('default');
  if (!settingsRow) {
    db.prepare(
      `INSERT INTO channel_settings (
        id, channel_name, default_language, default_privacy, weekly_target_videos,
        preferred_categories, notify_approval_required, notify_weekly_report, notify_upload_status, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 1, 1, 1, ?)`
    ).run(
      'default',
      'HM Drama',
      'Hindi',
      'private',
      4,
      JSON.stringify(['Saas-Bahu Drama', 'Family Drama', 'Emotional Story', 'Suspense & Thriller']),
      now
    );
  }

  // Seed the 7 automation workflows if missing
  const defaultWorkflows: Array<{
    key: string;
    name: string;
    description: string;
    requiresApproval: number;
  }> = [
    {
      key: 'weekly_drama_ideas',
      name: 'Generate Weekly Drama Ideas',
      description: 'Analyzes channel focus and generates fresh Hindi, Marathi, and English drama concepts for the weekly planner.',
      requiresApproval: 1,
    },
    {
      key: 'scripts_from_approved',
      name: 'Generate Scripts from Approved Ideas',
      description: 'Turns approved weekly drama plan topics into full scene-by-scene drama scripts with dialogues.',
      requiresApproval: 1,
    },
    {
      key: 'video_production_prompts',
      name: 'Create Video Production Prompts',
      description: 'Builds Google Flow video prompts, camera shot directions, and thumbnail image prompts from draft stories.',
      requiresApproval: 0,
    },
    {
      key: 'prepare_youtube_metadata',
      name: 'Prepare YouTube Metadata',
      description: 'Creates SEO titles, descriptions, tags, and hashtags for upcoming HM Drama releases.',
      requiresApproval: 0,
    },
    {
      key: 'add_to_publishing_planner',
      name: 'Add Approved Videos to Publishing Planner',
      description: 'Stages approved stories and metadata into the Private publishing calendar pending your final upload confirmation.',
      requiresApproval: 1,
    },
    {
      key: 'review_channel_performance',
      name: 'Review Channel Performance',
      description: 'Fetches real YouTube channel stats and generates retention and topic performance insights.',
      requiresApproval: 0,
    },
    {
      key: 'weekly_growth_report',
      name: 'Generate Weekly Growth Report',
      description: 'Synthesizes real YouTube metrics and content execution into an actionable weekly growth summary.',
      requiresApproval: 0,
    },
  ];

  const insertWorkflow = db.prepare(
    `INSERT OR IGNORE INTO automation_workflows (key, name, description, requires_approval, status)
     VALUES (?, ?, ?, ?, 'not_started')`
  );
  for (const wf of defaultWorkflows) {
    insertWorkflow.run(wf.key, wf.name, wf.description, wf.requiresApproval);
  }
}

export interface StoredOAuthToken {
  id: string;
  channelId: string | null;
  channelTitle: string | null;
  channelCustomUrl: string | null;
  channelThumbnail: string | null;
  accessToken: string;
  refreshToken: string | null;
  expiryDate: number | null;
  scope: string | null;
  updatedAt: string;
}

export function getStoredOAuthToken(): StoredOAuthToken | null {
  const row = getDb().prepare('SELECT * FROM oauth_tokens WHERE id = ?').get('youtube_primary') as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  return {
    id: String(row.id),
    channelId: row.channel_id ? String(row.channel_id) : null,
    channelTitle: row.channel_title ? String(row.channel_title) : null,
    channelCustomUrl: row.channel_custom_url ? String(row.channel_custom_url) : null,
    channelThumbnail: row.channel_thumbnail ? String(row.channel_thumbnail) : null,
    accessToken: String(row.access_token),
    refreshToken: row.refresh_token ? String(row.refresh_token) : null,
    expiryDate: typeof row.expiry_date === 'number' ? row.expiry_date : null,
    scope: row.scope ? String(row.scope) : null,
    updatedAt: String(row.updated_at),
  };
}

export function saveOAuthToken(token: {
  channelId: string | null;
  channelTitle: string | null;
  channelCustomUrl: string | null;
  channelThumbnail: string | null;
  accessToken: string;
  refreshToken?: string | null;
  expiryDate?: number | null;
  scope?: string | null;
}): void {
  const existing = getStoredOAuthToken();
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO oauth_tokens (
        id, channel_id, channel_title, channel_custom_url, channel_thumbnail,
        access_token, refresh_token, expiry_date, scope, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        channel_id = excluded.channel_id,
        channel_title = excluded.channel_title,
        channel_custom_url = excluded.channel_custom_url,
        channel_thumbnail = excluded.channel_thumbnail,
        access_token = excluded.access_token,
        refresh_token = COALESCE(excluded.refresh_token, oauth_tokens.refresh_token),
        expiry_date = excluded.expiry_date,
        scope = COALESCE(excluded.scope, oauth_tokens.scope),
        updated_at = excluded.updated_at`
    )
    .run(
      'youtube_primary',
      token.channelId ?? existing?.channelId ?? null,
      token.channelTitle ?? existing?.channelTitle ?? null,
      token.channelCustomUrl ?? existing?.channelCustomUrl ?? null,
      token.channelThumbnail ?? existing?.channelThumbnail ?? null,
      token.accessToken,
      token.refreshToken ?? existing?.refreshToken ?? null,
      token.expiryDate ?? existing?.expiryDate ?? null,
      token.scope ?? existing?.scope ?? null,
      now
    );
}

export function deleteOAuthToken(): void {
  getDb().prepare('DELETE FROM oauth_tokens WHERE id = ?').run('youtube_primary');
}

export function getChannelSettings(): ChannelSettings {
  const row = getDb().prepare('SELECT * FROM channel_settings WHERE id = ?').get('default') as Record<
    string,
    unknown
  >;
  return {
    channelName: String(row.channel_name),
    defaultLanguage: String(row.default_language) as LanguageOption,
    defaultPrivacy: String(row.default_privacy) as PrivacyStatus,
    weeklyTargetVideos: Number(row.weekly_target_videos),
    preferredCategories: JSON.parse(String(row.preferred_categories)) as DramaCategory[],
    notifyApprovalRequired: Boolean(row.notify_approval_required),
    notifyWeeklyReport: Boolean(row.notify_weekly_report),
    notifyUploadStatus: Boolean(row.notify_upload_status),
    updatedAt: String(row.updated_at),
  };
}

export function updateChannelSettings(updates: Partial<ChannelSettings>): ChannelSettings {
  const current = getChannelSettings();
  const next: ChannelSettings = {
    channelName: updates.channelName ?? current.channelName,
    defaultLanguage: updates.defaultLanguage ?? current.defaultLanguage,
    defaultPrivacy: updates.defaultPrivacy ?? current.defaultPrivacy,
    weeklyTargetVideos: updates.weeklyTargetVideos ?? current.weeklyTargetVideos,
    preferredCategories: updates.preferredCategories ?? current.preferredCategories,
    notifyApprovalRequired: updates.notifyApprovalRequired ?? current.notifyApprovalRequired,
    notifyWeeklyReport: updates.notifyWeeklyReport ?? current.notifyWeeklyReport,
    notifyUploadStatus: updates.notifyUploadStatus ?? current.notifyUploadStatus,
    updatedAt: new Date().toISOString(),
  };

  getDb()
    .prepare(
      `UPDATE channel_settings SET
        channel_name = ?,
        default_language = ?,
        default_privacy = ?,
        weekly_target_videos = ?,
        preferred_categories = ?,
        notify_approval_required = ?,
        notify_weekly_report = ?,
        notify_upload_status = ?,
        updated_at = ?
      WHERE id = 'default'`
    )
    .run(
      next.channelName,
      next.defaultLanguage,
      next.defaultPrivacy,
      next.weeklyTargetVideos,
      JSON.stringify(next.preferredCategories),
      next.notifyApprovalRequired ? 1 : 0,
      next.notifyWeeklyReport ? 1 : 0,
      next.notifyUploadStatus ? 1 : 0,
      next.updatedAt
    );

  return next;
}

export function insertStory(story: Omit<DramaStory, 'id' | 'createdAt'>): DramaStory {
  const createdAt = new Date().toISOString();
  const info = getDb()
    .prepare(
      `INSERT INTO drama_stories (
        title, language, category, duration, scene_count, mood, ending_type, target_audience,
        concept, hook, ending_summary, characters_json, scenes_json, script_text,
        thumbnail_prompt, youtube_metadata_json, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      story.title,
      story.language,
      story.category,
      story.duration,
      story.sceneCount,
      story.mood,
      story.endingType,
      story.targetAudience,
      story.concept,
      story.hook,
      story.endingSummary,
      JSON.stringify(story.characters),
      JSON.stringify(story.scenes),
      story.scriptText,
      story.thumbnailPrompt,
      JSON.stringify(story.youtubeMetadata),
      story.status,
      createdAt
    );
  return getStoryById(Number(info.lastInsertRowid))!;
}

export function getStoryById(id: number): DramaStory | null {
  const row = getDb().prepare('SELECT * FROM drama_stories WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapStoryRow(row) : null;
}

export function listStories(): DramaStory[] {
  const rows = getDb().prepare('SELECT * FROM drama_stories ORDER BY id DESC').all() as Record<
    string,
    unknown
  >[];
  return rows.map(mapStoryRow);
}

export function updateStoryStatus(id: number, status: DramaStory['status']): DramaStory | null {
  getDb().prepare('UPDATE drama_stories SET status = ? WHERE id = ?').run(status, id);
  return getStoryById(id);
}

export function deleteStory(id: number): boolean {
  const res = getDb().prepare('DELETE FROM drama_stories WHERE id = ?').run(id);
  return res.changes > 0;
}

function mapStoryRow(row: Record<string, unknown>): DramaStory {
  return {
    id: Number(row.id),
    title: String(row.title),
    language: String(row.language),
    category: String(row.category),
    duration: String(row.duration),
    sceneCount: Number(row.scene_count),
    mood: String(row.mood),
    endingType: String(row.ending_type),
    targetAudience: String(row.target_audience),
    concept: String(row.concept),
    hook: String(row.hook),
    endingSummary: String(row.ending_summary),
    characters: JSON.parse(String(row.characters_json)),
    scenes: JSON.parse(String(row.scenes_json)),
    scriptText: String(row.script_text),
    thumbnailPrompt: String(row.thumbnail_prompt),
    youtubeMetadata: JSON.parse(String(row.youtube_metadata_json)),
    status: String(row.status) as DramaStory['status'],
    createdAt: String(row.created_at),
  };
}

export function insertSeoPack(pack: Omit<SeoPack, 'id' | 'createdAt'>): SeoPack {
  const createdAt = new Date().toISOString();
  const info = getDb()
    .prepare(
      `INSERT INTO seo_packs (
        topic, category, language, format, titles_json, ab_titles_json,
        description, tags_json, hashtags_json, thumbnail_text_json, keywords_json,
        disclaimer, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      pack.topic,
      pack.category,
      pack.language,
      pack.format,
      JSON.stringify(pack.titles),
      JSON.stringify(pack.abTitles),
      pack.description,
      JSON.stringify(pack.tags),
      JSON.stringify(pack.hashtags),
      JSON.stringify(pack.thumbnailText),
      JSON.stringify(pack.keywords),
      pack.disclaimer,
      createdAt
    );
  const row = getDb()
    .prepare('SELECT * FROM seo_packs WHERE id = ?')
    .get(Number(info.lastInsertRowid)) as Record<string, unknown>;
  return mapSeoRow(row);
}

export function listSeoPacks(): SeoPack[] {
  const rows = getDb().prepare('SELECT * FROM seo_packs ORDER BY id DESC').all() as Record<
    string,
    unknown
  >[];
  return rows.map(mapSeoRow);
}

export function deleteSeoPack(id: number): boolean {
  return getDb().prepare('DELETE FROM seo_packs WHERE id = ?').run(id).changes > 0;
}

function mapSeoRow(row: Record<string, unknown>): SeoPack {
  return {
    id: Number(row.id),
    topic: String(row.topic),
    category: String(row.category),
    language: String(row.language),
    format: String(row.format),
    titles: JSON.parse(String(row.titles_json)),
    abTitles: JSON.parse(String(row.ab_titles_json)),
    description: String(row.description),
    tags: JSON.parse(String(row.tags_json)),
    hashtags: JSON.parse(String(row.hashtags_json)),
    thumbnailText: JSON.parse(String(row.thumbnail_text_json)),
    keywords: JSON.parse(String(row.keywords_json)),
    disclaimer: String(row.disclaimer),
    createdAt: String(row.created_at),
  };
}

export function insertThumbnailConcept(
  concept: Omit<ThumbnailConcept, 'id' | 'createdAt'>
): ThumbnailConcept {
  const createdAt = new Date().toISOString();
  const info = getDb()
    .prepare(
      `INSERT INTO thumbnail_concepts (
        title, aspect_ratio, category, language, overlay_text, expression,
        composition, colors_json, background, ai_prompt, preview_preset, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      concept.title,
      concept.aspectRatio,
      concept.category,
      concept.language,
      concept.overlayText,
      concept.expression,
      concept.composition,
      JSON.stringify(concept.colors),
      concept.background,
      concept.aiPrompt,
      concept.previewPreset,
      createdAt
    );
  const row = getDb()
    .prepare('SELECT * FROM thumbnail_concepts WHERE id = ?')
    .get(Number(info.lastInsertRowid)) as Record<string, unknown>;
  return mapThumbnailRow(row);
}

export function listThumbnailConcepts(): ThumbnailConcept[] {
  const rows = getDb().prepare('SELECT * FROM thumbnail_concepts ORDER BY id DESC').all() as Record<
    string,
    unknown
  >[];
  return rows.map(mapThumbnailRow);
}

export function deleteThumbnailConcept(id: number): boolean {
  return getDb().prepare('DELETE FROM thumbnail_concepts WHERE id = ?').run(id).changes > 0;
}

function mapThumbnailRow(row: Record<string, unknown>): ThumbnailConcept {
  return {
    id: Number(row.id),
    title: String(row.title),
    aspectRatio: String(row.aspect_ratio) as '16:9' | '9:16',
    category: String(row.category),
    language: String(row.language),
    overlayText: String(row.overlay_text),
    expression: String(row.expression),
    composition: String(row.composition),
    colors: JSON.parse(String(row.colors_json)),
    background: String(row.background),
    aiPrompt: String(row.ai_prompt),
    previewPreset: String(row.preview_preset) as 'family' | 'thriller' | 'custom',
    createdAt: String(row.created_at),
  };
}

export function insertCalendarEntry(
  entry: Omit<CalendarEntry, 'id' | 'createdAt'>
): CalendarEntry {
  const createdAt = new Date().toISOString();
  const info = getDb()
    .prepare(
      `INSERT INTO publishing_calendar (
        title, description, tags_json, hashtags_json, category, language,
        privacy_status, scheduled_for, youtube_video_id, youtube_scheduled_active,
        approval_status, story_id, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      entry.title,
      entry.description,
      JSON.stringify(entry.tags),
      JSON.stringify(entry.hashtags),
      entry.category,
      entry.language,
      entry.privacyStatus,
      entry.scheduledFor,
      entry.youtubeVideoId,
      entry.youtubeScheduledActive ? 1 : 0,
      entry.approvalStatus,
      entry.storyId,
      entry.notes,
      createdAt
    );
  return getCalendarEntryById(Number(info.lastInsertRowid))!;
}

export function getCalendarEntryById(id: number): CalendarEntry | null {
  const row = getDb().prepare('SELECT * FROM publishing_calendar WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapCalendarRow(row) : null;
}

export function listCalendarEntries(): CalendarEntry[] {
  const rows = getDb()
    .prepare('SELECT * FROM publishing_calendar ORDER BY scheduled_for ASC, id DESC')
    .all() as Record<string, unknown>[];
  return rows.map(mapCalendarRow);
}

export function updateCalendarEntry(
  id: number,
  updates: Partial<CalendarEntry>
): CalendarEntry | null {
  const existing = getCalendarEntryById(id);
  if (!existing) return null;
  const next = { ...existing, ...updates };
  getDb()
    .prepare(
      `UPDATE publishing_calendar SET
        title = ?,
        description = ?,
        tags_json = ?,
        hashtags_json = ?,
        category = ?,
        language = ?,
        privacy_status = ?,
        scheduled_for = ?,
        youtube_video_id = ?,
        youtube_scheduled_active = ?,
        approval_status = ?,
        notes = ?
      WHERE id = ?`
    )
    .run(
      next.title,
      next.description,
      JSON.stringify(next.tags),
      JSON.stringify(next.hashtags),
      next.category,
      next.language,
      next.privacyStatus,
      next.scheduledFor,
      next.youtubeVideoId,
      next.youtubeScheduledActive ? 1 : 0,
      next.approvalStatus,
      next.notes,
      id
    );
  return getCalendarEntryById(id);
}

export function deleteCalendarEntry(id: number): boolean {
  return getDb().prepare('DELETE FROM publishing_calendar WHERE id = ?').run(id).changes > 0;
}

function mapCalendarRow(row: Record<string, unknown>): CalendarEntry {
  return {
    id: Number(row.id),
    title: String(row.title),
    description: String(row.description),
    tags: JSON.parse(String(row.tags_json)),
    hashtags: JSON.parse(String(row.hashtags_json)),
    category: String(row.category),
    language: String(row.language),
    privacyStatus: String(row.privacy_status) as PrivacyStatus,
    scheduledFor: String(row.scheduled_for),
    youtubeVideoId: row.youtube_video_id ? String(row.youtube_video_id) : null,
    youtubeScheduledActive: Boolean(row.youtube_scheduled_active),
    approvalStatus: String(row.approval_status) as CalendarEntry['approvalStatus'],
    storyId: typeof row.story_id === 'number' ? row.story_id : null,
    notes: String(row.notes ?? ''),
    createdAt: String(row.created_at),
  };
}

export function insertContentPlans(
  items: Array<Omit<ContentPlanItem, 'id' | 'createdAt'>>
): ContentPlanItem[] {
  const createdAt = new Date().toISOString();
  const stmt = getDb().prepare(
    `INSERT INTO content_plans (
      week_label, topic, category, language, format, recommended_day,
      hook_suggestion, retention_tip, rationale, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertedIds: number[] = [];
  const tx = getDb().transaction(() => {
    for (const item of items) {
      const info = stmt.run(
        item.weekLabel,
        item.topic,
        item.category,
        item.language,
        item.format,
        item.recommendedDay,
        item.hookSuggestion,
        item.retentionTip,
        item.rationale,
        item.status,
        createdAt
      );
      insertedIds.push(Number(info.lastInsertRowid));
    }
  });
  tx();
  return listContentPlans().filter((p) => insertedIds.includes(p.id));
}

export function listContentPlans(): ContentPlanItem[] {
  const rows = getDb().prepare('SELECT * FROM content_plans ORDER BY id DESC').all() as Record<
    string,
    unknown
  >[];
  return rows.map(mapContentPlanRow);
}

export function updateContentPlan(
  id: number,
  updates: Partial<Pick<ContentPlanItem, 'topic' | 'hookSuggestion' | 'retentionTip' | 'recommendedDay' | 'status' | 'format' | 'language' | 'category'>>
): ContentPlanItem | null {
  const row = getDb().prepare('SELECT * FROM content_plans WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  const current = mapContentPlanRow(row);
  const next = { ...current, ...updates };
  getDb()
    .prepare(
      `UPDATE content_plans SET
        topic = ?,
        category = ?,
        language = ?,
        format = ?,
        recommended_day = ?,
        hook_suggestion = ?,
        retention_tip = ?,
        status = ?
      WHERE id = ?`
    )
    .run(
      next.topic,
      next.category,
      next.language,
      next.format,
      next.recommendedDay,
      next.hookSuggestion,
      next.retentionTip,
      next.status,
      id
    );
  const updated = getDb().prepare('SELECT * FROM content_plans WHERE id = ?').get(id) as Record<
    string,
    unknown
  >;
  return mapContentPlanRow(updated);
}

export function deleteContentPlan(id: number): boolean {
  return getDb().prepare('DELETE FROM content_plans WHERE id = ?').run(id).changes > 0;
}

function mapContentPlanRow(row: Record<string, unknown>): ContentPlanItem {
  return {
    id: Number(row.id),
    weekLabel: String(row.week_label),
    topic: String(row.topic),
    category: String(row.category),
    language: String(row.language),
    format: String(row.format) as 'Shorts' | 'Long-form',
    recommendedDay: String(row.recommended_day),
    hookSuggestion: String(row.hook_suggestion),
    retentionTip: String(row.retention_tip),
    rationale: String(row.rationale),
    status: String(row.status) as ContentPlanItem['status'],
    createdAt: String(row.created_at),
  };
}

export function listAutomationWorkflows(): AutomationWorkflow[] {
  const rows = getDb()
    .prepare('SELECT * FROM automation_workflows ORDER BY id ASC')
    .all() as Record<string, unknown>[];
  return rows.map((row) => ({
    id: Number(row.id),
    key: String(row.key),
    name: String(row.name),
    description: String(row.description),
    requiresApproval: Boolean(row.requires_approval),
    status: String(row.status) as WorkflowStatus,
    lastRunAt: row.last_run_at ? String(row.last_run_at) : null,
    lastOutputSummary: row.last_output_summary ? String(row.last_output_summary) : null,
    lastError: row.last_error ? String(row.last_error) : null,
  }));
}

export function updateAutomationWorkflow(
  key: string,
  updates: {
    status: WorkflowStatus;
    lastOutputSummary?: string | null;
    lastError?: string | null;
    lastRunAt?: string | null;
  }
): void {
  getDb()
    .prepare(
      `UPDATE automation_workflows SET
        status = ?,
        last_run_at = COALESCE(?, last_run_at),
        last_output_summary = ?,
        last_error = ?
      WHERE key = ?`
    )
    .run(
      updates.status,
      updates.lastRunAt ?? new Date().toISOString(),
      updates.lastOutputSummary ?? null,
      updates.lastError ?? null,
      key
    );
}

export function insertAutomationRun(run: {
  workflowKey: string;
  status: WorkflowStatus;
  summary: string;
  payload: unknown;
}): AutomationRun {
  const createdAt = new Date().toISOString();
  const info = getDb()
    .prepare(
      `INSERT INTO automation_runs (workflow_key, status, summary, payload_json, created_at)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(run.workflowKey, run.status, run.summary, JSON.stringify(run.payload), createdAt);
  return {
    id: Number(info.lastInsertRowid),
    workflowKey: run.workflowKey,
    status: run.status,
    summary: run.summary,
    payload: run.payload,
    createdAt,
  };
}

export function listAutomationRuns(limit = 25): AutomationRun[] {
  const rows = getDb()
    .prepare('SELECT * FROM automation_runs ORDER BY id DESC LIMIT ?')
    .all(limit) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: Number(row.id),
    workflowKey: String(row.workflow_key),
    status: String(row.status) as WorkflowStatus,
    summary: String(row.summary),
    payload: JSON.parse(String(row.payload_json)),
    createdAt: String(row.created_at),
  }));
}

export function addNotification(n: {
  title: string;
  message: string;
  type: AppNotification['type'];
  actionTab?: string | null;
}): AppNotification {
  const createdAt = new Date().toISOString();
  const info = getDb()
    .prepare(
      `INSERT INTO notifications (title, message, type, is_read, action_tab, created_at)
       VALUES (?, ?, ?, 0, ?, ?)`
    )
    .run(n.title, n.message, n.type, n.actionTab ?? null, createdAt);
  return {
    id: Number(info.lastInsertRowid),
    title: n.title,
    message: n.message,
    type: n.type,
    isRead: false,
    actionTab: n.actionTab ?? null,
    createdAt,
  };
}

export function listNotifications(limit = 25): AppNotification[] {
  const rows = getDb()
    .prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT ?')
    .all(limit) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: Number(row.id),
    title: String(row.title),
    message: String(row.message),
    type: String(row.type) as AppNotification['type'],
    isRead: Boolean(row.is_read),
    actionTab: row.action_tab ? String(row.action_tab) : null,
    createdAt: String(row.created_at),
  }));
}

export function markAllNotificationsRead(): void {
  getDb().prepare('UPDATE notifications SET is_read = 1').run();
}

export function clearLocalStudioData(): void {
  const db = getDb();
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM drama_stories').run();
    db.prepare('DELETE FROM seo_packs').run();
    db.prepare('DELETE FROM thumbnail_concepts').run();
    db.prepare('DELETE FROM publishing_calendar').run();
    db.prepare('DELETE FROM content_plans').run();
    db.prepare('DELETE FROM automation_runs').run();
    db.prepare('DELETE FROM notifications').run();
    db.prepare(
      `UPDATE automation_workflows SET status = 'not_started', last_run_at = NULL, last_output_summary = NULL, last_error = NULL`
    ).run();
  });
  tx();
}
