const express = require('express');
const path = require('node:path');

const app = express();
const PORT = 3000;
const HOST = '0.0.0.0';
const distDir = path.join(__dirname, 'dist');

app.disable('x-powered-by');

app.use(
  express.static(distDir, {
    index: 'index.html',
    extensions: ['html'],
    etag: true,
    maxAge: 0,
  })
);

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return next();
  }
  if (path.extname(req.path)) {
    return res.status(404).send('Not found');
  }
  res.sendFile(path.join(distDir, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`BallZ arcade listening at http://${HOST}:${PORT}`);
});
