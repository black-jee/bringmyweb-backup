-- Disposable PostgreSQL only. Exact hosted Production source snapshot.
begin;
do $guard$ begin
 if current_database()<>'bringmyweb_trial_fixture' or inet_server_addr() is not null or current_setting('server_version_num')::int/10000<>17 then raise exception 'not disposable PG17';end if;
end $guard$;
create temporary table hosted_fingerprint(schema_name text,name text,args text,body_sha256 text,signature_sha256 text,primary key(schema_name,name,args));
insert into hosted_fingerprint values
('private','live_checkout_state','uuid, uuid, timestamp with time zone','3b25b7b37d44b542d51daff4bab4cf272b19841a8585e0e7ecc833d0034a36c3','eccb4fdef68bc0c1a9cad3443f3347f76c7f5c97d23607223468845fdcd91d04'),
('private','site_billing_has_live_period_proof','uuid, uuid, timestamp with time zone','204608976d356d973c795b89566ac7e20505102f3f201ddcf6260ef52ad58be6','36316e8f7fb50c3a90b9b2bd0fdc24c9cd52c9fb3ddd235ecf7675edfa0b1e88'),
('private','site_billing_has_trial_claim','uuid, uuid','b9740a67e3f53ca099408bd1ba36574b7a5f3283c7e833adfa3f4b6a8614790f','7d02ff2c06e5b724898961a61b16e7f7641df1a255894eadda97102773092a2d'),
('private','site_billing_has_unpaid_trial','uuid, uuid','c0e436c666ac6b7bb7d4692d95e7185fdcd3edbc2b8dfb32a8f5c9ed8a588603','7d02ff2c06e5b724898961a61b16e7f7641df1a255894eadda97102773092a2d'),
('private','site_project_has_active_trial','uuid, uuid, timestamp with time zone','c4e778aa38d2ceffadac571fe1ffbba6454ceeac17e80526007a164904a53961','d44448ae4448f2c1235ab0a3e866bbcac430efb732fc14e5b4dad68060b73740'),
('private','site_project_has_paid_publishing_entitlement','uuid, uuid, timestamp with time zone','a7fe63dd3985eb39512fbf855ee59c873863d4ea27eb891ccde7e55fb00a4170','f628f4d90d7a3484be6c86d57529cbe83b292fa63eb9ddccba4dbf60605ab556'),
('private','site_project_has_public_entitlement_at','uuid, timestamp with time zone','75865e560fe3e9d3ac53beb56f06ebb769455ccec1fbfe8c52109bbab2dd552d','ed065128eb4fc7993866d39e8f043b21938dffcc220cafca4416bdef650928ba'),
('public','attach_site_live_publishing_provider_order','uuid, text','fd32b57b1b22ce6303a01e07612193942be2054ae5a6369820c21cc60adfa89f','1aaa5f240394ceff06baf0f17c27590222c3514a078c21cd03b1af86256d9413'),
('public','claim_site_live_payment_upgrade_provider_request','uuid','4264653ce1522289500cb5563c2a2c708ab7cd99fb220dc611e4eaf720fc06e6','9140c3e6d6f10c64eaaca18508557d72f8ad7ef9a54de88d8d578998c42a08d7'),
('public','claim_site_live_publishing_provider_request','uuid','dc2b83bbcce2c7c577e16e1aab59014f60194fc6b816093aa314518adddfcb3f','b44828fcd9ee33f8d5ad56f964c0137cda3c10bf69e2e61086a6398982f3116b'),
('public','complete_site_live_publishing_order','text, text, integer, text','7b6ae4d363621ca11e422b78b5a5c1039a1f52a30275a8c0a336efd25a76b610','f1873232cc33389a92673bf8eb5405d06809114abf07ed855ccdff5a98193fb4'),
('public','create_site_live_publishing_order','uuid, text, uuid','0f721db4463652fe9da638d42a85dcbec45633417ef565a4711c596709edee5b','881565f86061caa22e7597441a53638a5a8617763700006a9297aad03065c43f'),
('public','fail_site_live_payment_upgrade_provider_rejected','uuid','70b19618541fe5c9237ce68c190c8a659ac84e7d1cf561e1cc54b02b182a81a3','9140c3e6d6f10c64eaaca18508557d72f8ad7ef9a54de88d8d578998c42a08d7'),
('public','fail_site_live_publishing_order','uuid','4bd68759952fce6f6fcf8fb197df128bae15c90a068791bf0f12767714e83157','b44828fcd9ee33f8d5ad56f964c0137cda3c10bf69e2e61086a6398982f3116b'),
('public','fulfill_site_live_payment_upgrade_evidence','text','5f36acaefea023ca6c8bb3980fd7dbb235ab9cf57932060a6cd5f1efbdc43d81','a3993720dc327259d98bb83a0d0bf63dcd4d46b797002ab425c469fddff1fdf6'),
('public','fulfill_site_live_publishing_payment_evidence','text','ee2085a82fbf878bcdabab2808e29e1ba2f215798e4f3d86cf923332113b39a2','b835b6c9a3eec6862ff45d849e1cae98a4a6b94c89eb8fee8e04efb582549fb9'),
('public','get_my_site_live_payment_history','uuid, integer','665ec713b8b4191322bf10b64a5e6fb09e025c723ee6b803723449271b20a646','87e6dc54bab22c85b4725838691e0639ea77c9e6c08c6ff9e080684a2aa804d1'),
('public','get_my_site_live_publishing_order_reconciliation_context','uuid, uuid, uuid','e7eb16a56374e9d9cb9e6eb95f86a847cc9854d924e0571a57f8b4110b1bf05c','cf4ca1db5bdcb42f20fca45767f58aed5b47e19fce2d1bf8e3562f3e700d272c'),
('public','get_my_site_live_refund_reviews','uuid[]','090a204072e5c1b5b66330d97fa1bac59e0fa9b9b19cfc79e395954b707720de','8fc310694bcdbef9b24493373776bb3a7edcbd2970e4403ab374b81893aafbaf'),
('public','get_my_site_publishing_entitlement','uuid','8c714269aed5a33bba59dcfa17bc40f291bb5fef03405cfd0c86a03646a934dd','5df68426e68067b7c3c764afecbe902555bb53ee1af84c428cf23986895e8d81'),
('public','get_site_live_payment_upgrade_checkout_context','uuid','5ce4fbbfc3a4aaee43d128f17fd36e7f73e880d019bbf21080e2b38838a0ac7d','c8373800ee9f44715157a38b3b2c6b97f808e6b6ac570271c457d0c9ad840d2a'),
('public','get_site_live_payment_upgrade_quote','uuid, text','f0becc200bd2f7adc4c6ed2fb4fdd4c2a5ffc16234936201b4c81b2b94739ad0','eb4801b6548ee208abd6da32f899706a59fb5a747344478950bb136713f7a6d5'),
('public','get_site_live_payment_upgrade_reconciliation_context','uuid','f41bdc6f3602980649fedb9af29f78925157e0b18fabe00641cd19697bef304e','5e91dfa1e802551dcd7f42dbe97443d4d575b664aebdfe5c4978023e462dab35'),
('public','get_site_live_payment_upgrade_webhook_context','text','93739c1a35338fa478a5846682a85b70bf4b614aa60a76426c105d940a183f0f','d2eebddb0cb7f924df3858f7be5fdd7a9df09774acde620d9c36e0aa65daff59'),
('public','get_site_live_publishing_order_checkout_context','uuid','42b1194fd65730ed80c18c7f699614387358d4cdb57f7d332b3cbc9d2304423d','d3b81d8b12e360546684f41210f082cef9a46168ed9fa4ca23c1dcc37c4cfa00'),
('public','get_site_live_publishing_order_reconciliation_context','uuid','bcf553b5d72fca03d550f27d8bf66f07828364aab84b153f2945086004a6c3d9','c9134d8f99f57e4a8e3e94e3281e7b3273d05dbbc4b06131092a0df1dddc04dc'),
('public','list_site_live_refund_reviews','text, integer, timestamp with time zone, uuid','9a95cf23f1e6035b3ed000b3325bee6fca21031521ef70c628e6b661945ee6fb','6581a19db168689a1f77766085a7ca97112c613f7153dd980ea9b053241fbf50'),
('public','mark_site_live_payment_upgrade_provider_unknown','uuid','ee2ba1fa47cd2b32c2b5e8646a83a2a0ce7d570f44e2b95dbf163bfdd8b868a8','9140c3e6d6f10c64eaaca18508557d72f8ad7ef9a54de88d8d578998c42a08d7'),
('public','mark_site_live_publishing_order_provider_unknown','uuid','0b41d3f409390bdd102ab1b359d4d1a5250142237be22f83f86ae7f7e1498fbd','b44828fcd9ee33f8d5ad56f964c0137cda3c10bf69e2e61086a6398982f3116b'),
('public','reconcile_site_live_payment_upgrade_provider_order','uuid, text, text, bigint, text','1edf0327f78678215ab8b42b76851ad86ed32266e9afc8c7d72f18a7ceefd9fd','16fa224703bd555f27461a12e8a781f314c8fbf319dad943d697cc2bf418a84e'),
('public','record_site_live_payment_upgrade_evidence','uuid, text, text, text, bigint, text, timestamp with time zone, text, text','d238eb3700f79163f0f6febe8d48454cd755e2b491af3ce849fffb8afc8edcc5','316cddf8d0cd5649795ccaa76294f87fa93ecbf28d03dfa8a6ad10f433c8c085'),
('public','record_site_live_payment_upgrade_provider_order','uuid, text, bigint, text','e7b9ee2a4b3a31f946c5c36e3f1e43aa19675d0c57da38dafa9f3804c747a2fd','6082676bf64d26a03f7b9a8505db4757521fd646774fcbf51a7df5eb1ce085b8'),
('public','record_site_live_publishing_payment_evidence','text, text, text, integer, text, timestamp with time zone, text, text','5a82211cff87fcd584ecef929f5cf264e90274b39f0ecae0f3df64a2cea3f9b6','2894c525d002ee59225a0dd99b792f1546d895e34c43303813177ff3b76b2354'),
('public','request_my_site_live_refund_review','uuid, text, text','ffd8a59dd57a42b162f1fade215e45fa9bb0fcdabac9f43a9d3a41f38764c7f3','b13e5459283eae97212fe82a9fbc1c13008124510fe82d87824c7673882e4a80'),
('public','reserve_site_live_payment_upgrade_order','uuid, text, uuid','1b3a3fed400f608a641589d1e287f02b5cdec7d6b37312df2194585798194c5f','64c37ede5a05b4b29077c022e12140a9518ce3255276a9b43ccee4600d77c501'),
('public','start_site_free_trial','uuid, bigint','6dfb339a1f7ab77d22ffda84c411c6bc0a9e969a82e9146e263ccecc95c22636','c6a7409847242c50790ab59ece7f8c4513bb655ed8d5ee6c1984b946d8871e67'),
('public','transition_site_live_refund_review','uuid, text, text','feb0b9d9ccf46cfaa6613c9a1d7c30f0abc7072d2439e28afcc1225023e4af65','4fa9a456acc88f27dd3a233c766f179dad6056abde446043b75e5d42fb9c8e91');
create temporary table actual_fingerprint as
select n.nspname as schema_name,p.proname as name,pg_catalog.oidvectortypes(p.proargtypes) as args,encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') as body_sha256,encode(sha256(convert_to(jsonb_build_object('arguments',pg_get_function_arguments(p.oid),'result',pg_get_function_result(p.oid),'definer',p.prosecdef,'volatility',p.provolatile,'strict',p.proisstrict,'parallel',p.proparallel,'leakproof',p.proleakproof,'language',l.lanname)::text,'UTF8')),'hex') as signature_sha256,p.proconfig as config from pg_proc p join pg_namespace n on n.oid=p.pronamespace join pg_language l on l.oid=p.prolang where (n.nspname='public' and (p.proname like '%site_live_%' or p.proname in ('start_site_free_trial','get_my_site_publishing_entitlement'))) or (n.nspname='private' and p.proname in ('live_checkout_state','site_billing_has_trial_claim','site_billing_has_unpaid_trial','site_billing_has_live_period_proof','site_project_has_paid_publishing_entitlement','site_project_has_active_trial','site_project_has_public_entitlement_at')) order by n.nspname,p.proname,pg_catalog.oidvectortypes(p.proargtypes);
do $check$
declare mismatches text;
begin
 select string_agg(coalesce(e.schema_name,a.schema_name)||'.'||coalesce(e.name,a.name)||'('||coalesce(e.args,a.args)||'): '||case when e.name is null then 'unexpected' when a.name is null then 'missing' when e.body_sha256<>a.body_sha256 then 'body' else 'signature' end, E'\n' order by coalesce(e.name,a.name)) into mismatches
 from hosted_fingerprint e full join actual_fingerprint a using(schema_name,name,args)
 where e.name is null or a.name is null or e.body_sha256 is distinct from a.body_sha256 or e.signature_sha256 is distinct from a.signature_sha256;
 if mismatches is not null then raise exception 'Hosted fingerprint mismatch: %',mismatches;end if;
 if (select count(*) from actual_fingerprint)<>37 then raise exception 'fingerprint inventory mismatch';end if;
end $check$;
rollback;
select 'PASS: 37/37 exact hosted Production function bodies and signature/security metadata; configuration differences separately reviewed' as result;
