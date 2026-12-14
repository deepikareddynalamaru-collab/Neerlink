const cron = require('node-cron');
const { Order, QualityReport, SupplierProfile } = require('../models');
const { notifyUser } = require('../utils/notifications');

async function expirePendingOrders() {
  const now = new Date();
  const expiredOrders = await Order.find({
    status: 'REQUESTED',
    expiresAt: { $lte: now },
  }).populate('supplier', 'user businessName');

  for (const order of expiredOrders) {
    order.status = 'EXPIRED';
    order.statusHistory.push({
      status: 'EXPIRED',
      note: 'Order auto-expired because supplier did not respond within 30 minutes',
      timestamp: now,
    });
    await order.save();

    await notifyUser({
      userId: order.citizen,
      type: 'ORDER_UPDATE',
      message: `Order ${order.orderCode} auto-expired because the supplier did not respond within 30 minutes.`,
      meta: { orderId: order._id, status: 'EXPIRED' },
    });

    if (order.supplier?.user) {
      await notifyUser({
        userId: order.supplier.user,
        type: 'ORDER_UPDATE',
        message: `Order ${order.orderCode} expired due to no response within 30 minutes.`,
        meta: { orderId: order._id, status: 'EXPIRED' },
      });
    }
  }

  return expiredOrders.length;
}

async function flagExpiredQualityReports() {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const reports = await QualityReport.find({
    testDate: { $lt: thirtyDaysAgo },
    isExpired: false,
  });

  for (const report of reports) {
    report.isExpired = true;
    if (!report.reminderSent) {
      const supplier = await SupplierProfile.findById(report.supplier).select('user businessName');
      if (supplier?.user) {
        await notifyUser({
          userId: supplier.user,
          type: 'QUALITY_REMINDER',
          message: `Your ${report.sourceType} water quality report is older than 30 days and marked Expired. Please upload a fresh lab report.`,
          meta: { reportId: report._id },
          sendEmailAlert: true,
        });
      }
      report.reminderSent = true;
    }
    await report.save();
  }

  return reports.length;
}

let scheduledTasks = [];

function startCronJobs() {
  if (process.env.NODE_ENV === 'test') return;

  // Check for expired booking requests every minute
  const orderExpiryTask = cron.schedule('* * * * *', () => {
    expirePendingOrders().catch((err) => console.error('Order expiry cron error:', err.message));
  });

  // Check for expired quality reports every hour
  const qualityExpiryTask = cron.schedule('0 * * * *', () => {
    flagExpiredQualityReports().catch((err) =>
      console.error('Quality report expiry cron error:', err.message)
    );
  });

  scheduledTasks = [orderExpiryTask, qualityExpiryTask];
}

function stopCronJobs() {
  scheduledTasks.forEach((t) => t.stop());
  scheduledTasks = [];
}

module.exports = {
  startCronJobs,
  stopCronJobs,
  expirePendingOrders,
  flagExpiredQualityReports,
};
