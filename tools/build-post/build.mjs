/* Builds next/post.js: three r160 post-processing passes (MIT, see next/models/LICENSE-three-MIT.txt) bundled as one classic script that reads window.THREE.
   Run in this folder: npm i three@0.160.0 esbuild && node build.mjs   (entry.js imports the passes, shim.js maps 'three' to window.THREE). */
import * as esbuild from 'esbuild';
await esbuild.build({ entryPoints: ['entry.js'], bundle: true, minify: true, format: 'iife', outfile: '../../next/post.js', legalComments: 'none',
  banner: { js: '/* New screen post-processing (EffectComposer, GTAOPass, UnrealBloomPass, SMAAPass, OutputPass) from three.js r160 examples/jsm, MIT licence (next/models/LICENSE-three-MIT.txt). Built by tools/build-post/build.mjs. Needs window.THREE first. */' },
  plugins: [{ name: 'three-shim', setup(b) { b.onResolve({ filter: /^three$/ }, () => ({ path: process.cwd() + '/shim.js' })); } }] });
