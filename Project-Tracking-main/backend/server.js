const app = require('./app');
const connectDB = require('./src/config/database');
const config = require('./src/config/db');

connectDB();

const server = app.listen(config.port, () => {
  console.log(`Nature Tek Solar API running on port ${config.port} [${config.nodeEnv}]`);
});

process.on('unhandledRejection', (err) => {
  console.error(`Unhandled Rejection: ${err.message}`);
  server.close(() => process.exit(1));
});
