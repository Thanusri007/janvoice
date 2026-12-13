const path = require("node:path");
const {buildSync} = require(require.resolve("esbuild",{paths:[path.resolve(__dirname,"../frontend")]}));
buildSync({entryPoints:[path.join(__dirname,"mobile.ts")],outfile:"assets/mobile.js",bundle:true,minify:true,platform:"browser",target:"chrome80",charset:"utf8"});
