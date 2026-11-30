import { GoogleGenAI, Type } from '@google/genai';
import type {
  ChannelOverviewResponse,
  ChannelSettings,
  ContentPlanItem,
  DramaStory,
  SeoPack,
  ThumbnailConcept,
  YouTubeCommentItem,
} from '../src/types.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseJsonResponse<T>(rawText: string | undefined, context: string): T {
  const text = (rawText ?? '').trim();
  if (!text) {
    throw new Error(`Gemini returned an empty response for ${context}.`);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`Failed to parse structured JSON output for ${context}.`);
  }
}

export interface GenerateStoryParams {
  language: string;
  category: string;
  duration: string;
  sceneCount: number;
  mood: string;
  endingType: string;
  targetAudience: string;
  premise?: string;
}

export async function generateDramaStory(
  params: GenerateStoryParams
): Promise<Omit<DramaStory, 'id' | 'createdAt' | 'status'>> {
  const ai = getGeminiClient();

  const prompt = `Create an original, emotionally compelling YouTube drama story package for the channel "HM Drama".

Parameters:
- Language: ${params.language} (Write natural, culturally authentic dialogues in ${params.language}; if Hindi or Marathi, use natural Devanagari or clear Hinglish/Marathi script readable for voiceover/actors, or include clear spoken phrasing).
- Drama Category: ${params.category}
- Target Duration: ${params.duration}
- Exact Number of Scenes: ${params.sceneCount}
- Story Mood: ${params.mood}
- Ending Type: ${params.endingType}
- Target Audience: ${params.targetAudience}
${params.premise?.trim() ? `- Custom Premise / Seed Idea: ${params.premise.trim()}` : '- Custom Premise: Invent a fresh, original family or relationship conflict.'}

Rules:
- 100% original characters, names, and plot. Do NOT copy existing TV serials, movies, or copyrighted characters.
- Follow authentic Indian/global family & drama storytelling sensibilities with high emotional stakes and a strong opening 3-second hook.
- For every scene, provide a detailed Google Flow video generation prompt (cinematic camera movement, character visual consistency, lighting, setting, facial expression—no copyrighted names).
- Provide a complete formatted script in scriptText combining scene headers, actions, and dialogues.
- Provide a detailed AI thumbnail image prompt and YouTube metadata (3 title ideas, SEO description, tags, hashtags).`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are a senior showrunner, scriptwriter, and AI video director for HM Drama, crafting original Hindi, Marathi, and English dramatic stories optimized for genuine audience retention.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          concept: { type: Type.STRING },
          hook: { type: Type.STRING },
          endingSummary: { type: Type.STRING },
          characters: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                role: { type: Type.STRING },
                age: { type: Type.STRING },
                appearance: { type: Type.STRING },
                wardrobe: { type: Type.STRING },
                personality: { type: Type.STRING },
              },
              required: ['name', 'role', 'age', 'appearance', 'wardrobe', 'personality'],
            },
          },
          scenes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sceneNumber: { type: Type.INTEGER },
                title: { type: Type.STRING },
                durationSeconds: { type: Type.INTEGER },
                location: { type: Type.STRING },
                lighting: { type: Type.STRING },
                cameraAngle: { type: Type.STRING },
                action: { type: Type.STRING },
                dialogue: { type: Type.STRING },
                googleFlowPrompt: { type: Type.STRING },
              },
              required: [
                'sceneNumber',
                'title',
                'durationSeconds',
                'location',
                'lighting',
                'cameraAngle',
                'action',
                'dialogue',
                'googleFlowPrompt',
              ],
            },
          },
          scriptText: { type: Type.STRING },
          thumbnailPrompt: { type: Type.STRING },
          youtubeMetadata: {
            type: Type.OBJECT,
            properties: {
              titles: { type: Type.ARRAY, items: { type: Type.STRING } },
              description: { type: Type.STRING },
              tags: { type: Type.ARRAY, items: { type: Type.STRING } },
              hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['titles', 'description', 'tags', 'hashtags'],
          },
        },
        required: [
          'title',
          'concept',
          'hook',
          'endingSummary',
          'characters',
          'scenes',
          'scriptText',
          'thumbnailPrompt',
          'youtubeMetadata',
        ],
      },
    },
  });

  const parsed = parseJsonResponse<{
    title: string;
    concept: string;
    hook: string;
    endingSummary: string;
    characters: DramaStory['characters'];
    scenes: DramaStory['scenes'];
    scriptText: string;
    thumbnailPrompt: string;
    youtubeMetadata: DramaStory['youtubeMetadata'];
  }>(response.text, 'drama story generation');

  return {
    title: parsed.title,
    language: params.language,
    category: params.category,
    duration: params.duration,
    sceneCount: parsed.scenes.length,
    mood: params.mood,
    endingType: params.endingType,
    targetAudience: params.targetAudience,
    concept: parsed.concept,
    hook: parsed.hook,
    endingSummary: parsed.endingSummary,
    characters: parsed.characters,
    scenes: parsed.scenes,
    scriptText: parsed.scriptText,
    thumbnailPrompt: parsed.thumbnailPrompt,
    youtubeMetadata: parsed.youtubeMetadata,
  };
}

