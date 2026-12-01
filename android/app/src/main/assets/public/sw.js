/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-43e44e5a'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-screenshot-wide.png",
    "revision": "3edeafdc74fef6ed494fa40f515aacea"
  }, {
    "url": "pwa-screenshot-mobile.png",
    "revision": "d33319e8c841494b9925502916610010"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "213a734d3788b4367206b538bed7c4c1"
  }, {
    "url": "pwa-512x512.png",
    "revision": "82fd76435f3eacaddde90990eff108ca"
  }, {
    "url": "pwa-192x192.png",
    "revision": "6340ac2afdac91b61aa8e5d1840f666b"
  }, {
    "url": "index.html",
    "revision": "73fe57563a219faad7d801b40c0560f5"
  }, {
    "url": "index.css",
    "revision": "145bf1f3ab38df12d8ee4d287a5da558"
  }, {
    "url": "icon.svg",
    "revision": "0f48cb9668d5e2fc0acadf645c7fcd1a"
  }, {
    "url": "favicon.ico",
    "revision": "879594502e278414d652e0f184b1816d"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "d5b4297660e8877d3403e16769745a63"
  }, {
    "url": "assets/workbox-window.prod.es5-BBnX5xw4.js",
    "revision": null
  }, {
    "url": "assets/index-DFTfzfZM.js",
    "revision": null
  }, {
    "url": "assets/index-CIGW-MKW.css",
    "revision": null
  }, {
    "url": "assets/RepairReuseHub-QJj-FKRq.js",
    "revision": null
  }, {
    "url": "assets/KalaBazaarHub-CXxJI91c.js",
    "revision": null
  }, {
    "url": "assets/GovtSchemeNavigator-Bm-MEhTw.js",
    "revision": null
  }, {
    "url": "assets/AdminSkillVerificationDashboard-DwF0yzEo.js",
    "revision": null
  }, {
    "url": "assets/aistudio/image_fdaa77ef.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_f604af49.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_f574c244.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_f51fbf6e.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_f1d5b183.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ec22b44e.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_e1d07ce1.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_e10a0efb.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_dcdf1efd.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_d9ceb908.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_d08d70b1.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_c90b7bbf.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_bc7aa967.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_b918bddf.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_b6d7147d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_b6497f85.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_af4b56bf.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ade8f6c4.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_ac985965.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_a615dfd7.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_a206066e.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_a0afc80f.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_9f1a36d3.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_9311bd85.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_8fa9226d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_8e7172b1.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_8df9d056.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_8d11af20.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_83e2c87d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_8371c098.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_826ebc12.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_806e571d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_7a85189b.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_6fd73d89.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_6d994de2.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_69673fda.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_64835a11.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_621f010f.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_5ca72147.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_5a22033e.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_5a0d6089.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_57fb0548.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_5445a75d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_5260ada7.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_51134a13.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_4d78fbe7.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_4c8e628e.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_46f23392.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_412093e5.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_3f7404b1.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_3bd1ded7.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_393f40f8.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_380ed0af.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_30245f71.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_2951b62b.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_2949fb18.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_27ec94e8.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_1fb7b27e.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_1cd5acf6.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_190d715c.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_0d93a0ad.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_094d624d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_08d2ad79.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_0784e444.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_03aeb96e.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_0192e8fb.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_00fb84d9.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_2026-11-24_101059_491745fa.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "d5b4297660e8877d3403e16769745a63"
  }, {
    "url": "favicon.ico",
    "revision": "879594502e278414d652e0f184b1816d"
  }, {
    "url": "icon.svg",
    "revision": "0f48cb9668d5e2fc0acadf645c7fcd1a"
  }, {
    "url": "pwa-192x192.png",
    "revision": "6340ac2afdac91b61aa8e5d1840f666b"
  }, {
    "url": "pwa-512x512.png",
    "revision": "82fd76435f3eacaddde90990eff108ca"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "213a734d3788b4367206b538bed7c4c1"
  }, {
    "url": "pwa-screenshot-mobile.png",
    "revision": "d33319e8c841494b9925502916610010"
  }, {
    "url": "pwa-screenshot-wide.png",
    "revision": "3edeafdc74fef6ed494fa40f515aacea"
  }, {
    "url": "manifest.webmanifest",
    "revision": "72d3802f9b68027849f88db64553eb8a"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/api\//, /^\/\.well-known\//]
  }));
  workbox.registerRoute(/\/api\/.*/i, new workbox.NetworkOnly(), 'GET');
  workbox.registerRoute(/^https:\/\/maps\.googleapis\.com\/.*/i, new workbox.NetworkOnly(), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
