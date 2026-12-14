/**
 * Koneksi database khusus test.
 *
 * - Default: memakai MongoDB sementara di memori (mongodb-memory-server),
 *   jadi tidak perlu install MongoDB dan tidak menyentuh database asli.
 *   Pertama kali dijalankan, binary MongoDB (~100 MB) diunduh otomatis lalu di-cache.
 * - Jika MONGO_URI_TEST diisi, test memakai database tersebut. Isinya akan
 *   DIHAPUS, jadi nama database wajib mengandung kata "test".
 */
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret';
process.env.EXTERNAL_API_KEY = process.env.EXTERNAL_API_KEY || 'test_external_api_key';

let memoryServer = null;

const connectTestDB = async () => {
  let uri = process.env.MONGO_URI_TEST;

  if (!uri) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri('school_inventory_test');
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });

  const dbName = mongoose.connection.name;
  if (!/test/i.test(dbName) || uri === process.env.MONGO_URI) {
    await disconnectTestDB();
    throw new Error(
      `Menolak menjalankan test di database "${dbName}". Gunakan MONGO_URI_TEST dengan nama database yang mengandung "test".`
    );
  }
};

const disconnectTestDB = async () => {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
};

const clearDB = async () => {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
};

module.exports = { connectTestDB, disconnectTestDB, clearDB, mongoose };
