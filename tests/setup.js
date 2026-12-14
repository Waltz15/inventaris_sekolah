/**
 * Koneksi database khusus test.
 * Test MENGHAPUS seluruh isi collection, jadi TIDAK BOLEH memakai MONGO_URI
 * (database utama). Gunakan MONGO_URI_TEST, dan nama database wajib mengandung "test".
 */
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret';
process.env.EXTERNAL_API_KEY = process.env.EXTERNAL_API_KEY || 'test_external_api_key';

const TEST_URI = process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/school_inventory_test';

const connectTestDB = async () => {
  await mongoose.connect(TEST_URI, { serverSelectionTimeoutMS: 5000 });
  const dbName = mongoose.connection.name;
  if (!/test/i.test(dbName) || TEST_URI === process.env.MONGO_URI) {
    await mongoose.disconnect();
    throw new Error(
      `Menolak menjalankan test di database "${dbName}". Gunakan MONGO_URI_TEST dengan nama database yang mengandung "test".`
    );
  }
};

const clearDB = async () => {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
};

module.exports = { connectTestDB, clearDB, mongoose };
