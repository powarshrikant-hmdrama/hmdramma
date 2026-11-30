import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clapperboard,
  Copy,
  FileText,
  Image as ImageIcon,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import type { DramaStory } from '../types';
import { api, formatDateShort } from '../lib/api';

interface StoryStudioPageProps {
  defaultLanguage: string;
  initialPremise?: string;
  onNotify: (msg: string, isError?: boolean) => void;
  onSendToSeo: (topic: string, category: string, language: string) => void;
  onSendToThumbnail: (title: string, category: string, language: string) => void;
  onSendToCalendar: (story: DramaStory) => void;
}

const LANGUAGES = ['Hindi', 'Marathi', 'English', 'Hindi-Marathi Mix'];
const CATEGORIES = [
  'Saas-Bahu Drama',
  'Family Drama',
  'Emotional Story',
  'Revenge Story',
  'Love & Relationship',
  'Suspense & Thriller',
  'Short Cinematic Drama',
  'AI-Generated Drama',
];
const DURATIONS = [
  '30 seconds',
  '50 seconds',
  '60 seconds',
  '90 seconds',
  'Long-form (8-12 min)',
];
const MOODS = [
  'Heartbreaking & Emotional',
  'Tense & Shocking',
  'Empowering & Triumphant',
  'Warm & Heartfelt',
  'Twisted Mystery',
];
const ENDINGS = [
  'Karma / Justice',
  'Emotional Reconciliation',
  'Cliffhanger',
  'Unexpected Twist',
  'Bittersweet Resolution',
];
const AUDIENCES = [
  'Family & Homemakers',
  'Youth & Young Adults',
  'General Drama Lovers',
  'NRI & Global Indian Audience',
];

