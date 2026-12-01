
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://kqdfhclzgidjnbtgrmjx.supabase.co/rest/v1/";
const SUPABASE_KEY = "sb_publishable_3R8Yz4UgYXVHlUzZbFnIiA_an0Rdvqk";

export const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);
