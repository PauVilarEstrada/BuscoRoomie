-- =====================================================================
-- BuscoRoomie · schema_v20.sql
-- Límites e ingresos del plan "Lite" (requiere haber ejecutado schema_v19).
--
-- Lite: 0,99 €/mes · 9,99 €/año · 20 likes · 5 inicios de chat · 2 Super Likes.
-- Lleva anuncios (banners), pero NO el anuncio-tarjeta al swipear (lo controla
-- el cliente). Boost e insignia sí (por ser plan de pago). El asistente de IA
-- y "quién te ha visitado" siguen siendo solo Plus/Pro.
-- =====================================================================

create or replace function public.plan_limits(p public.plan_tier)
returns table (likes int, chats int, supers int, no_ads boolean)
language sql immutable as $$
  select v.likes, v.chats, v.supers, v.no_ads from (values
    ('free'::public.plan_tier, 10,  3, 1, false),
    ('lite'::public.plan_tier, 20,  5, 2, false),  -- barato, con anuncios
    ('plus'::public.plan_tier, 20, 10, 3, true),
    ('pro'::public.plan_tier,  50, 20, 6, true)
  ) v(plan, likes, chats, supers, no_ads)
  where v.plan = p;
$$;

-- Ingresos del admin, incluyendo Lite (0,99/mes · 9,99/año).
create or replace function public.admin_revenue()
returns json language plpgsql security definer set search_path = public stable as $$
declare
  lite_m int; lite_a int; plus_m int; plus_a int; pro_m int; pro_a int;
begin
  perform public.assert_admin();
  select count(*) into lite_m from public.profiles where plan = 'lite' and coalesce(plan_period,'monthly') = 'monthly';
  select count(*) into lite_a from public.profiles where plan = 'lite' and plan_period = 'annual';
  select count(*) into plus_m from public.profiles where plan = 'plus' and coalesce(plan_period,'monthly') = 'monthly';
  select count(*) into plus_a from public.profiles where plan = 'plus' and plan_period = 'annual';
  select count(*) into pro_m  from public.profiles where plan = 'pro'  and coalesce(plan_period,'monthly') = 'monthly';
  select count(*) into pro_a  from public.profiles where plan = 'pro'  and plan_period = 'annual';
  return json_build_object(
    'lite_monthly', lite_m, 'lite_annual', lite_a,
    'plus_monthly', plus_m, 'plus_annual', plus_a,
    'pro_monthly', pro_m,  'pro_annual', pro_a,
    'mrr', round((lite_m * 0.99 + plus_m * 2.99 + pro_m * 4.99
               + lite_a * (9.99/12) + plus_a * (29.99/12) + pro_a * (49.99/12))::numeric, 2),
    'arr', round((lite_m * 0.99 * 12 + plus_m * 2.99 * 12 + pro_m * 4.99 * 12
               + lite_a * 9.99 + plus_a * 29.99 + pro_a * 49.99)::numeric, 2),
    'paying_users', lite_m + lite_a + plus_m + plus_a + pro_m + pro_a
  );
end $$;
