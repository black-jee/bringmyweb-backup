import test from "node:test";
import assert from "node:assert/strict";
import {
  getOAuthCallbackError,
  getSafeSiteStudioReturnTo,
  getSiteStudioAuthMode,
  getSiteStudioReturnToFromSearch,
  getSiteStudioAuthReturnTo,
  isPasswordRecoveryCallback,
  getRecoveryCallbackAccessToken,
} from "../../src/site-studio/auth/auth-routing.js";

const origin = "https://company-001.vercel.app";

test("auth paths resolve to the intended screen", () => {
  assert.equal(getSiteStudioAuthMode("/login"), "signin");
  assert.equal(getSiteStudioAuthMode("/signup"), "signup");
  assert.equal(getSiteStudioAuthMode("/forgot-password"), "forgot");
  assert.equal(getSiteStudioAuthMode("/reset-password"), "reset");
  assert.equal(getSiteStudioAuthMode("/studio"), "signin");
});

test("only same-origin Site Studio destinations are accepted", () => {
  assert.equal(getSafeSiteStudioReturnTo("/studio", origin), "/studio");
  assert.equal(getSafeSiteStudioReturnTo("/studio/sites/example?tab=design", origin), "/studio/sites/example?tab=design");
  assert.equal(getSafeSiteStudioReturnTo("https://attacker.example/", origin), "/studio");
  assert.equal(getSafeSiteStudioReturnTo("//attacker.example/", origin), "/studio");
  assert.equal(getSafeSiteStudioReturnTo("/account", origin), "/studio");
  assert.equal(getSafeSiteStudioReturnTo("/studio-evil", origin), "/studio");
  assert.equal(getSafeSiteStudioReturnTo("/\\attacker.example", origin), "/studio");
});

test("return-to query is parsed and constrained", () => {
  assert.equal(getSiteStudioReturnToFromSearch("?next=%2Fstudio%2Fsites%2Fone", origin), "/studio/sites/one");
  assert.equal(getSiteStudioReturnToFromSearch("?next=https%3A%2F%2Fevil.example", origin), "/studio");
});

test("OAuth callback errors are safely surfaced without control characters", () => {
  assert.equal(getOAuthCallbackError("?error=access_denied&error_description=User%20cancelled"), "User cancelled");
  assert.equal(getOAuthCallbackError("?error=server_error"), "Google sign-in could not be completed. Please try again.");
  assert.equal(getOAuthCallbackError("?code=abc"), "");
});

test("password recovery callback is detected in query or hash", () => {
  assert.equal(isPasswordRecoveryCallback({ search: "?type=recovery", hash: "" }), true);
  assert.equal(isPasswordRecoveryCallback({ search: "", hash: "#access_token=secret&type=recovery" }), true);
  assert.equal(isPasswordRecoveryCallback({ search: "", hash: "#type=signup" }), false);
});

test("return destinations reject URL credential tricks, encoded traversal and non-Studio paths", () => {
  assert.equal(getSafeSiteStudioReturnTo("https://company-001.vercel.app@attacker.example/studio", origin), "/studio");
  assert.equal(getSafeSiteStudioReturnTo("/studio/../account", origin), "/studio");
  assert.equal(getSafeSiteStudioReturnTo("/studio/%2e%2e/account", origin), "/studio");
  assert.equal(getSafeSiteStudioReturnTo("", origin), "/studio");
  assert.equal(getSafeSiteStudioReturnTo(null, origin), "/studio");
});

test("OAuth callback descriptions are bounded and stripped of control characters", () => {
  const description = "Google" + String.fromCharCode(10) + "refused" + String.fromCharCode(9) + "request";
  assert.equal(getOAuthCallbackError("?error=access_denied&error_description=" + encodeURIComponent(description)), "Google refused request");
  const longDescription = "x".repeat(300);
  assert.equal(getOAuthCallbackError("?error=server_error&error_description=" + longDescription).length, 220);
});

test("recovery detection does not confuse ordinary OAuth code callbacks with password recovery", () => {
  assert.equal(isPasswordRecoveryCallback({ search: "?code=oauth-code", hash: "" }), false);
  assert.equal(isPasswordRecoveryCallback({ search: "?type=signup", hash: "" }), false);
  assert.equal(isPasswordRecoveryCallback({ search: "", hash: "#type=recovery" }), true);
});

test("direct protected links retain their destination through in-place authentication", () => {
  assert.equal(getSiteStudioAuthReturnTo({ pathname: "/studio", search: "?page=template-preview&template=tpl_biostudio_v1", origin }), "/studio?page=template-preview&template=tpl_biostudio_v1");
  assert.equal(getSiteStudioAuthReturnTo({ pathname: "/studio/sites/example", search: "?tab=design", hash: "#content", origin }), "/studio/sites/example?tab=design#content");
  assert.equal(getSiteStudioAuthReturnTo({ pathname: "/login", origin }), "/studio");
  assert.equal(getSiteStudioAuthReturnTo({ pathname: "/signup", search: "?next=%2Fstudio%3Fpage%3Dtemplates", origin }), "/studio?page=templates");
});
test("auth return targets cannot retain callback credentials or escape the workspace", () => {
  for (const search of ["?code=oauth-code", "?error=access_denied", "?type=recovery", "?access_token=fixture"]) {
    assert.equal(getSiteStudioAuthReturnTo({ pathname: "/studio", search, origin }), "/studio");
  }
  assert.equal(getSiteStudioAuthReturnTo({ pathname: "/studio", hash: "#access_token=fixture&refresh_token=fixture", origin }), "/studio");
  assert.equal(getSiteStudioAuthReturnTo({ pathname: "/studio", search: "?next=%2F%2Fevil.example", origin }), "/studio");
  assert.equal(getSiteStudioAuthReturnTo({ pathname: "/outside", origin }), "/studio");
});


test("callback errors in the URL fragment are surfaced without treating normal anchors as errors", () => {
  assert.equal(getOAuthCallbackError("", "#error=access_denied&error_description=Expired%20link"), "Expired link");
  assert.equal(getOAuthCallbackError("?error=access_denied&error_description=Query", "#error=access_denied&error_description=Fragment"), "Query");
  assert.equal(getOAuthCallbackError("", "#content"), "");
});


test("recovery callback intent requires complete implicit credentials, and no provider error",()=>{
 const valid="#type=recovery&access_token=fixture&refresh_token=fixture-refresh&expires_in=3600&token_type=bearer";
 assert.equal(getRecoveryCallbackAccessToken({hash:valid}),"fixture");
 for(const location of [{search:"?type=recovery"},{hash:"#type=recovery&access_token=fixture"},{hash:valid,search:"?type=signup"},{hash:valid,search:"?error_code=otp_expired"},{hash:valid+"&error_description=expired"}]) assert.equal(getRecoveryCallbackAccessToken(location),"");
});
