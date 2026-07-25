const fs = require('fs');
let index = fs.readFileSync('index.html', 'utf8');

const oldComplete = `{state.appStatus === 'complete' && (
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
            )}`;

const newComplete = `{state.appStatus === 'complete' && (
              <div className="animate-fade-in">
                <div className="flex items-center justify-between mb-8 pb-4 border-b border-border">
                  <div className="flex items-center gap-4">
                     <img src={state.image.preview} className="w-12 h-12 rounded object-cover border border-border" />
                     <div>
                       <h2 className="font-bold">{(state.agents.vision.result ? state.agents.vision.result.product_name : null)}</h2>
                       <div className="text-xs text-subtle">{(state.agents.vision.result ? state.agents.vision.result.category : null)}</div>
                     </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button onClick={() => {
                      const date = new Date().toLocaleDateString();
                      const product = state.agents.vision.result ? state.agents.vision.result.product_name : 'Report';
                      const originalTitle = document.title;
                      document.title = \`AdScope Report — \${product} — \${date}\`;
                      document.body.classList.add('printing');
                      window.print();
                      setTimeout(() => {
                        document.body.classList.remove('printing');
                        document.title = originalTitle;
                      }, 100);
                    }} className="report-content text-sm bg-accent hover:bg-accent/90 text-white px-4 py-2 rounded font-medium transition-colors flex items-center gap-2">
                      Download PDF Report
                    </button>
                    <button onClick={() => {
                       dispatch({ type: 'SET_APP_STATUS', payload: 'idle' });
                       dispatch({ type: 'SET_IMAGE', payload: { file: null, base64: '', preview: '' }});
                    }} className="text-sm bg-raised hover:bg-border px-4 py-2 rounded font-medium transition-colors">Start New Research</button>
                  </div>
                </div>
                <ReportPanel report={state.report} />
                <ResultsGrid scoredAds={state.scoredAds} view={state.results.view} filters={state.results.filters} page={state.results.page} dispatch={dispatch} />
              </div>
            )}`;

if(index.includes(oldComplete)) {
  index = index.replace(oldComplete, newComplete);
  fs.writeFileSync('index.html', index);
  console.log('App successfully replaced');
} else {
  console.log('Could not find old string.');
}
