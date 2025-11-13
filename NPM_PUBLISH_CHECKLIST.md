# NPM Publishing Quick Checklist

Use this checklist before publishing to npm.

## ☑️ Pre-Publishing Checklist

### 1. Package Configuration
- [ ] Update `package.json`:
  - [ ] Set unique name (e.g., `@yourusername/house`)
  - [ ] Set correct version
  - [ ] Add author info
  - [ ] Add repository URL
  - [ ] Add keywords
- [ ] Create/verify `.npmignore`
- [ ] Ensure `LICENSE` file exists

### 2. Code Quality
- [ ] All features tested and working
- [ ] No console.log debugging statements
- [ ] TypeScript compiles without errors: `npm run build`
- [ ] README.md is complete and accurate
- [ ] Update CHANGELOG.md (if exists)

### 3. Testing
- [ ] Build succeeds: `npm run build`
- [ ] Test locally with `npm link`
- [ ] Verify CLI works: `house --help`
- [ ] Check package contents: `npm pack --dry-run`

### 4. Version Control
- [ ] All changes committed to git
- [ ] On main/master branch
- [ ] Pull latest changes: `git pull`

## 🚀 Publishing Steps

### First-Time Publication

```bash
# 1. Login to npm (if not already logged in)
npm login

# 2. Verify you're logged in
npm whoami

# 3. Build the project
npm run build

# 4. Test the package
npm pack --dry-run

# 5. Publish (scoped package)
npm publish --access public

# 6. Push to GitHub
git push
```

### Updating Existing Package

```bash
# 1. Update version (choose one)
npm version patch   # 1.0.0 → 1.0.1 (bug fixes)
npm version minor   # 1.0.0 → 1.1.0 (new features)
npm version major   # 1.0.0 → 2.0.0 (breaking changes)

# 2. Build
npm run build

# 3. Publish
npm publish --access public

# 4. Push with tags
git push && git push --tags
```

## ✅ Post-Publishing

- [ ] Verify on npmjs.com: https://www.npmjs.com/package/@yourusername/house
- [ ] Test installation: `npm install -g @yourusername/house`
- [ ] Create GitHub release
- [ ] Update documentation
- [ ] Announce update

## 🔧 Common Commands

```bash
# Check what will be published
npm pack --dry-run

# View package info
npm view @yourusername/house

# Check download stats
npm view @yourusername/house time

# Deprecate a version
npm deprecate @yourusername/house@1.0.0 "Use 1.0.1 instead"

# Unpublish (within 72 hours only!)
npm unpublish @yourusername/house@1.0.0
```

## ⚠️ Before Publishing

**IMPORTANT:**
1. ✅ Name is available or scoped to your account
2. ✅ Version number is correct and incremented
3. ✅ All sensitive data removed (API keys, tokens, etc.)
4. ✅ Tests pass
5. ✅ README is accurate
6. ✅ License is appropriate (MIT by default)

## 📝 Version Guidelines

| Change Type | Version Update | Example |
|-------------|----------------|---------|
| Bug fix | Patch | 1.0.0 → 1.0.1 |
| New feature (backward compatible) | Minor | 1.0.0 → 1.1.0 |
| Breaking change | Major | 1.0.0 → 2.0.0 |
| Pre-release | Prerelease | 1.0.0 → 1.1.0-beta.0 |

## 🆘 Troubleshooting

**"Package name already exists"**
→ Use scoped package: `@yourusername/house`

**"You must be logged in"**
→ Run `npm login`

**"Payment required"**
→ Add `--access public` for scoped packages

**"Version already published"**
→ Run `npm version patch` to increment

**Build files missing in package**
→ Check `.npmignore` and `files` in package.json
