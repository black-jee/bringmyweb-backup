-- READ-ONLY release check. Does not alter storage or delete any object.
-- Run in the intended environment. R2, signed URLs and CDN configuration
-- require separate evidence. Do not infer those from this result.
select id, public, file_size_limit
from storage.buckets where id in ('site-studio-assets','site-studio-assets-private')
order by id;
do $preflight$
begin
 if not exists(select 1 from storage.buckets where id='site-studio-assets-private' and public is false and file_size_limit=3145728) then
  raise exception 'legal_private_asset_bucket_not_ready';
 end if;
 if exists(select 1 from storage.buckets where id in ('site-studio-assets','site-studio-assets-private') and public is true) then
  raise exception 'legal_legacy_public_storage_bypass';
 end if;
 -- Conservative manual review barrier: any anon/PUBLIC read policy on storage
 -- requires review, even if it might only apply to an unrelated bucket.
 if exists(select 1 from pg_policies where schemaname='storage' and tablename='objects'
   and cmd in ('ALL','SELECT') and roles && array['anon','public']::name[]) then
  raise exception 'legal_storage_anonymous_policy_review_required';
 end if;
end $preflight$;
