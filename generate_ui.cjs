const fs = require('fs');

const code = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AdScope AI Research</title>
  <script src="https://cdn.tailwindcss.com"><\/script>
  <script>
    tailwind.config = {
      theme: {
        extend: {
          colors: {
            bg: '#0F0F13',
            surface: '#1A1A22',
            raised: '#22222E',
            border: '#2E2E3E',
            accent: '#6C63FF',
            teal: '#00D4AA',
            amber: '#F59E0B',
            muted: '#6B7280',
            danger: '#EF4444',
            text: '#F0F0F5',
            subtle: '#9090A8'
          },
          fontFamily: {
             sans: ['Inter', 'sans-serif'],
             mono: ['JetBrains Mono', 'monospace'],
          }
        }
      }
    }
  <\/script>
  <script crossorigin src="https://unpkg.com/react@18.3.1/umd/react.production.min.js"><\/script>
  <script crossorigin src="https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js"><\/script>
  <script src="https://unpkg.com/@babel/standalone@7.24.4/babel.min.js"><\/script>
  <script>window.react = window.React;<\/script>\n  <script src="https://unpkg.com/lucide-react@0.383.0/dist/umd/lucide-react.min.js"><\/script>
  <style>
     @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&family=Noto+Naskh+Arabic:wght@400;600&display=swap');
     body { background-color: #0F0F13; color: #F0F0F5; font-family: 'Inter', sans-serif; }
     .animate-fade-in { animation: fadeIn 0.4s ease-out; }
     .animate-slide-up { animation: slideUp 0.4s ease-out; }
     @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
     @keyframes slideUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
  </style>
</head>
<body>
  <div id="root"></div>
  <script type="text/babel">
    const { useState, useEffect, useReducer, useCallback, useMemo, useRef } = React;
    const { ScanSearch, UploadCloud, FileImage, Settings2, Loader2, CheckCircle2, XCircle, Search, ChevronDown, ChevronUp, Image: ImageIcon, LayoutGrid, LayoutList, List, AlertTriangle } = LucideReact;

    const COPY = {
      APP_NAME: "AdScope",
      APP_TAGLINE: "AI-Powered Competitor Intelligence",
    };

    const INITIAL_STATE = {
      appStatus: 'idle', 
      serverStatus: 'checking',
      demoMode: false,
      image: { file: null, base64: '', mimeType: '', preview: '' },
      agents: {
        vision:     { status: 'idle', result: null, error: null },
        keyword:    { status: 'idle', result: null, error: null },
        browser:    { status: 'idle', progress: 0, total: 0, currentKeyword: '', adsFound: 0, error: null, stage: '' },
        extract:    { status: 'idle', progress: 0, total: 0, error: null },
        similarity: { status: 'idle', progress: 0, total: 0, error: null },
        ranking:    { status: 'idle', error: null },
        report:     { status: 'idle', result: null, error: null },
      },
      keywords: { byLang: { en: [], fr: [], ar: [], es: [] }, selected: [], activeTab: 'en' },
      settings: {
        countries: ['TN', 'DZ', 'MA', 'FR', 'BE'],
        searchDepth: 'standard',
        maxAds: 100,
        confidenceThreshold: 40,
        concurrentTabs: 3,
      },
      rawAds: [],
      scoredAds: [],
      results: {
        view: 'card',
        filters: { tier: 'ALL', lang: 'ALL', activeSince: 'ANY', adType: 'ALL', sortBy: 'score_desc' },
        page: 1,
      },
      report: null,
      toasts: [],
    };

    function reducer(state, action) {
      switch (action.type) {
        case 'SET_SERVER_STATUS': return { ...state, serverStatus: action.payload };
        case 'SET_DEMO_MODE': return { ...state, demoMode: action.payload };
        case 'SET_IMAGE': return { ...state, image: action.payload };
        case 'SET_APP_STATUS': return { ...state, appStatus: action.payload };
        case 'SET_AGENT_STATUS': 
          return { ...state, agents: { ...state.agents, [action.agent]: { ...state.agents[action.agent], status: action.status } } };
        case 'SET_AGENT_RESULT':
          return { ...state, agents: { ...state.agents, [action.agent]: { ...state.agents[action.agent], result: action.result, status: 'complete' } } };
        case 'SET_KEYWORDS':
          return { ...state, keywords: { ...state.keywords, byLang: action.payload }, agents: { ...state.agents, keyword: { ...state.agents.keyword, status: 'complete' } } };
        case 'SET_BROWSER_PROGRESS':
          return { ...state, agents: { ...state.agents, browser: { ...state.agents.browser, ...action.payload } } };
        case 'SET_RAW_ADS':
          return { ...state, rawAds: action.payload, agents: { ...state.agents, browser: { ...state.agents.browser, status: 'complete' } } };
        case 'SET_SIMILARITY_PROGRESS':
          return { ...state, agents: { ...state.agents, similarity: { ...state.agents.similarity, ...action.payload } } };
        case 'APPEND_SCORED_ADS':
          return { ...state, scoredAds: [...state.scoredAds, ...action.payload] };
        case 'SET_SCORED_ADS':
          return { ...state, scoredAds: action.payload, agents: { ...state.agents, ranking: { ...state.agents.ranking, status: 'complete' }, similarity: { ...state.agents.similarity, status: 'complete' } } };
        case 'SET_REPORT':
          return { ...state, report: action.payload, agents: { ...state.agents, report: { ...state.agents.report, status: 'complete' } } };
        case 'SET_SETTINGS':
          return { ...state, settings: { ...state.settings, ...action.payload } };
        case 'SET_VIEW':
          return { ...state, results: { ...state.results, view: action.payload } };
        case 'ADD_TOAST':
          return { ...state, toasts: [...state.toasts, action.payload] };
        case 'REMOVE_TOAST':
          return { ...state, toasts: state.toasts.filter(t => t.id !== action.payload) };
        default: return state;
      }
    }

    const delay = ms => new Promise(res => setTimeout(res, ms));

    async function callGeminiJSON(parts) {
      const response = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parts })
      });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Gemini API Error');
      }
      const data = await response.json();
      let text = data.text;
      
      try {
        text = text.replace(/^\`\`\`json\\s*/m, "").replace(/\`\`\`\\s*$/m, "").trim();
        const jsonMatch = text.match(/\\[[\\s\\S]*\\]|\\{[\\s\\S]*\\}/);
        if (jsonMatch) return JSON.parse(jsonMatch[0]);
        return JSON.parse(text);
      } catch (e) {
        console.error("Failed to parse JSON:", text);
        throw new Error("AI returned invalid JSON");
      }
    }

    async function runVisionAgent(base64, mimeType) {
      const parts = [
        { inlineData: { mimeType, data: base64 } },
        { text: \`Analyze this product image with precision. Return ONLY valid JSON:
{
  "product_name": "specific name",
  "category": "category",
  "subcategory": "subcategory",
  "colors": ["list"],
  "materials": ["list"],
  "shape": "description",
  "style": "description",
  "usage": "primary use case",
  "target_audience": "who buys this",
  "visual_fingerprint": "detailed visual description for AI comparison",
  "marketing_angle": "the emotional or practical hook for this product",
  "search_intent": "one sentence: what buyers type when searching for this"
}\` }
      ];
      return await callGeminiJSON(parts);
    }

    async function runKeywordAgent(visionResult) {
      const parts = [
        { text: \`You are a Facebook Ads Library search strategist for MENA e-commerce.
Product: \${visionResult.product_name}, Category: \${visionResult.category}, Usage: \${visionResult.usage}, Audience: \${visionResult.target_audience}
Search intent: \${visionResult.search_intent}

Generate intelligent multilingual search keywords. Do NOT simply translate.
Generate buying intent phrases, problem-solving phrases, marketplace terms, marketing names.
Return ONLY valid JSON:
{
  "en": ["10 English keywords ranked by search effectiveness"],
  "fr": ["8 French keywords"],
  "ar": ["8 Arabic keywords in Arabic script"],
  "es": ["6 Spanish keywords"]
}\` }
      ];
      return await callGeminiJSON(parts);
    }

    async function runSimilarityAgent(imageBase64, mimeType, ad, landingData, visionResult) {
      const parts = [
        { inlineData: { mimeType, data: imageBase64 } },
        { text: \`You are a product similarity analyst. The source product image is attached.

SOURCE: \${visionResult.product_name} | \${visionResult.category} | \${visionResult.visual_fingerprint}

COMPETITOR AD:
Advertiser: \${ad.page_name}
Ad copy: \${ad.ad_creative_bodies ? ad.ad_creative_bodies[0] : null || 'N/A'}
Headline: \${ad.ad_creative_link_titles ? ad.ad_creative_link_titles[0] : null || 'N/A'}
Landing title: \${(landingData ? landingData.title : null) || 'N/A'}
Landing description: \${(landingData ? landingData.description : null) || 'N/A'}
Landing features: \${(landingData && landingData.features ? landingData.features.join : null)(', ') || 'N/A'}

Score this competitor. Return ONLY valid JSON:
{
  "visual_score": 0, // 0-25
  "copy_score": 0, // 0-25
  "landing_score": 0, // 0-20
  "intent_score": 0, // 0-15
  "audience_score": 0, // 0-15
  "confidence_score": 0, // 0-100 sum
  "tier": "HIGH"|"MEDIUM"|"LOW",
  "is_exact_match": true|false,
  "match_reasons": ["specific reasons — never generic"],
  "explanation": "2-3 sentence explanation referencing specific product details"
}
Rules: confidence_score = sum of all scores. HIGH>=70, MEDIUM 40-69, LOW<40.\` }
      ];
      return await callGeminiJSON(parts);
    }

    async function runReportAgent(visionResult, scoredAds) {
      const parts = [
        { text: \`Generate a competitive intelligence report. Return ONLY valid JSON:
Product: \${visionResult.product_name}
Top Competitors: \${JSON.stringify(scoredAds.map(a => ({ name: a.raw.page_name, copy: a.raw.ad_creative_bodies ? a.raw.ad_creative_bodies[0] : null, score: a.confidence_score })))}

{
  "market_saturation": "LOW"|"MEDIUM"|"HIGH",
  "total_competitors": \${scoredAds.length},
  "exact_matches": \${scoredAds.filter(a => a.is_exact_match).length},
  "competition_summary": "paragraph",
  "common_hooks": ["top emotional/practical hooks competitors use"],
  "common_angles": ["marketing angles"],
  "creative_styles": ["what the creatives look like"],
  "competitor_usps": ["unique selling points competitors claim"],
  "pricing_signals": "what pricing signals exist in ads",
  "market_gap": "identified opportunity",
  "recommendation": "specific actionable advice for this seller",
  "urgency": "LOW"|"MEDIUM"|"HIGH"
}\` }
      ];
      return await callGeminiJSON(parts);
    }

    async function generateDemoAds(visionResult, selectedKeywords) {
      const parts = [
        { text: \`Simulate 15 realistic Facebook Ads Library results. 
Product: \${visionResult.product_name}, Category: \${visionResult.category}
Keywords searched: \${JSON.stringify(selectedKeywords)}

Return ONLY a JSON array. Each object:
{
  "id": "unique string",
  "page_name": "realistic brand name",
  "ad_creative_bodies": ["persuasive ad copy — mix EN/FR/AR naturally"],
  "ad_creative_link_titles": ["headline"],
  "ad_creative_link_descriptions": ["description"],
  "ad_creative_link_captions": ["caption"],
  "ad_snapshot_url": "",
  "ad_delivery_start_time": "ISO date within last 90 days",
  "ad_delivery_stop_time": null,
  "currency": "USD",
  "spend": {},
  "image_url": "",
  "landing_page_url": ""
}
Mix MENA brands with international sellers. Vary ad copy language. Make it realistic.\` }
      ];
      return await callGeminiJSON(parts);
    }

    async function startResearch(keywords, sessionId, settings) {
      const res = await fetch('/api/research/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keywords, sessionId, settings })
      });
      if (!res.ok) throw new Error('Server unreachable');
      return res.json();
    }

    async function streamResearchProgress(sessionId, dispatch) {
      return new Promise((resolve, reject) => {
        const es = new EventSource(\`/api/research/stream/\${sessionId}\`);
        const ads = [];
        es.onmessage = (e) => {
          const event = JSON.parse(e.data);
          if (event.type === 'progress') dispatch({ type: 'SET_BROWSER_PROGRESS', payload: event });
          if (event.type === 'ad') ads.push(event.ad);
          if (event.type === 'complete') { es.close(); resolve(ads); }
          if (event.type === 'error') { es.close(); reject(new Error(event.message)); }
        };
        es.onerror = () => { es.close(); reject(new Error('Stream disconnected')); };
      });
    }

    async function extractLandingPage(url) {
      try {
        const res = await fetch('/api/extract', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url })
        });
        return res.json();
      } catch (e) { return null; }
    }

    async function runFullPipeline(dispatch, state) {
      dispatch({ type: 'SET_APP_STATUS', payload: 'analyzing' });
      
      try {
        // 1. Vision
        dispatch({ type: 'SET_AGENT_STATUS', agent: 'vision', status: 'running' });
        const visionResult = await runVisionAgent(state.image.base64, state.image.mimeType);
        dispatch({ type: 'SET_AGENT_RESULT', agent: 'vision', result: visionResult });

        // 2. Keyword
        dispatch({ type: 'SET_AGENT_STATUS', agent: 'keyword', status: 'running' });
        const keywords = await runKeywordAgent(visionResult);
        dispatch({ type: 'SET_KEYWORDS', payload: keywords });

        // 3. Browser
        dispatch({ type: 'SET_AGENT_STATUS', agent: 'browser', status: 'running' });
        const allKeywords = Object.values(keywords).flat();
        let rawAds = [];

        if (state.demoMode || state.serverStatus === 'offline') {
          dispatch({ type: 'SET_DEMO_MODE', payload: true });
          rawAds = await generateDemoAds(visionResult, allKeywords);
        } else {
          const sessionId = Math.random().toString(36).slice(2);
          await startResearch(allKeywords, sessionId, state.settings);
          rawAds = await streamResearchProgress(sessionId, dispatch);
        }

        dispatch({ type: 'SET_RAW_ADS', payload: rawAds });

        // 4. Similarity
        dispatch({ type: 'SET_AGENT_STATUS', agent: 'similarity', status: 'running' });
        const scored = [];
        for (let i = 0; i < rawAds.length; i += 5) {
          const batch = rawAds.slice(i, i + 5);
          const results = await Promise.all(batch.map(async (ad, j) => {
            dispatch({ type: 'SET_SIMILARITY_PROGRESS', payload: { current: i + j + 1, total: rawAds.length }});
            let landingData = null;
            if (ad.landing_page_url && state.serverStatus === 'online') {
              landingData = await extractLandingPage(ad.landing_page_url);
            }
            try {
              const score = await runSimilarityAgent(state.image.base64, state.image.mimeType, ad, landingData, visionResult);
              return { raw: ad, ...score };
            } catch (e) {
              return { raw: ad, confidence_score: 0, tier: 'LOW', explanation: 'Scoring unavailable', match_reasons: [], is_exact_match: false, visual_score: 0, copy_score: 0, landing_score: 0, intent_score: 0, audience_score: 0 };
            }
          }));
          scored.push(...results);
          dispatch({ type: 'APPEND_SCORED_ADS', payload: results });
          await delay(500);
        }

        // 5. Ranking
        dispatch({ type: 'SET_AGENT_STATUS', agent: 'ranking', status: 'running' });
        const ranked = [...scored].sort((a, b) => b.confidence_score - a.confidence_score);
        dispatch({ type: 'SET_SCORED_ADS', payload: ranked });

        // 6. Report
        dispatch({ type: 'SET_AGENT_STATUS', agent: 'report', status: 'running' });
        const report = await runReportAgent(visionResult, ranked.slice(0, 10));
        dispatch({ type: 'SET_REPORT', payload: report });
        
        dispatch({ type: 'SET_APP_STATUS', payload: 'complete' });

      } catch (err) {
        console.error(err);
        dispatch({ type: 'ADD_TOAST', payload: { id: Date.now(), type: 'error', message: err.message } });
        dispatch({ type: 'SET_APP_STATUS', payload: 'idle' });
      }
    }

    function ArcBadge({ score, tier, size = 64 }) {
      const radius = (size / 2) - 8;
      const circumference = 2 * Math.PI * radius;
      const filled = (score / 100) * circumference;
      const cx = size / 2, cy = size / 2;
      const tierColor = { HIGH: '#00D4AA', MEDIUM: '#F59E0B', LOW: '#6B7280' }[tier] || '#6B7280';
      return (
        <svg width={size} height={size} viewBox={\`0 0 \${size} \${size}\`} aria-label={\`Score: \${score} — \${tier}\`}>
          <circle cx={cx} cy={cy} r={radius} fill="none" stroke="#2E2E3E" strokeWidth="5"/>
          <circle cx={cx} cy={cy} r={radius} fill="none" stroke={tierColor} strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={\`\${filled} \${circumference-filled}\`}
            strokeDashoffset={circumference * 0.25}
            style={{ transition: 'stroke-dasharray 0.6s ease-out' }}/>
          <text x={cx} y={cy + 1} textAnchor="middle" dominantBaseline="middle"
            fill={tierColor} fontSize={size < 48 ? '10' : '14'}
            fontFamily="JetBrains Mono, monospace" fontWeight="600">{score}</text>
        </svg>
      );
    }

    function ToastManager({ toasts, dispatch }) {
      return (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
          {toasts.map(t => (
            <div key={t.id} className={\`p-4 rounded-lg shadow-lg flex items-center gap-3 text-sm animate-slide-up \${t.type === 'error' ? 'bg-danger text-white' : 'bg-surface border border-border text-text'}\`}>
              {t.type === 'error' ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} className="text-teal" />}
              {t.message}
            </div>
          ))}
        </div>
      );
    }

    function Header({ state }) {
      return (
        <header className="bg-surface/80 backdrop-blur-md border-b border-border sticky top-0 z-40 h-14 flex items-center px-4 sm:px-6">
          <div className="max-w-7xl mx-auto w-full flex justify-between items-center">
            <div className="flex items-center gap-2">
              <div className="bg-accent text-white p-1 rounded-md"><ScanSearch size={18} /></div>
              <h1 className="font-bold tracking-tight text-lg">{COPY.APP_NAME}</h1>
              <div className="ml-4 hidden sm:flex items-center gap-2">
                {state.serverStatus === 'online' && !state.demoMode && <span className="bg-teal/10 border border-teal/20 text-teal text-xs px-2.5 py-1 rounded-full flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-teal animate-pulse"></span> 🟢 Automation engine ready</span>}
                {(state.serverStatus === 'offline' || state.demoMode) && <span className="bg-amber/10 border border-amber/20 text-amber text-xs px-2.5 py-1 rounded-full flex items-center gap-1.5">🟡 Demo Mode active — AI sample data</span>}
              </div>
            </div>
            <div className="hidden sm:block text-sm text-subtle font-medium">{COPY.APP_TAGLINE}</div>
          </div>
        </header>
      );
    }

    function UploadZone({ onImageSelect }) {
      const handleDrop = (e) => {
        e.preventDefault();
        const file = e.dataTransfer.files[0];
        if (file && file.size <= 10 * 1024 * 1024 && file.type.startsWith('image/')) {
          processFile(file);
        }
      };
      const handleSelect = (e) => {
        const file = e.target.files[0];
        if (file && file.size <= 10 * 1024 * 1024 && file.type.startsWith('image/')) {
          processFile(file);
        }
      };
      const processFile = (file) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          const base64 = e.target.result.split(',')[1];
          onImageSelect({ file, base64, mimeType: file.type, preview: e.target.result });
        };
        reader.readAsDataURL(file);
      };

      return (
        <label 
          onDragOver={e => e.preventDefault()} 
          onDrop={handleDrop}
          className="border-2 border-dashed border-border hover:border-accent bg-surface/50 rounded-xl p-12 flex flex-col items-center justify-center cursor-pointer transition-colors"
        >
          <div className="bg-raised p-4 rounded-full mb-4"><UploadCloud size={32} className="text-accent" /></div>
          <h3 className="text-lg font-semibold text-text mb-2">Upload Product Image</h3>
          <p className="text-subtle text-sm">Drag & drop or click — JPG, PNG, WEBP · Max 10 MB</p>
          <input type="file" className="hidden" accept="image/jpeg, image/png, image/webp" onChange={handleSelect} />
        </label>
      );
    }

    function ResearchSettings({ settings, dispatch, demoMode, serverStatus }) {
      const [collapsed, setCollapsed] = useState(true);
      return (
        <div className="bg-surface border border-border rounded-xl mt-6 overflow-hidden">
          <button onClick={() => setCollapsed(!collapsed)} className="w-full flex items-center justify-between p-4 hover:bg-raised transition-colors">
            <span className="font-semibold flex items-center gap-2"><Settings2 size={18} className="text-subtle"/> Research Settings</span>
            {collapsed ? <ChevronDown size={18} className="text-subtle"/> : <ChevronUp size={18} className="text-subtle"/>}
          </button>
          {!collapsed && (
            <div className="p-4 border-t border-border grid grid-cols-1 sm:grid-cols-2 gap-4 bg-bg/50">
              <div>
                <label className="text-xs text-subtle mb-1 block">Demo Mode (Mock data)</label>
                <button onClick={() => dispatch({ type: 'SET_DEMO_MODE', payload: !demoMode })} className={\`px-3 py-1.5 rounded text-sm font-medium \${demoMode ? 'bg-amber text-bg' : 'bg-raised text-text'}\`}>
                  {demoMode ? 'Active' : 'Disabled'}
                </button>
              </div>
              <div>
                <label className="text-xs text-subtle mb-1 block">Max Ads per Keyword</label>
                <input type="number" value={settings.maxAds} onChange={e => dispatch({ type:'SET_SETTINGS', payload:{ maxAds: parseInt(e.target.value) }})} className="bg-raised border border-border rounded p-1.5 text-sm w-full outline-none" />
              </div>
            </div>
          )}
        </div>
      );
    }

    function AgentPipeline({ agents }) {
      const agentList = [
        { id: 'vision', label: 'Vision Agent', desc: 'Analyzing product image...' },
        { id: 'keyword', label: 'Keyword Agent', desc: 'Generating multilingual strategy...' },
        { id: 'browser', label: 'Browser Agent', desc: agents.browser.stage === 'searching' ? \`Searching: \${agents.browser.keyword}\` : 'Launching automation...' },
        { id: 'similarity', label: 'Similarity Agent', desc: \`Comparing ads (\${agents.similarity.current || 0}/\${agents.similarity.total || 0})...\` },
        { id: 'ranking', label: 'Ranking Agent', desc: 'Sorting by confidence score...' },
        { id: 'report', label: 'Report Agent', desc: 'Generating intelligence report...' }
      ];

      return (
        <div className="bg-surface border border-border rounded-xl p-6 my-8 animate-fade-in">
          <h2 className="font-bold text-lg mb-6">Research Pipeline</h2>
          <div className="space-y-4">
            {agentList.map((ag, i) => (
              <div key={ag.id} className="flex items-start gap-4">
                <div className="mt-1">
                  {agents[ag.id].status === 'idle' && <div className="w-5 h-5 rounded-full border-2 border-border" />}
                  {agents[ag.id].status === 'running' && <Loader2 size={20} className="text-accent animate-spin" />}
                  {agents[ag.id].status === 'complete' && <CheckCircle2 size={20} className="text-teal" />}
                </div>
                <div>
                  <div className={\`font-medium \${agents[ag.id].status === 'running' ? 'text-accent' : (agents[ag.id].status === 'complete' ? 'text-text' : 'text-subtle')}\`}>{ag.label}</div>
                  {agents[ag.id].status === 'running' && <div className="text-sm text-subtle mt-1">{ag.desc}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    function ReportPanel({ report }) {
      if (!report) return null;
      return (
        <div className="bg-surface border border-border rounded-xl p-6 mb-8 relative overflow-hidden animate-slide-up">
          <div className="absolute top-0 left-0 w-1 bg-accent h-full"></div>
          <h3 className="text-xl font-bold flex items-center gap-2 mb-6"><span className="text-xl">📊</span> Market Intelligence Report</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <h4 className="text-sm font-semibold text-subtle uppercase tracking-wider mb-2">Market Saturation</h4>
              <div className="flex items-center gap-3 mb-6">
                 <span className={\`px-3 py-1 rounded text-sm font-bold \${report.market_saturation === 'HIGH' ? 'bg-danger/20 text-danger' : report.market_saturation === 'MEDIUM' ? 'bg-amber/20 text-amber' : 'bg-teal/20 text-teal'}\`}>
                   {report.market_saturation || 'UNKNOWN'}
                 </span>
              </div>
              <h4 className="text-sm font-semibold text-subtle uppercase tracking-wider mb-2">Competition Summary</h4>
              <p className="text-sm leading-relaxed mb-6">{report.competition_summary}</p>
            </div>
            
            <div>
              <h4 className="text-sm font-semibold text-subtle uppercase tracking-wider mb-2">Top Marketing Angles</h4>
              <div className="flex flex-wrap gap-2 mb-6">
                 {(report.common_angles || []).map((angle, i) => (
                   <span key={i} className="bg-raised border border-border px-2.5 py-1 rounded text-xs text-text">{angle}</span>
                 ))}
              </div>
              <h4 className="text-sm font-semibold text-subtle uppercase tracking-wider mb-2">Market Gap</h4>
              <p className="text-sm text-accent leading-relaxed bg-accent/10 p-3 rounded mb-6 border border-accent/20">{report.market_gap}</p>
            </div>
          </div>

          <div className="border-t border-border pt-5 mt-2">
             <h4 className="text-sm font-semibold text-subtle uppercase tracking-wider mb-2">Recommendation</h4>
             <p className="text-sm leading-relaxed font-medium">{report.recommendation}</p>
          </div>
        </div>
      );
    }

    function ResultsGrid({ scoredAds, view }) {
      if (!scoredAds || scoredAds.length === 0) return null;
      
      const high = scoredAds.filter(a => a.tier === 'HIGH').length;
      const medium = scoredAds.filter(a => a.tier === 'MEDIUM').length;
      const exact = scoredAds.filter(a => a.is_exact_match).length;

      return (
        <div className="mb-12">
          <div className="flex items-center justify-between mb-6">
            <div className="text-sm font-medium">
              Found {scoredAds.length} ads · <span className="text-teal">{high} HIGH</span> · <span className="text-amber">{medium} MEDIUM</span> · <span className="text-accent">{exact} Exact Matches</span>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {scoredAds.slice(0, 24).map((ad, i) => (
              <div key={i} className="bg-surface border border-border rounded-xl overflow-hidden hover:border-accent/50 transition-colors flex flex-col relative" style={{animationDelay: \`\${i*40}ms\`}}>
                <div className="absolute top-3 right-3 z-10 bg-bg/80 backdrop-blur rounded-full">
                  <ArcBadge score={ad.confidence_score} tier={ad.tier} size={48} />
                </div>
                <div className="h-48 bg-raised flex items-center justify-center overflow-hidden border-b border-border relative">
                   {ad.is_exact_match && <div className="absolute top-3 left-3 bg-accent text-white text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded">Exact Match</div>}
                   {ad.raw.image_url ? <img src={ad.raw.image_url} className="w-full h-full object-cover" /> : <ImageIcon size={32} className="text-subtle/50" />}
                </div>
                <div className="p-4 flex-1 flex flex-col">
                   <h4 className="font-semibold text-sm mb-1 truncate">{ad.raw.page_name}</h4>
                   <p className="text-xs text-subtle mb-3 line-clamp-3 leading-relaxed">{ad.raw.ad_creative_bodies ? ad.raw.ad_creative_bodies[0] : null}</p>
                   
                   <div className="mt-auto space-y-3">
                     <p className="text-[11px] text-text/80 italic border-l-2 border-accent/50 pl-2">{ad.explanation}</p>
                     <div className="flex gap-2">
                       <a href={\`https://facebook.com/ads/library/?id=\${ad.raw.id}\`} target="_blank" className="flex-1 bg-raised hover:bg-border text-center py-1.5 rounded text-xs font-medium transition-colors">View Ad ↗</a>
                       {ad.raw.landing_page_url && <a href={ad.raw.landing_page_url} target="_blank" className="flex-1 bg-raised hover:bg-border text-center py-1.5 rounded text-xs font-medium transition-colors">Landing ↗</a>}
                     </div>
                   </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    function App() {
      const [state, dispatch] = useReducer(reducer, INITIAL_STATE);

      useEffect(() => {
        fetch('/api/health')
          .then(res => res.ok ? res.json() : Promise.reject())
          .then(() => dispatch({ type: 'SET_SERVER_STATUS', payload: 'online' }))
          .catch(() => {
            dispatch({ type: 'SET_SERVER_STATUS', payload: 'offline' });
            dispatch({ type: 'SET_DEMO_MODE', payload: true });
          });
      }, []);

      const handleImageSelect = (imgData) => {
        dispatch({ type: 'SET_IMAGE', payload: imgData });
      };

      const handleStart = () => {
        if (!state.image.base64) return;
        runFullPipeline(dispatch, state);
      };

      return (
        <div className="min-h-screen flex flex-col">
          <Header state={state} />
          
          <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-8">
            
            {state.appStatus === 'idle' && (
              <div className="max-w-2xl mx-auto mt-12">
                <div className="text-center mb-8">
                  <h2 className="text-3xl font-bold tracking-tight mb-3">Discover winning products faster</h2>
                  <p className="text-subtle text-lg">Upload an image. Our AI agents will generate search strategies, automate the FB Ads Library, and extract competitive intelligence instantly.</p>
                </div>
                
                {state.image.preview ? (
                  <div className="bg-surface border border-border rounded-xl p-4 flex gap-6 items-center">
                    <img src={state.image.preview} className="w-32 h-32 object-cover rounded-lg border border-border" />
                    <div className="flex-1">
                      <div className="font-medium text-lg mb-1">{state.image.file.name}</div>
                      <div className="text-sm text-subtle mb-4">{(state.image.file.size/1024/1024).toFixed(2)} MB</div>
                      <button onClick={handleStart} className="w-full bg-accent hover:bg-accent/90 text-white font-medium py-2.5 rounded-lg shadow-lg shadow-accent/20 transition-all flex items-center justify-center gap-2">
                        <ScanSearch size={18} /> Start Research Pipeline
                      </button>
                    </div>
                    <button onClick={() => dispatch({ type: 'SET_IMAGE', payload: { file: null, base64: '', preview: '' }})} className="p-2 text-subtle hover:text-danger self-start"><XCircle size={20}/></button>
                  </div>
                ) : (
                  <UploadZone onImageSelect={handleImageSelect} />
                )}

                <ResearchSettings settings={state.settings} dispatch={dispatch} demoMode={state.demoMode} serverStatus={state.serverStatus} />
              </div>
            )}

            {state.appStatus !== 'idle' && state.appStatus !== 'complete' && (
              <div className="max-w-2xl mx-auto">
                <AgentPipeline agents={state.agents} />
              </div>
            )}

            {state.appStatus === 'complete' && (
              <div className="animate-fade-in">
                <div className="flex items-center justify-between mb-8 pb-4 border-b border-border">
                  <div className="flex items-center gap-4">
                     <img src={state.image.preview} className="w-12 h-12 rounded object-cover border border-border" />
                     <div>
                       <h2 className="font-bold">{(state.agents.vision.result ? state.agents.vision.result.product_name : null)}</h2>
                       <div className="text-xs text-subtle">{(state.agents.vision.result ? state.agents.vision.result.category : null)}</div>
                     </div>
                  </div>
                  <button onClick={() => {
                     dispatch({ type: 'SET_APP_STATUS', payload: 'idle' });
                     dispatch({ type: 'SET_IMAGE', payload: { file: null, base64: '', preview: '' }});
                  }} className="text-sm bg-raised hover:bg-border px-4 py-2 rounded font-medium transition-colors">Start New Research</button>
                </div>

                <ReportPanel report={state.report} />
                <ResultsGrid scoredAds={state.scoredAds} view={state.results.view} />
              </div>
            )}

          </main>
          
          <ToastManager toasts={state.toasts} dispatch={dispatch} />
        </div>
      );
    }

    const root = ReactDOM.createRoot(document.getElementById('root'));
    root.render(<App />);
  <\/script>
</body>
</html>
`;

fs.writeFileSync('index.html', code);