export interface GenerateSeoParams {
  topic: string;
  category: string;
  language: string;
  format: 'Shorts' | 'Long-form';
}

export async function generateSeoPack(
  params: GenerateSeoParams
): Promise<Omit<SeoPack, 'id' | 'createdAt'>> {
  const ai = getGeminiClient();

  const prompt = `Create a YouTube Title and SEO optimization pack for the HM Drama channel.

Input:
- Story Topic / Premise: ${params.topic}
- Drama Category: ${params.category}
- Language: ${params.language}
- Format: ${params.format}

Requirements:
- Suggest exactly 10 clickable, honest, non-clickbait title options tailored to ${params.language} drama audiences, each with an angle label (e.g., Emotional Hook, Confrontation, Twist, Curiosity), a clarity & curiosity evaluation note, and the primary curiosity hook.
- Suggest 4 A/B alternative titles for testing.
- Write an SEO-friendly YouTube description (with story tease, call to subscribe, and relevant disclaimers).
- Provide 12 relevant tags and 6 hashtags.
- Suggest 4 short, readable thumbnail text overlays (2-4 words each).
- Provide 10 category-relevant search keywords.
- Include a clear disclaimer reminding the creator that these are AI recommendations to test, not guaranteed rankings or viral outcomes.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are a YouTube packaging and SEO strategist for HM Drama. Focus on clarity, curiosity, and authentic viewer alignment without clickbait or promising guaranteed viral results.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          titles: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                angle: { type: Type.STRING },
                clarityScoreNote: { type: Type.STRING },
                curiosityHook: { type: Type.STRING },
              },
              required: ['title', 'angle', 'clarityScoreNote', 'curiosityHook'],
            },
          },
          abTitles: { type: Type.ARRAY, items: { type: Type.STRING } },
          description: { type: Type.STRING },
          tags: { type: Type.ARRAY, items: { type: Type.STRING } },
          hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
          thumbnailText: { type: Type.ARRAY, items: { type: Type.STRING } },
          keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          disclaimer: { type: Type.STRING },
        },
        required: [
          'titles',
          'abTitles',
          'description',
          'tags',
          'hashtags',
          'thumbnailText',
          'keywords',
          'disclaimer',
        ],
      },
    },
  });

  const parsed = parseJsonResponse<Omit<SeoPack, 'id' | 'createdAt' | 'topic' | 'category' | 'language' | 'format'>>(
    response.text,
    'SEO pack generation'
  );

  return {
    topic: params.topic,
    category: params.category,
    language: params.language,
    format: params.format,
    ...parsed,
  };
}

export interface GenerateThumbnailParams {
  title: string;
  aspectRatio: '16:9' | '9:16';
  category: string;
  language: string;
  mood: string;
}

export async function generateThumbnailConcept(
  params: GenerateThumbnailParams
): Promise<Omit<ThumbnailConcept, 'id' | 'createdAt'>> {
  const ai = getGeminiClient();

  const prompt = `Design a high-CTR, emotionally readable YouTube thumbnail concept for HM Drama.

Parameters:
- Video Title / Concept: ${params.title}
- Aspect Ratio: ${params.aspectRatio} (${params.aspectRatio === '16:9' ? 'Standard YouTube landscape video' : 'YouTube Shorts vertical frame'})
- Drama Category: ${params.category}
- Language: ${params.language}
- Emotional Mood: ${params.mood}

Provide:
- overlayText: Short, high-contrast 2-4 word thumbnail text in ${params.language} (or bold Hinglish/English).
- expression: Specific facial expression, eye-line, and body posture guidance.
- composition: Framing, subject placement, rule-of-thirds, and text safe-zones for ${params.aspectRatio}.
- colors: Array of 3 hex color codes (e.g., ["#1E1B4B", "#F59E0B", "#FFFFFF"]) representing background, accent, and text contrast.
- background: Environment, props, depth-of-field blur, and dramatic lighting direction.
- aiPrompt: A complete, ready-to-copy image generation prompt (photorealistic cinematic still, no text rendered inside image so overlay can stay crisp).
- previewPreset: Choose "thriller" if Suspense/Thriller/Revenge, otherwise "family".`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are a creative director specializing in YouTube drama thumbnails that maximize readability on mobile screens.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overlayText: { type: Type.STRING },
          expression: { type: Type.STRING },
          composition: { type: Type.STRING },
          colors: { type: Type.ARRAY, items: { type: Type.STRING } },
          background: { type: Type.STRING },
          aiPrompt: { type: Type.STRING },
          previewPreset: { type: Type.STRING },
        },
        required: [
          'overlayText',
          'expression',
          'composition',
          'colors',
          'background',
          'aiPrompt',
          'previewPreset',
        ],
      },
    },
  });

  const parsed = parseJsonResponse<{
    overlayText: string;
    expression: string;
    composition: string;
    colors: string[];
    background: string;
    aiPrompt: string;
    previewPreset: string;
  }>(response.text, 'thumbnail concept generation');

  return {
    title: params.title,
    aspectRatio: params.aspectRatio,
    category: params.category,
    language: params.language,
    overlayText: parsed.overlayText,
    expression: parsed.expression,
    composition: parsed.composition,
    colors: parsed.colors.slice(0, 3),
    background: parsed.background,
    aiPrompt: parsed.aiPrompt,
    previewPreset: parsed.previewPreset === 'thriller' ? 'thriller' : 'family',
  };
}

export interface PerformanceInsightsResult {
  bestPerformingTopics: string[];
  titlePatternsAttractingViews: string[];
  attentionDropObservations: string[];
  nextContentRecommendations: string[];
  videosToImprove: Array<{
    videoTitle: string;
    reason: string;
    suggestedAction: string;
  }>;
  summaryNote: string;
}

export async function analyzeChannelPerformance(
  overview: ChannelOverviewResponse
): Promise<PerformanceInsightsResult> {
  const ai = getGeminiClient();

  const compactVideos = overview.allVideos.slice(0, 25).map((v) => ({
    title: v.title,
    publishedAt: v.publishedAt,
    isShort: v.isShort,
    durationSeconds: v.durationSeconds,
    views: v.viewCount,
    likes: v.likeCount,
    comments: v.commentCount,
  }));

  const prompt = `Analyze the following real YouTube channel data for "${overview.channel?.title ?? 'HM Drama'}" and provide grounded, practical growth interpretations.

Channel Totals:
- Subscribers: ${overview.channel?.subscriberCount ?? 0}
- Total Views: ${overview.channel?.viewCount ?? 0}
- Total Videos: ${overview.channel?.videoCount ?? 0}
- Last 7 Days Views: ${overview.last7DaysViews ?? 'Unavailable'}
- Last 28 Days Views: ${overview.last28DaysViews ?? 'Unavailable'}
- Last 28 Days Watch Time (mins): ${overview.last28DaysWatchTimeMinutes ?? 'Unavailable'}
- Average View Duration (sec): ${overview.averageViewDurationSeconds ?? 'Unavailable'}
- Average View Percentage: ${overview.averageViewPercentage ?? 'Unavailable'}

Videos Snapshot (${compactVideos.length} videos):
${JSON.stringify(compactVideos, null, 2)}

Rules:
- Base every observation strictly on the provided metrics. If the channel has very few videos or missing analytics metrics, state that clearly instead of fabricating trends.
- Distinguish clearly that these are AI interpretations of the real channel metrics.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are a YouTube growth strategist. Provide honest, evidence-backed observations from the supplied YouTube API data without inventing numbers.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          bestPerformingTopics: { type: Type.ARRAY, items: { type: Type.STRING } },
          titlePatternsAttractingViews: { type: Type.ARRAY, items: { type: Type.STRING } },
          attentionDropObservations: { type: Type.ARRAY, items: { type: Type.STRING } },
          nextContentRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
          videosToImprove: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                videoTitle: { type: Type.STRING },
                reason: { type: Type.STRING },
                suggestedAction: { type: Type.STRING },
              },
              required: ['videoTitle', 'reason', 'suggestedAction'],
            },
          },
          summaryNote: { type: Type.STRING },
        },
        required: [
          'bestPerformingTopics',
          'titlePatternsAttractingViews',
          'attentionDropObservations',
          'nextContentRecommendations',
          'videosToImprove',
          'summaryNote',
        ],
      },
    },
  });

  return parseJsonResponse<PerformanceInsightsResult>(response.text, 'performance analysis');
}

