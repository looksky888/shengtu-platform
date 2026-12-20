import assert from "node:assert/strict";
import test from "node:test";

import {
  resolveCopyableManagedMediaUrl,
  rewriteSameOriginManagedMediaSrc,
} from "../src/lib/media-url-normalize.ts";

test("rewriteSameOriginManagedMediaSrc rebinds stale shengtu.xyz image and thumbnail URLs to active IP origin", () => {
  const origins = {
    apiBase: "",
    windowOrigin: "http://38.58.59.217:13004",
    apiOrigin: "http://38.58.59.217:13004",
  };

  assert.equal(
    rewriteSameOriginManagedMediaSrc(
      "https://www.shengtu.xyz/image-thumbnails/2026/12/13/740909cf.png.jpg?exp=1800000000&sig=abcd",
      origins,
    ),
    "/image-thumbnails/2026/12/13/740909cf.png.jpg?exp=1800000000&sig=abcd&proxy=1",
  );
  assert.equal(
    rewriteSameOriginManagedMediaSrc(
      "https://www.shengtu.xyz/images/2026/12/13/740909cf.png?exp=1800000000&sig=abcd",
      origins,
    ),
    "/images/2026/12/13/740909cf.png?exp=1800000000&sig=abcd&proxy=1",
  );
  assert.equal(
    rewriteSameOriginManagedMediaSrc(
      "http://38.58.59.217:13004/image-thumbnails/2026/12/13/740909cf.png.jpg?exp=1800000000&sig=abcd",
      origins,
    ),
    "http://38.58.59.217:13004/image-thumbnails/2026/12/13/740909cf.png.jpg?exp=1800000000&sig=abcd&proxy=1",
  );

  // Genuine third-party URLs remain untouched
  assert.equal(
    rewriteSameOriginManagedMediaSrc(
      "https://media.example.com/images/photo.png?signature=temporary",
      origins,
    ),
    "https://media.example.com/images/photo.png?signature=temporary",
  );
  assert.equal(
    rewriteSameOriginManagedMediaSrc(
      "https://e0b5939fa.r2.cloudflarestorage.com/tupianku/thumb.jpg?X-Amz-Signature=1",
      origins,
    ),
    "https://e0b5939fa.r2.cloudflarestorage.com/tupianku/thumb.jpg?X-Amz-Signature=1",
  );

  assert.equal(
    resolveCopyableManagedMediaUrl(
      "https://www.shengtu.xyz/images/2026/12/13/740909cf.png?exp=1800000000&sig=abcd",
      "http://38.58.59.217:13004",
    ),
    "http://38.58.59.217:13004/images/2026/12/13/740909cf.png?exp=1800000000&sig=abcd",
  );
});
