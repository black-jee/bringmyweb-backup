-- READ ONLY; review-only adoption preflight, not permission to install.
-- Run only in independently verified intended project. Never returns object paths or owner IDs.
with assets as (
 select o.name,o.owner_id,p.owner_user_id,p.id as project_id,
 coalesce(o.metadata->>'size','') as size_text,o.metadata->>'mimetype' as mime,
 split_part(o.name,'/',2) as asset_id
 from storage.objects o left join public.site_projects p on p.id::text=split_part(o.name,'/',1)
 where o.bucket_id='site-studio-assets-private'
), checked as (
 select *,
 name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/ast_[A-Za-z0-9_-]{8,80}$' as path_ok,
 coalesce(project_id is not null and owner_id=owner_user_id::text,false) as owner_ok,
 case when size_text ~ '^[0-9]+$' then size_text::numeric between 1 and 3145728 else false end as size_ok,
 coalesce(mime in ('image/jpeg','image/png','image/webp','image/avif'),false) as mime_ok
 from assets
), counts as (
 select owner_user_id,count(*) as slots from checked group by owner_user_id
)
select count(*) as objects,
 count(*) filter(where path_ok) as canonical_paths,
 count(*) filter(where owner_ok) as matched_project_owner,
 count(*) filter(where size_ok) as valid_size,
 count(*) filter(where mime_ok) as allowed_mime,
 coalesce(bool_and(path_ok and owner_ok and size_ok and mime_ok),true) as all_rows_eligible,
 (select count(*) from counts) as owner_groups,
 coalesce((select max(slots) from counts),0) as largest_owner_count,
 count(*)<=150 and coalesce((select max(slots) from counts),0)<=12 as fits_proposed_slot_limits,
 count(*) filter(where exists(select 1 from public.site_drafts d where d.project_id=checked.project_id and (strpos(d.document::text,checked.name)>0 or strpos(d.document::text,checked.asset_id)>0))) as draft_text_matches,
 count(*) filter(where exists(select 1 from public.site_versions v where v.project_id=checked.project_id and (strpos(v.document::text,checked.name)>0 or strpos(v.document::text,checked.asset_id)>0))) as version_text_matches
from checked;
