const activityLogService = require('./activityLogService');

/**
 * Simulasi pengiriman notifikasi (mis. ke aplikasi/WA sekolah) ketika status
 * peminjaman berubah. Di proyek ini notifikasi cukup ditulis ke console.
 */
const notifyLoanStatusChange = (loan, user, newStatus) => {
  if (process.env.NODE_ENV === 'test') return;
  const name = user && user.name ? user.name : String(loan.user);
  console.log(
    `[NOTIFIKASI] Kepada ${name}: status peminjaman "${loan.itemSnapshot.name}" (${loan.quantity}x) sekarang "${newStatus}".`
  );
};

/**
 * Catat log + notifikasi sekaligus. Kegagalan notifikasi tidak boleh
 * menggagalkan transaksi utama.
 */
const notifyAndLog = async ({ loan, user, newStatus, description, actor }) => {
  notifyLoanStatusChange(loan, user, newStatus);
  await activityLogService.createLog({
    userId: user && user._id ? user._id : loan.user,
    activityType: 'update_loan_status',
    description,
    actor,
  });
};

module.exports = { notifyLoanStatusChange, notifyAndLog };
