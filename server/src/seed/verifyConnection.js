const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../config/db');
const { User, Zone, SupplierProfile, TankerListing, Order } = require('../models');

async function verify() {
  const { usingMemoryDb } = await connectDB();
  await mongoose.connection.db.admin().ping();

  const users = await User.countDocuments();
  const zones = await Zone.countDocuments();
  const suppliers = await SupplierProfile.countDocuments();
  const listings = await TankerListing.countDocuments();
  const orders = await Order.countDocuments();

  console.log('MongoDB ping succeeded.');
  console.log('Mode:', usingMemoryDb ? 'In-Memory' : 'External / Atlas');
  console.log('Database name:', mongoose.connection.name);
  console.log('Existing counts:', { users, zones, suppliers, listings, orders });

  await disconnectDB();
}

verify().catch((err) => {
  console.error('MongoDB connection verification failed:', err.message);
  process.exit(1);
});
