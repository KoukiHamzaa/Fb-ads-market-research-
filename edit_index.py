import re

with open('index.html', 'r') as f:
    content = f.read()

# 1. Update INITIAL_STATE
old_initial_state = """    const INITIAL_STATE = {
      config: {
        geminiKey:    '',
        fbToken:      '',
        demoMode:     false,
        geminiValid:  null,
        fbValid:      null,
        geminiError:  null,
        fbError:      null,
        validating:   false,
      },"""
new_initial_state = """    const INITIAL_STATE = {
      serverHealth: null,
      config: {
        geminiKey:    '',
        fbToken:      '',
        demoMode:     false,
        geminiValid:  true,
        fbValid:      null,
        geminiError:  null,
        fbError:      null,
        validating:   false,
      },
      report: {
        generating: false,
        data: null,
        error: null,
      },"""
content = content.replace(old_initial_state, new_initial_state)

# 2. Update Reducer for report and serverHealth
old_reducer_end = """        case REMOVE_TOAST:
          return { ...state, toasts: state.toasts.filter(t => t.id !== action.payload) };
        default:
          return state;
      }"""
new_reducer_end = """        case REMOVE_TOAST:
          return { ...state, toasts: state.toasts.filter(t => t.id !== action.payload) };
        case 'SET_SERVER_HEALTH':
          return { ...state, serverHealth: action.payload };
        case 'SET_REPORT_GENERATING':
          return { ...state, report: { ...state.report, generating: action.payload, error: null } };
        case 'SET_REPORT_DATA':
          return { ...state, report: { ...state.report, generating: false, data: action.payload } };
        case 'SET_REPORT_ERROR':
          return { ...state, report: { ...state.report, generating: false, error: action.payload } };
        default:
          return state;
      }"""
content = content.replace(old_reducer_end, new_reducer_end)

# 3. Update callGemini
old_call_gemini = """    async function callGemini(apiKey, parts) {
      const url = `${CONFIG.GEMINI_ENDPOINT}${CONFIG.GEMINI_MODEL}:generateContent?key=${apiKey}`;
      const res = await fetchWithTimeout(url, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ contents: [{ parts }] }),
      });
      if (res.status === 429) throw new Error('GEMINI_QUOTA');
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message ?? `Gemini HTTP ${res.status}`);
      }
      const data = await res.json();
      return data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    }"""
new_call_gemini = """    async function callGemini(apiKey, parts) {
      if (!window.ai || typeof window.ai.generateContent !== 'function') {
        throw new Error("Gemini AI is not available via window.ai. Are you in Google AI Studio?");
      }
      const res = await window.ai.generateContent({ contents: [{ parts }] });
      if (typeof res === 'string') return res;
      if (res.text && typeof res.text === 'function') return await res.text();
      if (res.text && typeof res.text === 'string') return res.text;
      return res.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    }"""
content = content.replace(old_call_gemini, new_call_gemini)

# 4. Update generateDemoAds
old_generate_demo = """    async function generateDemoAds(apiKey, keywords, category) {
      const parts = [
        { text: `You are simulating Facebook Ads Library results for a MENA e-commerce product researcher.\\nBased on these keywords: ${JSON.stringify(keywords)}\\nAnd this product category: ${category}\\n\\nGenerate 12 realistic fake Facebook ads as a JSON array. Each object must have:\\n- id: unique string\\n- page_name: realistic brand/seller name\\n- ad_creative_bodies: array with 1 ad copy string (persuasive, realistic)\\n- ad_creative_link_titles: array with 1 string\\n- ad_creative_link_descriptions: array with 1 string  \\n- ad_creative_link_captions: array with 1 string\\n- ad_snapshot_url: ""\\n- ad_delivery_start_time: ISO date string within last 90 days\\n- ad_delivery_stop_time: null\\n- currency: "USD"\\n- spend: {}\\n\\nMake ads feel real — mix Arabic, French and English copy. Vary the sellers. Return ONLY the JSON array.` }
      ];
      return await callGeminiJSON(apiKey, parts);
    }"""
