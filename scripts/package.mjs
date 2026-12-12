// Builds the Chrome Web Store upload: release/daylight-<version>.zip
//
//   npm run package            package the current version
//   npm run package -- patch   bump 0.2.0 → 0.2.1 first (also: minor, major)
//
// The version lives in two files (package.json and public/manifest.json); this
// script keeps them identical. The Web Store requires a higher version for every upload.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'))
const write = (file, data) => fs.writeFileSync(path.join(root, file), `${JSON.stringify(data, null, 2)}\n`)

const pkg = read('package.json')
const manifest = read('public/manifest.json')
const bump = process.argv[2]

if (bump) {
  const parts = pkg.version.split('.').map(Number)
  if (!['patch', 'minor', 'major'].includes(bump) || parts.length !== 3 || parts.some(Number.isNaN)) {
    console.error('Usage: npm run package [-- patch|minor|major]')
    process.exit(1)
  }
  const [major, minor, patch] = parts
  const next =
    bump === 'major' ? `${major + 1}.0.0` : bump === 'minor' ? `${major}.${minor + 1}.0` : `${major}.${minor}.${patch + 1}`
  pkg.version = next
  manifest.version = next
  write('package.json', pkg)
  write('public/manifest.json', manifest)
  console.log(`Version bumped to ${next}`)
}

if (pkg.version !== manifest.version) {
  console.error(`Version mismatch: package.json ${pkg.version}, manifest.json ${manifest.version}. Make them equal.`)
  process.exit(1)
}

execFileSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' })

// Nothing but the built extension goes in the zip: check for files that must never ship.
const dist = path.join(root, 'dist')
const files = fs.readdirSync(dist, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile())
const forbidden = files.filter((entry) => /\.map$|^\.env|\.DS_Store$/.test(entry.name))
if (forbidden.length > 0) {
  console.error(`Refusing to package: ${forbidden.map((entry) => entry.name).join(', ')}`)
  process.exit(1)
}
if (read('dist/manifest.json').version !== pkg.version) {
  console.error('dist/manifest.json has the wrong version; the build did not copy it.')
  process.exit(1)
}

const outDir = path.join(root, 'release')
const zip = path.join(outDir, `daylight-${pkg.version}.zip`)
fs.mkdirSync(outDir, { recursive: true })
fs.rmSync(zip, { force: true })
execFileSync('zip', ['-r', '-X', '-q', zip, '.'], { cwd: dist })
console.log(`\nCreated ${path.relative(root, zip)} (${Math.round(fs.statSync(zip).size / 1024)} KB, ${files.length} files)`)
console.log('Upload it at https://chrome.google.com/webstore/devconsole (see store/LISTING.md).')
