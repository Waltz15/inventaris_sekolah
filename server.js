require('dotenv').config();

const REQUIRED_ENV = ['MONGO_URI', 'JWT_SECRET', 'EXTERNAL_API_KEY'];
const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
if (missing.length > 0) {
  console.error(`Environment variable wajib belum diisi: ${missing.join(', ')}. Salin .env.example menjadi .env.`);
  process.exit(1);
}

const app = require('./src/app');
const connectDB = require('./src/config/db');
const { markOverdueLoans } = require('./src/services/loanService');

const PORT = process.env.PORT || 3000;
const OVERDUE_CHECK_MINUTES = Number(process.env.OVERDUE_CHECK_INTERVAL_MINUTES) || 60;

const runOverdueCheck = async () => {
  try {
    const count = await markOverdueLoans();
    if (count > 0) console.log(`[OVERDUE] ${count} peminjaman ditandai overdue.`);
  } catch (err) {
    console.error('[OVERDUE] Gagal mengecek peminjaman overdue:', err.message);
  }
};

const start = async () => {
  try {
    await connectDB();
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    console.log(`Server berjalan di http://localhost:${PORT}`);
    console.log(`Dokumentasi API (Swagger): http://localhost:${PORT}/api-docs`);
  });

  // Job berkala: tandai peminjaman yang lewat jatuh tempo sebagai overdue.
  await runOverdueCheck();
  const timer = setInterval(runOverdueCheck, OVERDUE_CHECK_MINUTES * 60 * 1000);

  const shutdown = (signal) => {
    console.log(`${signal} diterima, mematikan server...`);
    clearInterval(timer);
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

process.on('unhandledRejection', (err) => {
  console.error('UNHANDLED REJECTION:', err);
  process.exit(1);
});

start();
