const fs = require('fs');

let index = fs.readFileSync('index.html', 'utf8');

const oldSimilarity = `        // 4. Similarity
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
        }`;

const newSimilarity = `        // 4. Similarity
        dispatch({ type: 'SET_AGENT_STATUS', agent: 'similarity', status: 'running' });
        const scored = [];
        for (let i = 0; i < rawAds.length; i++) {
          const ad = rawAds[i];
          dispatch({ type: 'SET_SIMILARITY_PROGRESS', payload: { current: i + 1, total: rawAds.length }});
          let landingData = null;
          if (ad.landing_page_url && state.serverStatus === 'online') {
            landingData = await extractLandingPage(ad.landing_page_url);
          }
          try {
            const score = await runSimilarityAgent(state.image.base64, state.image.mimeType, ad, landingData, visionResult);
            const result = { raw: ad, ...score };
            scored.push(result);
            dispatch({ type: 'APPEND_SCORED_ADS', payload: [result] });
          } catch (e) {
            const result = { raw: ad, confidence_score: 0, tier: 'LOW', explanation: 'Scoring unavailable', match_reasons: [], is_exact_match: false, visual_score: 0, copy_score: 0, landing_score: 0, intent_score: 0, audience_score: 0 };
            scored.push(result);
            dispatch({ type: 'APPEND_SCORED_ADS', payload: [result] });
          }
          await delay(2000); // Wait 2s between requests to avoid rate limits
        }`;

index = index.replace(oldSimilarity, newSimilarity);
fs.writeFileSync('index.html', index);
console.log('patched similarity sequential');
