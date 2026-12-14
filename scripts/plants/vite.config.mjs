const T = '/tmp/claude-0/ext/ProcThreeTree/node_modules/three';
export default {
  root: '/tmp/claude-0/treegen-work',
  resolve: { alias: [{ find: /^three$/, replacement: T + '/build/three.module.js' }, { find: /^three\/addons\/(.*)$/, replacement: T + '/examples/jsm/$1' }] },
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { fs: { allow: ['/tmp/claude-0'] } },
}
