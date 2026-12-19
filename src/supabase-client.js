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
    cleanupExpiredRecoveryPKCE();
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
                    storage: recoveryStorage,
                    storageKey: 'riseeritrea-v2-recovery'
                }
            }
        );
    }

    return recoveryClient;
}

// Cross-tab PKCE storage for password recovery.
// Recovery session tokens remain tab-isolated.
const recoveryStorageKey = 'riseeritrea-v2-recovery';
const recoveryVerifierTTL = 15 * 60 * 1000;

function isRecoveryPKCEKey(key) {
    return (
        key === `${recoveryStorageKey}-code-verifier` ||
        key === `${recoveryStorageKey}-flows-code-verifier` ||
        (
            key.startsWith(`${recoveryStorageKey}-flow-`) &&
            key.endsWith('-code-verifier')
        )
    );
}

const recoveryStorage = {
    getItem(key) {
        if (!isRecoveryPKCEKey(key)) {
            return window.sessionStorage.getItem(key);
        }

        const raw = window.localStorage.getItem(key);

        if (raw === null) return null;

        try {
            const entry = JSON.parse(raw);

            if (
                typeof entry.value !== 'string' ||
                !Number.isFinite(entry.expiresAt) ||
                Date.now() >= entry.expiresAt
            ) {
                window.localStorage.removeItem(key);
                return null;
            }

            return entry.value;
        } catch {
            window.localStorage.removeItem(key);
            return null;
        }
    },

    setItem(key, value) {
        if (!isRecoveryPKCEKey(key)) {
            window.sessionStorage.setItem(key, value);
            return;
        }

        window.localStorage.setItem(
            key,
            JSON.stringify({
                value,
                expiresAt: Date.now() + recoveryVerifierTTL
            })
        );
    },

    removeItem(key) {
        if (isRecoveryPKCEKey(key)) {
            window.localStorage.removeItem(key);
        } else {
            window.sessionStorage.removeItem(key);
        }
    }
};

function cleanupExpiredRecoveryPKCE() {
    const keys = Object.keys(window.localStorage)
        .filter(isRecoveryPKCEKey);

    for (const key of keys) {
        // Existing adapter removes expired or malformed entries.
        recoveryStorage.getItem(key);
    }
}
