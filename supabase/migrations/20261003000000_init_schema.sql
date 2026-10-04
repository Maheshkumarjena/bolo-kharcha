-- Extensions
create extension if not exists "pgcrypto";

-- Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  currency text not null default 'INR',
  timezone text not null default 'Asia/Kolkata',
  auto_save_voice boolean not null default false,
  preferred_language text not null default 'hinglish',
  default_payment_method text not null default 'upi',
  created_at timestamptz not null default now()
);

-- Categories (two-level: parent_id null = category, else subcategory)
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid references public.categories(id) on delete cascade,
  name text not null,
  slug text not null,
  icon text,
  color text,
  kind text not null default 'expense' check (kind in ('expense','income')),
  keywords text[] not null default '{}',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, slug)
);

-- Transactions (expenses AND income)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null default 'expense' check (type in ('expense','income')),
  amount numeric(12,2) not null check (amount > 0),
  category_id uuid references public.categories(id) on delete set null,
  subcategory_id uuid references public.categories(id) on delete set null,
  description text,
  merchant text,
  payment_method text check (payment_method in ('upi','cash','card','netbanking','other')),
  occurred_on date not null,
  source text not null default 'voice' check (source in ('voice','text','manual')),
  raw_transcript text,
  confidence numeric(3,2),
  voice_log_id uuid,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_transactions_user_date on public.transactions (user_id, occurred_on desc) where deleted_at is null;
create index if not exists idx_transactions_user_cat on public.transactions (user_id, category_id);

-- Budgets (monthly, per category; category_id null = overall budget)
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.categories(id) on delete cascade,
  month date not null,
  amount numeric(12,2) not null check (amount > 0),
  unique (user_id, category_id, month)
);

-- Voice logs (debugging + evals)
create table if not exists public.voice_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  transcript text not null,
  parsed jsonb,
  stt_provider text,
  llm_provider text,
  llm_model text,
  stt_ms int,
  llm_ms int,
  status text not null default 'ok' check (status in ('ok','invalid_output','error','needs_clarification')),
  user_corrected boolean not null default false,
  created_at timestamptz not null default now()
);

-- Row Level Security
alter table public.profiles     enable row level security;
alter table public.categories   enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets      enable row level security;
alter table public.voice_logs   enable row level security;

-- Drop existing policies if exists to ensure clean migration
drop policy if exists "own profile" on public.profiles;
drop policy if exists "own categories" on public.categories;
drop policy if exists "own transactions" on public.transactions;
drop policy if exists "own budgets" on public.budgets;
drop policy if exists "own voice logs" on public.voice_logs;

create policy "own profile"      on public.profiles     for all using (id = auth.uid())      with check (id = auth.uid());
create policy "own categories"   on public.categories   for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own transactions" on public.transactions for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own budgets"      on public.budgets      for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own voice logs"   on public.voice_logs   for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Trigger function to handle new user signup: Profile creation & Category Seeding
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  food_id uuid;
  transport_id uuid;
  shopping_id uuid;
  bills_id uuid;
  ent_id uuid;
  health_id uuid;
  edu_id uuid;
