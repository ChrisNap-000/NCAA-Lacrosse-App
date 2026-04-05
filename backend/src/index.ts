import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config';
import teamsRouter from './routes/teams';
import gamesRouter from './routes/games';
import playersRouter from './routes/players';
import rankingsRouter from './routes/rankings';
import { startScorePoller } from './jobs/scorePoller';
import { startDataSync } from './jobs/dataSync';

const app = express();

// ---------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------
app.use(helmet());
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') ?? '*',
  methods: ['GET'],
}));
app.use(express.json());

// ---------------------------------------------------------------
// Routes
// ---------------------------------------------------------------
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', version: '1.0.0', env: config.nodeEnv });
});

app.use('/teams', teamsRouter);
app.use('/games', gamesRouter);
app.use('/players', playersRouter);
app.use('/rankings', rankingsRouter);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[server] Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// ---------------------------------------------------------------
// Start server + background jobs
// ---------------------------------------------------------------
app.listen(config.port, () => {
  console.log(`[server] NCAA Lacrosse API running on port ${config.port} (${config.nodeEnv})`);

  // Start background jobs
  startScorePoller();
  startDataSync();
});

export default app;
