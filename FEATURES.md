# House Features

Comprehensive feature list for the House CLI utility.

## Core Features

### 📁 Recursive Directory Scanning

- Automatically discovers all `.md` files in directory and subdirectories
- Excludes common directories: `node_modules`, `dist`, `.git`
- Preserves directory structure information
- Reports total file count before import

### 📝 Markdown Processing

**Title Extraction** (priority order):
1. Frontmatter `title` field
2. First `#` (H1) heading in content
3. Filename (fallback)

**Frontmatter Support**:
```markdown
---
title: My Document
author: John Doe
date: 2024-01-15
tags: [engineering, docs]
---
```

**Content Preservation**:
- Full markdown syntax support
- Code blocks with syntax highlighting
- Tables, lists, blockquotes
- HTML embedded in markdown
- LaTeX/math expressions

### 📎 Local Attachment Handling

**Automatic Detection**:
- Image references: `![alt](./path/to/image.png)`
- File links: `[Download](./files/document.pdf)`
- Relative paths: `../assets/file.pdf`
- Nested directories: `../../images/logo.svg`

**Supported File Types**:
- Images: PNG, JPG, GIF, SVG, WebP
- Documents: PDF, DOCX, XLSX, PPTX
- Archives: ZIP, TAR, GZ
- Code: JSON, XML, CSV
- Any file type with MIME type detection

**Upload Process**:
1. Scan markdown for local references
2. Resolve relative paths to absolute
3. Upload each file to House
4. Update markdown with House URLs
5. Update document with new content

**Example Transformation**:
```markdown
# Before
![Diagram](./images/architecture.png)

# After
![Diagram](https://outline.example.com/api/attachments.redirect?id=abc123)
```

### 🌐 Remote URL Preservation

Remote HTTP/HTTPS URLs remain unchanged:
- External images: `![Logo](https://example.com/logo.png)`
- External links: `[Website](https://example.com)`
- CDN resources: `![Icon](https://cdn.example.com/icon.svg)`

### 📊 Progress Reporting

**Verbose Mode** (`--verbose` flag):
```
🏠 House Cli

Directory: /path/to/docs
Base URL: https://outline.example.com
Collection: a1b2c3d4-e5f6-7890-abcd-ef1234567890

✓ Collection validated
✓ Found 6 markdown files

[1/6] ████████████████████████████████████████████████░░ 100% README.md
ℹ Parsing: README.md
ℹ Creating document: README
✓ Document created: doc-12345
ℹ Processing 2 attachments...
ℹ Uploading attachment: screenshot.png (image/png)
✓ Attachment uploaded: https://outline.example.com/api/...
✓ Updated document with 2 attachment URLs
✓ Imported: README (doc-12345)
```

**Standard Mode**:
```
[1/6] ████████████████████████████████████████████████░░ 100% README.md
✓ Imported: README (doc-12345)
[2/6] ████████████████████████████████████████████████░░ 100% getting-started.md
✓ Imported: Getting Started (doc-12346)
```

**Summary Report**:
```
============================================================
✓ Import complete: 6 succeeded, 0 failed
============================================================
```

### 🎯 Collection & Parent Document Support

**Collection Import**:
```bash
house import --collection-id a1b2c3d4-e5f6-7890
```

**Nested Under Parent**:
```bash
house import \
  --collection-id a1b2c3d4-e5f6-7890 \
  --parent-document-id b2c3d4e5-f6g7
```

**Use Cases**:
- Import project documentation under "Projects" → "My Project"
- Create knowledge base sections under category documents
- Organize imported content hierarchically

### ⚙️ Flexible Configuration

**Environment Variables**:
```bash
HOUSE_API_KEY=your-api-key
HOUSE_BASE_URL=https://outline.example.com
```

**Command Line Options**:
```bash
house import \
  --api-key your-key \
  --base-url https://outline.example.com \
  --collection-id abc123 \
  --verbose
```

**Priority**: CLI options override environment variables

### 🔍 Collection Discovery

List all available collections:
```bash
house collections
```

Output includes:
- Collection ID (for import)
- Collection name
- Easy-to-read table format

### 🛡️ Error Handling

**Graceful Failures**:
- Continue importing remaining files if one fails
- Report errors without stopping process
- Detailed error messages in verbose mode

