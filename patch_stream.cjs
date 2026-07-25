const fs = require('fs');

let server = fs.readFileSync('server.ts', 'utf8');

const oldStream = `  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  session.clients.push(res);
  req.on('close', () => {
    session.clients = session.clients.filter(c => c !== res);
  });
});`;

const newStream = `  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  session.clients.push(res);
  
  // Keep-alive interval
  const keepAlive = setInterval(() => {
    res.write(': keepalive\\n\\n');
  }, 15000);
  
  req.on('close', () => {
    clearInterval(keepAlive);
    session.clients = session.clients.filter(c => c !== res);
  });
});`;

server = server.replace(oldStream, newStream);
fs.writeFileSync('server.ts', server);
console.log('patched stream keep-alive');
