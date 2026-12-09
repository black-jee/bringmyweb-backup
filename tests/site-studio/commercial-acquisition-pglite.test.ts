import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

Deno.test("first test purchase binds once across direct sales, later referrals, renewals and delayed evidence", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create schema private;
      create schema auth;
      create function auth.uid() returns uuid language sql stable as $$ select '00000000-0000-4000-8000-000000000100'::uuid $$;
      create function private.is_active_account_for_write() returns boolean language sql as $$ select true $$;
      create function private.bmw_affiliate_require_operator() returns void language plpgsql as $$ begin return; end $$;
      create table private.bmw_affiliates(id uuid primary key,owner_user_id uuid,status text);
      create table private.bmw_test_affiliate_payouts(id uuid primary key,affiliate_id uuid);
      create role anon;
      create role authenticated;
      create role service_role;
      create table private.site_test_payment_orders (
        id uuid primary key, owner_user_id uuid, status text, created_at timestamptz, paid_at timestamptz
      );
      create table private.site_test_payment_upgrade_orders (like private.site_test_payment_orders including all);
      create table private.bmw_affiliate_attributions (referred_user_id uuid primary key, affiliate_id uuid, attributed_at timestamptz, expires_at timestamptz);
      create table private.bmw_test_affiliate_payout_items (order_id uuid primary key,payout_id uuid,amount_minor integer check(amount_minor in(6000,14000,24000)));
      alter table private.site_test_payment_orders add column amount_minor int default 30000;
      create view private.bmw_test_affiliate_earnings as select t.affiliate_id,o.id as order_id,
        o.owner_user_id as referred_user_id,o.paid_at,6000 as commission_minor
        from private.site_test_payment_orders o join private.bmw_affiliate_attributions t on t.referred_user_id=o.owner_user_id
        where o.status='paid' and o.paid_at between t.attributed_at and t.expires_at;
    `);
    const id = (n: number) => "00000000-0000-4000-8000-" + String(n).padStart(12,"0");
    const order = (user: number, n: number, day: number, upgrade = false) => db.query(
      "insert into private." + (upgrade ? "site_test_payment_upgrade_orders" : "site_test_payment_orders") +
      " (id,owner_user_id,status,created_at,paid_at) values ($1,$2,'paid',$3,$3)", [id(n),id(user),"2026-12-" + String(day).padStart(2,"0")]
    );
    const refer = (user: number, day: number) => db.query(
      "insert into private.bmw_affiliate_attributions values ($1,$2,$3,'2027-01-01')",
      [id(user),id(100),"2026-12-" + String(day).padStart(2,"0")]
    );
    await order(1,11,1);
    await refer(2,1);
    await order(2,21,2);
    const migration = await Deno.readTextFile(new URL("../../supabase/proposals/commercial-test-acquisition.sql",import.meta.url));
    await db.exec("begin;"+migration+"commit;");
    await refer(1,2);
    await order(1,12,3);
    await order(2,22,3);
    await order(3,31,3,true);
    await refer(3,4);
    await order(3,32,5);
    await refer(4,1);
    await order(4,41,4);
    await db.query("update private.site_test_payment_orders set status='paid' where id=$1",[id(41)]);
    const earnings = () => db.query<{order_id:string}>("select order_id from private.bmw_test_affiliate_earnings order by order_id");
    assert.deepEqual((await earnings()).rows.map(row=>row.order_id),[id(21),id(41)]);
    await order(4,42,2);
    assert.deepEqual((await earnings()).rows.map(row=>row.order_id),[id(21)]);
    await db.query("update private.site_test_payment_orders set status='refunded' where id=$1",[id(21)]);
    assert.equal((await earnings()).rows.length,0);
    assert.equal((await db.query("select * from private.commercial_test_acquisitions")).rows.length,4);
    const rates = await Deno.readTextFile(new URL("../../supabase/proposals/commercial-test-partner-rates.sql",import.meta.url));
    await db.exec("begin;"+rates+"commit;");
    await db.query("insert into private.bmw_affiliates values ($1,$1,'active')",[id(100)]);
    await db.query("select public.commercial_test_set_partner_rate($1,2500,null)",[id(100)]);
    await db.query("insert into private.bmw_affiliate_attributions values($1,$2,now()-interval '1 day',now()+interval '1 day')",[id(5),id(100)]);
    await db.query("insert into private.site_test_payment_orders values($1,$2,'paid',clock_timestamp(),clock_timestamp(),30000)",[id(51),id(5)]);
    await db.query("select public.commercial_test_set_partner_rate($1,3000,null)",[id(100)]);
    const frozen = await db.query<{commission_minor:number}>("select commission_minor from private.bmw_test_affiliate_earnings where order_id=$1",[id(51)]);
    assert.equal(frozen.rows[0].commission_minor,7500);
    await db.query("insert into private.bmw_test_affiliate_payouts values ($1,$2)",[id(60),id(100)]);
    await assert.rejects(db.query("insert into private.bmw_test_affiliate_payout_items values($1,$2,9000)",[id(51),id(60)]));
    await db.query("insert into private.bmw_test_affiliate_payout_items values($1,$2,7500)",[id(51),id(60)]);
  } finally { await db.close(); }
});
