const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '../..')
const { outputFiles } = require('esbuild').buildSync({
  absWorkingDir: root,
  entryPoints: ['viewroom.js'],
  bundle: true,
  minify: true,
  write: false,
  legalComments: 'eof',
  banner: { js: '/* RoboRide showroom. Three.js license in three-LICENSE.txt. Built with tools/showroom/build.cjs. */' },
})
// Remove trailing spaces in the embedded GLSL source.
fs.writeFileSync(path.join(root, 'vendor/viewroom.js'), outputFiles[0].text.replace(/[ \t]+$/gm, ''))
