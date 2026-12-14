const mongoose = require('mongoose');
const env = require('./env');

let memoryServer = null;
let usingMemoryDb = false;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return { usingMemoryDb };
  }

  let uri = env.mongoUri;
  if (env.useInMemoryDb) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri('neerlink');
    usingMemoryDb = true;
    console.log('Connected to in-memory MongoDB instance for local development');
  } else if (!uri || uri.includes('<username>') || uri.includes('example.mongodb.net')) {
    throw new Error(
      'USE_IN_MEMORY_DB is false, so a valid MONGO_URI must be configured in server/.env'
    );
  }

  if (usingMemoryDb) {
    await mongoose.connect(uri);
    return { usingMemoryDb };
  }

  const atlasOptions = {
    family: 4,
    maxPoolSize: 5,
    maxConnecting: 1,
    serverSelectionTimeoutMS: 15000,
    connectTimeoutMS: 15000,
  };

  const maxAttempts = 3;
  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await mongoose.connect(uri, atlasOptions);
      console.log(`Connected to MongoDB database: ${mongoose.connection.name}`);
      return { usingMemoryDb };
    } catch (err) {
      lastError = err;
      const isTransientTls =
        err.message?.includes('tlsv1 alert internal error') ||
        err.message?.includes('SSL alert number 80');
      if (!isTransientTls || attempt === maxAttempts) {
        throw err;
      }
      await mongoose.disconnect().catch(() => {});
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }

  throw lastError;
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