new_generate_demo = """    async function generateDemoAds(apiKey, keywords, category, productName) {
      const parts = [
        { text: `You are simulating Facebook Ads Library results for a MENA e-commerce researcher.\\nProduct category: ${category}\\nProduct name: ${productName}\\nSearch keywords used: ${JSON.stringify(keywords)}\\n\\nGenerate exactly 15 realistic Facebook ads as a JSON array. Each object must have:\\n- id: unique string\\n- page_name: realistic brand or seller name\\n- ad_creative_bodies: array with 1 persuasive ad copy string\\n- ad_creative_link_titles: array with 1 headline string\\n- ad_creative_link_descriptions: array with 1 description string\\n- ad_creative_link_captions: array with 1 string\\n- ad_snapshot_url: empty string\\n- ad_delivery_start_time: ISO date within last 90 days\\n- ad_delivery_stop_time: null\\n- currency: "USD"\\n- spend: {}\\n- image_url: empty string\\n- landing_page_url: empty string\\n\\nRules:\\n- Mix Arabic, French and English ad copy realistically\\n- Vary seller names — some local MENA brands, some generic\\n- Make ad copy feel authentic and persuasive\\n- Vary delivery dates across last 90 days\\n- Return ONLY the JSON array, no markdown, no explanation` }
      ];
      return await callGeminiJSON(apiKey, parts);
    }"""
content = content.replace(old_generate_demo, new_generate_demo)

# 5. Add generateResearchReport
report_fn = """
    async function generateResearchReport(dispatch, apiKey, scoredAds, productAnalysis) {
      dispatch({ type: 'SET_REPORT_GENERATING', payload: true });
      try {
        const topAds = scoredAds.slice(0, 5).map(a => ({
          page_name: a.raw.page_name,
          copy: a.raw.ad_creative_bodies?.[0],
          score: a.confidence_score
        }));
        const parts = [
          { text: `Based on the following top 5 ads and product analysis, generate a market intelligence report.\\n\\nProduct Analysis: ${JSON.stringify(productAnalysis)}\\n\\nTop Ads: ${JSON.stringify(topAds)}\\n\\nReturn ONLY valid JSON:\\n{\\n  "market_saturation": "LOW | MEDIUM | HIGH",\\n  "competition_summary": "2-3 sentence overview",\\n  "top_angles": ["marketing angles competitors use"],\\n  "market_gap": "opportunity identified",\\n  "recommendation": "actionable advice for this seller"\\n}` }
        ];
        const report = await callGeminiJSON(apiKey, parts);
        dispatch({ type: 'SET_REPORT_DATA', payload: report });
      } catch (err) {
        dispatch({ type: 'SET_REPORT_ERROR', payload: err.message });
      }
    }
"""
content = content.replace('async function fetchFbAds', report_fn + '\n    async function fetchFbAds')

# 6. Update runScoring to return scoredAds
old_run_scoring = """        const batchScored = await Promise.all(batch.map(async (ad) => {
          let scoreRes = { ...SCORE_FALLBACK };
          try {
            const parts = [
              { inline_data: { mime_type: 'image/jpeg', data: imageBase64 } },
              { text: `Analyze this Facebook ad against the product image.\\n\\nAd Copy: ${ad.ad_creative_bodies?.[0] || 'N/A'}\\nAd Title: ${ad.ad_creative_link_titles?.[0] || 'N/A'}\\n\\nReturn ONLY valid JSON:\\n{\\n  "confidence_score": number 0-100,\\n  "tier": "HIGH" | "MEDIUM" | "LOW",\\n  "visual_score": number 0-100,\\n  "copy_score": number 0-100,\\n  "landing_score": number 0-100,\\n  "offer_score": number 0-100,\\n  "explanation": "1 short sentence",\\n  "is_exact_match": boolean\\n}` }
            ];
            const result = await callGeminiJSON(geminiKey, parts);
            scoreRes = { ...scoreRes, ...result };
          } catch (e) {
            // fallback used
          }
          return { raw: ad, ...scoreRes };
        }));

        dispatch({ type: APPEND_SCORED_ADS, payload: batchScored });
        await delay(CONFIG.BATCH_DELAY_MS);
      }

      dispatch({ type: SET_SCORING_RUNNING, payload: { running: false } });
    }"""
