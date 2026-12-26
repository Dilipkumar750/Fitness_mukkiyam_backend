import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { initDB, isMongoConnected } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import programsRoutes from './routes/programsRoutes.js';
import pricingRoutes from './routes/pricingRoutes.js';
import trainingPlansRoutes from './routes/trainingPlansRoutes.js';
import reviewsRoutes from './routes/reviewsRoutes.js';
import blogsRoutes from './routes/blogsRoutes.js';
import inquiriesRoutes from './routes/inquiriesRoutes.js';
import membersRoutes from './routes/membersRoutes.js';
import adminMembersRoutes from './routes/adminMembersRoutes.js';
import workoutPlansRoutes from './routes/workoutPlansRoutes.js';
import dietPlansRoutes from './routes/dietPlansRoutes.js';
import paymentsRoutes from './routes/paymentsRoutes.js';
import usersRoutes from './routes/usersRoutes.js';
import batchesRoutes from './routes/batchesRoutes.js';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 5000;

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '2mb' }));

// Ensure database connection/seed is ready on every cold/serverless invocation
app.use(async (_req, _res, next) => {
  try {
    await initDB();
    next();
  } catch (err) {
    next(err);
  }
});

app.get('/', (req, res) => {
  res.json({
    success: true,
    status: 'online',
    database: isMongoConnected() ? 'mongodb' : 'json',
    service: 'Fitness Mukkiyam API',
    health: '/api/health',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    status: 'online',
    database: isMongoConnected() ? 'mongodb' : 'json',
    mongoConfigured: Boolean(process.env.MONGODB_URI || process.env.MONGO_URI),
    razorpayConfigured: Boolean(
      (process.env.RAZORPAY_KEY_ID || '').trim() &&
        (process.env.RAZORPAY_KEY_SECRET || '').trim()
    ),
    service: 'Fitness Mukkiyam API',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/programs', programsRoutes);
app.use('/api/pricing', pricingRoutes);
app.use('/api/training-plans', trainingPlansRoutes);
app.use('/api/reviews', reviewsRoutes);
app.use('/api/blogs', blogsRoutes);
app.use('/api/inquiries', inquiriesRoutes);
app.use('/api/members', membersRoutes);
app.use('/api/admin/members', adminMembersRoutes);
app.use('/api/workout-plans', workoutPlansRoutes);
app.use('/api/diet-plans', dietPlansRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/batches', batchesRoutes);

app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API route not found: ${req.method} ${req.originalUrl}`,
  });
});

app.use((err, req, res, _next) => {
  console.error('[API Error]', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error',
  });
});

async function startServer() {
  await initDB();
  const server = app.listen(PORT, () => {
    console.log(
      `Fitness Mukkiyam API running on http://localhost:${PORT} (${isMongoConnected() ? 'MongoDB' : 'Local JSON'})`
    );
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `[Server] Port ${PORT} is already in use. Stop the existing process or update PORT in Backend/.env.`
      );
      process.exit(1);
    }
    throw err;
  });
}

if (!process.env.VERCEL) {
  startServer();
}

export default app;
