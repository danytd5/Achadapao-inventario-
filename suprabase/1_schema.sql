create table profiles (user_id uuid primary key references auth.users on delete cascade,
  role text not null check (role in ('fabrica','memmartins','merces','admin')));
create table products (id bigint generated always as identity primary key,
  category text not null check (category in ('M','P')), code int not null, description text not null,
  number_code text not null, unit text check (unit in ('Unidade','Kg')), iva numeric(4,2),
  prev_price numeric(12,4), active boolean not null default true);
create table inventory_sessions (id bigint generated always as identity primary key, name text not null,
  status text not null default 'open' check (status in ('open','closed')), created_at timestamptz default now());
create unique index one_open on inventory_sessions (status) where status = 'open';
create table inventory_counts (session_id bigint references inventory_sessions on delete cascade,
  product_id bigint references products, location text check (location in ('fabrica','memmartins','merces')),
  quantity numeric(12,3) not null check (quantity >= 0), updated_at timestamptz default now(),
  primary key (session_id, product_id, location));
create table prices (session_id bigint references inventory_sessions on delete cascade,
  product_id bigint references products, price numeric(12,4) not null check (price >= 0),
  primary key (session_id, product_id));

create function my_role() returns text language sql stable security definer set search_path = public
  as $$ select role from profiles where user_id = auth.uid() $$;
create function is_open(s bigint) returns boolean language sql stable security definer set search_path = public
  as $$ select exists(select 1 from inventory_sessions where id = s and status = 'open') $$;
-- Fecha o inventário aberto, guarda os seus preços como referência e abre um novo
create function open_session(p_name text) returns void language plpgsql security definer set search_path = public as $$
begin
  if my_role() is distinct from 'admin' then raise exception 'Sem permissão'; end if;
  update products p set prev_price = x.price from (
    select distinct on (pr.product_id) pr.product_id, pr.price from prices pr
    join inventory_sessions s on s.id = pr.session_id where s.name not ilike 'teste%'
    order by pr.product_id, s.id desc) x where x.product_id = p.id;
  update inventory_sessions set status = 'closed' where status = 'open';
  insert into inventory_sessions (name) values (p_name);
end $$;

alter table profiles enable row level security;
alter table products enable row level security;
alter table inventory_sessions enable row level security;
alter table inventory_counts enable row level security;
alter table prices enable row level security;
create policy read on products for select to authenticated using (my_role() is not null);
create policy admin on products for all to authenticated using (my_role() = 'admin') with check (my_role() = 'admin');
create policy read on inventory_sessions for select to authenticated using (my_role() is not null);
create policy admin on inventory_sessions for all to authenticated using (my_role() = 'admin') with check (my_role() = 'admin');
create policy read on inventory_counts for select to authenticated using (my_role() in ('admin', location));
create policy write on inventory_counts for all to authenticated
  using (my_role() in ('admin', location) and is_open(session_id))
  with check (my_role() in ('admin', location) and is_open(session_id));
create policy read on prices for select to authenticated using (my_role() = 'admin');
create policy write on prices for all to authenticated using (my_role() = 'admin' and is_open(session_id))
  with check (my_role() = 'admin' and is_open(session_id));

grant select, insert, update, delete on products, inventory_sessions, inventory_counts, prices to authenticated;
grant execute on function my_role(), is_open(bigint), open_session(text) to authenticated;
alter publication supabase_realtime add table products, inventory_sessions, inventory_counts, prices;
