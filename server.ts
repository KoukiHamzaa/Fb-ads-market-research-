import { GoogleGenAI } from '@google/genai';
import express from 'express';
import { chromium, Browser, BrowserContext, Page } from 'playwright';
import path from 'path';
import { createServer as createViteServer } from 'vite';

const app = express();
app.use(express.json({ limit: '50mb' }));
const PORT = 3000;

interface ResearchSession {
  status: string;
  browser: Browser | null;
  createdAt: number;
  clients: express.Response[];
  keywords: string[];
  settings: any;
}

const sessions = new Map<string, ResearchSession>();

// Cleanup stale sessions every 5 mins
setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions.entries()) {
    if (now - session.createdAt > 30 * 60 * 1000) {
      if (session.browser) session.browser.close().catch(() => {});
      sessions.delete(id);
    }
  }
}, 5 * 60 * 1000);


app.post('/api/gemini', async (req, res) => {
  try {
    const { parts } = req.body;
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts }]
    });
    res.json({ text: response.text });
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', playwright: true, version: '2.0' });
});

app.post('/api/research/start', async (req, res) => {
  const { keywords, sessionId, settings } = req.body;
  if (!sessionId || !keywords || !Array.isArray(keywords)) {
    return res.status(400).json({ error: 'Invalid payload' });
  }

  sessions.set(sessionId, {
    status: 'starting',
    browser: null,
    createdAt: Date.now(),
    clients: [],
    keywords,
    settings: settings || {}
  });

  res.json({ sessionId, started: true });

  // Run in background
  runResearchWorker(sessionId).catch(e => {
    console.error('Research Worker Error:', e);
    broadcast(sessionId, { type: 'error', message: e.message });
  });
});

app.get('/api/research/stream/:sessionId', (req, res) => {
  const { sessionId } = req.params;
  const session = sessions.get(sessionId);
  if (!session) return res.status(404).end();

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  session.clients.push(res);
  req.on('close', () => {
    session.clients = session.clients.filter(c => c !== res);
  });
});

function broadcast(sessionId: string, event: any) {
  const session = sessions.get(sessionId);
  if (!session) return;
  const data = `data: ${JSON.stringify(event)}\n\n`;
  session.clients.forEach(client => client.write(data));
}

