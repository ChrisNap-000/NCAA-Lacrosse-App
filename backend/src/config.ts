import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT ?? '3000', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',

  supabase: {
    url: process.env.SUPABASE_URL ?? '',
    anonKey: process.env.SUPABASE_ANON_KEY ?? '',
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
  },

  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID ?? '',
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL ?? '',
    privateKey: (process.env.FIREBASE_PRIVATE_KEY ?? '').replace(/\\n/g, '\n'),
  },

  espn: {
    baseUrl: process.env.ESPN_BASE_URL ?? 'https://site.api.espn.com/apis/site/v2/sports/lacrosse/mens-college-lacrosse',
  },

  season: {
    current: parseInt(process.env.CURRENT_SEASON ?? '2025', 10),
  },

  cron: {
    scorePoll: process.env.SCORE_POLL_CRON ?? '*/2 * * * *',
    dataSync: process.env.DATA_SYNC_CRON ?? '0 3 * * *',
  },
} as const;
