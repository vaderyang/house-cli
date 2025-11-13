# Quick Start: Publish to npm

**5-minute guide to get your package on npm**

## Step 1: Customize Package Name

Edit `package.json`:

```json
{
  "name": "@yourusername/house",  // ← Change this
  "author": "Your Name <email@example.com>"  // ← And this
}
```

**Choose a name:**
- **Scoped (recommended):** `@yourusername/house`
- **Unscoped:** `house-cli` or `outline-house`

## Step 2: Create npm Account

1. Go to https://www.npmjs.com/signup
2. Create account
3. Verify email

## Step 3: Login

```bash
npm login
# Enter username, password, email
```

## Step 4: Publish

```bash
# Build the project
npm run build

# Publish (first time)
npm publish --access public
```

**Done!** Your package is now on npm 🎉

## Users Can Now Install

```bash
npm install -g @yourusername/house
house --help
```

---

## Updating Later

```bash
# 1. Update version
npm version patch  # 1.0.0 → 1.0.1

# 2. Build and publish
npm run build
npm publish --access public

# 3. Push to git
git push && git push --tags
```

---

## Common Issues

**"Package name taken"**
```bash
# Use scoped name
"name": "@yourusername/house"
```

**"You must be logged in"**
```bash
npm login
npm whoami  # Check if logged in
```

**"Payment required"**
```bash
# Use --access public for free scoped packages
npm publish --access public
```

---

## Full Documentation

See `PUBLISHING.md` for complete guide.
