import test from "node:test";
import assert from "node:assert/strict";
import { collectSiteAssetIds } from "../../src/site-studio/site-asset-identifiers.js";

test("collects assetId, logoAssetId, avatarAssetId and imageAssetId references", () => {
  const document = {
    sections: [
      { props: { assetId: "ast_hero", logoAssetId: "ast_logo", avatarAssetId: "ast_avatar", imageAssetId: "ast_image" } },
      { props: { items: [{ id: "one", assetId: "ast_gallery" }] } }
    ]
  };
  assert.deepEqual(collectSiteAssetIds(document), ["ast_hero", "ast_logo", "ast_avatar", "ast_image", "ast_gallery"]);
});

test("collects opaque asset IDs from imported website treeJson values", () => {
  const document = {
    sections: [{
      type: "imported",
      props: {
        treeJson: JSON.stringify({
          children: [
            { props: { assetId: "ast_tree", logoAssetId: "ast_tree_logo" } },
            { props: { image_asset_id: "ast_tree_image" } }
          ]
        })
      }
    }]
  };
  assert.deepEqual(collectSiteAssetIds(document), ["ast_tree", "ast_tree_logo", "ast_tree_image"]);
});

test("deduplicates repeated assets and ignores empty or malformed references", () => {
  const document = {
    first: { assetId: "ast_same" },
    second: [{ assetId: "ast_same" }, { avatarAssetId: "" }],
    treeJson: "{not valid json"
  };
  assert.deepEqual(collectSiteAssetIds(document), ["ast_same"]);
});
