import { useState, useEffect, FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import DOMPurify from 'dompurify';

import {
  Search,
  RefreshCw,
  Calendar,
  User,
  Sparkles,
  TrendingUp,
  Newspaper,
  ArrowRight,
  Clock,
  Grid,
  List,
  AlertCircle,
  ExternalLink,
  X,
  CheckCircle,
  Tag,
  ThumbsUp,
  ChevronRight,
  Bell,
  Check,
} from 'lucide-react';

/* ================= TYPES ================= */

interface NewsItem {
  id: string;
  title: string;
  link: string;
  pubDate: string;
  creator: string;
  categories: string[];
  description: string;
  contentFull: string;
  imageUrl: string;
}

interface AnalysisResult {
  translatedTitle: string;
  translatedContent: string;
  summary: string[];
  takeaways: string[];
  tags: string[];
  sentiment: string;
}

type LanguageMode = 'SQ' | 'EN';

/* ================= APP ================= */

export default function App() {
  const [feed, setFeed] = useState<{
    title: string;
    description: string;
    link: string;
    items: NewsItem[];
  } | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] =
    useState<string>('All');

  const [sortBy, setSortBy] = useState<'newest' | 'oldest'>(
    'newest'
  );

  const [viewMode, setViewMode] = useState<'grid' | 'list'>(
    'grid'
  );

  const [selectedItem, setSelectedItem] =
    useState<NewsItem | null>(null);

  const [languageMode, setLanguageMode] =
    useState<LanguageMode>('SQ');

  const [aiAnalyzing, setAiAnalyzing] =
    useState<boolean>(false);

  const [aiAnalysis, setAiAnalysis] = useState<
    Record<string, AnalysisResult>
  >({});

  const [aiError, setAiError] = useState<string | null>(null);

  const [newsletterEmail, setNewsletterEmail] =
    useState<string>('');

  const [newsletterSubscribed, setNewsletterSubscribed] =
    useState<boolean>(false);

  /* ================= FETCH NEWS ================= */

  const fetchFeed = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/news');

      if (!response.ok) {
        throw new Error(
          `Failed to fetch feed (${response.status})`
        );
      }

      const data = await response.json();

      setFeed(data);
    } catch (err: unknown) {
      console.error(err);

      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Unknown error');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeed();
  }, []);

  /* ================= AI ANALYSIS ================= */

  const analyzeArticle = async (item: NewsItem) => {
    if (aiAnalysis[item.id]) return;

    setAiAnalyzing(true);
    setAiError(null);

    try {
      const response = await fetch('/api/news/analyze', {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify({
          title: item.title,
          content: item.contentFull,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            data.error ||
            'AI analysis failed'
        );
      }

      setAiAnalysis((prev) => ({
        ...prev,
        [item.id]: data,
      }));

      setLanguageMode('EN');
    } catch (err: unknown) {
      console.error(err);

      if (err instanceof Error) {
        setAiError(err.message);
      } else {
        setAiError('Unknown AI error');
      }
    } finally {
      setAiAnalyzing(false);
    }
  };

  /* ================= HELPERS ================= */

  const categoriesList = feed
    ? [
        'All',
        ...Array.from(
          new Set(
            feed.items.flatMap(
              (item) => item.categories || []
            )
          )
        ),
      ]
    : ['All'];

  const processedItems = feed
    ? feed.items
        .filter((item) => {
          const matchSearch =
            item.title
              .toLowerCase()
              .includes(searchQuery.toLowerCase()) ||
            item.description
              .toLowerCase()
              .includes(searchQuery.toLowerCase()) ||
            item.creator
              .toLowerCase()
              .includes(searchQuery.toLowerCase());

          const matchCategory =
            selectedCategory === 'All' ||
            (item.categories || []).includes(
              selectedCategory
            );

          return matchSearch && matchCategory;
        })
        .sort((a, b) => {
          const dateA = new Date(a.pubDate).getTime();
          const dateB = new Date(b.pubDate).getTime();

          return sortBy === 'newest'
            ? dateB - dateA
            : dateA - dateB;
        })
    : [];

  const featuredArticle: NewsItem | null =
    processedItems.length > 0
      ? processedItems[0]
      : null;

  const standardArticles =
    processedItems.length > 1
      ? processedItems.slice(1)
      : processedItems;

  const formatDate = (dateString: string) => {
    try {
      return new Date(dateString).toLocaleDateString(
        'sq-AL',
        {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }
      );
    } catch {
      return dateString;
    }
  };

  const getReadingTime = (text: string) => {
    const words = text.split(/\s+/).length;
    const minutes = Math.ceil(words / 200);

    return `${minutes} min lexim`;
  };

  const cleanMarkup = (htmlContent: string) => {
    return DOMPurify.sanitize(
      htmlContent
        .replace(
          /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
          ''
        )
        .replace(
          /<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi,
          ''
        )
    );
  };

  const handleNewsletterSubmit = (
    e: FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    if (newsletterEmail.trim()) {
      setNewsletterSubscribed(true);
    }
  };

  /* ================= UI ================= */

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">

      {/* HEADER */}

      <header className="sticky top-0 z-50 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">

        <div>
          <h1 className="text-2xl font-black text-red-600">
            PCWORLD ALBANIA
          </h1>

          <p className="text-xs text-slate-500">
            AI Powered News Portal
          </p>
        </div>

        <button
          onClick={fetchFeed}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 transition"
        >
          <RefreshCw
            className={`h-4 w-4 ${
              loading ? 'animate-spin' : ''
            }`}
          />
          Refresh
        </button>
      </header>

      {/* CONTROLS */}

      <div className="p-6 flex flex-col lg:flex-row gap-4 items-center justify-between">

        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />

          <input
            value={searchQuery}
            onChange={(e) =>
              setSearchQuery(e.target.value)
            }
            placeholder="Search news..."
            className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 outline-none focus:border-red-500"
          />
        </div>

        <div className="flex items-center gap-3">

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(
                e.target.value as 'newest' | 'oldest'
              )
            }
            className="border border-slate-200 rounded-xl px-3 py-2"
          >
            <option value="newest">
              Newest
            </option>

            <option value="oldest">
              Oldest
            </option>
          </select>

          <div className="flex border border-slate-200 rounded-xl p-1">

            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-lg ${
                viewMode === 'grid'
                  ? 'bg-red-600 text-white'
                  : ''
              }`}
            >
              <Grid className="h-4 w-4" />
            </button>

            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-lg ${
                viewMode === 'list'
                  ? 'bg-red-600 text-white'
                  : ''
              }`}
            >
              <List className="h-4 w-4" />
            </button>

          </div>
        </div>
      </div>

      {/* LOADING */}

      {loading && (
        <div className="py-20 text-center">

          <RefreshCw className="h-8 w-8 animate-spin mx-auto text-red-600 mb-4" />

          <p>Loading articles...</p>
        </div>
      )}

      {/* ERROR */}

      {error && (
        <div className="max-w-lg mx-auto mt-10 bg-red-50 border border-red-200 p-6 rounded-2xl text-center">

          <AlertCircle className="h-8 w-8 text-red-600 mx-auto mb-3" />

          <h3 className="font-bold">
            Failed to load
          </h3>

          <p className="text-sm text-red-700 mt-2">
            {error}
          </p>
        </div>
      )}

      {/* ARTICLES */}

      {!loading && !error && (
        <div className="p-6">

          {/* FEATURED */}

          {featuredArticle && (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={() =>
                setSelectedItem(featuredArticle)
              }
              className="relative h-[420px] rounded-3xl overflow-hidden cursor-pointer mb-10"
            >
              <img
                src={featuredArticle.imageUrl}
                alt={featuredArticle.title}
                className="w-full h-full object-cover"
              />

              <div className="absolute inset-0 bg-gradient-to-t from-black/90 to-transparent" />

              <div className="absolute bottom-0 p-8 text-white max-w-3xl">

                <span className="bg-red-600 px-3 py-1 rounded text-xs font-bold">
                  FEATURED
                </span>

                <h2 className="text-4xl font-black mt-4">
                  {featuredArticle.title}
                </h2>

                <p className="mt-3 text-slate-200">
                  {featuredArticle.description}
                </p>
              </div>
            </motion.div>
          )}

          {/* GRID */}

          <div
            className={
              viewMode === 'grid'
                ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6'
                : 'space-y-6'
            }
          >

            {(searchQuery ||
            selectedCategory !== 'All'
              ? processedItems
              : standardArticles
            ).map((item) => {

              const analyzed =
                !!aiAnalysis[item.id];

              return (
                <motion.article
                  key={item.id}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  onClick={() =>
                    setSelectedItem(item)
                  }
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden cursor-pointer hover:shadow-lg transition"
                >

                  <div className="aspect-video bg-slate-100 overflow-hidden">

                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-full h-full object-cover hover:scale-105 transition duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Newspaper className="h-10 w-10 text-slate-300" />
                      </div>
                    )}
                  </div>

                  <div className="p-5">

                    <div className="flex items-center justify-between text-xs text-slate-400 mb-3">

                      <span>
                        {formatDate(item.pubDate)}
                      </span>

                      {analyzed && (
                        <span className="bg-red-600 text-white px-2 py-1 rounded text-[10px] font-bold">
                          AI
                        </span>
                      )}
                    </div>

                    <h3 className="font-bold text-lg leading-snug">
                      {item.title}
                    </h3>

                    <p className="text-sm text-slate-500 mt-3 line-clamp-3">
                      {item.description}
                    </p>

                    <div className="flex items-center justify-between mt-5">

                      <span className="text-xs text-slate-500">
                        {item.creator}
                      </span>

                      <span className="text-red-600 font-bold flex items-center gap-1">
                        Read
                        <ArrowRight className="h-4 w-4" />
                      </span>

                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL */}

      <AnimatePresence>

        {selectedItem && (

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex justify-end"
          >

            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              className="w-full max-w-2xl bg-white h-full overflow-y-auto"
            >

              {/* TOP */}

              <div className="sticky top-0 bg-white border-b border-slate-200 p-4 flex items-center justify-between z-20">

                <h3 className="font-bold">
                  AI News Analysis
                </h3>

                <button
                  onClick={() => {
                    setSelectedItem(null);
                    setLanguageMode('SQ');
                  }}
                  className="p-2 hover:bg-slate-100 rounded-xl"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* CONTENT */}

              <div className="p-6">

                {selectedItem.imageUrl && (
                  <img
                    src={selectedItem.imageUrl}
                    alt={selectedItem.title}
                    className="w-full rounded-2xl mb-6"
                  />
                )}

                <div className="flex items-center gap-4 text-xs text-slate-500 mb-6">

                  <span className="flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    {formatDate(selectedItem.pubDate)}
                  </span>

                  <span className="flex items-center gap-1">
                    <User className="h-4 w-4" />
                    {selectedItem.creator}
                  </span>

                  <span className="flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    {getReadingTime(
                      selectedItem.contentFull
                    )}
                  </span>
                </div>

                {/* AI BUTTON */}

                {!aiAnalysis[selectedItem.id] && (
                  <button
                    onClick={() =>
                      analyzeArticle(selectedItem)
                    }
                    disabled={aiAnalyzing}
                    className="bg-red-600 text-white px-5 py-3 rounded-xl font-bold flex items-center gap-2"
                  >
                    <Sparkles className="h-4 w-4" />

                    {aiAnalyzing
                      ? 'Analyzing...'
                      : 'Generate AI Summary'}
                  </button>
                )}

                {/* AI ERROR */}

                {aiError && (
                  <div className="bg-red-50 border border-red-200 p-4 rounded-xl mt-4">
                    {aiError}
                  </div>
                )}

                {/* AI RESULTS */}

                {aiAnalysis[selectedItem.id] && (
                  <div className="space-y-6 mt-8">

                    <div>
                      <h4 className="font-black text-lg mb-3">
                        Summary
                      </h4>

                      <ul className="space-y-2">

                        {(aiAnalysis[selectedItem.id]
                          .summary || []
                        ).map((bullet, i) => (
                          <li
                            key={`${bullet}-${i}`}
                            className="flex gap-2"
                          >
                            <span>•</span>
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h4 className="font-black text-lg mb-3">
                        Takeaways
                      </h4>

                      <div className="space-y-3">

                        {(aiAnalysis[selectedItem.id]
                          .takeaways || []
                        ).map((takeaway, i) => (
                          <div
                            key={`${takeaway}-${i}`}
                            className="flex gap-3"
                          >
                            <span className="bg-black text-white w-6 h-6 rounded-full flex items-center justify-center text-xs">
                              {i + 1}
                            </span>

                            <p>{takeaway}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">

                      {(aiAnalysis[selectedItem.id]
                        .tags || []
                      ).map((tag, i) => (
                        <span
                          key={`${tag}-${i}`}
                          className="bg-slate-100 border border-slate-200 px-3 py-1 rounded-lg text-xs flex items-center gap-1"
                        >
                          <Tag className="h-3 w-3 text-red-600" />
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* ARTICLE */}

                <div className="mt-10">

                  <h1 className="text-3xl font-black leading-tight mb-6">

                    {languageMode === 'EN' &&
                    aiAnalysis[selectedItem.id]
                      ? aiAnalysis[selectedItem.id]
                          .translatedTitle
                      : selectedItem.title}
                  </h1>

                  {languageMode === 'EN' &&
                  aiAnalysis[selectedItem.id] ? (

                    <div className="whitespace-pre-line text-slate-700 leading-relaxed">
                      {
                        aiAnalysis[selectedItem.id]
                          .translatedContent
                      }
                    </div>

                  ) : (

                    <div
                      dangerouslySetInnerHTML={{
                        __html: cleanMarkup(
                          selectedItem.contentFull
                        ),
                      }}
                      className="prose max-w-none"
                    />
                  )}
                </div>

                {/* FOOTER */}

                <div className="mt-10 pt-6 border-t border-slate-200 flex items-center justify-between">

                  <span className="text-xs text-slate-500">
                    Source: pcworld.al
                  </span>

                  <a
                    href={selectedItem.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-black text-white px-5 py-3 rounded-xl flex items-center gap-2 font-bold"
                  >
                    Open Article
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}