new_run_scoring = """        const batchScored = await Promise.all(batch.map(async (ad) => {
          let scoreRes = { ...SCORE_FALLBACK };
          try {
            const parts = [
              { inline_data: { mime_type: 'image/jpeg', data: imageBase64 } },
              { text: `Analyze this Facebook ad against the product image.\\n\\nAd Copy: ${ad.ad_creative_bodies?.[0] || 'N/A'}\\nAd Title: ${ad.ad_creative_link_titles?.[0] || 'N/A'}\\n\\nReturn ONLY valid JSON:\\n{\\n  "confidence_score": number 0-100,\\n  "tier": "HIGH" | "MEDIUM" | "LOW",\\n  "visual_score": number 0-100,\\n  "copy_score": number 0-100,\\n  "landing_score": number 0-100,\\n  "offer_score": number 0-100,\\n  "explanation": "1 short sentence",\\n  "is_exact_match": boolean\\n}` }
            ];
            const result = await callGeminiJSON(geminiKey, parts);
            scoreRes = { ...scoreRes, ...result };
          } catch (e) {
            // fallback used
          }
          return { raw: ad, ...scoreRes };
        }));

        scoredAds.push(...batchScored);
        dispatch({ type: APPEND_SCORED_ADS, payload: batchScored });
        await delay(CONFIG.BATCH_DELAY_MS);
      }

      dispatch({ type: SET_SCORING_RUNNING, payload: { running: false } });
      return scoredAds;
    }"""
content = content.replace(old_run_scoring, new_run_scoring)

# Fix missing scoredAds variable definition in runScoring
content = content.replace("dispatch({ type: SET_SCORING_RUNNING, payload: { running: true, total: ads.length } });\n\n      for (let i = 0;", "dispatch({ type: SET_SCORING_RUNNING, payload: { running: true, total: ads.length } });\n      const scoredAds = [];\n\n      for (let i = 0;")

# 7. Update runSearch signature and invocations
old_run_search = """          if (ads.length === 0) {
             dispatch({ type: ADD_TOAST, payload: { id: toastId(), type: 'warning', message: COPY.SEARCH_ZERO } });
          } else {
             dispatch({ type: ADD_TOAST, payload: { id: toastId(), type: 'success', message: COPY.SEARCH_COMPLETE(ads.length, selectedKeywords.length) } });
             runScoring(dispatch, geminiKey, ads, imageBase64);
          }"""
new_run_search = """          if (ads.length === 0) {
             dispatch({ type: ADD_TOAST, payload: { id: toastId(), type: 'warning', message: COPY.SEARCH_ZERO } });
          } else {
             dispatch({ type: ADD_TOAST, payload: { id: toastId(), type: 'success', message: COPY.SEARCH_COMPLETE(ads.length, selectedKeywords.length) } });
             runScoring(dispatch, geminiKey, ads, imageBase64).then((scoredAds) => {
                 generateResearchReport(dispatch, geminiKey, scoredAds, { category, productName });
             });
          }"""
content = content.replace(old_run_search, new_run_search)

# Update the main runSearch call in the loop
old_run_search_loop = """      if (allAds.length === 0) {
        dispatch({ type: ADD_TOAST, payload: { id: toastId(), type: 'warning', message: COPY.SEARCH_ZERO } });
      } else {
        dispatch({ type: ADD_TOAST, payload: { id: toastId(), type: 'success', message: COPY.SEARCH_COMPLETE(allAds.length, keywords.length) } });
        runScoring(dispatch, geminiKey, allAds, imageBase64);
      }"""
new_run_search_loop = """      if (allAds.length === 0) {
        dispatch({ type: ADD_TOAST, payload: { id: toastId(), type: 'warning', message: COPY.SEARCH_ZERO } });
      } else {
        dispatch({ type: ADD_TOAST, payload: { id: toastId(), type: 'success', message: COPY.SEARCH_COMPLETE(allAds.length, keywords.length) } });
        runScoring(dispatch, geminiKey, allAds, imageBase64).then((scoredAds) => {
           generateResearchReport(dispatch, geminiKey, scoredAds, { category, productName });
        });
      }"""
