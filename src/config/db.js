const mongoose = require('mongoose');

// Koneksi di-cache agar tidak membuat koneksi baru di setiap request.
// Penting untuk serverless (Vercel), di mana modul bisa dipakai ulang antar request.
let connectionPromise = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) return mongoose.connection;

  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 })
      .then((conn) => {
        console.log(`MongoDB Connected: ${conn.connection.host}`);
        return conn.connection;
      })
      .catch((error) => {
        connectionPromise = null; // izinkan percobaan ulang di request berikutnya
        throw error;
      });
  }

  return connectionPromise;
};

module.exports = connectDB;
