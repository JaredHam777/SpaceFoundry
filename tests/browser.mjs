import { createServer } from "vite";
import { spawn } from "node:child_process";
import { once } from "node:events";

const server = await createServer({
  cacheDir:"node_modules/.vite-tests",
  server: {host:"127.0.0.1", port:5193, hmr:false, watch:null},
});
try {
  await server.listen();
  const env = {...process.env, TEST_URL:server.resolvedUrls.local[0]};
  for (const test of ["controls","edit","production","pipes","mouse-look","junctions","collision","collar","decks","placement-preview","campaign","lunar","walk","expedition","frontier"]) {
    const child = spawn(process.execPath, ["tests/"+test+".cjs"], {env,stdio:"inherit"});
    const [code] = await once(child,"exit");
    if (code !== 0) process.exitCode = 1;
  }
} finally {
  await server.close();
}
