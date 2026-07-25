const fs = require('fs');
let index = fs.readFileSync('index.html', 'utf8');

const oldGemini = `    async function callGeminiJSON(parts, retries = 5, delayMs = 5000) {
      for (let attempt = 1; attempt <= retries; attempt++) {
        try {
          const response = await fetch('/api/gemini', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ parts })
          });
          if (!response.ok) {
            const err = await response.json();
            if (response.status === 500 && err.error && err.error.includes('429')) {
                throw new Error('RateLimit');
            }
            throw new Error(err.error || 'Gemini API Error');
          }
          const data = await response.json();
          let text = data.text;      
          try {
            text = text.replace(/^\\\`\\\`\\\`json\\s*/m, "").replace(/\\\`\\\`\\\`\\s*$/m, "").trim();
            const jsonMatch = text.match(/\\[[\\s\\S]*\\]|\\{[\\s\\S]*\\}/);
            if (jsonMatch) return JSON.parse(jsonMatch[0]);
            return JSON.parse(text);
          } catch (e) {
            console.error("Failed to parse JSON:", text);
            throw new Error("AI returned invalid JSON");
          }
        } catch (error) {
           if ((error.message === 'RateLimit' || error.message.includes('429') || error.message === 'Failed to fetch' || error.message.includes('fetch')) && attempt < retries) {
             console.log(\`Rate limit hit, retrying in \${delayMs}ms...\`);
             await new Promise(resolve => setTimeout(resolve, delayMs));
             delayMs *= 2;
           } else {
             throw error;
           }
        }
      }
    }`;

const newGemini = `    async function callGeminiJSON(parts, retries = 5, delayMs = 5000) {
      for (let attempt = 1; attempt <= retries; attempt++) {
        try {
          const response = await fetch('/api/gemini', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ parts })
          });
          if (!response.ok) {
            const errText = await response.text();
            let err = { error: errText };
            try { err = JSON.parse(errText); } catch(e){}
            
            if (response.status === 500 && err.error && err.error.includes('429')) {
                throw new Error('RateLimit');
            }
            throw new Error(err.error || 'Gemini API Error');
          }
          
          const rawText = await response.text();
          let data;
          try {
            data = JSON.parse(rawText);
          } catch (e) {
            throw new Error('Failed to parse response JSON from server');
          }
          
          let text = data.text;      
          try {
            text = text.replace(/^\\\`\\\`\\\`json\\s*/m, "").replace(/\\\`\\\`\\\`\\s*$/m, "").trim();
            const jsonMatch = text.match(/\\[[\\s\\S]*\\]|\\{[\\s\\S]*\\}/);
            if (jsonMatch) return JSON.parse(jsonMatch[0]);
            return JSON.parse(text);
          } catch (e) {
            console.error("Failed to parse JSON from AI:", text);
            throw new Error("AI returned invalid JSON");
          }
        } catch (error) {
           if ((error.message === 'RateLimit' || error.message.includes('429') || error.message === 'Failed to fetch' || error.message.includes('fetch') || error.message.includes('parse response JSON') || error.message.includes('AI returned invalid JSON') || error.message.includes('502') || error.message.includes('504')) && attempt < retries) {
             console.log(\`Retryable error (\${error.message}), retrying in \${delayMs}ms...\`);
             await new Promise(resolve => setTimeout(resolve, delayMs));
             delayMs *= 1.5;
           } else {
             throw error;
           }
        }
      }
    }`;

index = index.replace(oldGemini, newGemini);
fs.writeFileSync('index.html', index);
console.log('patched retry to be super robust');
