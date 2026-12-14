const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./config/swagger');
const routes = require('./routes');
const errorHandler = require('./middlewares/errorMiddleware');
const AppError = require('./utils/AppError');

const app = express();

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
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, { swaggerOptions: { persistAuthorization: true } }));
app.use('/api', routes);

app.use((req, res, next) => {
  next(new AppError(`Endpoint ${req.originalUrl} tidak ditemukan pada server ini.`, 404));
});

app.use(errorHandler);

module.exports = app;