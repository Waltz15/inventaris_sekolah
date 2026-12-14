/**
 * Seed data inventaris sekolah.
 *
 *   npm run seed            -> tambah/perbarui data contoh (idempotent, tidak menghapus apa pun)
 *   npm run seed -- --fresh -> HAPUS seluruh isi 6 collection lalu isi ulang
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Category = require('../models/Category');
const Item = require('../models/Item');
const Loan = require('../models/Loan');
const Return = require('../models/Return');
const ActivityLog = require('../models/ActivityLog');

const img = (text) => `https://placehold.co/600x400?text=${encodeURIComponent(text)}`;

const categories = [
  {
    name: 'Elektronik',
    description: 'Perangkat elektronik penunjang kegiatan belajar mengajar',
    items: [
      { name: 'Proyektor Epson EB-X51', description: 'Proyektor XGA 3800 lumen untuk presentasi di kelas', stock: 6, condition: 'good' },
      { name: 'Laptop Lenovo ThinkPad E14', description: 'Laptop Core i5 RAM 8GB untuk praktik TIK dan administrasi', stock: 15, condition: 'good' },
      { name: 'Speaker Portable Bluetooth', description: 'Speaker aktif dengan mic wireless untuk upacara dan acara kelas', stock: 4, condition: 'minor_damage' },
      { name: 'Kamera DSLR Canon EOS 1500D', description: 'Kamera dokumentasi kegiatan sekolah lengkap dengan lensa kit 18-55mm', stock: 2, condition: 'good' },
      { name: 'Kabel HDMI 10 Meter', description: 'Kabel HDMI panjang untuk menghubungkan laptop ke proyektor', stock: 12, condition: 'good' },
    ],
  },
  {
    name: 'Alat Tulis',
    description: 'Perlengkapan alat tulis kantor dan kelas',
    items: [
      { name: 'Spidol Whiteboard Snowman', description: 'Spidol papan tulis isi ulang, satu pak berisi 12 warna hitam/biru/merah', stock: 40, condition: 'good' },
      { name: 'Penghapus Papan Tulis', description: 'Penghapus whiteboard berbahan busa dengan pegangan kayu', stock: 25, condition: 'good' },
      { name: 'Penggaris Kayu 100 cm', description: 'Penggaris kayu panjang untuk guru matematika di papan tulis', stock: 10, condition: 'minor_damage' },
      { name: 'Jangka Papan Tulis', description: 'Jangka besar dari kayu untuk menggambar lingkaran di papan tulis', stock: 6, condition: 'good' },
      { name: 'Stapler Besar Kenko HD-50', description: 'Stapler kapasitas 50 lembar untuk keperluan administrasi', stock: 8, condition: 'good' },
    ],
  },
  {
    name: 'Perabot',
    description: 'Mebel dan perabot untuk ruang kelas dan acara',
    items: [
      { name: 'Meja Lipat Serbaguna', description: 'Meja lipat 120x60 cm untuk acara, ujian, dan pameran', stock: 20, condition: 'good' },
      { name: 'Kursi Lipat Chitose', description: 'Kursi lipat besi dengan dudukan busa untuk aula', stock: 80, condition: 'good' },
      { name: 'Papan Tulis Beroda', description: 'Whiteboard portable 90x180 cm dengan kaki beroda', stock: 3, condition: 'minor_damage' },
      { name: 'Lemari Arsip Besi 4 Laci', description: 'Lemari arsip untuk menyimpan dokumen kegiatan sementara', stock: 2, condition: 'good' },
      { name: 'Podium Akrilik', description: 'Podium bening untuk sambutan pada upacara dan acara sekolah', stock: 1, condition: 'good' },
    ],
  },
  {
    name: 'Olahraga',
    description: 'Peralatan olahraga untuk pelajaran PJOK dan ekstrakurikuler',
    items: [
      { name: 'Bola Basket Molten GG7X', description: 'Bola basket ukuran 7 berbahan kulit sintetis', stock: 10, condition: 'good' },
      { name: 'Bola Voli Mikasa MVA200', description: 'Bola voli standar pertandingan untuk latihan ekskul', stock: 12, condition: 'good' },
      { name: 'Raket Badminton Yonex', description: 'Raket badminton lengkap dengan tas, untuk pelajaran PJOK', stock: 16, condition: 'minor_damage' },
      { name: 'Matras Senam', description: 'Matras busa tebal 5 cm untuk senam lantai', stock: 8, condition: 'good' },
      { name: 'Stopwatch Digital', description: 'Stopwatch untuk pengambilan nilai lari dan renang', stock: 5, condition: 'major_damage' },
    ],
  },
  {
    name: 'Laboratorium',
    description: 'Alat praktikum IPA (fisika, kimia, biologi)',
    items: [
      { name: 'Mikroskop Binokuler', description: 'Mikroskop perbesaran hingga 1000x untuk praktikum biologi', stock: 10, condition: 'good' },
      { name: 'Gelas Kimia 250 ml', description: 'Beaker gelas borosilikat untuk praktikum kimia', stock: 30, condition: 'good' },
      { name: 'Multimeter Digital', description: 'Alat ukur tegangan, arus, dan hambatan untuk praktikum fisika', stock: 12, condition: 'minor_damage' },
      { name: 'Torso Anatomi Manusia', description: 'Model torso 85 cm dengan organ yang dapat dibongkar pasang', stock: 2, condition: 'good' },
      { name: 'Kit Optik Fisika', description: 'Set lensa, cermin, dan bangku optik untuk percobaan cahaya', stock: 4, condition: 'good' },
    ],
  },
];

const users = [
  {
    name: 'Admin Sarpras',
    email: process.env.SEED_ADMIN_EMAIL || 'admin@sekolah.sch.id',
    password: process.env.SEED_ADMIN_PASSWORD || 'admin123',
    role: 'admin',
  },
  { name: 'Budi Santoso (Siswa)', email: 'budi@sekolah.sch.id', password: 'user123', role: 'user' },
  { name: 'Siti Rahma (Guru)', email: 'siti@sekolah.sch.id', password: 'user123', role: 'user' },
];

const seed = async () => {
  const fresh = process.argv.includes('--fresh');
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI belum diisi di file .env');
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log(`Terhubung ke MongoDB: ${mongoose.connection.name}`);

  if (fresh) {
    await Promise.all([
      User.deleteMany({}),
      Category.deleteMany({}),
      Item.deleteMany({}),
      Loan.deleteMany({}),
      Return.deleteMany({}),
      ActivityLog.deleteMany({}),
    ]);
    console.log('Mode --fresh: seluruh data lama dihapus.');
  }

  // Samakan index di database dengan schema saat ini. Ini juga menghapus index lama
  // yang sudah tidak dipakai (mis. index unik "name_1" dari versi awal kategori).
  for (const Model of [User, Category, Item, Loan, Return, ActivityLog]) {
    const dropped = await Model.syncIndexes();
    if (dropped.length > 0) {
      console.log(`~ Index lama di ${Model.collection.name} dihapus: ${dropped.join(', ')}`);
    }
  }

  for (const u of users) {
    let user = await User.findOne({ email: u.email });
    if (!user) {
      // Pakai .save() agar password di-hash oleh hook pre('save').
      user = new User({ ...u, created_by: 'system', updated_by: 'system' });
      await user.save();
      console.log(`+ User ${u.email} (${u.role}) / password: ${u.password}`);
    } else {
      console.log(`= User ${u.email} sudah ada, dilewati`);
    }
  }

  let itemCount = 0;
  for (const c of categories) {
    const category = await Category.findOneAndUpdate(
      { name: c.name, archived: false },
      { $set: { description: c.description, updated_by: 'system', updated_at: new Date() }, $setOnInsert: { name: c.name, created_by: 'system' } },
      { upsert: true, returnDocument: 'after' }
    );

    for (const it of c.items) {
      await Item.findOneAndUpdate(
        { name: it.name, category: category._id, archived: false },
        {
          $set: { description: it.description, condition: it.condition, imageUrl: img(it.name), updated_by: 'system', updated_at: new Date() },
          $setOnInsert: { name: it.name, category: category._id, stock: it.stock, created_by: 'system' },
        },
        { upsert: true, returnDocument: 'after' }
      );
      itemCount += 1;
    }
  }

  await ActivityLog.create({
    activityType: 'seed',
    description: `Seed data: ${categories.length} kategori, ${itemCount} barang, ${users.length} user.`,
    created_by: 'system',
    updated_by: 'system',
  });

  console.log(`Selesai: ${categories.length} kategori, ${itemCount} barang.`);
};

seed()
  .then(() => mongoose.disconnect())
  .catch(async (err) => {
    console.error('Seed gagal:', err.message);
    await mongoose.disconnect();
    process.exit(1);
  });
