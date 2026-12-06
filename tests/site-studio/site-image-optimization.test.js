import test from "node:test";
import assert from "node:assert/strict";
import { imageDimensions, optimizeSiteImage, IMAGE_TARGET_BYTES, IMAGE_SOURCE_LIMIT } from "../../src/site-studio/site-image-optimization.js";

test("resize preserves aspect ratio and does not upscale", () => {
  assert.deepEqual(imageDimensions(4000, 2000), { width: 1280, height: 640 });
  assert.deepEqual(imageDimensions(2000, 4000), { width: 640, height: 1280 });
  assert.deepEqual(imageDimensions(100, 200), { width: 100, height: 200 });
  assert.throws(() => imageDimensions(0, 20), /Invalid image dimensions/);
});
test("small images pass unchanged and invalid inputs are rejected", async () => {
  const photo = new Blob([new Uint8Array(IMAGE_TARGET_BYTES)], { type: "image/png" });
  assert.equal(await optimizeSiteImage(photo), photo);
  await assert.rejects(optimizeSiteImage(new Blob(["abc"], { type: "image/svg+xml" })), /Choose a JPG/);
  await assert.rejects(optimizeSiteImage({type:"image/jpeg",size:IMAGE_SOURCE_LIMIT+1}), /20 MiB/);
  await assert.rejects(optimizeSiteImage(new Blob([], {type:"image/png"})), /20 MiB/);
});
test("unsupported browser safely retains allowed originals, rejects oversized originals", async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "createImageBitmap");
  Object.defineProperty(globalThis,"createImageBitmap",{configurable:true,value:async()=>{throw new Error("unsupported");}});
  try {
    const small = new Blob([new Uint8Array(200*1024)], {type:"image/jpeg"});
    assert.equal(await optimizeSiteImage(small),small);
    const large = new Blob([new Uint8Array(4*1024*1024)], {type:"image/jpeg"});
    await assert.rejects(optimizeSiteImage(large), /too large after optimization/);
  } finally {
    if(original) Object.defineProperty(globalThis,"createImageBitmap",original);
    else delete globalThis.createImageBitmap;
  }
});
test("compression preserves alpha canvas and closes decoded bitmap", async () => {
  const keys = ["createImageBitmap","document"];
  const saved = keys.map(key => Object.getOwnPropertyDescriptor(globalThis,key));
  let closed = false, drawn = false;
  const compressed = new Blob([new Uint8Array(100*1024)], {type:"image/webp"});
  const canvas = {
    getContext(kind, options) { assert.equal(kind,"2d"); assert.equal(options.alpha,true); return {clearRect(){},drawImage(){drawn=true;}}; },
    toBlob(callback,type) { assert.equal(type,"image/webp"); callback(compressed); }
  };
  Object.defineProperty(globalThis,"createImageBitmap",{configurable:true,value:async()=>({width:4000,height:2000,close(){closed=true;}})});
  Object.defineProperty(globalThis,"document",{configurable:true,value:{createElement(){return canvas;}}});
  try {
    const source = new Blob([new Uint8Array(2*1024*1024)], {type:"image/png"});
    assert.equal(await optimizeSiteImage(source),compressed);
    assert.equal(canvas.width,1280);
    assert.equal(canvas.height,640);
    assert.ok(drawn && closed);
  } finally {
    keys.forEach((key,i)=>{if(saved[i]) Object.defineProperty(globalThis,key,saved[i]);else delete globalThis[key];});
  }
});
