import {PGlite} from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";
Deno.test("private offers bind to account, catalogue and expiry with a verified selling floor", async () => {
const db=new PGlite();
try {
 await db.exec(`create role anon;create role authenticated;create role service_role;create schema private;create schema auth;
 create function auth.uid() returns uuid language sql stable as $$select current_setting('actor.id')::uuid$$;
 create function private.is_platform_owner_aal2() returns boolean language sql stable as $$select current_setting('actor.owner')='yes'$$;
 create function private.is_active_account_for_write() returns boolean language sql as $$select true$$;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
 create table public.site_projects(id uuid primary key,owner_user_id uuid);
 create table public.site_drafts(id uuid primary key,project_id uuid,owner_user_id uuid,package_id text);
 create table private.commercial_test_acquisitions(account_id uuid primary key);`);
 for (const path of ['supabase/migrations/20261209083728_commercial_owner_draft_prices.sql','supabase/proposals/commercial-test-private-offers.sql']) await db.exec(await Deno.readTextFile(new URL('../../'+path,import.meta.url)));
 const uid=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
 await db.query("select set_config('actor.id',$1,false),set_config('actor.owner','yes',false)",[uid(1)]);
 await db.query("insert into auth.users values($1,'customer@example.invalid',now())",[uid(2)]);
 await db.query("insert into site_projects values($1,$2)",[uid(4),uid(2)]);
 await db.query("insert into site_drafts values($1,$2,$3,'tpl_biostudio_v1')",[uid(5),uid(4),uid(2)]);
 const issue=(price:number)=>db.query("select public.commercial_test_offer_to_customer('customer@example.invalid','tpl_biostudio_v1',90,1,$1,now()+interval '2 days') id",[price]);
 const read=async()=>(await db.query<{q:{due_minor:number}}>("select commercial_test_review_my_price($1,90) q",[uid(5)])).rows[0].q;
 const actor=(n:number,owner:string)=>db.query("select set_config('actor.id',$1,false),set_config('actor.owner',$2,false)",[uid(n),owner]);
 await assert.rejects(issue(49999));
 const offer=(await issue(51000)).rows[0].id;
 await actor(2,'no');assert.equal((await read()).due_minor,51000);await assert.rejects(issue(52000));
 await actor(3,'no');await assert.rejects(read());
 await actor(1,'yes');await db.query("select commercial_test_revoke_offer($1)",[offer]);
 await assert.rejects(db.query("select public.commercial_test_offer_to_customer('customer@example.invalid','tpl_biostudio_v1',90,1,51000,now()-interval '1 day')"));
 await actor(2,'no');assert.equal((await read()).due_minor,54900);
 await db.query("insert into private.commercial_test_acquisitions values($1)",[uid(2)]);
 assert.equal((await read()).due_minor,69900);
} finally {await db.close();}
});
