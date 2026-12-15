const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const swaggerSpec = require('./config/swagger');
const routes = require('./routes');
const errorHandler = require('./middlewares/errorMiddleware');
const AppError = require('./utils/AppError');

const app = express();

// Di belakang proxy (Vercel, Render, Nginx) agar IP asli client terbaca,
// dibutuhkan oleh rate limiter di endpoint external callback.
app.set('trust proxy', 1);

// CSP helmet dimatikan khusus halaman Swagger UI agar asetnya bisa dimuat.
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Express 5 tidak lagi mengisi req.body = {} saat request tidak punya body.
// Pastikan selalu berupa objek agar validasi menghasilkan 400, bukan crash 500.
app.use((req, res, next) => {
  if (req.body === undefined) req.body = {};
  next();
});

app.get('/', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'School Inventory System API is running.',
    docs: '/api-docs',
  });
});

app.get('/api-docs.json', (req, res) => res.json(swaggerSpec));
// Halaman Swagger UI. Aset CSS/JS diambil dari CDN supaya tetap tampil
// di hosting serverless seperti Vercel (file statis di node_modules tidak ikut ter-deploy).
const SWAGGER_UI_VERSION = '5.36.0';
const swaggerHtml = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>School Inventory API - Swagger</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@${SWAGGER_UI_VERSION}/swagger-ui.css" />
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@${SWAGGER_UI_VERSION}/swagger-ui-bundle.js"></script>
  <script>
    window.ui = SwaggerUIBundle({
      url: '/api-docs.json',
      dom_id: '#swagger-ui',
      persistAuthorization: true,
    });
  </script>
</body>
</html>`;

app.get(['/api-docs', '/api-docs/'], (req, res) => {
  res.type('html').send(swaggerHtml);
});
app.use('/api', routes);

app.use((req, res, next) => {
  next(new AppError(`Endpoint ${req.originalUrl} tidak ditemukan pada server ini.`, 404));
});

app.use(errorHandler);

module.exports = app;