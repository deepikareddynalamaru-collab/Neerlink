const { connectDB, disconnectDB } = require('../config/db');
const { User, Zone, SupplierProfile, Order } = require('../models');
const { seedDatabase } = require('./seedData');

async function run() {
  const force = process.argv.includes('--force');
  await connectDB();

  const [users, zones, suppliers, orders] = await Promise.all([
    User.countDocuments(),
    Zone.countDocuments(),
    SupplierProfile.countDocuments(),
    Order.countDocuments(),
  ]);

  if (!force && (users > 0 || zones > 0 || suppliers > 0 || orders > 0)) {
    console.log('Database already contains data. Skipping seed to preserve existing records:', {
      users,
      zones,
      suppliers,
      orders,
    });
    console.log('Run with --force to clear and re-seed.');
    await disconnectDB();
    return;
  }

  const summary = await seedDatabase({ clearExisting: force });
  console.log('Seed complete:', summary);
  await disconnectDB();
}

run().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
