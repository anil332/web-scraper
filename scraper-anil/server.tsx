import express from 'express';
import path from 'path';
import Parser from 'rss-parser';
import {GoogleGenAI} from '@google/genai';
import {createServer as createViteServer} from 'vite';

// Lazy load Gemini client setup
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is required');
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

const app = express();
const PORT = 3000;

app.use(express.json());

// XML Entity Decoder for pristine typography
function decodeEntities(str: string): string {
  if (!str) return '';
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&rsquo;/g, "'")
    .replace(/&lsquo;/g, "'")
    .replace(/&rdquo;/g, '"')
    .replace(/&ldquo;/g, '"')
    .replace(/&nbsp;/g, ' ')
    .replace(/&ndash;/g, '-')
    .replace(/&mdash;/g, '—')
    .replace(/&hellip;/g, '...');
}

// Scrape and parse images from Enclosures, Media Tags, or Description content
function extractImage(item: any): string | null {
  if (!item) return null;

  // 1. Direct Enclosure URL
  if (item.enclosure && item.enclosure.url) {
    return item.enclosure.url;
  }

  // 2. Media Content URL Structures
  if (item.mediaContent && item.mediaContent.url) {
    return item.mediaContent.url;
  }
  if (item.mediaContent && item.mediaContent.$ && item.mediaContent.$.url) {
    return item.mediaContent.$.url;
  }

  // 3. Media Thumbnail URL Structures
  if (item.mediaThumbnail && item.mediaThumbnail.url) {
    return item.mediaThumbnail.url;
  }
  if (item.mediaThumbnail && item.mediaThumbnail.$ && item.mediaThumbnail.$.url) {
    return item.mediaThumbnail.$.url;
  }

  // 4. Fallbacks for keys with namespaces
  const nsKeys = ['media:content', 'media:thumbnail', 'enclosure'];
  for (const key of nsKeys) {
    const target = item[key];
    if (target) {
      if (typeof target === 'string') return target;
      if (target.url) return target.url;
      if (target.$ && target.$.url) return target.$.url;
    }
  }

  // 5. Regular expression matching on inline html strings
  const testHtmls = [
    item.contentEncoded,
    item['content:encoded'],
    item.description,
    item.content,
    item.contentSnippet
  ];

  const imgRegex = /<img[^>]+src=["']([^"']+)["']/i;
  for (const html of testHtmls) {
    if (html && typeof html === 'string') {
      const match = html.match(imgRegex);
      if (match && match[1]) {
        return match[1];
      }
    }
  }

  return null;
}

// Strip HTML tags helper
function stripHtml(html?: string): string {
  if (!html) return '';
  const clean = html.replace(/<[^>]*>/g, '').trim();
  return decodeEntities(clean);
}

// 1. Scrape News Feed Endpoint
app.get('/api/news', async (req, res) => {
  try {
    const feedUrl = 'https://www.pcworld.al/feed/';
    const parser = new Parser({
      customFields: {
        item: [
          ['content:encoded', 'contentEncoded'],
          ['dc:creator', 'creator'],
          ['media:content', 'mediaContent'],
          ['media:thumbnail', 'mediaThumbnail'],
        ],
      },
    });

    const response = await fetch(feedUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/rss+xml, application/xml, text/xml, */*',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch feed, status: ${response.status}`);
    }

    const xmlText = await response.text();
    const parsedFeed = await parser.parseString(xmlText);

    const items = (parsedFeed.items || []).map((item: any, idx) => {
      const fullTextContent = item.contentEncoded || item['content:encoded'] || item.content || item.description || '';
      const descText = stripHtml(item.contentSnippet || item.description || '');
      const imageUrl = extractImage(item) || '';

      // Support alternative category tags cleanly
      const rawCategories = item.categories || item.category || [];
      const cleanCategories = Array.isArray(rawCategories) 
        ? rawCategories 
        : typeof rawCategories === 'string' 
          ? [rawCategories] 
          : [];

      return {
        id: item.guid || item.link || String(idx),
        title: decodeEntities(item.title || 'No Title'),
        link: item.link || '',
        pubDate: item.pubDate || new Date().toISOString(),
        creator: item.creator || item['dc:creator'] || 'PCWorld.al',
        categories: cleanCategories.map(c => decodeEntities(c)),
        description: descText.substring(0, 260) + (descText.length > 260 ? '...' : ''),
        contentFull: fullTextContent,
        imageUrl,
      };
    });

    res.json({
      title: decodeEntities(parsedFeed.title || 'PCWorld Albanian'),
      description: decodeEntities(parsedFeed.description || 'Tech News Feed'),
      link: parsedFeed.link || '',
      items,
    });
  } catch (error: any) {
    console.error('Error in /api/news:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch and parse feed' });
  }
});

// 2. AI Intelligence (Translation, Summarization, Insights) Endpoint
app.post('/api/news/analyze', async (req, res) => {
  try {
    const { title, content } = req.body;
    if (!content) {
      return res.status(400).json({ error: 'Content is required for AI analysis' });
    }

    // Attempt to access Gemini and return nice mock structured data or message if missing key
    let ai;
    try {
      ai = getGeminiClient();
    } catch (e: any) {
      return res.status(503).json({
        error: 'Missing Gemini API Key',
        message: 'Please add your GEMINI_API_KEY in Settings > Secrets to unlock full AI translation and summarization.',
      });
    }

    const cleanContentText = stripHtml(content).substring(0, 4000); // chunk to preserve token limit

    const prompt = `
You are analyzing a tech news article written in Albanian from PCWorld.al.
Title of the article: "${title}"
Content:
"${cleanContentText}"

Perform the following tasks carefully:
1. Translate the Title into English.
2. Translate the first 2-3 key paragraphs / summary of the content into English (translatedContent).
3. Generate a 3-bullet core summary of the article in English (summary).
4. Extract 3-4 key technical takeaways / insights from the article in English (takeaways).
5. Generate 3-5 relevant hashtags/tags for this article (tags).
6. Determine the core sentiment of the article (positive, neutral, negative) (sentiment).

Return the response in a structured JSON format matches the requested schema.
`;

    const modelResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object',
          required: ['translatedTitle', 'translatedContent', 'summary', 'takeaways', 'tags', 'sentiment'],
          properties: {
            translatedTitle: {
              type: 'string',
              description: 'The article title translated to English',
            },
            translatedContent: {
              type: 'string',
              description: 'A brief 2-3 paragraph translation of the article content to English',
            },
            summary: {
              type: 'array',
              items: { type: 'string' },
              description: '3 bullet points of news summary in English',
            },
            takeaways: {
              type: 'array',
              items: { type: 'string' },
              description: '3-4 technical takeaways/insights',
            },
            tags: {
              type: 'array',
              items: { type: 'string' },
              description: 'List of relevant tags or categories inferred from context',
            },
            sentiment: {
              type: 'string',
              description: 'Overall tone: Positive, Neutral, or Speculative',
            },
          },
        },
      },
    });

    const parsedData = JSON.parse(modelResponse.text || '{}');
    res.json(parsedData);
  } catch (error: any) {
    console.error('Error in /api/news/analyze:', error);
    res.status(500).json({ error: error.message || 'AI Analysis failed' });
  }
});

// Setup Vite Development Middleware or Production Static Handler
async function setupVite() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[PCWorld Feed Aggregator] Server running on http://localhost:${PORT}`);
  });
}

setupVite().catch((err) => {
  console.error('Failed to boot Express Vite container server:', err);
});
