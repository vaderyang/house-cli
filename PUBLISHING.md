# Publishing House to npm

This guide explains how to publish the House utility to npm so users can install it globally.

## Prerequisites

1. **npm Account**
   - Create an account at https://www.npmjs.com/signup
   - Verify your email address

2. **npm CLI Login**
   ```bash
   npm login
   # Enter your username, password, and email
   ```

3. **Two-Factor Authentication (Recommended)**
   - Enable 2FA in your npm account settings
   - Required for publishing packages

## Before Publishing

### 1. Update package.json

**Important fields to customize:**

```json
{
  "name": "@yourusername/house",  // Replace with your npm username or org
  "version": "1.0.0",              // Semantic versioning
  "author": "Your Name <email@example.com>",
  "repository": {
    "type": "git",
    "url": "https://github.com/yourusername/house.git"
  }
}
```

**Package naming options:**

1. **Scoped package (recommended):**
   ```json
   "name": "@yourusername/house"
   ```
   - Prevents name conflicts
   - Can publish for free (with `--access public`)
   - Install: `npm install -g @yourusername/house`

2. **Unscoped package:**
   ```json
   "name": "house-cli"
   ```
   - Simpler name but "house" might be taken
   - Check availability: `npm view house-cli`
   - Install: `npm install -g house-cli`

### 2. Build the Project

```bash
npm run build
```

This compiles TypeScript to JavaScript in the `dist/` folder.

### 3. Test Locally

Test the package before publishing:

```bash
# Link the package globally
npm link

# Test the CLI
house --help
house collections

# Unlink when done testing
npm unlink -g house
```

### 4. Verify Package Contents

Check what will be published:

```bash
npm pack --dry-run
```

This shows:
- Files that will be included
- Total package size
- Bundled dependencies

Expected files:
```
dist/
  index.js
  types.js
  logger.js
  outline-client.js
  markdown-processor.js
  importer.js
  rate-limiter.js
README.md
package.json
```

## Publishing Steps

### First-Time Publication

1. **Choose Package Access**

   For scoped packages (`@username/house`):
   ```bash
   npm publish --access public
   ```

   For unscoped packages:
   ```bash
   npm publish
   ```

2. **Verify Publication**
   - Check https://www.npmjs.com/package/@yourusername/house
   - Should appear within minutes

### Updating the Package

1. **Update Version Number**

   Use semantic versioning:
   ```bash
   # Patch release (1.0.0 → 1.0.1) - bug fixes
   npm version patch

   # Minor release (1.0.0 → 1.1.0) - new features
   npm version minor

   # Major release (1.0.0 → 2.0.0) - breaking changes
   npm version major
   ```

2. **Publish Update**
   ```bash
   npm publish --access public
   ```

3. **Tag Release (Optional)**
   ```bash
   git push --tags
   ```

## Installation for Users

Once published, users can install:

```bash
# Global installation
npm install -g @yourusername/house

# Or with npx (no installation)
npx @yourusername/house import --collection-id abc123
```

## Recommended Workflow

### Complete Publishing Checklist

```bash
# 1. Ensure you're on main branch with latest changes
git checkout main
git pull

# 2. Update version (creates git tag automatically)
npm version patch  # or minor/major

# 3. Build the project
npm run build

# 4. Test locally
npm link
house --help
npm unlink -g house

# 5. Publish to npm
npm publish --access public

# 6. Push changes and tags to GitHub
git push
git push --tags

# 7. Create GitHub release (optional)
# Go to GitHub → Releases → Create new release
```

## Troubleshooting

### "Package name already exists"

If `house` is taken, use:
- Scoped: `@yourusername/house`
- Suffix: `house-cli`, `outline-house`, `house-import`

### "You must sign in to publish"

```bash
npm login
# Or check current user
npm whoami
```

### "Payment required"

Scoped packages are free with `--access public`:
```bash
npm publish --access public
```

### "Version already published"

You can't re-publish the same version. Update it:
```bash
npm version patch
npm publish --access public
```

### "Missing README"

Ensure README.md exists in the root directory.

### "bin file is not executable"

Make sure `dist/index.js` has shebang:
```javascript
#!/usr/bin/env node
```

## Package Maintenance

### Unpublish (Use Carefully)

**Warning:** Only unpublish within 72 hours of publishing!

```bash
# Unpublish specific version
npm unpublish @yourusername/house@1.0.0

# Unpublish entire package (not recommended)
npm unpublish @yourusername/house --force
```

### Deprecate Version

Mark a version as deprecated instead of unpublishing:

```bash
npm deprecate @yourusername/house@1.0.0 "Critical bug, use 1.0.1 instead"
```

### Transfer Ownership

Add collaborators:
```bash
npm owner add <username> @yourusername/house
```

## CI/CD Publishing (Advanced)

### GitHub Actions Example

Create `.github/workflows/publish.yml`:

```yaml
name: Publish to npm

on:
  release:
    types: [created]

jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
          registry-url: 'https://registry.npmjs.org'
      - run: npm ci
      - run: npm run build
      - run: npm publish --access public
        env:
          NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}
```

**Setup:**
1. Create npm access token: https://www.npmjs.com/settings/tokens
2. Add to GitHub secrets: `Settings → Secrets → NPM_TOKEN`

## Alternative: GitHub Packages

Publish to GitHub Packages instead of npm:

1. Update package.json:
   ```json
   "name": "@yourusername/house",
   "repository": "https://github.com/yourusername/house",
   "publishConfig": {
     "registry": "https://npm.pkg.github.com"
   }
   ```

2. Login to GitHub Packages:
   ```bash
   npm login --registry=https://npm.pkg.github.com
   ```

3. Publish:
   ```bash
   npm publish
   ```

## Post-Publication

### 1. Update README

Add installation badge:
```markdown
[![npm version](https://badge.fury.io/js/%40yourusername%2Fhouse.svg)](https://www.npmjs.com/package/@yourusername/house)
```

### 2. Announce

- Create GitHub release with changelog
- Share on social media
- Update project documentation

### 3. Monitor

- Check download stats: https://npm-stat.com/
- Watch for issues on GitHub
- Monitor security vulnerabilities: `npm audit`

## Version Strategy

Use semantic versioning (semver):

- **1.0.0** → First stable release
- **1.0.1** → Bug fixes
- **1.1.0** → New features (backward compatible)
- **1.1.1** → Bug fixes
- **2.0.0** → Breaking changes

### Pre-release Versions

Test versions before stable release:

```bash
# Alpha: npm version 1.1.0-alpha.0
npm version prerelease --preid=alpha

# Beta: npm version 1.1.0-beta.0
npm version prerelease --preid=beta

# Publish pre-release
npm publish --tag beta --access public

# Users install with tag
npm install -g @yourusername/house@beta
```

## Quick Reference

```bash
# Setup
npm login
npm whoami

# Publish new package
npm version 1.0.0
npm run build
npm publish --access public

# Update package
npm version patch  # 1.0.0 → 1.0.1
npm publish --access public

# Test before publishing
npm pack --dry-run
npm link

# Check package
npm view @yourusername/house
npm info @yourusername/house

# Stats
npm view @yourusername/house time
npm view @yourusername/house versions
```

## Resources

- npm Documentation: https://docs.npmjs.com/
- Semantic Versioning: https://semver.org/
- npm CLI Reference: https://docs.npmjs.com/cli/
- Package.json Spec: https://docs.npmjs.com/cli/configuring-npm/package-json
