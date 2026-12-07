import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createAuthCaptchaSlot} from "../../src/site-studio/auth/auth-captcha-token.js";
const ui=readFileSync(new URL("../../src/site-studio/auth/SiteStudioAuthExperience.jsx",import.meta.url),"utf8");
const hook=readFileSync(new URL("../../src/site-studio/auth/use-auth-turnstile.js",import.meta.url),"utf8");

test("challenge token is single use and bound to its form",()=>{
 const slot=createAuthCaptchaSlot(()=>0);
 assert.equal(slot.store("signin","example"),true);
 assert.equal(slot.take("signup"),null);
 assert.equal(slot.take("signin"),null);
 slot.store("signin","new");assert.equal(slot.take("signin"),"new");assert.equal(slot.take("signin"),null);
});
test("expired, invalid and cleared challenges cannot be submitted",()=>{
 let time=0;const slot=createAuthCaptchaSlot(()=>time);
 slot.store("signup","valid");time=240000;assert.equal(slot.take("signup"),null);
 for(const token of ["",null," a","a".repeat(2049)]){assert.equal(slot.store("signup",token),false);assert.equal(slot.take("signup"),null);}
 slot.store("signup","valid");slot.clear();assert.equal(slot.take("signup"),null);
});
test("optional challenge wiring preserves OAuth, recovery-session and owner MFA paths",()=>{
 assert.match(hook,/VITE_AUTH_TURNSTILE_SITE_KEY/);
 assert.match(hook,/active && Boolean\(key\)/);
 assert.match(hook,/\["signin", "signup", "forgot"\]/);
 assert.match(ui,/active: !ownerMfa && !isReset/);
 assert.match(ui,/resetPasswordForEmail\([\s\S]{0,400}\.\.\.captchaOptions\(\)/);
 assert.match(ui,/signUp\([\s\S]{0,400}\.\.\.captchaOptions\(\)/);
 assert.match(ui,/signInWithPassword\([\s\S]{0,200}options: captchaOptions\(\)/);
 assert.match(ui,/if \(captchaUsed\) captcha.reset\(\)/);
 assert.match(ui,/supabase\.auth\.updateUser\(\{ password \}\)/);
 assert.match(ui,/captcha.enabled && !captcha.ready/);
 assert.doesNotMatch(hook,/localStorage|sessionStorage|console\./);
 assert.match(hook,/if \(!enabled\) return/);
});
