import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

const owner = "10000000-0000-4000-8000-000000000003";
async function expectSqlError(operation: Promise<unknown>, pattern: RegExp, label: string) {
  let caught: unknown = null;
  try { await operation; } catch (error) { caught = error; }
  assert.ok(caught, label + " must reject");
  assert.match(caught instanceof Error ? caught.message : String(caught), pattern, label);
}
Deno.test("public reviews stay private until password-only owner approval and public reads omit reviewer email", async () => {
  const db = new PGlite() as any;
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create schema private;
      create table auth.users(id uuid primary key, email text not null);
      create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      create function private.is_active_account() returns boolean language sql stable as $$ select true $$;
      create function private.is_platform_owner_aal2() returns boolean language sql stable
      as $owner$ select auth.uid()='10000000-0000-4000-8000-000000000003'::uuid $owner$;
      create table public.site_projects(id uuid primary key,owner_user_id uuid not null references auth.users(id),name text not null,slug text not null unique,status text not null);
      create table public.site_versions(id uuid primary key,project_id uuid not null references public.site_projects(id));
      create table public.site_publications(project_id uuid primary key references public.site_projects(id),version_id uuid not null references public.site_versions(id),is_published boolean not null);
      insert into auth.users values('10000000-0000-4000-8000-000000000003','owner@example.test');
      insert into public.site_projects values('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','Review Demo','review-demo','published');
      insert into public.site_versions values('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001');
      insert into public.site_publications values('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',true);
    `);
    const proposal=await Deno.readTextFile(new URL("../../supabase/validation/site_studio_public_reviews_proposal.sql",import.meta.url));
    await db.exec(proposal);
    const hardening=await Deno.readTextFile(new URL("../../supabase/migrations/20261125130123_harden_site_public_review_rpc_wrappers.sql",import.meta.url));
    const hardeningReplay=await Deno.readTextFile(new URL("../../supabase/migrations/20261125130204_harden_site_public_review_rpc_wrappers.sql",import.meta.url));
    await db.exec(hardening);
    await db.exec(hardeningReplay);
    const grants=await db.query(`
      select has_table_privilege('anon','private.site_customer_reviews','SELECT') as anon_read,
        has_table_privilege('authenticated','private.site_customer_reviews','SELECT') as owner_direct_read,
        has_function_privilege('anon','public.list_site_customer_reviews(text,integer)','EXECUTE') as anon_moderate_list,
        has_function_privilege('anon','public.moderate_site_customer_review(uuid,text)','EXECUTE') as anon_moderate,
        (select prosecdef from pg_proc where oid='public.list_public_site_reviews(text,integer)'::regprocedure) as public_list_definer,
        (select prosecdef from pg_proc where oid='public.list_site_customer_reviews(text,integer)'::regprocedure) as owner_list_definer,
        (select prosecdef from pg_proc where oid='public.moderate_site_customer_review(uuid,text)'::regprocedure) as moderate_definer,
        (select prosecdef from pg_proc where oid='private.list_public_site_reviews(text,integer)'::regprocedure) as private_list_definer
    `);
    assert.equal(grants.rows[0].anon_read,false);
    assert.equal(grants.rows[0].owner_direct_read,false);
    assert.equal(grants.rows[0].anon_moderate_list,false);
    assert.equal(grants.rows[0].anon_moderate,false);
    assert.equal(grants.rows[0].public_list_definer,false);
    assert.equal(grants.rows[0].owner_list_definer,false);
    assert.equal(grants.rows[0].moderate_definer,false);
    assert.equal(grants.rows[0].private_list_definer,true);
    await db.exec("set role anon");
    const created=await db.query("select public.submit_site_review($1,$2,$3,$4,$5) as id",["review-demo","Casey Example","casey@example.test",5,"A lovely experience with this business."]);
    const reviewId=created.rows[0].id;
    assert.ok(reviewId);
    const publicBefore=await db.query("select * from public.list_public_site_reviews('review-demo',20)");
    assert.equal(publicBefore.rows.length,0,"pending review is never public");
    await db.exec("reset role; set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
    await db.query("select set_config('request.jwt.claim.aal','aal1',false)");
    const pending=await db.query("select * from public.list_site_customer_reviews('pending',50)");
    assert.equal(pending.rows.length,1);
    assert.equal(pending.rows[0].author_email,"casey@example.test");
    const approved=await db.query("select public.moderate_site_customer_review($1,'approved')",[reviewId]);
    assert.equal(approved.rows[0].moderate_site_customer_review,true);
    await db.exec("reset role; set role anon");
    const publicAfter=await db.query("select * from public.list_public_site_reviews('review-demo',20)");
    assert.equal(publicAfter.rows.length,1);
    assert.equal(publicAfter.rows[0].author_name,"Casey Example");
    assert.equal(publicAfter.rows[0].rating,5);
    assert.equal("author_email" in publicAfter.rows[0],false,"public response never exposes reviewer email");
    await expectSqlError(db.query("select public.submit_site_review($1,$2,$3,$4,$5)",["review-demo","Invalid","not-an-email",6,"Bad rating should fail."]),/site_review_invalid/,"invalid rating and email are rejected");
    await db.exec("reset role");
  } finally { await db.close(); }
});
