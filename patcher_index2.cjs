const fs = require('fs');

let index = fs.readFileSync('index.html', 'utf8');

// Replace @media print CSS block
index = index.replace("</style>", `
      @media print {
        body.printing header,
        body.printing .upload-zone,
        body.printing .settings-panel,
        body.printing .agent-pipeline,
        body.printing .filters-bar,
        body.printing .pagination,
        body.printing .toast-manager,
        body.printing button:not(.report-content),
        body.printing .bg-raised.hover\\:bg-border {
          display: none !important;
        }
        body.printing {
          background: white !important;
          color: black !important;
        }
        body.printing .bg-surface, body.printing .bg-raised {
          background: white !important;
          border-color: #ddd !important;
        }
        body.printing .text-text, body.printing .text-subtle, body.printing .text-accent {
          color: black !important;
        }
        @page { margin: 20mm; }
        body.printing .print-page-break {
          page-break-before: always;
        }
        body.printing .grid {
          grid-template-columns: 1fr 1fr !important;
        }
      }
    </style>`);

// Now replace ResultsGrid.
// First let's find it.
const resultsGridStart = index.indexOf("function ResultsGrid({ scoredAds, view }) {");
let temp = index.substring(resultsGridStart);
const resultsGridEnd = temp.indexOf("\n    }\n") + 6;
const oldResultsGrid = temp.substring(0, resultsGridEnd);

