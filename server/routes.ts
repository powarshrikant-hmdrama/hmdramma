import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import multer from 'multer';
import os from 'os';
import path from 'path';
import { z } from 'zod';
import {
  addNotification,
  clearLocalStudioData,
  deleteCalendarEntry,
  deleteContentPlan,
  deleteSeoPack,
  deleteStory,
  deleteThumbnailConcept,
  getChannelSettings,
  getStoryById,
  insertCalendarEntry,
  insertContentPlans,
  insertSeoPack,
  insertStory,
  insertThumbnailConcept,
  insertAutomationRun,
  listAutomationRuns,
  listAutomationWorkflows,
  listCalendarEntries,
  listContentPlans,
  listNotifications,
  listSeoPacks,
  listStories,
  listThumbnailConcepts,
  markAllNotificationsRead,
  updateAutomationWorkflow,
  updateCalendarEntry,
  updateChannelSettings,
  updateContentPlan,
  updateStoryStatus,
} from './db.ts';
import {
  analyzeChannelPerformance,
  analyzeVideoComments,
  generateCommentReply,
  generateDramaStory,
  generateSeoPack,
  generateThumbnailConcept,
  generateWeeklyGrowthReport,
  generateWeeklyStrategy,
} from './gemini.ts';
import {
  buildYouTubeAuthUrl,
  disconnectYouTubeAccount,
  fetchChannelOverview,
  fetchYouTubeComments,
  fetchYouTubeVideos,
  getAuthStatus,
  handleYouTubeOAuthCallback,
  isOAuthConfigured,
  postYouTubeCommentReply,
  updateYouTubeVideoMetadata,
  uploadVideoToYouTube,
} from './youtube.ts';

const OAUTH_STATE_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const uploadDir = path.join(os.tmpdir(), 'hm-drama-uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const uploadMiddleware = multer({
  dest: uploadDir,
  limits: {
    fileSize: 512 * 1024 * 1024, // 512 MB max
  },
  fileFilter: (_req, file, cb) => {
    if (file.fieldname === 'video') {
      if (file.mimetype.startsWith('video/')) {
        cb(null, true);
      } else {
        cb(new Error('Only video files are allowed in the video field.'));
      }
      return;
    }
    if (file.fieldname === 'thumbnail') {
      if (file.mimetype.startsWith('image/')) {
        cb(null, true);
      } else {
        cb(new Error('Only image files are allowed in the thumbnail field.'));
      }
      return;
    }
    cb(new Error('Unexpected upload field.'));
  },
});

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

function signState(nonce: string): string {
  const sig = crypto.createHmac('sha256', OAUTH_STATE_SECRET).update(nonce).digest('hex');
  return `${nonce}.${sig}`;
}

