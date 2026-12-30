-- Correct JSON operator grouping in summary validation.
create or replace function public.hybride_valid_weeks(v jsonb) returns boolean language plpgsql immutable security invoker set search_path='' as $$
declare w jsonb; k text; n numeric;
begin
 if jsonb_typeof(v) is distinct from 'array' or jsonb_array_length(v)>9 or pg_column_size(v)>12000 then return false; end if;
 for w in select value from jsonb_array_elements(v) loop
   if jsonb_typeof(w) is distinct from 'object' or not (w ?& array['week','progress','valid','paused','strength','run','other','targets'])
      or (w - array['week','progress','valid','paused','strength','run','other','targets']) <> '{}'::jsonb then return false; end if;
   if jsonb_typeof(w->'week') is distinct from 'string' or (w->>'week') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or extract(isodow from (w->>'week')::date)<>1 then return false; end if;
   if jsonb_typeof(w->'valid') is distinct from 'boolean' or jsonb_typeof(w->'paused') is distinct from 'boolean' then return false; end if;
   if w->'progress'<>'null'::jsonb then
     if jsonb_typeof(w->'progress') is distinct from 'number' then return false; end if;
     n=(w->>'progress')::numeric;if n<>trunc(n) or n<0 or n>100 then return false; end if;
   end if;
   if jsonb_typeof(w->'targets') is distinct from 'object' or not ((w->'targets') ?& array['strength','run','other'])
     or ((w->'targets') - array['strength','run','other']) <> '{}'::jsonb then return false; end if;
   foreach k in array array['strength','run','other'] loop
     if jsonb_typeof(w->k) is distinct from 'number' or jsonb_typeof(w->'targets'->k) is distinct from 'number' then return false; end if;
     n=(w->>k)::numeric;if n<>trunc(n) or n<0 or n>7 then return false; end if;
     n=(w->'targets'->>k)::numeric;if n<>trunc(n) or n<0 or n>7 then return false; end if;
   end loop;
 end loop;
 return true;
exception when others then return false;
end; $$;
