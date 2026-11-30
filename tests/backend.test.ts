import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import express from 'express';
import {
  clearLocalStudioData,
  getChannelSettings,
  insertCalendarEntry,
  insertContentPlans,
  insertStory,
  listAutomationWorkflows,
  listCalendarEntries,
  listContentPlans,
  listStories,
  resetDbForTests,
  updateChannelSettings,
  updateContentPlan,
  updateStoryStatus,
} from '../server/db.ts';
import { createApiRouter } from '../server/routes.ts';
import {
  formatDurationLabel,
  getYouTubeCallbackUrl,
  parseIsoDurationToSeconds,
} from '../server/youtube.ts';

describe('HM Drama Backend Core Tests', () => {
  beforeEach(() => {
    resetDbForTests(':memory:');
  });

  it('initializes default channel settings and 7 automation workflows', () => {
    const settings = getChannelSettings();
    assert.equal(settings.channelName, 'HM Drama');
    assert.equal(settings.defaultPrivacy, 'private');
    assert.equal(settings.defaultLanguage, 'Hindi');

    const workflows = listAutomationWorkflows();
    assert.equal(workflows.length, 7);
    assert.ok(workflows.every((w) => w.status === 'not_started'));
  });

  it('persists and updates stories, content plans, and calendar entries in SQLite', () => {
    const story = insertStory({
      title: 'Khandani Raaz',
      language: 'Hindi',
      category: 'Saas-Bahu Drama',
      duration: '60 seconds',
      sceneCount: 3,
      mood: 'Tense & Shocking',
      endingType: 'Karma / Justice',
      targetAudience: 'Family & Homemakers',
      concept: 'A daughter-in-law uncovers hidden property papers.',
      hook: 'What did Maa Ji hide inside the brass locker?',
      endingSummary: 'Truth comes out at the anniversary dinner.',
      characters: [
        {
          name: 'Meera',
          role: 'Lead Daughter-in-law',
          age: '27',
          appearance: 'Elegant cotton saree',
          wardrobe: 'Pastel saree',
          personality: 'Calm and observant',
        },
      ],
      scenes: [
        {
          sceneNumber: 1,
          title: 'The Locker Discovery',
          durationSeconds: 20,
          location: 'Living Room',
          lighting: 'Warm tungsten',
          cameraAngle: 'Slow push-in close-up',
          action: 'Meera notices the half-open drawer.',
          dialogue: 'Yeh kagaz yahan kaise aaye?',
          googleFlowPrompt: 'Cinematic 9:16 Indian living room slow push-in shot.',
        },
      ],
      scriptText: 'Scene 1: Meera opens the drawer...',
      thumbnailPrompt: 'Dramatic close-up in Mumbai home.',
      youtubeMetadata: {
        titles: ['Maa Ji Ka Raaz'],
        description: 'Original Hindi family drama.',
        tags: ['Hindi Drama', 'HM Drama'],
        hashtags: ['#HMDrama'],
      },
      status: 'draft',
    });

    assert.equal(listStories().length, 1);
    const approved = updateStoryStatus(story.id, 'approved');
    assert.equal(approved?.status, 'approved');

    const plans = insertContentPlans([
      {
        weekLabel: 'Week 1',
        topic: 'Marathi Family Reconciliation Short',
        category: 'Emotional Story',
        language: 'Marathi',
        format: 'Shorts',
        recommendedDay: 'Friday',
        hookSuggestion: 'Aaji opened the 20-year-old letter.',
        retentionTip: 'Reveal the sender only at second 45.',
        rationale: 'Strong emotional payoff.',
        status: 'pending',
      },
    ]);
    assert.equal(plans.length, 1);
    const updatedPlan = updateContentPlan(plans[0].id, { status: 'approved' });
    assert.equal(updatedPlan?.status, 'approved');

    const entry = insertCalendarEntry({
      title: 'Khandani Raaz Episode 1',
      description: 'Hindi family drama short.',
      tags: ['HM Drama'],
      hashtags: ['#HindiDrama'],
      category: 'Saas-Bahu Drama',
      language: 'Hindi',
      privacyStatus: 'private',
      scheduledFor: '2026-12-05T18:00',
      youtubeVideoId: null,
      youtubeScheduledActive: false,
      approvalStatus: 'pending_approval',
      storyId: story.id,
      notes: 'Default Private',
    });
    assert.equal(entry.privacyStatus, 'private');
    assert.equal(listCalendarEntries().length, 1);

    clearLocalStudioData();
    assert.equal(listStories().length, 0);
    assert.equal(listContentPlans().length, 0);
    assert.equal(listCalendarEntries().length, 0);
  });

  it('parses YouTube ISO-8601 durations accurately', () => {
    assert.equal(parseIsoDurationToSeconds('PT45S'), 45);
    assert.equal(parseIsoDurationToSeconds('PT2M15S'), 135);
    assert.equal(parseIsoDurationToSeconds('PT1H5M3S'), 3903);
    assert.equal(formatDurationLabel(45), '0:45');
    assert.equal(formatDurationLabel(135), '2:15');
    assert.equal(formatDurationLabel(3903), '1:05:03');
  });

  it('updates settings and serves Express API health & disconnected auth state safely', async () => {
    const updated = updateChannelSettings({
      defaultLanguage: 'Marathi',
      weeklyTargetVideos: 5,
    });
    assert.equal(updated.defaultLanguage, 'Marathi');
    assert.equal(updated.weeklyTargetVideos, 5);

    const app = express();
    app.use(express.json());
    app.use('/api', createApiRouter());

    const server = app.listen(0);
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const baseUrl = `http://127.0.0.1:${address.port}`;

    try {
      const healthRes = await fetch(`${baseUrl}/api/health`);
      assert.equal(healthRes.status, 200);
      const healthData = (await healthRes.json()) as { ok: boolean };
      assert.equal(healthData.ok, true);

      const authRes = await fetch(`${baseUrl}/api/auth/status`);
      assert.equal(authRes.status, 200);
      const authData = (await authRes.json()) as {
        connected: boolean;
        callbackUrl: string;
      };
      assert.equal(authData.connected, false);
      assert.equal(authData.callbackUrl, getYouTubeCallbackUrl());

      const overviewRes = await fetch(`${baseUrl}/api/youtube/overview`);
      assert.equal(overviewRes.status, 200);
      const overviewData = (await overviewRes.json()) as {
        connected: boolean;
        last7DaysViews: number | null;
      };
      assert.equal(overviewData.connected, false);
      assert.equal(overviewData.last7DaysViews, null);
    } finally {
      server.close();
    }
  });
});