begin
  -- Insert Profile
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)));

  -- Seed Expense Categories & Subcategories
  -- 1. Food & Dining
  insert into public.categories (user_id, name, slug, icon, color, kind, keywords, is_default)
  values (new.id, 'Food & Dining', 'food', 'Utensils', '#f97316', 'expense', array['food','khana','nashta','khata','restaurant','swiggy','zomato'], true)
  returning id into food_id;

  insert into public.categories (user_id, parent_id, name, slug, icon, color, kind, keywords, is_default) values
    (new.id, food_id, 'Breakfast', 'breakfast', 'Coffee', '#f97316', 'expense', array['breakfast','nashta','nasta','tiffin'], true),
    (new.id, food_id, 'Lunch', 'lunch', 'Utensils', '#f97316', 'expense', array['lunch','dopehar ka khana','thali'], true),
    (new.id, food_id, 'Dinner', 'dinner', 'Moon', '#f97316', 'expense', array['dinner','raat ka khana','dinner party'], true),
    (new.id, food_id, 'Snacks', 'snacks', 'Cookie', '#f97316', 'expense', array['snacks','samosa','pakode','biscuits','namkeen'], true),
    (new.id, food_id, 'Tea & Coffee', 'tea-coffee', 'Coffee', '#f97316', 'expense', array['chai','chaay','cha','tea','coffee','kaapi','chai-sutta'], true),
    (new.id, food_id, 'Street Food', 'street-food', 'Pizza', '#f97316', 'expense', array['golgappe','panipuri','chaat','vada pav','momos'], true),
    (new.id, food_id, 'Eating Out', 'eating-out', 'Store', '#f97316', 'expense', array['swiggy','zomato','dineout','cafe','restaurant','dhabha'], true),
    (new.id, food_id, 'Groceries', 'groceries', 'ShoppingBag', '#f97316', 'expense', array['sabzi','kirana','rashan','grocery','doodh','milk','zepto','blinkit','instamart'], true);

  -- 2. Transport
  insert into public.categories (user_id, name, slug, icon, color, kind, keywords, is_default)
  values (new.id, 'Transport', 'transport', 'Car', '#3b82f6', 'expense', array['transport','travel','safar','gaadi'], true)
  returning id into transport_id;

  insert into public.categories (user_id, parent_id, name, slug, icon, color, kind, keywords, is_default) values
    (new.id, transport_id, 'Auto / Rickshaw', 'auto-rickshaw', 'Car', '#3b82f6', 'expense', array['auto','rickshaw','riksha','tempo','e-rickshaw'], true),
    (new.id, transport_id, 'Bus / Metro / Train', 'bus-metro-train', 'Train', '#3b82f6', 'expense', array['bus','metro','train','local','ticket','pass'], true),
    (new.id, transport_id, 'Cab / Taxi', 'cab', 'Car', '#3b82f6', 'expense', array['uber','ola','rapido','cab','taxi'], true),
    (new.id, transport_id, 'Fuel', 'fuel', 'Fuel', '#3b82f6', 'expense', array['petrol','diesel','cng','fuel'], true),
    (new.id, transport_id, 'Parking', 'parking', 'SquarePark', '#3b82f6', 'expense', array['parking','toll','fastag'], true);

  -- 3. Shopping
  insert into public.categories (user_id, name, slug, icon, color, kind, keywords, is_default)
  values (new.id, 'Shopping', 'shopping', 'ShoppingBag', '#ec4899', 'expense', array['shopping','kharidari','amazon','flipkart'], true)
  returning id into shopping_id;

  insert into public.categories (user_id, parent_id, name, slug, icon, color, kind, keywords, is_default) values
    (new.id, shopping_id, 'Clothes', 'clothes', 'Shirt', '#ec4899', 'expense', array['clothes','kapde','shirt','pants','shoes','jootey'], true),
    (new.id, shopping_id, 'Electronics', 'electronics', 'Smartphone', '#ec4899', 'expense', array['electronics','phone','gadgets','charger','earphones'], true),
    (new.id, shopping_id, 'Personal Care', 'personal-care', 'Sparkles', '#ec4899', 'expense', array['salon','parlour','haircut','cream','makeup','shampoo'], true),
    (new.id, shopping_id, 'Household', 'household', 'Home', '#ec4899', 'expense', array['bartan','furniture','bedsheet','cleaning'], true);

  -- 4. Bills & Utilities
  insert into public.categories (user_id, name, slug, icon, color, kind, keywords, is_default)
  values (new.id, 'Bills & Utilities', 'bills-utilities', 'FileText', '#8b5cf6', 'expense', array['bills','utilities','bijli','paani'], true)
  returning id into bills_id;

  insert into public.categories (user_id, parent_id, name, slug, icon, color, kind, keywords, is_default) values
    (new.id, bills_id, 'Rent', 'rent', 'Home', '#8b5cf6', 'expense', array['rent','kiraya','pg rent','room rent'], true),
    (new.id, bills_id, 'Electricity', 'electricity', 'Zap', '#8b5cf6', 'expense', array['electricity','bijli','light bill'], true),
    (new.id, bills_id, 'Mobile Recharge', 'mobile-recharge', 'PhoneCall', '#8b5cf6', 'expense', array['recharge','jio','airtel','vi','mobile bill'], true),
    (new.id, bills_id, 'Internet', 'internet', 'Wifi', '#8b5cf6', 'expense', array['wifi','broadband','internet','fiber'], true),
    (new.id, bills_id, 'Gas / LPG', 'gas-lpg', 'Flame', '#8b5cf6', 'expense', array['gas','cylinder','lpg','piped gas'], true),
    (new.id, bills_id, 'Water', 'water', 'Droplet', '#8b5cf6', 'expense', array['water','paani','water tanker'], true);

  -- 5. Entertainment
  insert into public.categories (user_id, name, slug, icon, color, kind, keywords, is_default)
  values (new.id, 'Entertainment', 'entertainment', 'Film', '#eab308', 'expense', array['entertainment','fun','masti'], true)
  returning id into ent_id;

  insert into public.categories (user_id, parent_id, name, slug, icon, color, kind, keywords, is_default) values
    (new.id, ent_id, 'Movies', 'movies', 'Film', '#eab308', 'expense', array['movie','cinema','pvr','inox','ticket'], true),
    (new.id, ent_id, 'OTT Subscriptions', 'ott-subscriptions', 'Tv', '#eab308', 'expense', array['netflix','prime','hotstar','spotify','youtube'], true),
    (new.id, ent_id, 'Outings & Gaming', 'outings-gaming', 'Gamepad2', '#eab308', 'expense', array['party','outing','game','bowling','club'], true);

  -- 6. Health & Medical
  insert into public.categories (user_id, name, slug, icon, color, kind, keywords, is_default)
  values (new.id, 'Health & Medical', 'health-medical', 'HeartPulse', '#10b981', 'expense', array['health','doctor','dawa','medicine'], true)
  returning id into health_id;

  insert into public.categories (user_id, parent_id, name, slug, icon, color, kind, keywords, is_default) values
    (new.id, health_id, 'Medicine', 'medicine', 'Pill', '#10b981', 'expense', array['dawa','medicine','pharmacy','chemist'], true),
    (new.id, health_id, 'Doctor & Lab', 'doctor-lab', 'Stethoscope', '#10b981', 'expense', array['doctor','fees','clinic','hospital','test','lab'], true),
    (new.id, health_id, 'Gym & Fitness', 'gym-fitness', 'Dumbbell', '#10b981', 'expense', array['gym','fitness','yoga','protein'], true);

  -- 7. Education
  insert into public.categories (user_id, name, slug, icon, color, kind, keywords, is_default)
  values (new.id, 'Education', 'education', 'GraduationCap', '#06b6d4', 'expense', array['education','padhai','school','college'], true)
  returning id into edu_id;

  insert into public.categories (user_id, parent_id, name, slug, icon, color, kind, keywords, is_default) values
    (new.id, edu_id, 'Fees', 'fees', 'GraduationCap', '#06b6d4', 'expense', array['fees','tuition','coaching','school fee','college fee'], true),
    (new.id, edu_id, 'Books & Courses', 'books-courses', 'BookOpen', '#06b6d4', 'expense', array['books','kitab','course','udemy'], true),
    (new.id, edu_id, 'Stationery', 'stationery', 'PenTool', '#06b6d4', 'expense', array['pen','copy','notebook','stationery'], true);

  -- 8. Standalone Categories (Gifts, Family, EMI, Investments, Other)
  insert into public.categories (user_id, name, slug, icon, color, kind, keywords, is_default) values
    (new.id, 'Gifts & Donations', 'gifts-donations', 'Gift', '#f43f5e', 'expense', array['gift','shaadi','donation','daan'], true),
    (new.id, 'Family & Household', 'family', 'Users', '#14b8a6', 'expense', array['ghar','family','mummy','papa'], true),
    (new.id, 'EMI & Loans', 'emi-loans', 'CreditCard', '#64748b', 'expense', array['emi','loan','kisht','credit card bill'], true),
    (new.id, 'Investments & Savings', 'investments', 'TrendingUp', '#84cc16', 'expense', array['sip','mutual fund','stocks','gold','savings'], true),
    (new.id, 'Other Expense', 'other-expense', 'HelpCircle', '#94a3b8', 'expense', array['other','misc','kharcha'], true);

  -- 9. Income Categories
  insert into public.categories (user_id, name, slug, icon, color, kind, keywords, is_default) values
    (new.id, 'Salary', 'salary', 'Briefcase', '#22c55e', 'income', array['salary','tankhwah','paisa aaya','paycheck'], true),
    (new.id, 'Freelance', 'freelance', 'Laptop', '#22c55e', 'income', array['freelance','client','project'], true),
    (new.id, 'Pocket Money', 'pocket-money', 'Wallet', '#22c55e', 'income', array['pocket money','ghar se paise'], true),
    (new.id, 'Refund / Return', 'refund', 'RefreshCw', '#22c55e', 'income', array['refund','wapas aaya','dost ne wapas kiye','cashback'], true),
    (new.id, 'Other Income', 'other-income', 'Coins', '#22c55e', 'income', array['income','kamai','bonus'], true);

  return new;
end;
$$;

-- Trigger definition
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
