# House CLI - Project Summary

## Overview

**House** is a command-line utility that imports markdown files into House with automatic local attachment handling.

## Location

```
tools/house/
```

## Quick Commands

```bash
# Setup
cd tools/house
npm install
npm run build

# List collections
node dist/index.js collections

# Import files
node dist/index.js import /path/to/docs \
  --collection-id YOUR_COLLECTION_ID \
  --verbose
```

## Project Structure

```
tools/house/
├── src/
│   ├── index.ts              # CLI entry point
│   ├── types.ts              # TypeScript interfaces
│   ├── logger.ts             # Progress logging
│   ├── outline-client.ts     # House API wrapper
│   ├── markdown-processor.ts # Markdown parsing
│   └── importer.ts           # Import orchestration
├── dist/                     # Compiled JavaScript (generated)
├── test-files/               # Sample markdown files
├── package.json
├── tsconfig.json
├── .env.example              # Configuration template
├── README.md                 # Full documentation
├── QUICKSTART.md             # 5-minute getting started
├── FEATURES.md               # Complete feature list
└── SUMMARY.md                # This file
```

## Key Features

1. **Recursive markdown discovery** - Finds all `.md` files
2. **Local attachment upload** - Automatically uploads images/files
3. **Remote URL preservation** - Keeps HTTP/HTTPS links intact
4. **Verbose progress** - Detailed logging with progress bars
5. **Collection organization** - Import into specific collections
6. **Parent document support** - Create nested document structures
7. **Frontmatter support** - Extracts title and metadata
8. **Error handling** - Graceful failures, continues on errors

## Configuration

Create `.env` file:

```env
HOUSE_API_KEY=your-outline-api-key
HOUSE_BASE_URL=https://your-outline-instance.com
```

## Documentation

- **README.md** - Complete documentation with examples
- **QUICKSTART.md** - Step-by-step getting started guide
- **FEATURES.md** - Detailed feature descriptions
- **.env.example** - Configuration template

## Technology Stack

- **TypeScript** - Type-safe development
- **Commander.js** - CLI framework
- **gray-matter** - Frontmatter parsing
- **glob** - File discovery
- **chalk** - Terminal styling
- **ora** - Progress spinners
- **form-data** - Multipart uploads

## Testing

Sample test files included:

```bash
node dist/index.js import test-files/docs \
  --collection-id YOUR_COLLECTION_ID \
  --verbose
```

## Integration with Baozi

House works with the baozi House fork's API:

- Uses standard House API endpoints
- Compatible with all authentication methods
- Supports House document format
- Works with attachment storage system

## Next Steps

1. Read [QUICKSTART.md](./QUICKSTART.md) to get started
2. Review [README.md](./README.md) for detailed documentation
3. Check [FEATURES.md](./FEATURES.md) for complete feature list
4. Run test import with sample files
5. Import your documentation!

## Support

For issues:
- Check documentation in `README.md`
- Review `FEATURES.md` for capabilities
- Verify `.env` configuration
- Run with `--verbose` for debugging
- Check House API status

---

Built for the baozi House fork 🏠