export function StoryStudioPage({
  defaultLanguage,
  initialPremise,
  onNotify,
  onSendToSeo,
  onSendToThumbnail,
  onSendToCalendar,
}: StoryStudioPageProps) {
  const [language, setLanguage] = useState(defaultLanguage || 'Hindi');
  const [category, setCategory] = useState('Saas-Bahu Drama');
  const [duration, setDuration] = useState('60 seconds');
  const [sceneCount, setSceneCount] = useState(4);
  const [mood, setMood] = useState(MOODS[1]);
  const [endingType, setEndingType] = useState(ENDINGS[0]);
  const [targetAudience, setTargetAudience] = useState(AUDIENCES[0]);
  const [premise, setPremise] = useState(initialPremise ?? '');

  const [generating, setGenerating] = useState(false);
  const [stories, setStories] = useState<DramaStory[]>([]);
  const [activeStory, setActiveStory] = useState<DramaStory | null>(null);
  const [activeTab, setActiveTab] = useState<'scenes' | 'script' | 'characters' | 'metadata'>(
    'scenes'
  );

  useEffect(() => {
    if (initialPremise) {
      setPremise(initialPremise);
    }
  }, [initialPremise]);

  useEffect(() => {
    api
      .getStories()
      .then((res) => {
        setStories(res.stories);
        if (res.stories.length > 0) {
          setActiveStory((prev) => prev ?? res.stories[0]);
        }
      })
      .catch((err) => onNotify(err.message, true));
  }, [onNotify]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const { story } = await api.generateStory({
        language,
        category,
        duration,
        sceneCount,
        mood,
        endingType,
        targetAudience,
        premise: premise.trim() || undefined,
      });
      setStories((prev) => [story, ...prev]);
      setActiveStory(story);
      setActiveTab('scenes');
      onNotify(`Generated original drama "${story.title}".`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Story generation failed.', true);
    } finally {
      setGenerating(false);
    }
  };

  const handleStatusChange = async (story: DramaStory, status: DramaStory['status']) => {
    try {
      const { story: updated } = await api.updateStoryStatus(story.id, status);
      setStories((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      if (activeStory?.id === updated.id) {
        setActiveStory(updated);
      }
      onNotify(`Story marked as ${status}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update status.', true);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.deleteStory(id);
      const remaining = stories.filter((s) => s.id !== id);
      setStories(remaining);
      if (activeStory?.id === id) {
        setActiveStory(remaining[0] ?? null);
      }
      onNotify('Story deleted from library.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete story.', true);
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`Copied ${label} to clipboard.`);
    } catch {
      onNotify('Could not access clipboard.', true);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white tracking-tight">
          AI Drama Story Studio
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Generate original Hindi, Marathi, and English drama scripts, consistent character sheets,
          Google Flow scene prompts, and YouTube metadata.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Controls & Saved Library */}
        <div className="lg:col-span-4 space-y-6">
          <form
            onSubmit={handleGenerate}
            className="bg-[#11131C] border border-white/[0.08] rounded-xl p-5 space-y-4"
          >
            <h2 className="text-sm font-semibold text-white">Story Generator Controls</h2>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Language</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Drama Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Video Duration</label>
                <select
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  {DURATIONS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  Number of Scenes ({sceneCount})
                </label>
                <input
                  type="range"
                  min={3}
                  max={12}
                  value={sceneCount}
                  onChange={(e) => setSceneCount(Number(e.target.value))}
                  className="w-full accent-indigo-500 mt-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Story Mood</label>
                <select
                  value={mood}
                  onChange={(e) => setMood(e.target.value)}
                  className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  {MOODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Ending Type</label>
                <select
                  value={endingType}
                  onChange={(e) => setEndingType(e.target.value)}
                  className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  {ENDINGS.map((end) => (
                    <option key={end} value={end}>
                      {end}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Target Audience</label>
              <select
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                {AUDIENCES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">
                Custom Story Premise (Optional)
              </label>
              <textarea
                rows={3}
                value={premise}
                onChange={(e) => setPremise(e.target.value)}
                placeholder="E.g., A newlywed bahu discovers her mother-in-law is secretly paying off her father's hospital bills..."
                className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={generating}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 transition-colors disabled:opacity-60"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Writing Original Script & Prompts...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Generate Original Drama Package
                </>
              )}
            </button>
          </form>

          {/* Saved Stories List */}
          <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-5">
            <h2 className="text-sm font-semibold text-white mb-3">
              Saved Stories ({stories.length})
            </h2>
            {stories.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                No saved drama stories yet. Generate your first original script above.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06] max-h-80 overflow-y-auto">
                {stories.map((s) => (
                  <div
                    key={s.id}
                    className={`py-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      activeStory?.id === s.id ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveStory(s)}
                      className="text-left min-w-0 flex-1"
                    >
                      <p className="text-xs font-medium truncate">
                        {activeStory?.id === s.id ? `▸ ${s.title}` : s.title}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {s.language} · {s.duration} · {s.status}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(s.id)}
                      aria-label={`Delete ${s.title}`}
                      className="p-1.5 text-slate-500 hover:text-red-400 transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Active Story Inspector */}
        <div className="lg:col-span-8">
          {!activeStory ? (
            <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-12 text-center">
              <Clapperboard className="w-8 h-8 text-indigo-400 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-white">
                Ready to Craft Your Next HM Drama Episode
              </h3>
              <p className="text-xs text-slate-400 mt-1.5 max-w-md mx-auto">
                Select language, category, duration, and mood on the left to generate a complete
                production script, character sheet, and Google Flow video prompts.
              </p>
            </div>
          ) : (
            <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-6 space-y-6">
              {/* Story Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-white/[0.06]">
                <div>
                  <div className="text-xs text-slate-400">
                    {activeStory.language} · {activeStory.category} · {activeStory.duration} ·{' '}
                    <span className="font-mono">{formatDateShort(activeStory.createdAt)}</span>
                  </div>
                  <h2 className="text-xl font-semibold text-white mt-1">{activeStory.title}</h2>
                  <p className="text-sm text-slate-300 mt-2">{activeStory.concept}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      handleStatusChange(
                        activeStory,
                        activeStory.status === 'approved' ? 'draft' : 'approved'
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      activeStory.status === 'approved'
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                        : 'bg-[#171925] border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {activeStory.status === 'approved' ? 'Approved' : 'Approve Story'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendToCalendar(activeStory)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Stage in Planner
                  </button>
                </div>
              </div>

              {/* Hook & Ending */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#171925] border border-white/[0.06] rounded-lg p-4">
                  <div className="text-xs font-medium text-indigo-300">Opening 3-Second Hook</div>
                  <p className="text-sm text-slate-200 mt-1.5">{activeStory.hook}</p>
                </div>
                <div className="bg-[#171925] border border-white/[0.06] rounded-lg p-4">
                  <div className="text-xs font-medium text-violet-300">
                    Ending ({activeStory.endingType})
                  </div>
                  <p className="text-sm text-slate-200 mt-1.5">{activeStory.endingSummary}</p>
                </div>
              </div>

              {/* Tabs & Quick Exports */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-3">
                <div className="flex items-center gap-1 p-1 bg-[#171925] rounded-lg">
                  {(
                    [
                      { id: 'scenes', label: 'Scenes & Flow Prompts', icon: Video },
                      { id: 'script', label: 'Full Script', icon: FileText },
                      { id: 'characters', label: 'Characters', icon: Users },
                      { id: 'metadata', label: 'YouTube SEO', icon: ImageIcon },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        activeTab === t.id
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <t.icon className="w-3.5 h-3.5" />
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onSendToSeo(
                        `${activeStory.title}: ${activeStory.concept}`,
                        activeStory.category,
                        activeStory.language
                      )
                    }
                    className="px-3 py-1.5 text-xs text-slate-300 bg-[#171925] border border-white/10 rounded-lg hover:text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    Open in SEO Tool
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSendToThumbnail(
                        activeStory.title,
                        activeStory.category,
                        activeStory.language
                      )
                    }
                    className="px-3 py-1.5 text-xs text-slate-300 bg-[#171925] border border-white/10 rounded-lg hover:text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    Plan Thumbnail
                  </button>
                </div>
              </div>

              {/* Tab Content */}
              {activeTab === 'scenes' && (
                <div className="space-y-4">
                  {activeStory.scenes.map((scene) => (
                    <div
                      key={scene.sceneNumber}
                      className="bg-[#171925] border border-white/[0.06] rounded-lg p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm font-semibold text-white">
                          Scene {scene.sceneNumber}: {scene.title}
                        </div>
                        <div className="text-xs font-mono tabular-nums text-slate-400">
                          {scene.durationSeconds}s · {scene.location}
                        </div>
                      </div>
                      <div className="text-xs text-slate-400">
                        Camera: <span className="text-slate-300">{scene.cameraAngle}</span> · Lighting:{' '}
                        <span className="text-slate-300">{scene.lighting}</span>
                      </div>
                      <p className="text-xs text-slate-300">
                        <span className="text-slate-400 font-medium">Action: </span>
                        {scene.action}
                      </p>
                      <p className="text-sm text-white bg-[#11131C] border border-white/[0.06] rounded p-3">
                        {scene.dialogue}
                      </p>
                      <div className="pt-1 flex items-start justify-between gap-3">
                        <div className="text-xs text-indigo-300/90">
                          <span className="font-medium text-indigo-300">Google Flow Prompt: </span>
                          {scene.googleFlowPrompt}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            copyText(scene.googleFlowPrompt, `Scene ${scene.sceneNumber} Flow prompt`)
                          }
                          className="p-1.5 text-slate-400 hover:text-white shrink-0"
                          title="Copy Google Flow prompt"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'script' && (
                <div className="space-y-3">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => copyText(activeStory.scriptText, 'full script')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-300 bg-[#171925] border border-white/10 rounded-lg hover:text-white"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy Full Script
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap text-sm text-slate-200 bg-[#171925] border border-white/[0.06] rounded-lg p-5 font-sans leading-relaxed">
                    {activeStory.scriptText}
                  </pre>
                </div>
              )}

              {activeTab === 'characters' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeStory.characters.map((c, idx) => (
                    <div
                      key={idx}
                      className="bg-[#171925] border border-white/[0.06] rounded-lg p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-white">{c.name}</h3>
                        <span className="text-xs text-slate-400">
                          {c.role} · Age {c.age}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">
                        <span className="text-slate-400">Appearance:</span> {c.appearance}
                      </p>
                      <p className="text-xs text-slate-300">
                        <span className="text-slate-400">Wardrobe:</span> {c.wardrobe}
                      </p>
                      <p className="text-xs text-slate-300">
                        <span className="text-slate-400">Personality:</span> {c.personality}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'metadata' && (
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-medium text-slate-400">Title Ideas</span>
                    </div>
                    <ul className="space-y-1.5 text-sm text-slate-200">
                      {activeStory.youtubeMetadata.titles.map((t, i) => (
                        <li
                          key={i}
                          className="flex items-center justify-between bg-[#171925] border border-white/[0.06] rounded px-3 py-2"
                        >
                          <span>{t}</span>
                          <button
                            type="button"
                            onClick={() => copyText(t, 'title')}
                            className="text-slate-400 hover:text-white"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-medium text-slate-400">YouTube Description</span>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(activeStory.youtubeMetadata.description, 'description')
                        }
                        className="text-xs text-indigo-400 hover:text-indigo-300"
                      >
                        Copy
                      </button>
                    </div>
                    <p className="text-xs text-slate-300 whitespace-pre-wrap bg-[#171925] border border-white/[0.06] rounded p-3">
                      {activeStory.youtubeMetadata.description}
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-medium text-slate-400">Thumbnail Prompt</span>
                      <button
                        type="button"
                        onClick={() => copyText(activeStory.thumbnailPrompt, 'thumbnail prompt')}
                        className="text-xs text-indigo-400 hover:text-indigo-300"
                      >
                        Copy
                      </button>
                    </div>
                    <p className="text-xs text-slate-300 bg-[#171925] border border-white/[0.06] rounded p-3">
                      {activeStory.thumbnailPrompt}
                    </p>
                  </div>

                  <div className="text-xs text-slate-400">
                    <span className="font-medium text-slate-300">Tags: </span>
                    {activeStory.youtubeMetadata.tags.join(', ')}
                  </div>
                  <div className="text-xs text-indigo-300">
                    {activeStory.youtubeMetadata.hashtags.join(' ')}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