**Error Types Handled**:
- API authentication errors (401)
- Permission errors (403)
- Rate limiting (429)
- File not found
- Upload size limits
- Network timeouts
- Invalid markdown syntax

**Example**:
```
[3/6] architecture/overview.md
⚠ Attachment not found: ./images/missing.png
✓ Imported: System Architecture (doc-12347)
[Note: Document imported, but missing attachment skipped]
```

## Advanced Features

### 📋 Batch Import

Import entire directory trees:
```bash
house import /path/to/docs --collection-id abc123
```

Handles:
- Hundreds of files
- Deep directory structures
- Mixed content types
- Large attachments

### 🔄 Content Updates

Documents are created with:
- `publish: true` (automatically published)
- Full markdown formatting
- All supported House features

### 🎨 Visual Feedback

**Colored Output**:
- 🔵 Blue: Informational messages
- ✅ Green: Success messages
- ⚠️ Yellow: Warnings
- ❌ Red: Errors

**Progress Bars**:
- Real-time progress tracking
- Percentage completion
- Current file indicator

**Spinners** (verbose mode):
- "Validating collection..."
- "Scanning for markdown files..."
- Animated progress indicators

## Technical Features

### 🏗️ Architecture

**Modular Design**:
- `HouseClient` - API communication
- `MarkdownProcessor` - File parsing and transformation
- `Importer` - Orchestration logic
- `Logger` - Progress and error reporting

**TypeScript**:
- Full type safety
- IDE autocomplete
- Compile-time error checking

**Dependencies**:
- `commander` - CLI framework
- `gray-matter` - Frontmatter parsing
- `glob` - File pattern matching
- `chalk` - Terminal colors
- `ora` - Progress spinners
- `form-data` - Multipart uploads
- `mime-types` - File type detection

### 🔌 API Integration

**House API Endpoints Used**:
- `POST /api/collections.list` - List collections
- `POST /api/collections.info` - Validate collection
- `POST /api/documents.create` - Create document
- `POST /api/documents.update` - Update document content
- `POST /api/attachments.create` - Upload attachments

**Authentication**:
- Bearer token authentication
- API key via headers
- Secure credential handling

### 📦 Output

**Compiled JavaScript**:
- TypeScript → JavaScript transpilation
- Source maps for debugging
- Type declaration files (`.d.ts`)

**Executable**:
- Shebang: `#!/usr/bin/env node`
- Direct execution: `./dist/index.js`
- npm bin entry point

## Future Enhancement Ideas

Potential features for future versions:

### 🔄 Incremental Updates
- Skip already-imported files
- Update modified documents only
- Track import history

### 🗂️ Advanced Organization
- Auto-create collection structure from directories
- Preserve directory hierarchy as document tree
- Custom naming conventions

### 🔗 Link Processing
- Convert internal markdown links to House links
- Handle cross-references between documents
- Generate index/TOC documents

### 📊 Import Reports
- JSON export of import results
- Failed file report
- Import statistics (files, attachments, size)

### 🎯 Selective Import
- Include/exclude patterns
- File filtering by date
- Metadata-based selection

### 🔐 Advanced Auth
- OAuth support
- Multi-team support
- Per-collection API keys

### 📝 Content Transformation
- Convert other formats (RST, AsciiDoc, HTML)
- Image optimization before upload
- Custom markdown extensions

## Limitations

Current limitations to be aware of:

1. **Document Creation Only**: Does not update existing documents
2. **Flat Import**: Preserves content but not directory structure as document hierarchy
3. **Sequential Processing**: Imports files one at a time (not parallel)
4. **No Dry Run**: Cannot preview changes before import
5. **No Rollback**: Cannot undo imports automatically
6. **Single Collection**: One collection per import run
7. **File Size**: Limited by House's upload limits
8. **Rate Limits**: May hit API rate limits on large imports

## Performance

**Typical Import Times**:
- Small document (1-2 KB): ~500ms
- Medium document (10 KB): ~1s
- Large document (100 KB): ~3s
- Document with 5 attachments: ~10s

**Factors Affecting Speed**:
- Number of attachments
- Attachment file sizes
- Network latency
- House server response time
- API rate limits

**Recommendations**:
- Import during off-peak hours for large batches
- Test with small subset first
- Use verbose mode to monitor progress
- Check House logs if issues occur
