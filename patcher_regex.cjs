const fs = require('fs');
let index = fs.readFileSync('index.html', 'utf8');

const regex = /<button onClick=\{\(\) => \{\s*dispatch\(\{ type: 'SET_APP_STATUS', payload: 'idle' \}\);\s*dispatch\(\{ type: 'SET_IMAGE', payload: \{ file: null, base64: '', preview: '' \}\}\);\s*\}\} className="text-sm bg-raised hover:bg-border px-4 py-2 rounded font-medium transition-colors">Start New Research<\/button>\s*<\/div>\s*<ReportPanel report=\{state\.report\} \/>\s*<ResultsGrid scoredAds=\{state\.scoredAds\} view=\{state\.results\.view\} \/>/;

const replacement = `<div className="flex items-center gap-3">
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
                <ResultsGrid scoredAds={state.scoredAds} view={state.results.view} filters={state.results.filters} page={state.results.page} dispatch={dispatch} />`;

index = index.replace(regex, replacement);
fs.writeFileSync('index.html', index);
console.log('regex patch done');
