const fs = require('fs');

let index = fs.readFileSync('index.html', 'utf8');

// BUG 1
index = index.replace(
  "Landing features: ${(landingData && landingData.features ? landingData.features.join : null)(', ') || 'N/A'}",
  "Landing features: ${landingData?.features?.join(', ') || 'N/A'}"
);

// BUG 2
const oldJSONSchema = `Score this competitor. Return ONLY valid JSON:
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
Rules: confidence_score = sum of all scores. HIGH>=70, MEDIUM 40-69, LOW<40.\` }`;

const newJSONSchema = `Score this competitor on these dimensions:
- visual_score: integer 0-25 (visual product similarity)
- copy_score: integer 0-25 (ad copy relevance)
- landing_score: integer 0-20 (landing page match)
- intent_score: integer 0-15 (buyer intent match)
- audience_score: integer 0-15 (target audience overlap)
- confidence_score: integer 0-100 (must equal sum of above)
- tier: string "HIGH" if >=70, "MEDIUM" if 40-69, "LOW" if <40
- is_exact_match: boolean, true only if same product variant
- match_reasons: array of specific strings explaining the match
- explanation: string, 2-3 sentences referencing specific product details

Return ONLY this JSON with no comments, no markdown:
{
  "visual_score": <integer>,
  "copy_score": <integer>,
  "landing_score": <integer>,
  "intent_score": <integer>,
  "audience_score": <integer>,
  "confidence_score": <integer>,
  "tier": "<HIGH|MEDIUM|LOW>",
  "is_exact_match": <boolean>,
  "match_reasons": ["<reason1>", "<reason2>"],
  "explanation": "<explanation>"
}\` }`;

index = index.replace(oldJSONSchema, newJSONSchema);

// BUG 3: Add SET_FILTER and SET_PAGE
index = index.replace(
  "case 'SET_VIEW':\n          return { ...state, results: { ...state.results, view: action.payload } };",
  "case 'SET_VIEW':\n          return { ...state, results: { ...state.results, view: action.payload } };\n        case 'SET_FILTER':\n          return { ...state, results: { ...state.results, filters: { ...state.results.filters, ...action.payload }, page: 1 }};\n        case 'SET_PAGE':\n          return { ...state, results: { ...state.results, page: action.payload }};"
);

fs.writeFileSync('index.html', index);
console.log('index.html patched 1/3');
