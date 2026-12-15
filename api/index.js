/**
 * Entry point untuk Vercel (serverless function).
 * Di Vercel tidak ada app.listen(): setiap request diteruskan ke Express app di sini.
 * Untuk menjalankan di komputer sendiri tetap pakai `npm start` / `npm run dev` (server.js).
 */
const app = require('../src/app');
const connectDB = require('../src/config/db');

const REQUIRED_ENV = ['MONGO_URI', 'JWT_SECRET', 'EXTERNAL_API_KEY'];

module.exports = async (req, res) => {
  const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    return res.end(
      JSON.stringify({
        status: 'error',
        message: `Environment variable belum diisi di Vercel: ${missing.join(', ')}.`,
      })
    );
  }

  try {
    await connectDB();
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    return res.end(
      JSON.stringify({
        status: 'error',
        message: 'Gagal terhubung ke database. Cek MONGO_URI dan Network Access di MongoDB Atlas.',
      })
    );
  }

  return app(req, res);
};
