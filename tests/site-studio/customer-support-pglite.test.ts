import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

const customerA = "10000000-0000-4000-8000-000000000001";
const customerB = "10000000-0000-4000-8000-000000000002";
const platformOwner = "10000000-0000-4000-8000-000000000003";
const projectA = "20000000-0000-4000-8000-000000000001";
const projectB = "20000000-0000-4000-8000-000000000002";

async function expectSqlError(operation: Promise<unknown>, pattern: RegExp, label: string) {
  let caught: unknown = null;
  try { await operation; } catch (error) { caught = error; }
  assert.ok(caught, label + " must reject");
  assert.match(caught instanceof Error ? caught.message : String(caught), pattern, label);
}

Deno.test("customer Help and Feedback proposal enforces private owner-scoped tickets and password-only owner access", async () => {
  const db = new PGlite() as any;
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema auth;
      create schema private;

      create table auth.users(id uuid primary key, email text not null);
      create function auth.uid()
      returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

      create function private.is_active_account()
      returns boolean language sql stable
      as $$ select true $$;
      create function private.is_active_account_for_write()
      returns boolean language sql stable
      as $$ select true $$;
      create function private.is_platform_owner_aal2()
      returns boolean language sql stable
      as $owner$ select auth.uid() = '10000000-0000-4000-8000-000000000003'::uuid $owner$;

      create table public.site_projects(
        id uuid primary key,
        owner_user_id uuid not null references auth.users(id),
        name text not null,
        slug text not null unique
      );

      insert into auth.users(id,email) values
        ('10000000-0000-4000-8000-000000000001','customer-a@example.test'),
        ('10000000-0000-4000-8000-000000000002','customer-b@example.test'),
        ('10000000-0000-4000-8000-000000000003','owner@example.test');
      insert into public.site_projects(id,owner_user_id,name,slug) values
        ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Customer A Site','customer-a-site'),
        ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','Customer B Site','customer-b-site');
    `);

    const proposal = await Deno.readTextFile(
      new URL("../../supabase/validation/site_studio_customer_support_proposal.sql", import.meta.url),
    );
    await db.exec(proposal);

    const directAccess = await db.query(`
      select
        (select relrowsecurity from pg_class where oid='private.site_customer_support_tickets'::regclass) as rls_enabled,
        (select enabled from private.site_customer_support_settings where singleton) as support_enabled,
        has_table_privilege('anon','private.site_customer_support_settings','SELECT') as settings_anon_read,
        has_table_privilege('authenticated','private.site_customer_support_settings','UPDATE') as settings_customer_update,
        has_table_privilege('anon','private.site_customer_support_tickets','SELECT') as anon_read,
        has_table_privilege('authenticated','private.site_customer_support_tickets','SELECT') as customer_read,
        has_table_privilege('authenticated','private.site_customer_support_internal_notes','SELECT') as customer_notes,
        has_function_privilege('anon','public.create_my_support_ticket(uuid,text,text,text)','EXECUTE') as anon_submit
    `);
    assert.equal(directAccess.rows[0].rls_enabled, true);
    assert.equal(directAccess.rows[0].support_enabled, false, "database-side support switch defaults off");
    assert.equal(directAccess.rows[0].settings_anon_read, false);
    assert.equal(directAccess.rows[0].settings_customer_update, false);
    assert.equal(directAccess.rows[0].anon_read, false);
    assert.equal(directAccess.rows[0].customer_read, false);
    assert.equal(directAccess.rows[0].customer_notes, false);
    assert.equal(directAccess.rows[0].anon_submit, false);

    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [customerA]);
    await db.query("select set_config('request.jwt.claim.aal','aal1',false)");
    await expectSqlError(
      db.query(
        "select public.create_my_support_ticket($1::uuid,$2::text,$3::text,$4::text)",
        [projectA, "technical_issue", "Disabled support", "The database feature switch is off."],
      ),
      /support_feature_disabled/,
      "database-side feature switch blocks direct RPC calls while disabled",
    );
    await db.exec("reset role; update private.site_customer_support_settings set enabled = true; set role authenticated");

    const created = await db.query(
      "select public.create_my_support_ticket($1::uuid,$2::text,$3::text,$4::text) as id",
      [projectA, "technical_issue", "My site needs help", "The contact form is not submitting."],
    );
    const ticketA = created.rows[0].id as string;
    assert.ok(ticketA);

    await expectSqlError(
      db.query(
        "select public.create_my_support_ticket($1::uuid,$2::text,$3::text,$4::text)",
        [projectB, "other", "Cross-owner test", "This must not be accepted."],
      ),
      /site_operation_not_authorized/,
      "customer cannot attach another customer's project",
    );

    for (let index = 0; index < 4; index++) {
      await db.query(
        "select public.create_my_support_ticket(null,$1::text,$2::text,$3::text)",
        ["general_feedback", "Feedback " + index, "This is a synthetic feedback ticket."],
      );
    }
    await expectSqlError(
      db.query(
        "select public.create_my_support_ticket(null,$1::text,$2::text,$3::text)",
        ["other", "Rate limit", "Sixth ticket in the same hour."],
      ),
      /support_ticket_rate_limited/,
      "customer hourly ticket rate limit",
    );

    const ownTickets = await db.query("select * from public.list_my_support_tickets(20)");
    assert.equal(ownTickets.rows.length, 5, "customer sees only their own five accepted tickets");
    assert.ok(ownTickets.rows.every((row: any) => row.subject.startsWith("My site") || row.subject.startsWith("Feedback")));

    await expectSqlError(
      db.query("select * from public.list_site_customer_support_tickets(null,50,null)"),
      /Owner access required/,
      "ordinary customer cannot list the admin inbox",
    );

    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [customerB]);
    const createdB = await db.query(
      "select public.create_my_support_ticket($1::uuid,$2::text,$3::text,$4::text) as id",
      [projectB, "billing_question", "Billing question", "Please explain my plan."],
    );
    const ticketB = createdB.rows[0].id as string;
    const reviewMessage = "Rating: 4/5 stars\n\nThe editor is easy to use and support is helpful.";
    const createdReview = await db.query(
      "select public.create_my_support_ticket(null,$1::text,$2::text,$3::text) as id",
      ["general_feedback", "Bring My Web review — 4/5 stars", reviewMessage],
    );
    const reviewTicket = createdReview.rows[0].id as string;
    assert.ok(reviewTicket);

    const ticketsB = await db.query("select * from public.list_my_support_tickets(20)");
    assert.equal(ticketsB.rows.length, 2);
    assert.ok(ticketsB.rows.some((row: any) => row.ticket_id === ticketB));
    assert.ok(ticketsB.rows.some((row: any) => row.ticket_id === reviewTicket && row.subject.includes("4/5 stars")));
    assert.ok(!ticketsB.rows.some((row: any) => row.ticket_id === ticketA));

    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [platformOwner]);
    await db.query("select set_config('request.jwt.claim.aal','aal1',false)");
    const inbox = await db.query("select * from public.list_site_customer_support_tickets('new',50,null)");
    assert.equal(inbox.rows.length, 7);
    assert.ok(inbox.rows.some((row: any) => row.ticket_id === ticketA && row.customer_email === "customer-a@example.test"));
    assert.ok(inbox.rows.some((row: any) => row.ticket_id === ticketB && row.customer_email === "customer-b@example.test"));

    const detail = await db.query("select * from public.get_site_customer_support_ticket($1::uuid)", [ticketA]);
    assert.equal(detail.rows[0].message, "The contact form is not submitting.");
    const reviewDetail = await db.query("select * from public.get_site_customer_support_ticket($1::uuid)", [reviewTicket]);
    assert.equal(reviewDetail.rows[0].subject, "Bring My Web review — 4/5 stars");
    assert.equal(reviewDetail.rows[0].message, reviewMessage);
    const noteId = await db.query(
      "select public.add_site_customer_support_internal_note($1::uuid,$2::text) as id",
      [ticketA, "Internal-only note for the support team."],
    );
    assert.ok(noteId.rows[0].id);
    const notes = await db.query("select * from public.list_site_customer_support_internal_notes($1::uuid)", [ticketA]);
    assert.equal(notes.rows.length, 1);
    assert.equal(notes.rows[0].note, "Internal-only note for the support team.");

    const updated = await db.query(
      "select * from public.update_site_customer_support_ticket_status($1::uuid,$2::text)",
      [ticketA, "resolved"],
    );
    assert.equal(updated.rows[0].status, "resolved");
    await expectSqlError(
      db.query(
        "select * from public.update_site_customer_support_ticket_status($1::uuid,$2::text)",
        [ticketA, "new"],
      ),
      /support_ticket_invalid_transition/,
      "resolved ticket cannot jump directly back to new",
    );
    const reopened = await db.query(
      "select * from public.update_site_customer_support_ticket_status($1::uuid,$2::text)",
      [ticketA, "in_progress"],
    );
    assert.equal(reopened.rows[0].status, "in_progress");

    const internalBoundary = await db.query(`
      select
        has_function_privilege('anon','public.list_site_customer_support_internal_notes(uuid)','EXECUTE') as anon_notes,
        has_function_privilege('authenticated','private.list_site_customer_support_internal_notes(uuid)','EXECUTE') as customer_private_notes,
        has_function_privilege('authenticated','public.list_site_customer_support_internal_notes(uuid)','EXECUTE') as customer_public_notes
    `);
    assert.equal(internalBoundary.rows[0].anon_notes, false);
    assert.equal(internalBoundary.rows[0].customer_private_notes, true, "private entry still enforces the trusted owner check internally");
    assert.equal(internalBoundary.rows[0].customer_public_notes, true, "public wrapper is callable but protected by the trusted owner check");

    await db.exec("reset role");
  } finally {
    await db.close();
  }
});
