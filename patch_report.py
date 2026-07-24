import re

with open('index.html', 'r') as f:
    content = f.read()

# I need to add a local state to toggle the report. Since it's inside the App component, I can't just use `useState` easily unless I extract it or use it right there if it's rendered inline.
# Let's extract the Research Report into a component <ResearchReport report={state.report} />

report_component = """
    function ResearchReport({ report }) {
      const [collapsed, setCollapsed] = useState(false);

      if (!report.generating && !report.error && !report.data) return null;

      if (report.generating) {
        return (
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 mb-8">
            <div className="bg-surface border border-border rounded-xl p-6">
              <h3 className="text-lg font-semibold flex items-center gap-2 mb-4"><Lucide.Loader2 size={18} className="animate-spin text-accent" /> 📊 Market Intelligence Report Generating...</h3>
              <SkeletonBlock h="h-4" w="w-3/4" className="mb-2" />
              <SkeletonBlock h="h-4" w="w-1/2" className="mb-2" />
              <SkeletonBlock h="h-4" w="w-full" className="mb-2" />
            </div>
          </div>
        );
      }

      if (report.error) {
        return (
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 mb-8">
            <div className="bg-red-500/10 border border-red-500/20 text-red-500 rounded-xl p-6">
              <h3 className="text-lg font-semibold flex items-center gap-2 mb-2"><Lucide.AlertTriangle size={18} /> Error Generating Report</h3>
              <p className="text-sm">{report.error}</p>
            </div>
          </div>
        );
      }

      return (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 mb-8 animate-fade-slide">
          <div className="bg-surface border border-border rounded-xl p-6 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-1 bg-accent h-full"></div>
            
            <button 
               onClick={() => setCollapsed(!collapsed)}
               className="w-full flex items-center justify-between text-left focus:outline-none focus:ring-2 focus:ring-accent rounded transition-colors group"
            >
              <h3 className="text-xl font-bold flex items-center gap-2"><span className="text-xl">📊</span> Market Intelligence Report</h3>
              <div className="text-subtle group-hover:text-text transition-colors p-1 bg-raised rounded">
                {collapsed ? <Lucide.ChevronDown size={20} /> : <Lucide.ChevronUp size={20} />}
              </div>
            </button>
            
            {!collapsed && (
              <div className="mt-6 border-t border-border/50 pt-6 animate-fade-slide">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div>
                    <h4 className="text-sm font-semibold text-subtle uppercase tracking-wider mb-2">Market Saturation</h4>
                    <div className="flex items-center gap-3 mb-6">
                       <span className={`px-3 py-1 rounded text-sm font-bold ${report.data.market_saturation === 'HIGH' ? 'bg-red-500/20 text-red-400' : report.data.market_saturation === 'MEDIUM' ? 'bg-amber-500/20 text-amber-400' : 'bg-teal-500/20 text-teal-400'}`}>
                         {report.data.market_saturation || 'UNKNOWN'}
                       </span>
                    </div>

                    <h4 className="text-sm font-semibold text-subtle uppercase tracking-wider mb-2">Competition Summary</h4>
                    <p className="text-sm leading-relaxed mb-6">{report.data.competition_summary}</p>
                  </div>
                  
                  <div>
                    <h4 className="text-sm font-semibold text-subtle uppercase tracking-wider mb-2">Top Marketing Angles</h4>
                    <ul className="list-disc pl-5 text-sm space-y-1.5 mb-6 text-text">
                       {(report.data.top_angles || []).map((angle, i) => (
                         <li key={i}>{angle}</li>
                       ))}
                    </ul>

                    <h4 className="text-sm font-semibold text-subtle uppercase tracking-wider mb-2">Market Gap</h4>
                    <p className="text-sm text-accent leading-relaxed bg-accent/10 p-3 rounded mb-6">{report.data.market_gap}</p>
                  </div>
                </div>

                <div className="border-t border-border pt-5 mt-2">
                   <h4 className="text-sm font-semibold text-subtle uppercase tracking-wider mb-2">Recommendation</h4>
                   <p className="text-sm leading-relaxed font-medium">{report.data.recommendation}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      );
    }
"""

old_report_ui_regex = re.compile(r'\{\/\* Research Report Panel \*\/.*?\}\)\}', re.DOTALL)
content = old_report_ui_regex.sub('<ResearchReport report={state.report} />', content)

# Inject the component right before the App component
content = content.replace('function App() {', report_component + '\n    function App() {')

with open('index.html', 'w') as f:
    f.write(content)
