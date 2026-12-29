-- Correr DEPOIS de criar os 4 utilizadores em Authentication > Users
insert into profiles (user_id, role)
select id, split_part(email, '@', 1) from auth.users
where email in ('fabrica@achadapao.app','memmartins@achadapao.app','merces@achadapao.app','admin@achadapao.app')
on conflict (user_id) do update set role = excluded.role;
