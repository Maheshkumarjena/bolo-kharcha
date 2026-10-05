create index if not exists idx_transactions_user_type_date
  on public.transactions (user_id, type, occurred_on desc)
  where deleted_at is null;

create index if not exists idx_transactions_user_payment_date
  on public.transactions (user_id, payment_method, occurred_on desc)
  where deleted_at is null;

create index if not exists idx_transactions_user_subcat
  on public.transactions (user_id, subcategory_id)
  where deleted_at is null;

create index if not exists idx_budgets_user_month
  on public.budgets (user_id, month);

create index if not exists idx_categories_user_parent_name
  on public.categories (user_id, parent_id, name);

create or replace function public.get_transaction_summary(p_from date, p_to date)
returns jsonb
language sql
stable
as $$
  with filtered as (
    select
      t.amount,
      t.type,
      t.occurred_on,
      coalesce(c.name, 'Other') as category_name,
      coalesce(c.slug, 'other-expense') as category_slug,
      coalesce(c.color, '#94a3b8') as category_color
    from public.transactions t
    left join public.categories c on c.id = t.category_id
    where t.user_id = auth.uid()
      and t.deleted_at is null
      and t.occurred_on >= p_from
      and t.occurred_on <= p_to
  ),
  totals as (
    select
      coalesce(sum(amount) filter (where type = 'expense'), 0)::numeric as total_expense,
      coalesce(sum(amount) filter (where type = 'income'), 0)::numeric as total_income
    from filtered
  ),
  category_totals as (
    select
      category_name as name,
      category_slug as slug,
      category_color as color,
      sum(amount)::numeric as amount
    from filtered
    where type = 'expense'
    group by category_name, category_slug, category_color
  ),
  category_json as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'name', name,
          'slug', slug,
          'color', color,
          'amount', amount,
          'percentage',
            case
              when (select total_expense from totals) > 0
                then round((amount / (select total_expense from totals)) * 100)
              else 0
            end
        )
        order by amount desc
      ),
      '[]'::jsonb
    ) as by_category
    from category_totals
  ),
  day_totals as (
    select
      occurred_on,
      coalesce(sum(amount) filter (where type = 'expense'), 0)::numeric as expense,
      coalesce(sum(amount) filter (where type = 'income'), 0)::numeric as income
    from filtered
    group by occurred_on
  ),
  day_json as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'date', occurred_on,
          'expense', expense,
          'income', income
        )
        order by occurred_on
      ),
      '[]'::jsonb
    ) as by_day
    from day_totals
  )
  select jsonb_build_object(
    'range', jsonb_build_object('from', p_from, 'to', p_to),
    'totalExpense', totals.total_expense,
    'totalIncome', totals.total_income,
    'netBalance', totals.total_income - totals.total_expense,
    'byCategory', category_json.by_category,
    'byDay', day_json.by_day,
    'topCategory', category_json.by_category -> 0
  )
  from totals, category_json, day_json;
$$;
