-- Disposable fixture only, after worker role installation.
begin;
set local role bmw_affiliate_worker;
do $$begin if private.bmw_affiliate_worker_claim_tick() is not null then raise exception 'closed tick claimed';end if;end$$;
reset role;
update private.bmw_affiliate_program_settings set enabled=true,accrual_enabled=true;
set local role bmw_affiliate_worker;
do $test$
declare a jsonb; b jsonb; k uuid; old_order uuid:='12345678-1234-4234-8234-123456789012';
begin
 a:=private.bmw_affiliate_worker_claim_tick(); k:=(a->>'lease')::uuid;
 if k is null or private.bmw_affiliate_worker_claim_tick() is not null then raise exception 'lease not exclusive';end if;
 if private.bmw_affiliate_worker_finish_tick(gen_random_uuid(),null,null,null,true) then raise exception 'foreign lease finished';end if;
 if not private.bmw_affiliate_worker_finish_tick(k,now(),old_order,'pay_fixture',true) then raise exception 'tick finish failed';end if;
 b:=private.bmw_affiliate_worker_claim_tick();
 if b->'accrual'->>'orderId' is distinct from old_order::text or b->>'payment' is distinct from 'pay_fixture' then raise exception 'cursor not persisted';end if;
 if not private.bmw_affiliate_worker_finish_tick((b->>'lease')::uuid,null,null,null,false) then raise exception 'failure finish failed';end if;
 a:=private.bmw_affiliate_worker_claim_tick();
 if a->>'payment' is distinct from 'pay_fixture' then raise exception 'failure erased cursor';end if;
end $test$;
reset role;
rollback;
