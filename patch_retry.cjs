const fs = require('fs');

let index = fs.readFileSync('index.html', 'utf8');

const oldGemini = `    async function callGeminiJSON(parts) {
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
        text = text.replace(/^\\\`\\\`\\\`json\\s*/m, "").replace(/\\\`\\\`\\\`\\s*$/m, "").trim();
        const jsonMatch = text.match(/\\[[\\s\\S]*\\]|\\{[\\s\\S]*\\}/);
        if (jsonMatch) return JSON.parse(jsonMatch[0]);
        return JSON.parse(text);
      } catch (e) {
        console.error("Failed to parse JSON:", text);
        throw new Error("AI returned invalid JSON");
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
           if ((error.message === 'RateLimit' || error.message.includes('429')) && attempt < retries) {
             console.log(\`Rate limit hit, retrying in \${delayMs}ms...\`);
             await new Promise(resolve => setTimeout(resolve, delayMs));
             delayMs *= 2;
           } else {
             throw error;
           }
        }
      }
    }`;

index = index.replace(oldGemini, newGemini);
fs.writeFileSync('index.html', index);
console.log('patched retry in index.html');
