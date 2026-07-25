const { createClient } = require('@supabase/supabase-js');

// Replace these with your actual Supabase credentials from Project Settings > API
const SUPABASE_URL = 'https://prcubnmdsmozmsamaweh.supabase.co';
const SUPABASE_KEY = 'YOUR_SUPABASE_ANON_KEY';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

module.exports = supabase;