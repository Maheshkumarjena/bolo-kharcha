import fs from 'fs';
import path from 'path';

console.log(`
===========================================================================
📌 SUPABASE DATABASE MIGRATION INSTRUCTIONS
===========================================================================

To set up all tables, RLS security policies, and category triggers on your
Supabase project:

1. Go to your Supabase Dashboard: https://supabase.com/dashboard
2. Select your project -> click "SQL Editor" in the left navigation (icon >_).
3. Click "+ New query".
4. Copy the entire contents of the file below:

   File: supabase/migrations/20261003000000_init_schema.sql

5. Paste into the SQL Editor and click "Run" (or Ctrl + Enter).

===========================================================================
`);
