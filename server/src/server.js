const app = require('./app');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const { User } = require('./models');
const { seedDatabase } = require('./seed/seedData');
const { startCronJobs } = require('./jobs/cronJobs');

async function startServer() {
  const { usingMemoryDb } = await connectDB();

  // Auto-seed when running against an empty in-memory DB so local dev works out of the box
  if (usingMemoryDb) {
    const userCount = await User.countDocuments();
    if (userCount === 0) {
      console.log('In-memory DB is empty — running realistic Bangalore seed data...');
      await seedDatabase();
    }
  }

  startCronJobs();

  app.listen(env.port, () => {
    console.log(`NeerLink server listening on http://localhost:${env.port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