content = content.replace(old_run_search_loop, new_run_search_loop)

# Fix generateDemoAds call with productName
content = content.replace("const ads = await generateDemoAds(geminiKey, selectedKeywords, category);", "const ads = await generateDemoAds(geminiKey, selectedKeywords, category, productName);")

# Update runSearch function signature
content = content.replace("async function runSearch(dispatch, geminiKey, fbToken, selectedKeywords, imageBase64, isDemo, category) {", "async function runSearch(dispatch, geminiKey, fbToken, selectedKeywords, imageBase64, isDemo, category, productName) {")

# Update calls to runSearch
content = content.replace("runSearch(dispatch, state.config.geminiKey, state.config.fbToken, selectedFlat, state.analysis.imageBase64, state.config.demoMode, state.analysis.result?.category);", "runSearch(dispatch, state.config.geminiKey, state.config.fbToken, selectedFlat, state.analysis.imageBase64, state.config.demoMode, state.analysis.result?.category, state.analysis.result?.product_name);")


# 8. Update ConfigPanel UI
old_config_panel = """    function ConfigPanel({ config, dispatch }) {
      const handleValidate = async () => {
        dispatch({ type: SET_CONFIG_FIELD, payload: { validating: true, geminiValid: null, fbValid: null, geminiError: null, fbError: null }});
        
        const tasks = [validateGeminiKey(config.geminiKey)];
        if (!config.demoMode) tasks.push(validateFbToken(config.fbToken));
        else tasks.push(Promise.resolve(true));

        const [gem, fb] = await Promise.allSettled(tasks);

        let geminiError = null;
        let geminiValid = false;
        if (gem.status === 'fulfilled' && gem.value) {
          geminiValid = true;
        } else {
           geminiError = gem.reason?.message === 'GEMINI_QUOTA' ? COPY.ERR_GEMINI_QUOTA : COPY.ERR_GEMINI_INVALID;
        }

        let fbError = null;
        let fbValid = false;
        if (fb.status === 'fulfilled' && fb.value) {
          fbValid = true;
        } else {
           fbError = fb.reason?.message === 'FB_PERMS' ? COPY.ERR_FB_PERMS : COPY.ERR_FB_INVALID;
        }

        dispatch({ type: SET_VALIDATION_STATE, payload: { geminiValid, fbValid, geminiError, fbError }});
      };

      return (
        <section className="bg-surface border border-border rounded-xl p-6">
          <h2 className="text-lg font-semibold mb-6 flex items-center gap-2">
            <Lucide.Settings2 className="text-accent" /> {COPY.CFG_TITLE}
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <div className="flex justify-between mb-1">
                <label className="text-sm font-medium text-text">{COPY.CFG_GEMINI_LABEL}</label>
                {config.geminiValid === true && <span className="text-teal-400 text-xs flex items-center gap-1"><Lucide.CheckCircle2 size={14}/> {COPY.CFG_VALID}</span>}
                {config.validating && <Lucide.Loader2 size={14} className="animate-spin text-subtle" />}
              </div>
              <input
                type="password"
                className="w-full bg-raised border border-border rounded p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
                value={config.geminiKey}
                onChange={e => dispatch({ type: SET_CONFIG_FIELD, payload: { geminiKey: e.target.value }})}
                placeholder="AIzaSy..."
              />
              <p className="text-xs text-subtle mt-2">{COPY.CFG_GEMINI_HINT}</p>
              {config.geminiError && <p className="text-xs text-red-400 mt-1 flex items-center gap-1"><Lucide.XCircle size={14}/> {config.geminiError}</p>}
            </div>"""

