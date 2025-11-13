# House Quick Start Guide

Get started with House in 5 minutes.

## 1. Installation

```bash
cd tools/house
npm install
npm run build
```

## 2. Configuration

Create a `.env` file in the `tools/house` directory:

```bash
cp .env.example .env
```

Edit `.env` and add your credentials:

```env
HOUSE_API_KEY=your-outline-api-key
HOUSE_BASE_URL=https://your-outline-instance.com
```

### Getting Your API Key

1. Log into your House instance
2. Click your avatar → **Settings**
3. Navigate to **API** section
4. Click **Create Token**
5. Copy the token and paste it into `.env`

## 3. List Collections

Find the collection ID where you want to import documents:

```bash
node dist/index.js collections
```

Output:
```
🏠 House - House CLI Utility

Available Collections:

ID                                       Name
--------------------------------------------------------------------------------
a1b2c3d4-e5f6-7890-abcd-ef1234567890    Engineering
b2c3d4e5-f6g7-8901-bcde-fg2345678901    Product
```

Copy the ID of your target collection.

## 4. Import Markdown Files

### Basic Import

Import all markdown files from current directory:

```bash
node dist/index.js import --collection-id YOUR_COLLECTION_ID
```

### Import from Specific Directory

```bash
node dist/index.js import /path/to/markdown/files \
  --collection-id YOUR_COLLECTION_ID
```

### Import with Verbose Output

See detailed progress:

```bash
node dist/index.js import --collection-id YOUR_COLLECTION_ID --verbose
```

### Import Under Parent Document

Create documents as children of an existing document:

```bash
node dist/index.js import \
  --collection-id YOUR_COLLECTION_ID \
  --parent-document-id YOUR_PARENT_DOC_ID
```

## 5. Test with Sample Files

We've included test files to verify everything works:

```bash
node dist/index.js import test-files/docs \
  --collection-id YOUR_COLLECTION_ID \
  --verbose
```

This will import:
- `README.md` - Document with local and remote images
- `getting-started.md` - Simple document with code blocks
- `images/diagram.png` - Test attachment

## Usage Examples

### Import Documentation

```bash
# Import your project docs
node dist/index.js import ../../../docs \
  --collection-id YOUR_COLLECTION_ID \
  --verbose
```

### Import Knowledge Base

```bash
# Import a knowledge base folder
node dist/index.js import ~/Documents/wiki \
  --collection-id YOUR_COLLECTION_ID
```

### Import with Parent Organization

```bash
# Import under a "Imported Docs" parent
node dist/index.js import ./markdown-files \
  --collection-id YOUR_COLLECTION_ID \
  --parent-document-id YOUR_PARENT_ID \
  --verbose
```

## Global Installation (Optional)

To use `house` command from anywhere:

```bash
npm link
```

Then you can run:

```bash
house collections
house import --collection-id YOUR_COLLECTION_ID
```

## Common Issues

### "API key is required"

Make sure `.env` file exists and contains `HOUSE_API_KEY`.

### "Collection ID is required"

Run `house collections` first to get the collection ID.

### "API Error (401): Unauthorized"

Check that:
- Your API key is correct
- Your API token hasn't expired
- You have permissions to create documents

### "No markdown files found"

Ensure:
- You're in the right directory
- Files have `.md` extension
- Files aren't in excluded directories (`node_modules`, `dist`, `.git`)

## Next Steps

- Read the full [README.md](./README.md) for detailed features
- Check out markdown features like frontmatter support
- Learn about local attachment handling
- Explore parent document organization

## Tips

1. **Test first**: Use the test files to verify your setup
2. **Start small**: Import a single directory before batch operations
3. **Use verbose mode**: `-v` flag shows detailed progress
4. **Backup**: Consider backing up your House data before large imports
5. **Check results**: Review imported documents in House after import

## Support

- **Issues**: Open an issue in this repository
- **House API Docs**: https://getoutline.com/developers
- **Project Docs**: See main baozi documentation

Happy importing! 🏠
