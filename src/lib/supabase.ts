import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = "https://ycunzbbdzlwzympyrptn.supabase.co";
const KEY = "sb_publishable_3_XFvJtrBE9rfy25czTmKQ_iZ4W27rB";

export const supabase = createClient(SUPABASE_URL, KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    storage: typeof window !== "undefined" ? window.localStorage : undefined,
  },
});