new_config_panel = """    function ConfigPanel({ config, dispatch }) {
      const handleValidate = async () => {
        dispatch({ type: SET_CONFIG_FIELD, payload: { validating: true, fbValid: null, fbError: null }});
        
        const tasks = [];
        if (!config.demoMode) tasks.push(validateFbToken(config.fbToken));
        else tasks.push(Promise.resolve(true));

        const [fb] = await Promise.allSettled(tasks);

        let fbError = null;
        let fbValid = false;
        if (fb.status === 'fulfilled' && fb.value) {
          fbValid = true;
        } else {
           fbError = fb.reason?.message === 'FB_PERMS' ? COPY.ERR_FB_PERMS : COPY.ERR_FB_INVALID;
        }

        dispatch({ type: SET_VALIDATION_STATE, payload: { fbValid, fbError }});
      };

      return (
        <section className="bg-surface border border-border rounded-xl p-6">
          <h2 className="text-lg font-semibold mb-6 flex items-center gap-2">
            <Lucide.Settings2 className="text-accent" /> {COPY.CFG_TITLE}
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <div className="flex justify-between mb-1">
                <label className="text-sm font-medium text-text">{COPY.CFG_GEMINI_LABEL}</label>
              </div>
              <div className="w-full bg-teal-500/10 border border-teal-500/20 text-teal-400 rounded p-2.5 text-sm flex items-center gap-2">
                 <Lucide.CheckCircle2 size={16} /> Gemini AI is provided automatically by Google AI Studio
              </div>
            </div>"""
content = content.replace(old_config_panel, new_config_panel)

# Update validation button disable logic
old_btn_disable = "disabled={config.validating || !config.geminiKey || (!config.demoMode && !config.fbToken)}"
new_btn_disable = "disabled={config.validating || (!config.demoMode && !config.fbToken)}"
content = content.replace(old_btn_disable, new_btn_disable)

# Update validateGeminiKey function to not be needed, but leave it just in case, wait, I can just remove it
# Let's leave it

# 9. Update Header
old_header = """          <header className="bg-surface/80 backdrop-blur-md border-b border-border sticky top-0 z-40 h-14 flex items-center px-4 sm:px-6">
             <div className="max-w-7xl mx-auto w-full flex justify-between items-center">
                <div className="flex items-center gap-2">
                   <div className="bg-accent text-white p-1 rounded-md"><Lucide.ScanSearch size={18} /></div>
                   <h1 className="font-bold tracking-tight text-lg">{COPY.APP_NAME}</h1>
                </div>
                <div className="hidden sm:block text-sm text-subtle font-medium">{COPY.APP_TAGLINE}</div>
             </div>
          </header>"""
new_header = """          <header className="bg-surface/80 backdrop-blur-md border-b border-border sticky top-0 z-40 h-14 flex items-center px-4 sm:px-6">
             <div className="max-w-7xl mx-auto w-full flex justify-between items-center">
                <div className="flex items-center gap-2">
                   <div className="bg-accent text-white p-1 rounded-md"><Lucide.ScanSearch size={18} /></div>
                   <h1 className="font-bold tracking-tight text-lg">{COPY.APP_NAME}</h1>
                   <div className="ml-4 hidden sm:flex items-center gap-2">
                     {state.serverHealth === 'ready' && <span className="bg-teal-500/10 border border-teal-500/20 text-teal-400 text-xs px-2.5 py-1 rounded-full flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse"></span> 🟢 Automation engine ready</span>}
                     {state.serverHealth === 'demo_only' && <span className="bg-amber-500/10 border border-amber-500/20 text-amber-500 text-xs px-2.5 py-1 rounded-full flex items-center gap-1.5">🟡 Demo Mode active — real search requires server.js</span>}
                   </div>
                </div>
                <div className="hidden sm:block text-sm text-subtle font-medium">{COPY.APP_TAGLINE}</div>
             </div>
          </header>"""
content = content.replace(old_header, new_header)

# 10. Update App component with useEffect for health check
old_app = """    function App() {
      const [state, dispatch] = useReducer(reducer, INITIAL_STATE);

      // Scroll to top on page change
      useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, [state.display.page]);"""
