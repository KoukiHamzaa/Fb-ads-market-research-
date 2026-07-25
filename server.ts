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
      model: 'gemini-3.5-flash',
      contents: [{ role: 'user', parts }]
    });
    res.json({ text: response.text });
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    res.status(500).json({ error: error.message || error.toString() });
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
  
  // Keep-alive interval
  const keepAlive = setInterval(() => {
    res.write(': keepalive\n\n');
  }, 15000);
  
  req.on('close', () => {
    clearInterval(keepAlive);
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
      const cookieSelectors = [
        '[data-testid="cookie-policy-manage-dialog-accept-button"]',
        '[aria-label="Allow all cookies"]',
        '[aria-label="Accept All"]',
        'button:has-text("Accept All")',
        'button:has-text("Allow")',
      ];
      for (const sel of cookieSelectors) {
        try {
          const btn = await page.$(sel);
          if (btn) { await btn.click(); break; }
        } catch(e) {}
      }
      await page.waitForTimeout(2000);
      // Scroll to load more
      const searchDepth = session.settings.searchDepth || 'standard';
      const scrollCount = searchDepth === 'deep' ? 10 : (searchDepth === 'quick' ? 2 : 5);
      for (let s = 0; s < scrollCount; s++) {
        await page.evaluate('(() => window.scrollBy(0, window.innerHeight))()');
        await page.waitForTimeout(1500);
      }
      // Extract ads from DOM
      const ads: any[] = await page.evaluate(`(() => {
        const results = [];
        let adContainers = Array.from(document.querySelectorAll('[data-testid="ad-archive-renderer"], [role="article"]'));
        if (adContainers.length === 0) {
           adContainers = Array.from(document.querySelectorAll('div[class*="x1yztbdb"]'));
        }
        adContainers.forEach((container, idx) => {
          const bodyText = container.innerText || '';
          const lines = bodyText.split('\\n').map(l => l.trim()).filter(Boolean);
          
          let snapshotUrl = '';
          const snapEl = container.querySelector('a[href*="ads/library"]');
          if (snapEl) snapshotUrl = snapEl.getAttribute('href') || '';
          
          let imgUrl = '';
          const imgEl = container.querySelector('img:not([alt=""])');
          if (imgEl) imgUrl = imgEl.getAttribute('src') || '';
          
          let landingUrl = '';
          const landingEl = container.querySelector('a[href]:not([href*="facebook"])');
          if (landingEl) landingUrl = landingEl.getAttribute('href') || '';
          
          results.push({
            id: 'ad_' + idx + '_' + Date.now(),
            page_name: lines[0] || 'Unknown Brand',
            ad_creative_bodies: [lines.slice(1, 4).join(' ')],
            ad_creative_link_titles: [lines[lines.length - 2] || ''],
            ad_creative_link_descriptions: [lines[lines.length - 1] || ''],
            ad_creative_link_captions: [''],
            ad_snapshot_url: snapshotUrl,
            ad_delivery_start_time: new Date().toISOString(),
            ad_delivery_stop_time: null,
            currency: 'USD',
            spend: {},
            image_url: imgUrl,
            landing_page_url: landingUrl
          });
        });
        return results;
      })()`);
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
    const data = await page.evaluate(`(() => {
      let desc = '';
      const meta = document.querySelector('meta[name="description"]');
      if (meta) desc = meta.content || '';
      
      const images = Array.from(document.querySelectorAll('img'))
        .map(i => i.src)
        .filter(Boolean)
        .slice(0, 5);
        
      const features = Array.from(document.querySelectorAll('li'))
        .map(li => li.innerText)
        .filter(t => t.length > 5 && t.length < 100)
        .slice(0, 5);
        
      const marketingClaims = Array.from(document.querySelectorAll('h1, h2, h3'))
        .map(h => h.innerText)
        .filter(Boolean)
        .slice(0, 3);
        
      let price = '';
      const match = document.body.innerText.match(/\\$\\d+(\\.\\d{2})?/);
      if (match) price = match[0];
      
      return {
        title: document.title,
        description: desc,
        images,
        features,
        price,
        marketingClaims
      };
    })()`);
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
