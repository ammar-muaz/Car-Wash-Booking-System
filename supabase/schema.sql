create extension if not exists "pgcrypto";

create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  email text unique not null,
  full_name text not null,
  phone text,
  address text,
  role text not null check (role in ('customer', 'admin', 'serviceProvider')),
  status text not null default 'Active' check (status in ('Active', 'Inactive')),
  created_at timestamptz not null default now()
);

create table if not exists bookings (
  id uuid primary key default gen_random_uuid(),
  booking_id text unique not null,
  user_id uuid not null references profiles(id) on delete cascade,
  customer_name text not null,
  service_name text not null,
  scheduled_date date not null,
  time_slot text not null,
  address text not null,
  car_details text not null,
  amount numeric not null,
  status text not null,
  payment_method text,
  payment_status text,
  assigned_to text,
  assigned_provider_id uuid references profiles(id) on delete set null,
  ai_dirt_level text,
  ai_image_url text,
  proof_of_completion_url text,
  issue_reason text,
  issue_remarks text,
  issue_reported_at timestamptz,
  special_instructions text,
  created_at timestamptz not null default now()
);

create table if not exists booking_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  car_brand text,
  car_model text,
  car_type text,
  plate_number text,
  car_color text,
  ai_image_url text,
  ai_dirt_level text,
  service_address text,
  scheduled_date date,
  time_slot text,
  payment_method text,
  service_id text,
  service_name text,
  service_description text,
  service_duration text,
  service_price numeric,
  service_features jsonb,
  updated_at timestamptz not null default now(),
  unique (user_id)
);

create or replace function public.is_admin()
returns boolean
language sql stable as $$
  select exists(
    select 1 from profiles where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer as $$
begin
  insert into public.profiles (id, email, full_name, role, status)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', 'New User'),
    coalesce(new.raw_user_meta_data->>'role', 'customer'),
    'Active'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table profiles enable row level security;
alter table bookings enable row level security;
alter table booking_drafts enable row level security;

create policy "profiles select own or admin"
  on profiles for select
  using (id = auth.uid() or public.is_admin());

create policy "profiles update own or admin"
  on profiles for update
  using (id = auth.uid() or public.is_admin());

create policy "profiles insert own"
  on profiles for insert
  with check (id = auth.uid());

drop policy if exists "bookings select" on bookings;

create policy "bookings select"
  on bookings for select
  using (
    user_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1
      from profiles
      where profiles.id = auth.uid()
        and lower(profiles.email) = lower(bookings.assigned_to)
    )
    or bookings.assigned_provider_id = auth.uid()
  );

create policy "bookings insert"
  on bookings for insert
  with check (user_id = auth.uid());

drop policy if exists "bookings update" on bookings;

create policy "bookings update"
  on bookings for update
  using (
    public.is_admin()
    or user_id = auth.uid()
    or exists (
      select 1
      from profiles
      where profiles.id = auth.uid()
        and lower(profiles.email) = lower(bookings.assigned_to)
    )
    or bookings.assigned_provider_id = auth.uid()
  );

create policy "booking drafts select"
  on booking_drafts for select
  using (user_id = auth.uid());

create policy "booking drafts insert"
  on booking_drafts for insert
  with check (user_id = auth.uid());

create policy "booking drafts update"
  on booking_drafts for update
  using (user_id = auth.uid());

insert into storage.buckets (id, name, public)
values ('car-images', 'car-images', true)
on conflict do nothing;

insert into storage.buckets (id, name, public)
values ('completion-proofs', 'completion-proofs', true)
on conflict do nothing;

create policy "car images read"
  on storage.objects for select
  using (bucket_id = 'car-images');

create policy "car images upload"
  on storage.objects for insert
  with check (bucket_id = 'car-images' and auth.role() = 'authenticated');

create policy "completion proofs read"
  on storage.objects for select
  using (bucket_id = 'completion-proofs');

create policy "completion proofs upload"
  on storage.objects for insert
  with check (bucket_id = 'completion-proofs' and auth.role() = 'authenticated');

create table if not exists saved_cars (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  car_brand text not null,
  car_model text not null,
  car_type text not null,
  plate_number text not null,
  car_color text,
  created_at timestamptz not null default now()
);

alter table saved_cars enable row level security;

create policy "saved cars select own"
  on saved_cars for select
  using (user_id = auth.uid());

create policy "saved cars insert own"
  on saved_cars for insert
  with check (user_id = auth.uid());

create policy "saved cars delete own"
  on saved_cars for delete
  using (user_id = auth.uid());

create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique (booking_id)
);

alter table reviews enable row level security;

create policy "reviews select own or admin or provider"
  on reviews for select
  using (
    user_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from bookings
      where bookings.id = reviews.booking_id
        and (
          bookings.assigned_provider_id = auth.uid()
          or exists (
            select 1 from profiles
            where profiles.id = auth.uid()
              and lower(profiles.email) = lower(bookings.assigned_to)
          )
        )
    )
  );

create policy "reviews insert own"
  on reviews for insert
  with check (user_id = auth.uid());
