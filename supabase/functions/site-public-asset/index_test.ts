import { assertEquals } from "jsr:@std/assert@1.0.14";
import { collectReferencedAssetIds } from "../_shared/site-public-assets.ts";
import { budgetReservationStatus, MAX_SITE_PUBLIC_ASSET_BYTES, MAX_SITE_PUBLIC_ASSET_RESERVATION_BYTES } from "../_shared/site-public-asset-budget.ts";

Deno.test("collects only valid asset IDs referenced by the current document", () => {
  const ids = collectReferencedAssetIds({
    sections: [
      { props: { assetId: "ast_0123456789abcdef0123456789abcdef" } },
      { props: { background_asset_id: "ast_abcdef0123456789abcdef0123456789" } },
      { props: { assetId: "not-an-asset" } },
    ],
  });
  assertEquals([...ids].sort(), [
    "ast_0123456789abcdef0123456789abcdef",
    "ast_abcdef0123456789abcdef0123456789",
  ]);
});

Deno.test("reads imported treeJson asset references and ignores malformed JSON", () => {
  const ids = collectReferencedAssetIds({
    sections: [
      { props: { treeJson: JSON.stringify({ image: { assetId: "ast_0123456789abcdef0123456789abcdef" } }) } },
      { props: { treeJson: "{broken" } },
    ],
  });
  assertEquals([...ids], ["ast_0123456789abcdef0123456789abcdef"]);
});

Deno.test("does not interpret ordinary URLs, non-asset strings or unrelated keys as storage access", () => {
  const ids = collectReferencedAssetIds({
    imageUrl: "https://example.com/photo.jpg",
    asset: "ast_0123456789abcdef0123456789abcdef",
    assetId: "ast_short",
    nested: [{ href: "ast_0123456789abcdef0123456789abcdef" }],
  });
  assertEquals([...ids], []);
});

Deno.test("asset budget reservations distinguish success, exhaustion, and RPC failure", () => {
  assertEquals(budgetReservationStatus(true, null), "reserved");
  assertEquals(budgetReservationStatus(false, null), "limited");
  assertEquals(budgetReservationStatus(null, new Error("rpc unavailable")), "unavailable");
  assertEquals(budgetReservationStatus(null, null), "unavailable");
});

Deno.test("asset byte reservation matches the private Storage bucket maximum", () => {
  assertEquals(MAX_SITE_PUBLIC_ASSET_BYTES, 3 * 1024 * 1024);
  assertEquals(MAX_SITE_PUBLIC_ASSET_RESERVATION_BYTES, 5 * 1024 * 1024);
  assertEquals(MAX_SITE_PUBLIC_ASSET_RESERVATION_BYTES > MAX_SITE_PUBLIC_ASSET_BYTES, true);
});
