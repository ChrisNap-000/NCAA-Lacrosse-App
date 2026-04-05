import { createClient } from '@supabase/supabase-js';
import { config } from '../config';

// Service role client — used by the backend to read/write all data
// Never expose this key to the mobile client
export const supabase = createClient(
  config.supabase.url,
  config.supabase.serviceRoleKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);
