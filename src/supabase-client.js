import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://doqodavbznvxfrmlulai.supabase.co';
const supabaseKey = 'sb_publishable_96Jt2YYDqLMNtaF0OeczpQ_WTvG3AbY';

export const supabase = createClient(
    supabaseUrl,
    supabaseKey,
    {
        auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: false,
            flowType: 'pkce',
            storageKey: 'riseeritrea-v2-auth'
        }
    }
);

// D.16.8 - Isolated password recovery client

let recoveryClient = null;

export function getRecoveryClient() {
    if (!recoveryClient) {
        recoveryClient = createClient(
            supabaseUrl,
            supabaseKey,
            {
                auth: {
                    persistSession: true,
                    autoRefreshToken: false,
                    detectSessionInUrl: false,
                    flowType: 'pkce',
                    storage: window.sessionStorage,
                    storageKey: 'riseeritrea-v2-recovery'
                }
            }
        );
    }

    return recoveryClient;
}
