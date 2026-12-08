# Base order snapshot compatibility candidate

The proposal adds exact-term referential integrity for snapshot-bearing base orders and makes their pricing identity immutable. It checks the project/draft owner, active package and the active offer for the order's mode. Old snapshots remain valid after a catalogue revision; provider-state updates and anonymization remain possible.

This does not replace old checkout RPCs or loosen any of their existing checks. The legacy null-snapshot path is intentionally retained; it is not safe to activate revised prices until the coordinated upgrade, entitlement, renewal, reconciliation and checkout changes are complete. The small structural fixture does not prove parity with the production schema. A full PostgreSQL replay and concurrent activation/order creation tests are required before installation. No new prices are authorized.

Disposable-only execution order: snapshot-fixture-bootstrap.pg17.sql, catalogue.sql, catalogue-fixture.pg17.sql, base-order-snapshot.sql, snapshot-fixture.pg17.sql.