async function runResearchWorker(sessionId: string) {
  const session = sessions.get(sessionId);
  if (!session) return;

  let browser: Browser | null = null;
  try {
    broadcast(sessionId, { type: 'progress', stage: 'launching' });
    browser = await chromium.launch({
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-blink-features=AutomationControlled']
    });
    session.browser = browser;

    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      viewport: { width: 1280, height: 800 }
    });

    const page = await context.newPage();
    const allAds = new Map();

    for (let i = 0; i < session.keywords.length; i++) {
      const keyword = session.keywords[i];
      broadcast(sessionId, { 
        type: 'progress', 
        stage: 'searching', 
        keyword, 
        current: i + 1, 
        total: session.keywords.length, 
        adsFound: allAds.size 
      });

      const url = `https://www.facebook.com/ads/library/?active_status=all&ad_type=all&country=ALL&q=${encodeURIComponent(keyword)}&search_type=keyword_unordered`;
      
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      } catch (e) {
        console.error(`Timeout or error loading ${url}`, e);
        continue;
      }

      // Handle cookie consent loosely
      try {
        const acceptBtn = await page.$('div[aria-label="Allow all cookies"], div[aria-label="Accept All"]');
        if (acceptBtn) await acceptBtn.click();
      } catch (e) {}

      await page.waitForTimeout(2000);

      // Scroll to load more
      const searchDepth = session.settings.searchDepth || 'standard';
      const scrollCount = searchDepth === 'deep' ? 10 : (searchDepth === 'quick' ? 2 : 5);
      
      for (let s = 0; s < scrollCount; s++) {
        await page.evaluate(() => window.scrollBy(0, window.innerHeight));
        await page.waitForTimeout(1500);
      }

      // Extract ads from DOM
      const ads = await page.evaluate(() => {
        const results: any[] = [];
        // The FB Ad Library uses varying obfuscated classes, but generally ads are in blocks.
        // We look for elements containing the word "Sponsored" or typical ad structures.
        // For the sake of this implementation, we attempt to extract text blocks representing ads.
        const containers = Array.from(document.querySelectorAll('div')).filter(el => 
          el.innerText && el.innerText.includes('Sponsored') && el.innerText.includes('ID: ')
        );
        
        // Deduplicate containers loosely based on text content
        const uniqueContainers = [];
        const seenTexts = new Set();
        for (const c of containers) {
           const idMatch = c.innerText.match(/ID: (\d+)/);
           if (idMatch && !seenTexts.has(idMatch[1])) {
              seenTexts.add(idMatch[1]);
              uniqueContainers.push(c);
           }
        }

        for (const el of uniqueContainers) {
          const text = el.innerText || '';
          const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
          
          let pageName = 'Unknown Brand';
          let body = '';
          const idMatch = text.match(/ID: (\d+)/);
          const id = idMatch ? idMatch[1] : Math.random().toString(36).substring(2);

          // Attempt to parse out basic fields based on typical text layout
          // Usually Page Name is one of the first few lines, before "Sponsored"
          const sponsoredIdx = lines.findIndex(l => l === 'Sponsored');
          if (sponsoredIdx > 0) {
             pageName = lines[sponsoredIdx - 1];
          }

          // Body text is usually after "Sponsored" and before typical link domain
          if (sponsoredIdx !== -1) {
             const bodyLines = lines.slice(sponsoredIdx + 1, sponsoredIdx + 4);
             body = bodyLines.join(' ');
          } else {
             body = lines.slice(0, 3).join(' ');
          }

          results.push({
            id,
            page_name: pageName,
            ad_creative_bodies: [body],
            ad_creative_link_titles: [lines[lines.length - 2] || ''],
            ad_creative_link_descriptions: [lines[lines.length - 1] || ''],
            ad_creative_link_captions: [''],
            ad_snapshot_url: '',
            ad_delivery_start_time: new Date().toISOString(),
            ad_delivery_stop_time: null,
            currency: 'USD',
            spend: {},
            image_url: '', // Needs deeper selector logic in reality
            landing_page_url: ''
          });
        }
        return results;
      });

      for (const ad of ads) {
        if (!allAds.has(ad.id)) {
          allAds.set(ad.id, ad);
          broadcast(sessionId, { type: 'ad', ad });
        }
      }
    }

    broadcast(sessionId, { type: 'complete', totalAds: allAds.size });

  } catch (err: any) {
    broadcast(sessionId, { type: 'error', message: err.message });
  } finally {
    if (browser) await browser.close().catch(() => {});
    sessions.delete(sessionId);
  }
}

app.post('/api/extract', async (req, res) => {
  const { url } = req.body;
  if (!url) return res.status(400).json({ error: 'URL required' });

  let browser: Browser | null = null;
  try {
    browser = await chromium.launch({ args: ['--no-sandbox'] });
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 10000 });
    
    const data = await page.evaluate(() => {
      const qs = (sel: string) => document.querySelector(sel);
      const qsa = (sel: string) => Array.from(document.querySelectorAll(sel));
      
      return {
        title: document.title,
        description: (qs('meta[name="description"]') as HTMLMetaElement)?.content || '',
        images: qsa('img').map(i => (i as HTMLImageElement).src).filter(Boolean).slice(0, 5),
        features: qsa('li').map(li => (li as HTMLElement).innerText).filter(t => t.length > 5 && t.length < 100).slice(0, 5),
        price: document.body.innerText.match(/\$\d+(\.\d{2})?/)?.[0] || '',
        marketingClaims: qsa('h1, h2, h3').map(h => (h as HTMLElement).innerText).filter(Boolean).slice(0, 3)
      };
    });
    res.json(data);
  } catch (err: any) {
    res.json({ title: '', description: '', images: [], features: [], price: '', marketingClaims: [], error: err.message });
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
});

// Vite middleware for development or static serving for production
async function startServer() {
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
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