const newResultsGrid = `function FiltersBar({ filters, dispatch }) {
      return (
        <div className="filters-bar flex flex-wrap items-center gap-4 mb-6 p-4 bg-surface border border-border rounded-xl">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-subtle uppercase tracking-wider">Sort</span>
            <div className="flex bg-raised rounded-lg p-1">
              <button onClick={() => dispatch({type: 'SET_FILTER', payload: {sortBy: 'score_desc'}})} className={\`px-3 py-1 text-xs font-medium rounded-md transition-colors \${filters.sortBy === 'score_desc' ? 'bg-accent text-white' : 'text-subtle hover:text-text'}\`}>Confidence ↓</button>
              <button onClick={() => dispatch({type: 'SET_FILTER', payload: {sortBy: 'score_asc'}})} className={\`px-3 py-1 text-xs font-medium rounded-md transition-colors \${filters.sortBy === 'score_asc' ? 'bg-accent text-white' : 'text-subtle hover:text-text'}\`}>Confidence ↑</button>
              <button onClick={() => dispatch({type: 'SET_FILTER', payload: {sortBy: 'date_desc'}})} className={\`px-3 py-1 text-xs font-medium rounded-md transition-colors \${filters.sortBy === 'date_desc' ? 'bg-accent text-white' : 'text-subtle hover:text-text'}\`}>Date ↓</button>
            </div>
          </div>
          <div className="w-px h-6 bg-border mx-2"></div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-subtle uppercase tracking-wider">Tier</span>
            <div className="flex bg-raised rounded-lg p-1">
              {['ALL', 'HIGH', 'MEDIUM', 'LOW'].map(t => (
                <button key={t} onClick={() => dispatch({type: 'SET_FILTER', payload: {tier: t}})} className={\`px-3 py-1 text-xs font-medium rounded-md transition-colors \${filters.tier === t ? 'bg-accent text-white' : 'text-subtle hover:text-text'}\`}>{t}</button>
              ))}
            </div>
          </div>
          <div className="ml-auto">
            <button onClick={() => dispatch({type: 'SET_FILTER', payload: {tier: 'ALL', sortBy: 'score_desc'}})} className="text-xs text-subtle hover:text-text flex items-center gap-1"><XCircle size={14}/> Reset</button>
          </div>
        </div>
      );
    }

    function ResultsGrid({ scoredAds, view, filters, page, dispatch }) {
      const [expandedReasons, setExpandedReasons] = useState({});
      const toggleReasons = (i) => setExpandedReasons(prev => ({...prev, [i]: !prev[i]}));

      if (!scoredAds || scoredAds.length === 0) {
        return (
          <div className="py-24 flex flex-col items-center justify-center text-center border border-dashed border-border rounded-xl">
            <Search size={48} className="text-subtle mb-4" />
            <h3 className="text-xl font-bold mb-2">No competitors found</h3>
            <p className="text-subtle mb-6 max-w-md">Try enabling Demo Mode or broadening your search keywords.</p>
            <button onClick={() => {
              dispatch({ type: 'SET_DEMO_MODE', payload: true });
              dispatch({ type: 'SET_APP_STATUS', payload: 'idle' });
              dispatch({ type: 'SET_IMAGE', payload: { file: null, base64: '', preview: '' }});
            }} className="bg-accent hover:bg-accent/90 text-white font-medium py-2 px-6 rounded-lg transition-colors">
              Try Demo Mode
            </button>
          </div>
        );
      }

      const filtered = useMemo(() => {
        let ads = [...scoredAds];
        if (filters.tier !== 'ALL') ads = ads.filter(a => a.tier === filters.tier);
        if (filters.sortBy === 'score_desc') ads.sort((a,b) => b.confidence_score - a.confidence_score);
        if (filters.sortBy === 'score_asc') ads.sort((a,b) => a.confidence_score - b.confidence_score);
        if (filters.sortBy === 'date_desc') ads.sort((a,b) => new Date(b.raw?.ad_delivery_start_time||0).getTime() - new Date(a.raw?.ad_delivery_start_time||0).getTime());
        return ads;
      }, [scoredAds, filters]);

      const high = filtered.filter(a => a.tier === 'HIGH').length;
      const medium = filtered.filter(a => a.tier === 'MEDIUM').length;
      const low = filtered.filter(a => a.tier === 'LOW').length;
      const exact = filtered.filter(a => a.is_exact_match).length;

      const RESULTS_PER_PAGE = 24;
      const totalPages = Math.ceil(filtered.length / RESULTS_PER_PAGE);
      const paginatedAds = filtered.slice((page - 1) * RESULTS_PER_PAGE, page * RESULTS_PER_PAGE);

      return (
        <div className="mb-12 print-page-break" id="results-grid">
          <FiltersBar filters={filters} dispatch={dispatch} />
          
          <div className="flex items-center justify-between mb-6">
            <div className="text-sm font-medium text-subtle">
              Found {filtered.length} ads · <span className="font-mono text-teal">{high} HIGH</span> · <span className="font-mono text-amber">{medium} MEDIUM</span> · <span className="font-mono text-muted">{low} LOW</span> · <span className="font-mono text-accent">{exact} Exact Matches</span> · Sorted by: {filters.sortBy === 'score_desc' ? 'Confidence ↓' : filters.sortBy === 'score_asc' ? 'Confidence ↑' : 'Date ↓'}
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {paginatedAds.map((ad, i) => (
              <div key={i} className="animate-fade-in bg-surface border border-border rounded-xl overflow-hidden hover:border-accent/50 transition-colors flex flex-col relative" style={{animationDelay: \`\${i*40}ms\`}}>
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
                     
                     <button onClick={() => toggleReasons(i)} className="text-[11px] text-subtle hover:text-text font-medium flex items-center gap-1">
                       {expandedReasons[i] ? 'Hide reasons ▴' : 'Show reasons ▾'}
                     </button>
                     {expandedReasons[i] && (
                       <ul className="text-[11px] text-subtle space-y-1 mt-1 pl-2">
                         {ad.match_reasons?.map((reason, rIdx) => (
                           <li key={rIdx} className="flex items-start gap-1"><span className="text-teal mt-0.5">•</span> <span>{reason}</span></li>
                         ))}
                       </ul>
                     )}

                     <div className="flex h-1.5 rounded-full overflow-hidden w-full bg-raised">
                       <div style={{width: \`\${(ad.visual_score / 100) * 100}%\`}} className="bg-[#6C63FF]" title="Visual Score"></div>
                       <div style={{width: \`\${(ad.copy_score / 100) * 100}%\`}} className="bg-[#00D4AA]" title="Copy Score"></div>
                       <div style={{width: \`\${(ad.landing_score / 100) * 100}%\`}} className="bg-[#F59E0B]" title="Landing Score"></div>
                       <div style={{width: \`\${(ad.intent_score / 100) * 100}%\`}} className="bg-[#3B82F6]" title="Intent Score"></div>
                       <div style={{width: \`\${(ad.audience_score / 100) * 100}%\`}} className="bg-[#6B7280]" title="Audience Score"></div>
                     </div>

                     <div className="flex gap-2">
                       <a href={\`https://facebook.com/ads/library/?id=\${ad.raw.id}\`} target="_blank" className="flex-1 bg-raised hover:bg-border text-center py-1.5 rounded text-xs font-medium transition-colors">View Ad ↗</a>
                       {ad.raw.landing_page_url && <a href={ad.raw.landing_page_url} target="_blank" className="flex-1 bg-raised hover:bg-border text-center py-1.5 rounded text-xs font-medium transition-colors">Landing ↗</a>}
                     </div>
                   </div>
                </div>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="pagination flex flex-col items-center mt-10">
              <div className="flex items-center gap-2">
                <button onClick={() => { dispatch({type: 'SET_PAGE', payload: Math.max(1, page - 1)}); window.scrollTo({top: document.getElementById('results-grid').offsetTop - 20, behavior: 'smooth'}); }} disabled={page === 1} className="p-2 rounded-lg bg-surface border border-border disabled:opacity-50 hover:bg-raised transition-colors">
                  <ChevronUp className="rotate-[-90deg]" size={16} />
                </button>
                <span className="text-sm font-medium px-4">Page {page} of {totalPages}</span>
                <button onClick={() => { dispatch({type: 'SET_PAGE', payload: Math.min(totalPages, page + 1)}); window.scrollTo({top: document.getElementById('results-grid').offsetTop - 20, behavior: 'smooth'}); }} disabled={page === totalPages} className="p-2 rounded-lg bg-surface border border-border disabled:opacity-50 hover:bg-raised transition-colors">
                  <ChevronDown className="rotate-[-90deg]" size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
      );
    }`;

index = index.replace(oldResultsGrid, newResultsGrid);

fs.writeFileSync('index.html', index);
console.log('index.html patched 2/3');
