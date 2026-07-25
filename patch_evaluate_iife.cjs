const fs = require('fs');

let server = fs.readFileSync('server.ts', 'utf8');

server = server.replace(/const ads = await page\.evaluate\(\`\(\) => \{/g, 'const ads = await page.evaluate(`(() => {');
server = server.replace(/return results;\n      \}\`\);/g, 'return results;\n      })()`);');

server = server.replace(/const data = await page\.evaluate\(\`\(\) => \{/g, 'const data = await page.evaluate(`(() => {');
server = server.replace(/marketingClaims\n      \};\n    \}\`\);/g, 'marketingClaims\n      };\n    })()`);');

server = server.replace(/await page\.evaluate\('\(\) => window\.scrollBy\(0, window\.innerHeight\)'\);/g, "await page.evaluate('(() => window.scrollBy(0, window.innerHeight))()');");

fs.writeFileSync('server.ts', server);
console.log('patched to IIFE');
