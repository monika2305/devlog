const env = require('./config/env');
const connectDB = require('./config/db');
const createApp = require('./app');

async function start() {
  try {
    await connectDB(env.mongoUri);
  } catch (err) {
    console.error(`[db] Could not connect to MongoDB at ${env.mongoUri}`);
    console.error(`[db] ${err.message}`);
    console.error('[db] Is MongoDB running? Check MONGO_URI in server/.env');
    process.exit(1);
  }

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[api] DevLog API running at http://localhost:${env.port}`);
  });
}

start();
