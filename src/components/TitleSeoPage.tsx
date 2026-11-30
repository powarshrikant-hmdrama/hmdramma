import { useEffect, useState } from 'react';
import { Copy, Info, Loader2, SearchCheck, Send, Trash2 } from 'lucide-react';
import type { SeoPack } from '../types';
import { api, formatDateShort } from '../lib/api';

interface TitleSeoPageProps {
  defaultLanguage: string;
  initialContext?: { topic: string; category: string; language: string } | null;
  onNotify: (msg: string, isError?: boolean) => void;
  onApplyToUpload: (title: string, description: string, tags: string[]) => void;
}

const CATEGORIES = [
  'Saas-Bahu Drama',
  'Family Drama',
  'Emotional Story',
  'Revenge Story',
  'Love & Relationship',
  'Suspense & Thriller',
  'Short Cinematic Drama',
];

export function TitleSeoPage({
  defaultLanguage,
  initialContext,
  onNotify,
  onApplyToUpload,
}: TitleSeoPageProps) {
  const [topic, setTopic] = useState(initialContext?.topic ?? '');
  const [category, setCategory] = useState(initialContext?.category ?? CATEGORIES[0]);
  const [language, setLanguage] = useState(initialContext?.language ?? defaultLanguage ?? 'Hindi');
  const [format, setFormat] = useState<'Shorts' | 'Long-form'>('Shorts');

  const [loading, setLoading] = useState(false);
  const [packs, setPacks] = useState<SeoPack[]>([]);
  const [activePack, setActivePack] = useState<SeoPack | null>(null);
  const [selectedTitle, setSelectedTitle] = useState<string>('');

  useEffect(() => {
    if (initialContext) {
      setTopic(initialContext.topic);
      setCategory(initialContext.category);
      setLanguage(initialContext.language);
    }
  }, [initialContext]);

  useEffect(() => {
    api
      .getSeoPacks()
      .then((res) => {
        setPacks(res.seoPacks);
        if (res.seoPacks.length > 0) {
          setActivePack((prev) => prev ?? res.seoPacks[0]);
          setSelectedTitle((prev) => prev || res.seoPacks[0].titles[0]?.title || '');
        }
      })
      .catch((err) => onNotify(err.message, true));
  }, [onNotify]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      onNotify('Enter a drama topic or story premise first.', true);
      return;
    }
    setLoading(true);
    try {
      const { seoPack } = await api.generateSeoPack({ topic, category, language, format });
      setPacks((prev) => [seoPack, ...prev]);
      setActivePack(seoPack);
      setSelectedTitle(seoPack.titles[0]?.title ?? '');
      onNotify('Generated 10 title options and SEO metadata pack.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'SEO generation failed.', true);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.deleteSeoPack(id);
      const next = packs.filter((p) => p.id !== id);
      setPacks(next);
      if (activePack?.id === id) {
        setActivePack(next[0] ?? null);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed.', true);
    }
  };

  const copyText = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      onNotify(`Copied ${label}.`);
    } catch {
      onNotify('Clipboard unavailable.', true);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white tracking-tight">
          YouTube Title & SEO Assistant
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Generate 10 clickable title options, A/B testing variants, SEO descriptions, tags, and
          thumbnail text recommendations.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 space-y-6">
          <form
            onSubmit={handleGenerate}
            className="bg-[#11131C] border border-white/[0.08] rounded-xl p-5 space-y-4"
          >
            <h2 className="text-sm font-semibold text-white">SEO & Packaging Brief</h2>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">
                Drama Topic or Episode Summary
              </label>
              <textarea
                rows={4}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Describe the emotional conflict, twist, or key scene..."
                className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Category</label>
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
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Language</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="Hindi">Hindi</option>
                  <option value="Marathi">Marathi</option>
                  <option value="English">English</option>
                  <option value="Hindi-Marathi Mix">Hindi-Marathi Mix</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Video Format</label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#171925] rounded-lg border border-white/[0.06]">
                {(['Shorts', 'Long-form'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setFormat(fmt)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                      format === fmt ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 transition-colors disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating 10 Titles & SEO...
                </>
              ) : (
                <>
                  <SearchCheck className="w-4 h-4" />
                  Generate Title & SEO Pack
                </>
              )}
            </button>
          </form>

          <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-5">
            <h2 className="text-sm font-semibold text-white mb-3">
              Saved SEO Packs ({packs.length})
            </h2>
            {packs.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No saved SEO packs yet.</p>
            ) : (
              <div className="divide-y divide-white/[0.06] max-h-72 overflow-y-auto">
                {packs.map((p) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActivePack(p);
                        setSelectedTitle(p.titles[0]?.title ?? '');
                      }}
                      className="text-left min-w-0 flex-1"
                    >
                      <p
                        className={`text-xs font-medium truncate ${
                          activePack?.id === p.id ? 'text-white' : 'text-slate-300'
                        }`}
                      >
                        {p.topic}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {p.language} · {p.format} · {formatDateShort(p.createdAt)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id)}
                      className="p-1.5 text-slate-500 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-8">
          {!activePack ? (
            <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-12 text-center">
              <SearchCheck className="w-8 h-8 text-indigo-400 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-white">
                Generate Honest, High-Curiosity Drama Packaging
              </h3>
              <p className="text-xs text-slate-400 mt-1.5 max-w-md mx-auto">
                Enter your drama premise to receive 10 evaluated title suggestions, A/B variants,
                category keywords, and ready-to-paste YouTube descriptions.
              </p>
            </div>
          ) : (
            <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
                <div>
                  <div className="text-xs text-slate-400">
                    {activePack.category} · {activePack.language} · {activePack.format}
                  </div>
                  <h2 className="text-lg font-semibold text-white mt-1 line-clamp-1">
                    {activePack.topic}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onApplyToUpload(
                      selectedTitle || activePack.titles[0]?.title || activePack.topic,
                      `${activePack.description}\n\n${activePack.hashtags.join(' ')}`,
                      activePack.tags
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  Apply Selected to Upload
                </button>
              </div>

              <div className="flex items-start gap-2.5 text-xs text-slate-300 bg-[#171925] border border-white/[0.06] rounded-lg p-3">
                <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <span>
                  {activePack.disclaimer ||
                    'Recommendations below are AI-generated suggestions based on clarity and curiosity principles. YouTube reach depends on viewer retention and watch behavior, not guaranteed outcomes.'}
                </span>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-white mb-3">
                  10 Clickable Title Options (Select one for upload)
                </h3>
                <div className="space-y-2">
                  {activePack.titles.map((item, idx) => {
                    const isSelected = selectedTitle === item.title;
                    return (
                      <div
                        key={idx}
                        onClick={() => setSelectedTitle(item.title)}
                        className={`p-3.5 rounded-lg border cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-indigo-500/10 border-indigo-500/40'
                            : 'bg-[#171925] border-white/[0.06] hover:border-white/15'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-sm font-medium text-white">
                              {idx + 1}. {item.title}
                            </div>
                            <div className="text-xs text-slate-400 mt-1">
                              Angle: <span className="text-indigo-300">{item.angle}</span> ·{' '}
                              {item.clarityScoreNote} · Hook: {item.curiosityHook}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              copyText(item.title, 'title');
                            }}
                            className="p-1.5 text-slate-400 hover:text-white shrink-0"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#171925] border border-white/[0.06] rounded-lg p-4">
                  <h4 className="text-xs font-semibold text-white mb-2">
                    A/B Test Alternatives
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {activePack.abTitles.map((t, i) => (
                      <li key={i}>• {t}</li>
                    ))}
                  </ul>
                </div>

                <div className="bg-[#171925] border border-white/[0.06] rounded-lg p-4">
                  <h4 className="text-xs font-semibold text-white mb-2">
                    Suggested Thumbnail Overlay Text
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-200 font-medium">
                    {activePack.thumbnailText.map((t, i) => (
                      <li key={i}>• {t}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <h4 className="text-xs font-semibold text-white">SEO Description</h4>
                  <button
                    type="button"
                    onClick={() => copyText(activePack.description, 'description')}
                    className="text-xs text-indigo-400 hover:text-indigo-300"
                  >
                    Copy Description
                  </button>
                </div>
                <pre className="whitespace-pre-wrap text-xs text-slate-300 bg-[#171925] border border-white/[0.06] rounded-lg p-4 font-sans">
                  {activePack.description}
                </pre>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-white">Recommended Tags</span>
                    <button
                      type="button"
                      onClick={() => copyText(activePack.tags.join(', '), 'tags')}
                      className="text-xs text-indigo-400 hover:text-indigo-300"
                    >
                      Copy
                    </button>
                  </div>
                  <p className="text-xs text-slate-400 bg-[#171925] border border-white/[0.06] rounded-lg p-3">
                    {activePack.tags.join(', ')}
                  </p>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-white">
                      Category Keywords & Hashtags
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(activePack.hashtags.join(' '), 'hashtags')}
                      className="text-xs text-indigo-400 hover:text-indigo-300"
                    >
                      Copy
                    </button>
                  </div>
                  <p className="text-xs text-slate-400 bg-[#171925] border border-white/[0.06] rounded-lg p-3">
                    <span className="text-indigo-300 block mb-1">
                      {activePack.hashtags.join(' ')}
                    </span>
                    Keywords: {activePack.keywords.join(', ')}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
