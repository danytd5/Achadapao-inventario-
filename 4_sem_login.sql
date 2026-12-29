-- Locais sem login: quem tiver o endereço pode ver e alterar contagens do inventário aberto
grant select on products, inventory_sessions to anon;
grant select, insert, update, delete on inventory_counts to anon;
grant execute on function is_open(bigint) to anon;
create policy anon_read on products for select to anon using (true);
create policy anon_read on inventory_sessions for select to anon using (true);
create policy anon_read on inventory_counts for select to anon using (true);
create policy anon_write on inventory_counts for all to anon using (is_open(session_id)) with check (is_open(session_id));
