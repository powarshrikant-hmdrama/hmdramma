import { useEffect, useState } from 'react';
import { Copy, Image as ImageIcon, Loader2, Sparkles, Trash2 } from 'lucide-react';
import type { ThumbnailConcept } from '../types';
import { api, formatDateShort } from '../lib/api';

interface ThumbnailStudioPageProps {
  defaultLanguage: string;
  initialContext?: { title: string; category: string; language: string } | null;
  onNotify: (msg: string, isError?: boolean) => void;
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

export function ThumbnailStudioPage({
  defaultLanguage,
  initialContext,
  onNotify,
}: ThumbnailStudioPageProps) {
  const [title, setTitle] = useState(initialContext?.title ?? '');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [category, setCategory] = useState(initialContext?.category ?? CATEGORIES[0]);
  const [language, setLanguage] = useState(initialContext?.language ?? defaultLanguage ?? 'Hindi');
  const [mood, setMood] = useState('Shocked & Emotional');
  const [filterRatio, setFilterRatio] = useState<'ALL' | '16:9' | '9:16'>('ALL');

  const [generating, setGenerating] = useState(false);
  const [concepts, setConcepts] = useState<ThumbnailConcept[]>([]);
  const [activeConcept, setActiveConcept] = useState<ThumbnailConcept | null>(null);

  useEffect(() => {
    if (initialContext) {
      setTitle(initialContext.title);
      setCategory(initialContext.category);
      setLanguage(initialContext.language);
    }
  }, [initialContext]);

  useEffect(() => {
    api
      .getThumbnails()
      .then((res) => {
        setConcepts(res.concepts);
        if (res.concepts.length > 0) {
          setActiveConcept((prev) => prev ?? res.concepts[0]);
        }
      })
      .catch((err) => onNotify(err.message, true));
  }, [onNotify]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      onNotify('Enter a video title or drama concept first.', true);
      return;
    }
    setGenerating(true);
    try {
      const { concept } = await api.generateThumbnailConcept({
        title,
        aspectRatio,
        category,
        language,
        mood,
      });
      setConcepts((prev) => [concept, ...prev]);
      setActiveConcept(concept);
      onNotify(`Saved ${concept.aspectRatio} thumbnail concept.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Thumbnail planning failed.', true);
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.deleteThumbnail(id);
      const next = concepts.filter((c) => c.id !== id);
      setConcepts(next);
      if (activeConcept?.id === id) {
        setActiveConcept(next[0] ?? null);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed.', true);
    }
  };

  const copyPrompt = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Copied AI thumbnail prompt to clipboard.');
    } catch {
      onNotify('Clipboard unavailable.', true);
    }
  };

  const filteredConcepts = concepts.filter(
    (c) => filterRatio === 'ALL' || c.aspectRatio === filterRatio
  );

  const previewImageSrc =
    activeConcept?.previewPreset === 'thriller'
      ? '/src/assets/images/drama_thumbnail_thriller_1796035578859.jpg'
      : '/src/assets/images/drama_thumbnail_family_1796035577450.jpg';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white tracking-tight">Thumbnail Studio</h1>
        <p className="text-sm text-slate-400 mt-1">
          Plan 16:9 YouTube thumbnails and 9:16 Shorts cover frames with expression direction,
          color contrast, readable text overlays, and ready-to-copy AI image prompts.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 space-y-6">
          <form
            onSubmit={handleGenerate}
            className="bg-[#11131C] border border-white/[0.08] rounded-xl p-5 space-y-4"
          >
            <h2 className="text-sm font-semibold text-white">Thumbnail Concept Planner</h2>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Aspect Ratio</label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#171925] rounded-lg border border-white/[0.06]">
                {(['16:9', '9:16'] as const).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setAspectRatio(ratio)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                      aspectRatio === ratio
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {ratio === '16:9' ? '16:9 Standard' : '9:16 Shorts'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">
                Episode Title or Key Moment
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="E.g., Bahu Reveals Secret Will at Dinner"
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
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Facial Mood / Tone</label>
              <input
                type="text"
                value={mood}
                onChange={(e) => setMood(e.target.value)}
                className="w-full bg-[#171925] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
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
                  Designing Concept...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Generate Thumbnail Concept
                </>
              )}
            </button>
          </form>

          {/* Saved Concepts */}
          <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-white">
                Saved Concepts ({filteredConcepts.length})
              </h2>
              <div className="flex items-center gap-1 p-0.5 bg-[#171925] rounded-md text-[11px]">
                {(['ALL', '16:9', '9:16'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setFilterRatio(r)}
                    className={`px-2 py-0.5 rounded ${
                      filterRatio === r ? 'bg-indigo-600 text-white' : 'text-slate-400'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {filteredConcepts.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No saved concepts yet.</p>
            ) : (
              <div className="divide-y divide-white/[0.06] max-h-72 overflow-y-auto">
                {filteredConcepts.map((c) => (
                  <div key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveConcept(c)}
                      className="text-left min-w-0 flex-1"
                    >
                      <p
                        className={`text-xs font-medium truncate ${
                          activeConcept?.id === c.id ? 'text-white' : 'text-slate-300'
                        }`}
                      >
                        {c.title}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                        {c.aspectRatio} · {c.language} · {formatDateShort(c.createdAt)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(c.id)}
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
          {!activeConcept ? (
            <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-10 space-y-6">
              <div className="text-center">
                <ImageIcon className="w-8 h-8 text-indigo-400 mx-auto mb-3" />
                <h3 className="text-base font-semibold text-white">
                  Visual Framing Templates (16:9 & 9:16)
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                  Generate a concept on the left to preview overlay typography, color palettes,
                  and copy-ready AI image prompts.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="space-y-2">
                  <img
                    src="/src/assets/images/drama_thumbnail_family_1796035577450.jpg"
                    alt="16:9 Family Drama Framing Reference"
                    referrerPolicy="no-referrer"
                    className="w-full aspect-video object-cover rounded-lg border border-white/10"
                  />
                  <p className="text-xs text-slate-400 text-center">16:9 Landscape Drama Frame</p>
                </div>
                <div className="space-y-2 max-w-[200px] mx-auto w-full">
                  <img
                    src="/src/assets/images/drama_thumbnail_thriller_1796035578859.jpg"
                    alt="9:16 Thriller Shorts Framing Reference"
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[9/16] object-cover rounded-lg border border-white/10"
                  />
                  <p className="text-xs text-slate-400 text-center">9:16 Shorts Frame</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-[#11131C] border border-white/[0.08] rounded-xl p-6 space-y-6">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/[0.06]">
                <div>
                  <div className="text-xs text-slate-400 font-mono">
                    {activeConcept.aspectRatio} · {activeConcept.category} · {activeConcept.language}
                  </div>
                  <h2 className="text-lg font-semibold text-white mt-1">{activeConcept.title}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => copyPrompt(activeConcept.aiPrompt)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy AI Prompt
                </button>
              </div>

              {/* Composition Mockup Preview */}
              <div className="flex justify-center bg-[#090A0F] border border-white/[0.06] rounded-xl p-6">
                <div
                  className={`relative overflow-hidden rounded-lg border border-white/15 ${
                    activeConcept.aspectRatio === '9:16'
                      ? 'w-56 aspect-[9/16]'
                      : 'w-full max-w-xl aspect-video'
                  }`}
                >
                  <img
                    src={previewImageSrc}
                    alt={activeConcept.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4">
                    <div
                      className="text-lg sm:text-2xl font-bold tracking-tight leading-tight drop-shadow"
                      style={{ color: activeConcept.colors[1] || '#FBBF24' }}
                    >
                      {activeConcept.overlayText}
                    </div>
                    <div className="text-[11px] text-slate-300 mt-1">
                      HM Drama · {activeConcept.aspectRatio} Safe-Zone Preview
                    </div>
                  </div>
                </div>
              </div>

              {/* Direction Breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#171925] border border-white/[0.06] rounded-lg p-4">
                  <div className="text-xs font-medium text-indigo-300">Facial Expression & Pose</div>
                  <p className="text-xs text-slate-200 mt-1.5">{activeConcept.expression}</p>
                </div>
                <div className="bg-[#171925] border border-white/[0.06] rounded-lg p-4">
                  <div className="text-xs font-medium text-violet-300">Composition & Framing</div>
                  <p className="text-xs text-slate-200 mt-1.5">{activeConcept.composition}</p>
                </div>
                <div className="bg-[#171925] border border-white/[0.06] rounded-lg p-4">
                  <div className="text-xs font-medium text-blue-300">Background & Lighting</div>
                  <p className="text-xs text-slate-200 mt-1.5">{activeConcept.background}</p>
                </div>
                <div className="bg-[#171925] border border-white/[0.06] rounded-lg p-4">
                  <div className="text-xs font-medium text-slate-300">Color Contrast Swatches</div>
                  <div className="flex items-center gap-3 mt-2">
                    {activeConcept.colors.map((hex, i) => (
                      <div key={i} className="flex items-center gap-1.5">
                        <span
                          className="w-5 h-5 rounded border border-white/20"
                          style={{ backgroundColor: hex }}
                        />
                        <span className="text-xs font-mono text-slate-300">{hex}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-white">
                    Ready-to-Copy AI Image Generation Prompt
                  </span>
                  <button
                    type="button"
                    onClick={() => copyPrompt(activeConcept.aiPrompt)}
                    className="text-xs text-indigo-400 hover:text-indigo-300"
                  >
                    Copy
                  </button>
                </div>
                <p className="text-xs text-slate-200 bg-[#171925] border border-white/[0.06] rounded-lg p-4 leading-relaxed">
                  {activeConcept.aiPrompt}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
