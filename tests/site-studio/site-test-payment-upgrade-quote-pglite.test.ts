import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

Deno.test("database proration proposal executes exact paise arithmetic", async () => {
  const db = new PGlite();
  try {
    const sql = await Deno.readTextFile(
      new URL("../../supabase/validation/site_test_payment_upgrade_quote_proposal.sql", import.meta.url),
    );
    const start = sql.indexOf("create or replace function private.calculate_site_upgrade_proration");
    const end = sql.indexOf("$function$;", sql.indexOf("as $function$", start)) + "$function$;".length;
    assert.ok(start >= 0 && end > start);
    await db.exec("create schema private;");
    await db.exec(sql.slice(start, end));

    const quote = async (paid: number, duration: number, remaining: number, target: number) =>
      (await db.query(
        "select * from private.calculate_site_upgrade_proration($1,$2,$3,$4)",
        [paid, duration, remaining, target],
      )).rows[0] as { unused_credit_minor: bigint; amount_due_minor: bigint; remaining_seconds: bigint };

    const example = await quote(70000, 90 * 86400, 40 * 86400, 120000);
    assert.equal(Number(example.unused_credit_minor), 31111);
    assert.equal(Number(example.amount_due_minor), 88889);

    const expired = await quote(30000, 30 * 86400, 0, 70000);
    assert.equal(Number(expired.unused_credit_minor), 0);
    assert.equal(Number(expired.amount_due_minor), 70000);

    const overlong = await quote(30000, 30, 90, 70000);
    assert.equal(Number(overlong.remaining_seconds), 30);
    assert.equal(Number(overlong.unused_credit_minor), 30000);
    assert.equal(Number(overlong.amount_due_minor), 40000);

    const capped = await quote(120000, 10, 10, 70000);
    assert.equal(Number(capped.unused_credit_minor), 70000);
    assert.equal(Number(capped.amount_due_minor), 0);

    await assert.rejects(
      () => quote(-1, 90, 40, 120000),
      /invalid_site_upgrade_proration_input/,
    );
    await assert.rejects(
      () => quote(70000, 0, 40, 120000),
      /invalid_site_upgrade_proration_input/,
    );
  } finally {
    await db.close();
  }
});