function verifyState(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [nonce, sig] = parts;
  const expected = crypto.createHmac('sha256', OAUTH_STATE_SECRET).update(nonce).digest('hex');
  if (sig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function asyncHandler(
  fn: (req: express.Request, res: express.Response) => Promise<void>
): express.RequestHandler {
  return (req, res, next) => {
    fn(req, res).catch(next);
  };
}

export function createApiRouter(): express.Router {
  const router = express.Router();

  router.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'hm-drama-ai-growth-bot' });
  });

  // ---- Auth & YouTube OAuth ----
  router.get('/auth/status', (_req, res) => {
    res.json(getAuthStatus());
  });

  router.get('/auth/youtube/url', (req, res) => {
    if (!isOAuthConfigured()) {
      res.status(400).json({
        error:
          'Google OAuth credentials (GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET) are not configured on the server.',
        callbackUrl: getAuthStatus().callbackUrl,
      });
      return;
    }

    const nonce = crypto.randomBytes(16).toString('hex');
    const signedState = signState(nonce);
    const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';

    res.cookie('hm_oauth_state', signedState, {
      httpOnly: true,
      secure: isSecure,
      sameSite: isSecure ? 'none' : 'lax',
      maxAge: 10 * 60 * 1000,
      path: '/',
    });

    const url = buildYouTubeAuthUrl(signedState);
    res.json({ url });
  });

  router.get(
    ['/auth/youtube/callback', '/auth/youtube/callback/'],
    asyncHandler(async (req, res) => {
      const oauthError = typeof req.query.error === 'string' ? req.query.error : null;
      if (oauthError) {
        res.status(400).send(`
          <html>
            <body style="font-family:sans-serif;background:#090A0F;color:#F1F5F9;padding:32px;">
              <h2>YouTube Authorization Cancelled</h2>
              <p>${escapeHtml(oauthError)}</p>
              <script>
                if (window.opener) {
                  window.opener.postMessage({ type: 'OAUTH_AUTH_ERROR', error: ${JSON.stringify(oauthError)} }, '*');
                  window.close();
                }
              </script>
            </body>
          </html>
        `);
        return;
      }

      const code = typeof req.query.code === 'string' ? req.query.code : '';
      const state = typeof req.query.state === 'string' ? req.query.state : '';
      const cookies = parseCookies(req.headers.cookie);

      if (!code || !state || state !== cookies.hm_oauth_state || !verifyState(state)) {
        res.status(400).send(`
          <html>
            <body style="font-family:sans-serif;background:#090A0F;color:#F1F5F9;padding:32px;">
              <h2>Authorization State Verification Failed</h2>
              <p>Please close this window and click Connect YouTube Account again.</p>
            </body>
          </html>
        `);
        return;
      }

      const status = await handleYouTubeOAuthCallback(code);
      addNotification({
        title: 'YouTube Channel Connected',
        message: `Authorized channel "${status.channelTitle ?? 'HM Drama'}" via Google OAuth 2.0.`,
        type: 'success',
        actionTab: 'overview',
      });

      res.clearCookie('hm_oauth_state', { path: '/' });
      res.send(`
        <html>
          <body style="font-family:sans-serif;background:#090A0F;color:#F1F5F9;padding:32px;">
            <p>YouTube channel connected successfully. Closing window...</p>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS' }, '*');
                window.close();
              } else {
                window.location.href = '/';
              }
            </script>
          </body>
        </html>
      `);
    })
  );

  router.post(
    '/auth/youtube/disconnect',
    asyncHandler(async (_req, res) => {
      await disconnectYouTubeAccount();
      res.json({ ok: true, status: getAuthStatus() });
    })
  );

  // ---- YouTube Data & Analytics ----
  router.get(
    '/youtube/overview',
    asyncHandler(async (_req, res) => {
      const overview = await fetchChannelOverview();
      res.json(overview);
    })
  );

  router.get(
    '/youtube/videos',
    asyncHandler(async (_req, res) => {
      const authStatus = getAuthStatus();
      if (!authStatus.connected) {
        res.json({ connected: false, videos: [] });
        return;
      }
      const videos = await fetchYouTubeVideos(40);
      res.json({ connected: true, videos });
    })
  );

  const updateVideoSchema = z.object({
    title: z.string().min(1).max(100),
    description: z.string().max(5000),
    tags: z.array(z.string()).max(30),
    privacyStatus: z.enum(['private', 'unlisted', 'public']).optional(),
  });

  router.patch(
    '/youtube/videos/:videoId',
    asyncHandler(async (req, res) => {
      const parsed = updateVideoSchema.parse(req.body);
      await updateYouTubeVideoMetadata({
        videoId: req.params.videoId,
        ...parsed,
      });
      res.json({ ok: true });
    })
  );

  router.post(
    '/youtube/upload',
    uploadMiddleware.fields([
      { name: 'video', maxCount: 1 },
      { name: 'thumbnail', maxCount: 1 },
    ]),
    asyncHandler(async (req, res) => {
      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const videoFile = files?.video?.[0];
      const thumbnailFile = files?.thumbnail?.[0];

      try {
        if (!videoFile) {
          res.status(400).json({ error: 'Please select a video file to upload.' });
          return;
        }

        const bodySchema = z.object({
          title: z.string().min(1).max(100),
          description: z.string().max(5000).default(''),
          tags: z.string().default(''),
          privacyStatus: z.enum(['private', 'unlisted', 'public']).default('private'),
          madeForKids: z.enum(['true', 'false']).default('false'),
          confirmedByUser: z.enum(['true', 'false']),
          scheduledPublishAt: z.string().optional(),
        });

        const parsed = bodySchema.parse(req.body);
        if (parsed.confirmedByUser !== 'true') {
          res.status(400).json({
            error: 'Explicit user confirmation is required before uploading to YouTube.',
          });
          return;
        }

        const tagList = parsed.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 25);

        const result = await uploadVideoToYouTube({
          videoFilePath: videoFile.path,
          thumbnailFilePath: thumbnailFile?.path,
          title: parsed.title,
          description: parsed.description,
          tags: tagList,
          privacyStatus: parsed.privacyStatus,
          madeForKids: parsed.madeForKids === 'true',
          scheduledPublishAt: parsed.scheduledPublishAt || undefined,
        });

        addNotification({
          title: 'Video Uploaded to YouTube',
          message: `"${parsed.title}" uploaded as ${result.privacyStatus} (ID: ${result.videoId}).`,
          type: 'success',
          actionTab: 'upload-manager',
        });

        res.json({ ok: true, ...result });
      } finally {
        if (videoFile?.path && fs.existsSync(videoFile.path)) {
          fs.unlinkSync(videoFile.path);
        }
        if (thumbnailFile?.path && fs.existsSync(thumbnailFile.path)) {
          fs.unlinkSync(thumbnailFile.path);
        }
      }
    })
  );

  router.get(
    '/youtube/comments',
    asyncHandler(async (req, res) => {
      const authStatus = getAuthStatus();
      if (!authStatus.connected) {
        res.json({ connected: false, comments: [] });
        return;
      }
      const videoId = typeof req.query.videoId === 'string' ? req.query.videoId : undefined;
      const comments = await fetchYouTubeComments(videoId);
      res.json({ connected: true, comments });
    })
  );

  const commentReplySchema = z.object({
    parentCommentId: z.string().min(1),
    replyText: z.string().min(1).max(2000),
  });

  router.post(
    '/youtube/comments/reply',
    asyncHandler(async (req, res) => {
      const parsed = commentReplySchema.parse(req.body);
      const result = await postYouTubeCommentReply(parsed.parentCommentId, parsed.replyText);
      res.json({ ok: true, replyId: result.id });
    })
  );

  // ---- AI Story Studio ----
  const storyInputSchema = z.object({
    language: z.string().min(1),
    category: z.string().min(1),
    duration: z.string().min(1),
    sceneCount: z.number().int().min(2).max(15),
    mood: z.string().min(1),
    endingType: z.string().min(1),
    targetAudience: z.string().min(1),
    premise: z.string().max(1000).optional(),
  });

  router.post(
    '/ai/generate-story',
    asyncHandler(async (req, res) => {
      const parsed = storyInputSchema.parse(req.body);
      const generated = await generateDramaStory(parsed);
      const saved = insertStory({ ...generated, status: 'draft' });
      res.json({ story: saved });
    })
  );

  router.get('/stories', (_req, res) => {
    res.json({ stories: listStories() });
  });

  router.patch('/stories/:id', (req, res) => {
    const id = Number(req.params.id);
    const schema = z.object({ status: z.enum(['draft', 'approved', 'produced']) });
    const parsed = schema.parse(req.body);
    const updated = updateStoryStatus(id, parsed.status);
    if (!updated) {
      res.status(404).json({ error: 'Story not found.' });
      return;
    }
    res.json({ story: updated });
  });

  router.delete('/stories/:id', (req, res) => {
    const deleted = deleteStory(Number(req.params.id));
    res.json({ ok: deleted });
  });

  // ---- Title & SEO Assistant ----
  const seoInputSchema = z.object({
    topic: z.string().min(3).max(500),
    category: z.string().min(1),
    language: z.string().min(1),
    format: z.enum(['Shorts', 'Long-form']),
  });

  router.post(
    '/ai/seo-pack',
    asyncHandler(async (req, res) => {
      const parsed = seoInputSchema.parse(req.body);
      const generated = await generateSeoPack(parsed);
      const saved = insertSeoPack(generated);
      res.json({ seoPack: saved });
    })
  );

  router.get('/seo-packs', (_req, res) => {
    res.json({ seoPacks: listSeoPacks() });
  });

  router.delete('/seo-packs/:id', (req, res) => {
    res.json({ ok: deleteSeoPack(Number(req.params.id)) });
  });

  // ---- Thumbnail Studio ----
  const thumbnailInputSchema = z.object({
    title: z.string().min(2).max(200),
    aspectRatio: z.enum(['16:9', '9:16']),
    category: z.string().min(1),
    language: z.string().min(1),
    mood: z.string().min(1),
  });

  router.post(
    '/ai/thumbnail-concept',
    asyncHandler(async (req, res) => {
      const parsed = thumbnailInputSchema.parse(req.body);
      const generated = await generateThumbnailConcept(parsed);
      const saved = insertThumbnailConcept(generated);
      res.json({ concept: saved });
    })
  );

  router.get('/thumbnails', (_req, res) => {
    res.json({ concepts: listThumbnailConcepts() });
  });

  router.delete('/thumbnails/:id', (req, res) => {
    res.json({ ok: deleteThumbnailConcept(Number(req.params.id)) });
  });

  // ---- AI Analytics Insights ----
  router.post(
    '/ai/analyze-performance',
    asyncHandler(async (_req, res) => {
      const overview = await fetchChannelOverview();
      if (!overview.connected) {
        res.status(400).json({
          error: 'Connect your YouTube account first so AI insights can analyze your real channel data.',
        });
        return;
      }
      const insights = await analyzeChannelPerformance(overview);
      res.json({ insights });
    })
  );

  // ---- AI Content Strategy & Weekly Planner ----
  router.get('/strategy', (_req, res) => {
    res.json({ plans: listContentPlans() });
  });

  router.post(
    '/ai/generate-strategy',
    asyncHandler(async (req, res) => {
      const schema = z.object({
        weekLabel: z.string().min(2).max(60).default('Upcoming Week'),
      });
      const parsed = schema.parse(req.body ?? {});
      const settings = getChannelSettings();
      const overview = getAuthStatus().connected ? await fetchChannelOverview() : null;
      const items = await generateWeeklyStrategy({
        settings,
        overview,
        weekLabel: parsed.weekLabel,
      });
      const saved = insertContentPlans(
        items.map((item) => ({ ...item, status: 'pending' as const }))
      );
      res.json({ plans: saved });
    })
  );

  router.patch('/strategy/:id', (req, res) => {
    const schema = z.object({
      topic: z.string().min(1).optional(),
      hookSuggestion: z.string().min(1).optional(),
      retentionTip: z.string().min(1).optional(),
      recommendedDay: z.string().min(1).optional(),
      format: z.enum(['Shorts', 'Long-form']).optional(),
      language: z.string().min(1).optional(),
      category: z.string().min(1).optional(),
      status: z.enum(['pending', 'approved', 'rejected', 'completed']).optional(),
    });
    const parsed = schema.parse(req.body);
    const updated = updateContentPlan(Number(req.params.id), parsed);
    if (!updated) {
      res.status(404).json({ error: 'Content plan item not found.' });
      return;
    }
    res.json({ plan: updated });
  });

  router.delete('/strategy/:id', (req, res) => {
    res.json({ ok: deleteContentPlan(Number(req.params.id)) });
  });

  // ---- AI Comment Intelligence ----
  router.post(
    '/ai/analyze-comments',
    asyncHandler(async (req, res) => {
      const schema = z.object({
        videoTitle: z.string().min(1),
        comments: z
          .array(
            z.object({
              threadId: z.string(),
              topLevelCommentId: z.string(),
              videoId: z.string(),
              videoTitle: z.string(),
              authorDisplayName: z.string(),
              authorProfileImageUrl: z.string(),
              textOriginal: z.string(),
              likeCount: z.number(),
              publishedAt: z.string(),
              totalReplyCount: z.number(),
            })
          )
          .min(1),
      });
      const parsed = schema.parse(req.body);
      const analysis = await analyzeVideoComments(parsed.videoTitle, parsed.comments);
      res.json({ analysis });
    })
  );

  router.post(
    '/ai/suggest-reply',
    asyncHandler(async (req, res) => {
      const schema = z.object({
        videoTitle: z.string().min(1),
        authorName: z.string().min(1),
        commentText: z.string().min(1),
        replyLanguage: z.enum(['Hindi', 'Marathi', 'English']),
      });
      const parsed = schema.parse(req.body);
      const reply = await generateCommentReply(parsed);
      res.json({ reply });
    })
  );

  // ---- Publishing Calendar ----
  router.get('/calendar', (_req, res) => {
    res.json({ entries: listCalendarEntries() });
  });

  const calendarCreateSchema = z.object({
    title: z.string().min(1).max(100),
    description: z.string().max(5000).default(''),
    tags: z.array(z.string()).default([]),
    hashtags: z.array(z.string()).default([]),
    category: z.string().default('Family Drama'),
    language: z.string().default('Hindi'),
    privacyStatus: z.enum(['private', 'unlisted', 'public']).default('private'),
    scheduledFor: z.string().min(1),
    youtubeVideoId: z.string().nullable().default(null),
    youtubeScheduledActive: z.boolean().default(false),
    approvalStatus: z
      .enum(['pending_approval', 'approved', 'published', 'draft'])
      .default('pending_approval'),
    storyId: z.number().int().nullable().default(null),
    notes: z.string().default(''),
  });

  router.post('/calendar', (req, res) => {
    const parsed = calendarCreateSchema.parse(req.body);
    const entry = insertCalendarEntry(parsed);
    res.json({ entry });
  });

  router.patch('/calendar/:id', (req, res) => {
    const schema = calendarCreateSchema.partial();
    const parsed = schema.parse(req.body);
    const updated = updateCalendarEntry(Number(req.params.id), parsed);
    if (!updated) {
      res.status(404).json({ error: 'Calendar entry not found.' });
      return;
    }
    res.json({ entry: updated });
  });

  router.delete('/calendar/:id', (req, res) => {
    res.json({ ok: deleteCalendarEntry(Number(req.params.id)) });
  });

  // ---- Automation Center ----
  router.get('/automation', (_req, res) => {
    res.json({
      workflows: listAutomationWorkflows(),
      runs: listAutomationRuns(25),
    });
  });

  router.post(
    '/automation/:key/run',
    asyncHandler(async (req, res) => {
      const key = req.params.key;
      const workflows = listAutomationWorkflows();
      const wf = workflows.find((w) => w.key === key);
      if (!wf) {
        res.status(404).json({ error: 'Workflow not found.' });
        return;
      }

      updateAutomationWorkflow(key, { status: 'in_progress', lastError: null });

      try {
        const settings = getChannelSettings();
        let summary = '';
        let payload: unknown = {};
        let nextStatus: 'waiting_for_approval' | 'completed' = wf.requiresApproval
          ? 'waiting_for_approval'
          : 'completed';

        if (key === 'weekly_drama_ideas') {
          const overview = getAuthStatus().connected ? await fetchChannelOverview() : null;
          const items = await generateWeeklyStrategy({
            settings,
            overview,
            weekLabel: 'Automated Weekly Slate',
          });
          const saved = insertContentPlans(
            items.map((item) => ({ ...item, status: 'pending' as const }))
          );
          summary = `Generated ${saved.length} weekly drama concepts waiting for your approval in Content Strategy.`;
          payload = { createdPlanIds: saved.map((s) => s.id) };
          addNotification({
            title: 'Weekly Drama Ideas Ready for Approval',
            message: summary,
            type: 'approval',
            actionTab: 'strategy',
          });
        } else if (key === 'scripts_from_approved') {
          const plans = listContentPlans();
          const targetPlan =
            plans.find((p) => p.status === 'approved') ??
            plans.find((p) => p.status === 'pending');
          const story = await generateDramaStory({
            language: targetPlan?.language ?? settings.defaultLanguage,
            category: targetPlan?.category ?? settings.preferredCategories[0] ?? 'Family Drama',
            duration: targetPlan?.format === 'Long-form' ? 'Long-form (8-12 min)' : '60 seconds',
            sceneCount: targetPlan?.format === 'Long-form' ? 8 : 4,
            mood: 'Tense & Emotional',
            endingType: 'Karma / Justice',
            targetAudience: 'Family & Drama Viewers',
            premise: targetPlan?.topic,
          });
          const saved = insertStory({ ...story, status: 'draft' });
          if (targetPlan && targetPlan.status === 'approved') {
            updateContentPlan(targetPlan.id, { status: 'completed' });
          }
          summary = `Generated script "${saved.title}" (${saved.scenes.length} scenes) awaiting review in AI Story Studio.`;
          payload = { storyId: saved.id, title: saved.title };
          addNotification({
            title: 'Script Ready for Review',
            message: summary,
            type: 'approval',
            actionTab: 'story-studio',
          });
        } else if (key === 'video_production_prompts') {
          const stories = listStories();
          const latest = stories[0];
          if (!latest) {
            throw new Error(
              'No drama story found yet. Run "Generate Weekly Drama Ideas" / "Generate Scripts" or create a story first.'
            );
          }
          const concept = await generateThumbnailConcept({
            title: latest.title,
            aspectRatio: latest.duration.includes('Long-form') ? '16:9' : '9:16',
            category: latest.category,
            language: latest.language,
            mood: latest.mood,
          });
          const savedThumb = insertThumbnailConcept(concept);
          summary = `Created production & thumbnail prompt pack for "${latest.title}" (${latest.scenes.length} Google Flow prompts + Thumbnail Concept #${savedThumb.id}).`;
          payload = { storyId: latest.id, thumbnailConceptId: savedThumb.id };
          nextStatus = 'completed';
        } else if (key === 'prepare_youtube_metadata') {
          const stories = listStories();
          const latest = stories[0];
          const seo = await generateSeoPack({
            topic: latest ? `${latest.title}: ${latest.concept}` : 'Emotional Saas-Bahu family confrontation drama',
            category: latest?.category ?? settings.preferredCategories[0] ?? 'Family Drama',
            language: latest?.language ?? settings.defaultLanguage,
            format: latest?.duration.includes('Long-form') ? 'Long-form' : 'Shorts',
          });
          const savedSeo = insertSeoPack(seo);
          summary = `Prepared 10 title options, SEO description, tags, and hashtags (#${savedSeo.id}).`;
          payload = { seoPackId: savedSeo.id };
          nextStatus = 'completed';
        } else if (key === 'add_to_publishing_planner') {
          const approvedStories = listStories().filter((s) => s.status === 'approved');
          const candidate = approvedStories[0] ?? listStories()[0];
          if (!candidate) {
            throw new Error('No story available to stage in the publishing planner.');
          }
          const nextSlot = new Date(Date.now() + 48 * 3600 * 1000).toISOString().slice(0, 16);
          const entry = insertCalendarEntry({
            title: candidate.youtubeMetadata.titles[0] ?? candidate.title,
            description: candidate.youtubeMetadata.description,
            tags: candidate.youtubeMetadata.tags,
            hashtags: candidate.youtubeMetadata.hashtags,
            category: candidate.category,
            language: candidate.language,
            privacyStatus: 'private',
            scheduledFor: nextSlot,
            youtubeVideoId: null,
            youtubeScheduledActive: false,
            approvalStatus: 'pending_approval',
            storyId: candidate.id,
            notes: 'Staged by Automation Center. Defaults to Private until manual upload confirmation.',
          });
          summary = `Staged "${entry.title}" in Publishing Calendar as Private (pending your approval).`;
          payload = { calendarEntryId: entry.id };
          addNotification({
            title: 'Publishing Slot Needs Approval',
            message: summary,
            type: 'approval',
            actionTab: 'upload-manager',
          });
        } else if (key === 'review_channel_performance') {
          const overview = await fetchChannelOverview();
          if (!overview.connected) {
            throw new Error(
              'YouTube channel is not connected. Connect your channel in Settings to review real channel performance.'
            );
          }
          const insights = await analyzeChannelPerformance(overview);
          summary = `Reviewed ${overview.allVideos.length} channel videos: ${insights.summaryNote}`;
          payload = insights;
          nextStatus = 'completed';
        } else if (key === 'weekly_growth_report') {
          const overview = getAuthStatus().connected ? await fetchChannelOverview() : null;
          const report = await generateWeeklyGrowthReport({
            overview,
            storiesCount: listStories().length,
            plansCount: listContentPlans().length,
            calendarCount: listCalendarEntries().length,
          });
          summary = report.headline;
          payload = report;
          nextStatus = 'completed';
          addNotification({
            title: 'Weekly Growth Report Generated',
            message: report.headline,
            type: 'info',
            actionTab: 'automation',
          });
        }

        updateAutomationWorkflow(key, { status: nextStatus, lastOutputSummary: summary, lastError: null });
        const run = insertAutomationRun({
          workflowKey: key,
          status: nextStatus,
          summary,
          payload,
        });

        res.json({
          workflows: listAutomationWorkflows(),
          runs: listAutomationRuns(25),
          latestRun: run,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Workflow execution failed.';
        updateAutomationWorkflow(key, {
          status: 'failed',
          lastError: message,
        });
        insertAutomationRun({
          workflowKey: key,
          status: 'failed',
          summary: message,
          payload: { error: message },
        });
        res.status(400).json({ error: message });
      }
    })
  );

  router.post('/automation/:key/approve', (req, res) => {
    const key = req.params.key;
    const wf = listAutomationWorkflows().find((w) => w.key === key);
    if (!wf) {
      res.status(404).json({ error: 'Workflow not found.' });
      return;
    }
    const summary = `Approved by creator at ${new Date().toLocaleTimeString()}. ${wf.lastOutputSummary ?? ''}`;
    updateAutomationWorkflow(key, {
      status: 'completed',
      lastOutputSummary: summary,
      lastError: null,
    });
    insertAutomationRun({
      workflowKey: key,
      status: 'completed',
      summary,
      payload: { approved: true },
    });
    res.json({
      workflows: listAutomationWorkflows(),
      runs: listAutomationRuns(25),
    });
  });

  router.post('/automation/:key/reject', (req, res) => {
    const key = req.params.key;
    const wf = listAutomationWorkflows().find((w) => w.key === key);
    if (!wf) {
      res.status(404).json({ error: 'Workflow not found.' });
      return;
    }
    const summary = `Rejected by creator — workflow reset for revision.`;
    updateAutomationWorkflow(key, {
      status: 'not_started',
      lastOutputSummary: summary,
      lastError: null,
    });
    insertAutomationRun({
      workflowKey: key,
      status: 'not_started',
      summary,
      payload: { rejected: true },
    });
    res.json({
      workflows: listAutomationWorkflows(),
      runs: listAutomationRuns(25),
    });
  });

  // ---- Settings & Notifications ----
  router.get('/settings', (_req, res) => {
    res.json({ settings: getChannelSettings() });
  });

  router.patch('/settings', (req, res) => {
    const schema = z.object({
      channelName: z.string().min(1).max(80).optional(),
      defaultLanguage: z.enum(['Hindi', 'Marathi', 'English', 'Hindi-Marathi Mix']).optional(),
      defaultPrivacy: z.enum(['private', 'unlisted', 'public']).optional(),
      weeklyTargetVideos: z.number().int().min(1).max(14).optional(),
      preferredCategories: z.array(z.string()).min(1).optional(),
      notifyApprovalRequired: z.boolean().optional(),
      notifyWeeklyReport: z.boolean().optional(),
      notifyUploadStatus: z.boolean().optional(),
    });
    const parsed = schema.parse(req.body);
    const updated = updateChannelSettings(parsed as Parameters<typeof updateChannelSettings>[0]);
    res.json({ settings: updated });
  });

  router.post('/settings/reset-local', (_req, res) => {
    clearLocalStudioData();
    res.json({ ok: true });
  });

  router.get('/notifications', (_req, res) => {
    res.json({ notifications: listNotifications(25) });
  });

  router.post('/notifications/read-all', (_req, res) => {
    markAllNotificationsRead();
    res.json({ ok: true, notifications: listNotifications(25) });
  });

  // Centralized error handler for API router
  router.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      if (err instanceof z.ZodError) {
        res.status(400).json({
          error: 'Validation failed',
          details: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
        });
        return;
      }
      const message = err instanceof Error ? err.message : 'Internal server error';
      res.status(500).json({ error: message });
    }
  );

  return router;
}
