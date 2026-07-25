const fs = require('fs');

let index = fs.readFileSync('index.html', 'utf8');

const oldStart = `    async function startResearch(keywords, sessionId, settings) {
      const res = await fetch('/api/research/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keywords, sessionId, settings })
      });
      if (!res.ok) throw new Error('Server unreachable');
      return res.json();
    }`;

const newStart = `    async function startResearch(keywords, sessionId, settings, retries = 3) {
      for (let attempt = 1; attempt <= retries; attempt++) {
        try {
          const res = await fetch('/api/research/start', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ keywords, sessionId, settings })
          });
          if (!res.ok) throw new Error('Server unreachable');
          return await res.json();
        } catch(error) {
          if (attempt === retries) throw error;
          await new Promise(r => setTimeout(r, 2000 * attempt));
        }
      }
    }`;

index = index.replace(oldStart, newStart);
fs.writeFileSync('index.html', index);
console.log('patched startResearch');
