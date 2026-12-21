import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://qqfjfqykdiiwxznlaspg.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_9b7Bo5F4upD1go9NH6Bp8A_vTFE4S91";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: "implicit",
  },
});