new_app = """    function App() {
      const [state, dispatch] = useReducer(reducer, INITIAL_STATE);

      useEffect(() => {
        fetch('/api/health')
          .then(res => res.ok ? res.json() : Promise.reject())
          .then(() => dispatch({ type: 'SET_SERVER_HEALTH', payload: 'ready' }))
          .catch(() => dispatch({ type: 'SET_SERVER_HEALTH', payload: 'demo_only' }));
      }, []);

      // Scroll to top on page change
      useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, [state.display.page]);"""
content = content.replace(old_app, new_app)

# 11. Add Research Report Panel UI
report_ui = """
          {/* Research Report Panel */}
          {state.report.generating && (
            <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 mb-8">
              <div className="bg-surface border border-border rounded-xl p-6">
                <h3 className="text-lg font-semibold flex items-center gap-2 mb-4"><Lucide.Loader2 size={18} className="animate-spin text-accent" /> 📊 Market Intelligence Report Generating...</h3>
                <SkeletonBlock h="h-4" w="w-3/4" className="mb-2" />
                <SkeletonBlock h="h-4" w="w-1/2" className="mb-2" />
                <SkeletonBlock h="h-4" w="w-full" className="mb-2" />
              </div>
            </div>
          )}
          {state.report.error && (
            <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 mb-8">
              <div className="bg-red-500/10 border border-red-500/20 text-red-500 rounded-xl p-6">
                <h3 className="text-lg font-semibold flex items-center gap-2 mb-2"><Lucide.AlertTriangle size={18} /> Error Generating Report</h3>
                <p className="text-sm">{state.report.error}</p>
              </div>
            </div>
          )}
          {state.report.data && (
            <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 mb-8 animate-fade-slide">
              <div className="bg-surface border border-border rounded-xl p-6 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-1 bg-accent h-full"></div>
                <h3 className="text-xl font-bold flex items-center gap-2 mb-6"><span className="text-xl">📊</span> Market Intelligence Report</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div>
                    <h4 className="text-sm font-semibold text-subtle uppercase tracking-wider mb-2">Market Saturation</h4>
                    <div className="flex items-center gap-3 mb-6">
                       <span className={`px-3 py-1 rounded text-sm font-bold ${state.report.data.market_saturation === 'HIGH' ? 'bg-red-500/20 text-red-400' : state.report.data.market_saturation === 'MEDIUM' ? 'bg-amber-500/20 text-amber-400' : 'bg-teal-500/20 text-teal-400'}`}>
                         {state.report.data.market_saturation || 'UNKNOWN'}
                       </span>
                    </div>

                    <h4 className="text-sm font-semibold text-subtle uppercase tracking-wider mb-2">Competition Summary</h4>
                    <p className="text-sm leading-relaxed mb-6">{state.report.data.competition_summary}</p>
                  </div>
                  
                  <div>
                    <h4 className="text-sm font-semibold text-subtle uppercase tracking-wider mb-2">Top Marketing Angles</h4>
                    <ul className="list-disc pl-5 text-sm space-y-1.5 mb-6 text-text">
                       {(state.report.data.top_angles || []).map((angle, i) => (
                         <li key={i}>{angle}</li>
                       ))}
                    </ul>

                    <h4 className="text-sm font-semibold text-subtle uppercase tracking-wider mb-2">Market Gap</h4>
                    <p className="text-sm text-accent leading-relaxed bg-accent/10 p-3 rounded mb-6">{state.report.data.market_gap}</p>
                  </div>
                </div>

                <div className="border-t border-border pt-5 mt-2">
                   <h4 className="text-sm font-semibold text-subtle uppercase tracking-wider mb-2">Recommendation</h4>
                   <p className="text-sm leading-relaxed font-medium">{state.report.data.recommendation}</p>
                </div>
              </div>
            </div>
          )}
"""

old_results_grid = """          {/* Results Grid */}
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 flex-1">
             <Module4 state={state} dispatch={dispatch} />
          </div>"""
new_results_grid = """          {/* Results Grid */}
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 flex-1 mb-8">
             <Module4 state={state} dispatch={dispatch} />
          </div>
""" + report_ui
content = content.replace(old_results_grid, new_results_grid)

with open('index.html', 'w') as f:
    f.write(content)