export async function generateWeeklyStrategy(params: {
  settings: ChannelSettings;
  overview: ChannelOverviewResponse | null;
  weekLabel: string;
}): Promise<Array<Omit<ContentPlanItem, 'id' | 'createdAt' | 'status'>>> {
  const ai = getGeminiClient();

  const count = Math.min(Math.max(params.settings.weeklyTargetVideos || 4, 3), 7);
  const videoContext = params.overview?.connected
    ? `Connected Channel "${params.overview.channel?.title}" (${params.overview.channel?.subscriberCount} subscribers). Top videos: ${params.overview.topVideos
        .slice(0, 5)
        .map((v) => `${v.title} (${v.viewCount} views)`)
        .join('; ')}`
    : 'YouTube account is not currently connected; base plan on channel preferences and drama niche best practices.';

  const prompt = `Build a realistic weekly content plan (${count} videos) for HM Drama (${params.weekLabel}).

Channel Preferences:
- Default Language: ${params.settings.defaultLanguage}
- Preferred Categories: ${params.settings.preferredCategories.join(', ')}
- Weekly Target Cadence: ${count} uploads/week
- Channel Data Context: ${videoContext}

Generate ${count} content plan items mixing Hindi, Marathi, and English (prioritizing ${params.settings.defaultLanguage}) across Shorts and Long-form dramas. Each item needs a specific original drama topic, hook suggestion (first 3 seconds), retention tip, recommended day, and strategic rationale.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are a YouTube programming director planning a sustainable weekly upload slate for HM Drama.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                topic: { type: Type.STRING },
                category: { type: Type.STRING },
                language: { type: Type.STRING },
                format: { type: Type.STRING },
                recommendedDay: { type: Type.STRING },
                hookSuggestion: { type: Type.STRING },
                retentionTip: { type: Type.STRING },
                rationale: { type: Type.STRING },
              },
              required: [
                'topic',
                'category',
                'language',
                'format',
                'recommendedDay',
                'hookSuggestion',
                'retentionTip',
                'rationale',
              ],
            },
          },
        },
        required: ['items'],
      },
    },
  });

  const parsed = parseJsonResponse<{
    items: Array<{
      topic: string;
      category: string;
      language: string;
      format: string;
      recommendedDay: string;
      hookSuggestion: string;
      retentionTip: string;
      rationale: string;
    }>;
  }>(response.text, 'weekly strategy generation');

  return parsed.items.map((item) => ({
    weekLabel: params.weekLabel,
    topic: item.topic,
    category: item.category,
    language: item.language,
    format: item.format === 'Long-form' ? 'Long-form' : 'Shorts',
    recommendedDay: item.recommendedDay,
    hookSuggestion: item.hookSuggestion,
    retentionTip: item.retentionTip,
    rationale: item.rationale,
  }));
}

export interface CommentAnalysisResult {
  questions: string[];
  feedbackThemes: string[];
  audienceInterests: string[];
  nextEpisodeIdeasFromComments: string[];
}

export async function analyzeVideoComments(
  videoTitle: string,
  comments: YouTubeCommentItem[]
): Promise<CommentAnalysisResult> {
  const ai = getGeminiClient();

  const prompt = `Analyze these real YouTube viewer comments on the video "${videoTitle}".

Comments:
${comments.slice(0, 40).map((c, idx) => `${idx + 1}. [${c.authorDisplayName}]: ${c.textOriginal}`).join('\n')}

Extract viewer questions, constructive feedback themes, recurring audience interests, and story/episode follow-up ideas requested by viewers.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You analyze YouTube audience comments accurately without inventing comments that were not provided.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          questions: { type: Type.ARRAY, items: { type: Type.STRING } },
          feedbackThemes: { type: Type.ARRAY, items: { type: Type.STRING } },
          audienceInterests: { type: Type.ARRAY, items: { type: Type.STRING } },
          nextEpisodeIdeasFromComments: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'questions',
          'feedbackThemes',
          'audienceInterests',
          'nextEpisodeIdeasFromComments',
        ],
      },
    },
  });

  return parseJsonResponse<CommentAnalysisResult>(response.text, 'comment analysis');
}

