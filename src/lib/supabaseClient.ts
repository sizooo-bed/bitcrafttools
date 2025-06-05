import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://igfaekrfrdwfnehuqlkd.supabase.co'; // your project URL
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlnZmFla3JmcmR3Zm5laHVxbGtkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDkxMTY1MzUsImV4cCI6MjA2NDY5MjUzNX0.nH18ThW4I8wPHN3ttZ3-Wpah4Fj1TR58vnnSl3kU3Sc'; // your anon public key

export const supabase = createClient(supabaseUrl, supabaseKey);