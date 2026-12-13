-- =====================================================================
-- EcoMonitor — функции за административния панел (Етап 4)
-- Изпълнява се СЛЕД schema.sql. Ролята „leader“ е администраторът на приложението.
-- =====================================================================

-- Списък с потребителите (с имейл от auth.users) — само за администратор
create or replace function admin_list_users()
returns table (id uuid, email text, display_name text, role user_role, created_at timestamptz, measurements bigint)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not is_leader() then
    raise exception 'Само администратор има достъп до списъка с потребители';
  end if;
  return query
    select p.id, u.email::text, p.display_name, p.role, p.created_at,
           (select count(*) from measurements m where m.created_by = p.id)
    from profiles p
    join auth.users u on u.id = p.id
    order by p.created_at;
end;
$$;

-- Смяна на роля — само администратор; не може да премахне собствената си роля (винаги остава поне един)
create or replace function set_user_role(target uuid, new_role user_role)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not is_leader() then
    raise exception 'Само администратор може да сменя роли';
  end if;
  if target = auth.uid() and new_role <> 'leader' then
    raise exception 'Не можете да премахнете собствената си администраторска роля';
  end if;
  update profiles set role = new_role where id = target;
  if not found then
    raise exception 'Няма такъв потребител';
  end if;
end;
$$;

revoke execute on function admin_list_users() from public, anon;
revoke execute on function set_user_role(uuid, user_role) from public, anon;
grant execute on function admin_list_users() to authenticated;
grant execute on function set_user_role(uuid, user_role) to authenticated;
