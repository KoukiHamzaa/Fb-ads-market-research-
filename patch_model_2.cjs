const fs = require('fs');
let server = fs.readFileSync('server.ts', 'utf8');
server = server.replace(/model: 'gemini-2.5-flash-lite'/, "model: 'gemini-3.5-flash'");
fs.writeFileSync('server.ts', server);
console.log('patched model 2');