export async function generateCommentReply(params: {
  videoTitle: string;
  authorName: string;
  commentText: string;
  replyLanguage: 'Hindi' | 'Marathi' | 'English';
}): Promise<string> {
  const ai = getGeminiClient();

  const prompt = `Write one warm, genuine, personalized creator reply in ${params.replyLanguage} from the "HM Drama" channel to this viewer comment.

Video Title: ${params.videoTitle}
Viewer Name: ${params.authorName}
Viewer Comment: "${params.commentText}"

Rules:
- Keep it concise (1-2 sentences), natural, and respectful.
- Never sound robotic, spammy, or ask for sub-for-sub.
- Return only the reply text.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are the community manager for HM Drama writing warm, authentic replies in Hindi, Marathi, or English.',
    },
  });

  const text = (response.text ?? '').trim();
  if (!text) {
    throw new Error('Gemini returned an empty comment reply.');
  }
  return text;
}

export async function generateWeeklyGrowthReport(params: {
  overview: ChannelOverviewResponse | null;
  storiesCount: number;
  plansCount: number;
  calendarCount: number;
}): Promise<{
  headline: string;
  highlights: string[];
  risksAndGaps: string[];
  nextWeekActions: string[];
}> {
  const ai = getGeminiClient();

  const channelSummary = params.overview?.connected
    ? `Connected channel "${params.overview.channel?.title}": ${params.overview.channel?.subscriberCount} subscribers, ${params.overview.channel?.viewCount} total views, ${params.overview.last7DaysViews ?? 'N/A'} views last 7 days, ${params.overview.last28DaysViews ?? 'N/A'} views last 28 days.`
    : 'YouTube channel not connected yet; summarizing studio production pipeline progress.';

  const prompt = `Generate a weekly executive growth report for HM Drama.

Real Studio & Channel State:
- ${channelSummary}
- Saved AI Drama Stories: ${params.storiesCount}
- Content Strategy Items: ${params.plansCount}
- Publishing Calendar Items: ${params.calendarCount}

Be concrete, honest about whether YouTube metrics are connected, and propose 3-5 realistic actions for next week.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction: 'You write concise, honest weekly YouTube growth reports.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
          risksAndGaps: { type: Type.ARRAY, items: { type: Type.STRING } },
          nextWeekActions: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['headline', 'highlights', 'risksAndGaps', 'nextWeekActions'],
      },
    },
  });

  return parseJsonResponse(response.text, 'weekly growth report');
}
