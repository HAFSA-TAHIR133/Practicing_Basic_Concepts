import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import winston from 'winston';
import dotenv from 'dotenv';
import z from 'zod';
import fs from 'fs';

import { fileURLToPath } from 'url';
import path, { dirname } from 'path';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Create logs folder
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const logsDir = path.join(__dirname, 'logs');

if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir);
}

// ======================
// WINSTON LOGGER (Saves logs in files)
// ======================
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console(),                    // Show in terminal
    new winston.transports.File({ 
      filename: path.join(logsDir, 'activity.log') 
    }),
    new winston.transports.File({ 
      filename: path.join(logsDir, 'error.log'), 
      level: 'error' 
    })
  ]
});

// ======================
// MIDDLEWARES
// ======================
app.use(cors({ origin: true, credentials: true }));
app.use(helmet());
app.use(express.json());

// Request Logger
app.use(morgan('combined', {
  stream: { write: (msg) => logger.info(msg.trim()) }
}));

// Custom Activity Logger (Who visited what and when)
app.use((req, res, next) => {
  const start = Date.now();

  res.on('finish', () => {
    logger.info({
      type: 'REQUEST',
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      ip: req.ip,
      duration: `${Date.now() - start}ms`,
      userAgent: req.get('user-agent') || 'unknown'
    });
  });
  next();
});

// Rate Limiting
app.use('/api/', rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: { error: 'Too many requests, please try again later.' }
}));

// ======================
// ROUTES
// ======================
app.get('/', (req, res) => {
  res.send('<h1>✅ Secure Server Running!</h1><p>Check logs/ folder for activity.</p>');
});

app.post('/api/login', (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(6)
  });

  try {
    const data = schema.parse(req.body);
    
    logger.info({
      type: 'LOGIN',
      email: data.email,
      success: true,
      ip: req.ip
    });

    res.json({ message: 'Login successful (demo)' });
  } catch (err) {
    logger.error({
      type: 'LOGIN_FAILED',
      error: err.message,
      ip: req.ip
    });
    res.status(400).json({ error: 'Invalid email or password' });
  }
});

// Error Handler
app.use((err, req, res, next) => {
  logger.error({
    type: 'SERVER_ERROR',
    message: err.message,
    stack: err.stack,
    url: req.originalUrl,
    ip: req.ip
  });
  res.status(500).json({ error: 'Something went wrong' });
});

// Start Server
app.listen(PORT, () => {
  logger.info(`🚀 Server running on http://localhost:${PORT}`);
});