# House 🏠

A comprehensive command-line utility for managing your House knowledge base, featuring markdown import, document management, audio recording, and more.

## Features

### Import & Content Management
- 📁 Recursive directory scanning for markdown files
- 🌳 **Preserves directory structure** using parent-child document relationships
- 📎 Automatic local attachment detection and upload
- 🌐 Preserves remote (HTTP/HTTPS) attachment links
- 📊 Verbose progress reporting with progress bars
- 🎯 Support for frontmatter metadata
- 📚 Collection and parent document targeting
- 🔄 Batch import with error handling
- ⏱️ **Rate limiting with automatic retry** on 429 errors
- 🔄 **Find and replace text** before import
- ✂️ **Strip unwanted XML/HTML tags** from markdown content

### Document Operations
- 📖 **Read and display documents** from the command line
- 🔍 **Search across documents** with full-text search
- 💬 **View comments** on documents
- 📤 **Upload attachments** to existing documents
- 🔄 **Move documents** between collections and parents
- 🗑️ **Delete documents** with safety checks

### Collection Management
- 📋 **List all collections** in your workspace
- ➕ **Create new collections** with descriptions
- 🗑️ **Delete collections** with safety checks

### Audio Recording (macOS)
- 🎙️ **Record audio** from microphone and system audio
- 🎵 **Multi-channel recording** (mic + system audio in separate channels)
- 📤 **Automatic upload** to House with document creation
- 🎚️ **Configurable quality** (sample rate, bitrate)
- 🎛️ **Device auto-detection** or manual selection

## Installation

### From npm (Recommended)

```bash
# Install globally
npm install -g @yourusername/house

# Or use with npx (no installation needed)
npx @yourusername/house --help
```

### From Source

```bash
git clone https://github.com/yourusername/house.git
cd house
npm install
npm run build
npm link  # Makes 'house' command globally available
```

## Configuration

House uses environment variables for authentication. Create a `.env` file or set these variables:

```bash
HOUSE_API_KEY=your-outline-api-key
HOUSE_BASE_URL=https://your-outline-instance.com

# Optional: Default location for audio recordings
DEFAULT_RECORDING_COLLECTION=your-collection-id
DEFAULT_RECORDING_PARENT=your-parent-document-id
```

### Getting an API Key

1. Log into your House instance
2. Navigate to Settings → API
3. Create a new API token
4. Copy the token to your `.env` file

## Usage

### Quick Reference

```bash
# Collection Management
house collections                    # List all collections
house create-collection "Name"       # Create a collection (requires --allow-dangerous-operations)
house delete-collection <id>         # Delete a collection (requires --allow-dangerous-operations)

# Document Management
house documents <collection-id>      # List documents in a collection
house read <document-id>             # Read and display a document
house search "query"                 # Search for documents
house comments <document-id>         # Show comments on a document
house upload-attachment <doc-id> <file>  # Upload an attachment

# Import & Batch Operations
house import [directory]             # Import markdown files

# Dangerous Operations (require --allow-dangerous-operations)
house delete-document <id>           # Delete a document
house move-document <id>             # Move a document

# Audio Recording (macOS)
house record                         # Record audio and upload to House
house record-setup                   # Show recording setup instructions
house list-audio-devices             # List available audio devices
```

### Collection Management

#### List Available Collections

```bash
house collections
```

Output:
```
🏠 House - House CLI Utility

Available Collections:

ID                                       Name
--------------------------------------------------------------------------------
a1b2c3d4-e5f6-7890-abcd-ef1234567890    Engineering
b2c3d4e5-f6g7-8901-bcde-fg2345678901    Product

Use --collection-id <ID> to specify a collection
```

#### Create a Collection

```bash
house create-collection "Engineering Docs" \
  --description "Technical documentation and guides" \
  --allow-dangerous-operations
```

#### Delete a Collection

```bash
house delete-collection a1b2c3d4-e5f6-7890-abcd-ef1234567890 \
  --allow-dangerous-operations
```

### Document Operations

#### List Documents

List all documents in a collection:

```bash
house documents a1b2c3d4-e5f6-7890-abcd-ef1234567890
```

#### Read a Document

Display a document's content in the terminal:

```bash
house read b2c3d4e5-f6g7-8901-bcde-fg2345678901
```

Output:
```
================================================================================
Title: Getting Started Guide
ID: b2c3d4e5-f6g7-8901-bcde-fg2345678901
Collection: a1b2c3d4-e5f6-7890-abcd-ef1234567890
Published: 1/15/2024, 10:30:00 AM
================================================================================

# Getting Started Guide

Welcome to our platform...

================================================================================
```

#### Search Documents

Search across all documents:

```bash
house search "installation guide"
```

Search within a specific collection:

```bash
house search "API authentication" \
  --collection-id a1b2c3d4-e5f6-7890-abcd-ef1234567890
```

#### View Comments

Show all comments on a document:

```bash
house comments b2c3d4e5-f6g7-8901-bcde-fg2345678901
```

Output:
```
Comments for Document b2c3d4e5-f6g7-8901-bcde-fg2345678901:

--------------------------------------------------------------------------------
Author: John Doe
Created: 1/15/2024, 2:30:00 PM

This needs to be updated for version 2.0

--------------------------------------------------------------------------------
Total: 1 comments
```

#### Upload an Attachment

Add a file to an existing document:

```bash
house upload-attachment b2c3d4e5-f6g7-8901-bcde-fg2345678901 ./diagram.png
```

With custom name:

```bash
house upload-attachment b2c3d4e5-f6g7-8901-bcde-fg2345678901 ./file.pdf \
  --name "Architecture Diagram.pdf"
```

#### Delete a Document

```bash
house delete-document b2c3d4e5-f6g7-8901-bcde-fg2345678901 \
  --allow-dangerous-operations
```

#### Move a Document

Move to a different collection:

```bash
house move-document b2c3d4e5-f6g7-8901-bcde-fg2345678901 \
  --collection-id a1b2c3d4-e5f6-7890-abcd-ef1234567890 \
  --allow-dangerous-operations
```

Move under a different parent:

```bash
house move-document b2c3d4e5-f6g7-8901-bcde-fg2345678901 \
  --parent-document-id c3d4e5f6-g7h8-9012-cdef-gh3456789012 \
  --allow-dangerous-operations
```

### Import Markdown Files

Import all markdown files from the current directory:

```bash
house import --collection-id a1b2c3d4-e5f6-7890-abcd-ef1234567890
```

Import from a specific directory:

```bash
house import /path/to/markdown/files --collection-id a1b2c3d4-e5f6-7890-abcd-ef1234567890
```

Import with verbose output:

```bash
house import --collection-id a1b2c3d4-e5f6-7890-abcd-ef1234567890 --verbose
```

Import under a parent document:

```bash
house import \
  --collection-id a1b2c3d4-e5f6-7890-abcd-ef1234567890 \
  --parent-document-id b2c3d4e5-f6g7-8901-bcde-fg2345678901
```

### Command Options

```
house import [directory] [options]

Arguments:
  directory                      Directory to scan (default: current directory)

Options:
  -c, --collection-id <id>       Collection ID to import into (required)
  -p, --parent-document-id <id>  Parent document ID (optional)
  -v, --verbose                  Show verbose output
  --api-key <key>                Override HOUSE_API_KEY
  --base-url <url>               Override HOUSE_BASE_URL
  --rate-limit <number>          Requests per minute (default: 600)
  --no-retry                     Disable automatic retry on rate limit errors
  --replace <pairs...>           Text replacements "from:to" (space-separated)
  --strip-tags <tags>            XML/HTML tags to strip (comma-separated)
```

### Text Replacements

Find and replace text in markdown files before importing to House:

**Basic Usage:**
```bash
# Single replacement
house import --collection-id <id> --replace "BPC-X:BPC"

# Multiple replacements
house import --collection-id <id> --replace "BPC-X:BPC" "old-name:new-name" "v1.0:v2.0"
```

**Format:**
- Each replacement is specified as `"from:to"`
- Multiple replacements are space-separated
- Replacements are applied in order
- All occurrences are replaced (global replacement)

**Examples:**

Before replacement:
```markdown
# BPC-X Documentation

Welcome to BPC-X! This guide covers BPC-X installation.

Visit https://bpc-x.example.com for BPC-X downloads.
```

Command:
```bash
house import --collection-id abc --replace "BPC-X:BPC" "bpc-x:bpc"
```

After (imported to House):
```markdown
# BPC Documentation

Welcome to BPC! This guide covers BPC installation.

Visit https://bpc.example.com for BPC downloads.
```

**Use Cases:**
- Rename products/projects before publishing
- Update URLs and links
- Replace deprecated terminology
- Standardize naming conventions
- Clean up internal code names

**Notes:**
- Replacements happen BEFORE tag stripping
- Case-sensitive by default
- Special regex characters are automatically escaped
- Use `--verbose` to see replacement counts
- If "to" contains ":", rest of string is used (e.g., `"http:https:"` works)

**Combined with Strip Tags:**
```bash
house import \
  --collection-id abc \
  --replace "BPC-X:BPC" \
  --strip-tags cite,comment

# Order: Replace → Strip → Import
```

### Strip Tags

Remove unwanted XML/HTML tags and their contents from markdown files during import:

**Basic Usage:**
```bash
# Strip <cite> tags
house import --collection-id <id> --strip-tags cite

# Strip multiple tags
house import --collection-id <id> --strip-tags cite,comment,draft
```

**What Gets Stripped:**
The `--strip-tags` option removes:
- Paired tags: `<cite>content</cite>` → (removed entirely)
- Self-closing tags: `<cite />` → (removed)
- Tags with attributes: `<cite class="source">text</cite>` → (removed)
- Multi-line tags: Content spanning multiple lines
- Both the tags AND all content between them

**Examples:**

Before stripping:
```markdown
# Document

This is text with <cite>a citation to remove</cite> and more text.

<comment>Internal note - remove this</comment>

Final paragraph with <draft>work in progress</draft> content.
```

After `--strip-tags cite,comment,draft`:
```markdown
# Document

This is text with  and more text.



Final paragraph with  content.
```

**Use Cases:**
- Remove citation tags before importing to House
- Strip internal comments not meant for publication
- Remove draft sections from final imports
- Clean up proprietary XML tags from converted documents

**Notes:**
- Tag matching is case-insensitive
- Whitespace may be left where tags were removed
- Tags are stripped before attachment detection
- Use `--verbose` to see how many tags were stripped

### Audio Recording (macOS)

House includes a powerful audio recording feature that can capture both microphone and system audio, then automatically upload the recording to your House knowledge base.

#### Prerequisites

1. **Install ffmpeg**:
   ```bash
   brew install ffmpeg
   ```

2. **For system audio recording, install BlackHole**:
   ```bash
   brew install blackhole-2ch
   ```

3. **Setup Multi-Output Device** (for system audio):
   ```bash
   house record-setup  # Shows detailed setup instructions
   ```

#### Basic Recording

Record microphone only (no setup required):

```bash
house record \
  --collection-id a1b2c3d4-e5f6-7890-abcd-ef1234567890
```

Record for a specific duration (30 seconds):

```bash
house record \
  --collection-id a1b2c3d4-e5f6-7890-abcd-ef1234567890 \
  --duration 30
```

Record with custom title:

```bash
house record \
  --collection-id a1b2c3d4-e5f6-7890-abcd-ef1234567890 \
  --title "Team Meeting - January 15"
```

#### Multi-Channel Recording (Mic + System Audio)

After setting up BlackHole, record both mic and system audio in separate channels:

```bash
house record \
  --collection-id a1b2c3d4-e5f6-7890-abcd-ef1234567890
```

The output will be a stereo MP3 file with:
- **Left channel**: Microphone audio
- **Right channel**: System audio

#### Advanced Options

Custom audio quality:

```bash
house record \
  --collection-id a1b2c3d4-e5f6-7890-abcd-ef1234567890 \
  --sample-rate 48000 \
  --bitrate 320k
```

Keep the recording file after upload:

```bash
house record \
  --collection-id a1b2c3d4-e5f6-7890-abcd-ef1234567890 \
  --keep-file
```

Manual device selection:

```bash
# First, list available devices
house list-audio-devices

# Then specify devices by index
house record \
  --collection-id a1b2c3d4-e5f6-7890-abcd-ef1234567890 \
  --mic-device 0 \
  --system-device 1
```

#### Default Recording Location

Set default location in `.env` to avoid specifying collection/parent every time:

```bash
DEFAULT_RECORDING_COLLECTION=a1b2c3d4-e5f6-7890-abcd-ef1234567890
DEFAULT_RECORDING_PARENT=b2c3d4e5-f6g7-8901-bcde-fg2345678901
```

Then simply run:

```bash
house record --title "My Recording"
```

#### Recording Workflow

1. **Start recording**: `house record --collection-id <id>`
2. Recording starts immediately
3. **Press Shift+Backspace** to stop recording (or wait for --duration to expire)
4. Audio file is automatically uploaded to House
5. A new document is created with:
   - Your specified title (or timestamp)
   - Recording metadata (duration, size)
   - The audio file as an attachment
6. Recording file is deleted (unless `--keep-file` specified)

Example output:

```
🎙️  House Audio Recorder

Auto-detected microphone device: 0
Auto-detected system audio device: 1
Starting recording...
Output: /tmp/recording-1705334400000.mp3
Sample rate: 44100 Hz
Bitrate: 192k
Recording: Mic (left channel) + System Audio (right channel)

Press Shift+Backspace to stop recording...

^C
Stopping recording...
Recording saved: /tmp/recording-1705334400000.mp3
Duration: 45.23s
Size: 1.05 MB

📤 Uploading to House...

✅ Recording uploaded successfully!
   Document ID: d4e5f6g7-h8i9-0123-defg-hi4567890123
   Title: Team Meeting - January 15
   Recording file deleted
```

#### Setup Instructions

Run this command to see detailed setup instructions for system audio recording:

```bash
house record-setup
```

This will display:
- How to install BlackHole
- How to create a Multi-Output Device in Audio MIDI Setup
- How to configure your system to hear audio while recording
- Troubleshooting tips

#### Recording Command Options

```
house record [options]

Options:
  -t, --title <title>                Document title (defaults to timestamp)
  -d, --duration <seconds>           Recording duration in seconds (Shift+Backspace to stop if not specified)
  --collection-id <id>               Collection ID (or set DEFAULT_RECORDING_COLLECTION)
  --parent-document-id <id>          Parent document ID (or set DEFAULT_RECORDING_PARENT)
  --keep-file                        Keep the recording file after upload
  --mic-device <device>              Microphone device index
  --system-device <device>           System audio device index (BlackHole)
  --sample-rate <rate>               Sample rate in Hz (default: 44100)
  --bitrate <rate>                   MP3 bitrate (default: 192k)
  -v, --verbose                      Show verbose output
  --api-key <key>                    Override HOUSE_API_KEY
  --base-url <url>                   Override HOUSE_BASE_URL
```

#### Use Cases

- **Meeting recordings**: Capture video call audio (system) + your commentary (mic)
- **Podcast production**: Record both your mic and background music/effects
- **Screen recording commentary**: Capture application audio + your narration
- **Interview recordings**: Record conversation with separate audio tracks
- **Music production notes**: Record tracks with voice notes in separate channels

### Rate Limiting

House includes built-in rate limiting to prevent overwhelming your House server:

**Default Behavior:**
- Maximum 600 requests per minute (~10 requests per second)
- Automatic retry with progressive backoff on 429 errors
- Up to 8 retry attempts per request

**Retry Backoff Schedule:**
- Attempt 1: Wait 5 seconds
- Attempt 2: Wait 10 seconds
- Attempt 3: Wait 15 seconds
- Attempt 4: Wait 20 seconds
- Attempt 5: Wait 30 seconds
- Attempts 6-7: Wait 30 seconds each
- Attempt 8: Wait 60 seconds

**Adjust Rate Limit:**
```bash
# Conservative: 300 requests per minute (safer for shared servers)
house import --collection-id <id> --rate-limit 300

# Aggressive: 1200 requests per minute (if your server allows)
house import --collection-id <id> --rate-limit 1200
```

**Disable Retries:**
```bash
house import --collection-id <id> --no-retry
```

**What Happens on Rate Limit:**
- House paces requests based on the configured rate limit
- If a 429 error occurs, it automatically retries with increasing wait times
- After 8 failed attempts (total wait: ~3.5 minutes), the operation fails
- Import continues with remaining files

## Markdown Features

### Title Extraction

House extracts document titles in the following priority:

1. **Frontmatter `title` field**:
   ```markdown
   ---
   title: My Document Title
   ---
   ```

2. **First H1 heading**:
   ```markdown
   # My Document Title
   ```

3. **Filename** (fallback):
   ```
   my-document.md → "my-document"
   ```

### Local Attachments

House automatically detects and uploads local attachments referenced in your markdown:

**Images**:
```markdown
![Alt text](./images/screenshot.png)
![Diagram](../assets/architecture.svg)
```

**Files**:
```markdown
[Download PDF](./files/document.pdf)
[View Spreadsheet](./data/report.xlsx)
```

After upload, House updates the markdown to reference the House-hosted URLs:
```markdown
![Alt text](https://your-outline.com/api/attachments.redirect?id=...)
```

### Remote URLs

Remote HTTP/HTTPS URLs are preserved as-is:

```markdown
![Remote image](https://example.com/image.png)
[External link](https://example.com/document.pdf)
```

### Frontmatter Support

You can include metadata in your markdown files:

```markdown
---
title: My Document
date: 2024-01-15
author: John Doe
tags: [engineering, documentation]
---

# Content starts here
```

House currently uses the `title` field. Additional frontmatter is preserved but not processed.

## Examples

### Example Directory Structure

```
docs/
├── README.md
├── getting-started.md
├── architecture/
│   ├── overview.md
│   ├── diagrams/
│   │   └── system.png
│   └── database.md
└── api/
    ├── endpoints.md
    └── examples/
        └── curl-commands.md
```

**Directory Structure Preservation:**

When importing this structure, House creates parent-child relationships in House that exactly mirror your filesystem, including placeholder documents for directories:

```
House Document Hierarchy:
├─ README                          (file at root)
├─ Getting Started                 (file at root)
├─ architecture                    (directory placeholder)
│  ├─ overview                     (file in architecture/)
│  ├─ database                     (file in architecture/)
│  └─ diagrams                     (directory placeholder)
└─ api                             (directory placeholder)
   ├─ endpoints                    (file in api/)
   └─ examples                     (directory placeholder)
      └─ curl-commands             (file in api/examples/)
```

**How it works:**
1. **Directory Placeholders**: House creates empty documents for each directory (named after the directory)
2. **Hierarchy Building**: Directories are processed depth-first (shallowest first)
3. **Parent Assignment**:
   - Each directory document's parent is its parent directory document
   - Each file's parent is its containing directory document
   - Root-level items use the optional `--parent-document-id` if specified
4. This creates a 1:1 mapping between your filesystem and House's document tree

### Example Import

```bash
cd docs
house import \
  --collection-id a1b2c3d4-e5f6-7890-abcd-ef1234567890 \
  --verbose
```

Output:
```
🏠 House - House CLI Utility

Directory: /path/to/docs
Base URL: https://outline.example.com
Collection: a1b2c3d4-e5f6-7890-abcd-ef1234567890

✓ Collection validated
✓ Found 6 markdown files
✓ Directory structure built
✓ Created 3 directory placeholders

[1/6] ████████████████████████████████████████████████░░ 100% README.md
ℹ Parsing: README.md
ℹ Creating document: README
✓ Document created: doc-12345
✓ Imported: README (doc-12345)

[2/6] ████████████████████████████████████████████████░░ 100% getting-started.md
ℹ Parsing: getting-started.md
ℹ Creating document: Getting Started
✓ Document created: doc-12346
✓ Imported: Getting Started (doc-12346)

[3/6] ████████████████████████████████████████████████░░ 100% architecture/overview.md
ℹ Parsing: architecture/overview.md
ℹ Found 1 local attachments
ℹ Creating document: System Architecture Overview
✓ Document created: doc-12347
ℹ Processing 1 attachments...
ℹ Uploading attachment: system.png (image/png)
✓ Attachment uploaded: https://outline.example.com/api/attachments.redirect?id=...
✓ Updated document with 1 attachment URLs
✓ Imported: System Architecture Overview (doc-12347)

...

============================================================
✓ Import complete: 6 succeeded, 0 failed
============================================================

Note: 3 directory placeholder documents were created to preserve structure
```

## Error Handling

House handles various error scenarios:

### Missing Files
```
⚠ Attachment not found: ./images/missing.png
```
The import continues, but the broken link remains in the document.

### Upload Failures
```
✗ Failed to upload attachment: ./large-file.zip
API Error (413): Request Entity Too Large
```
The import continues with other attachments.

### API Errors
```
✗ Failed to import: document.md
API Error (401): Unauthorized
```
Check your API key and permissions.

## Development

### Build

```bash
npm run build
```

### Development Mode

```bash
npm run dev -- import --collection-id <id>
```

### Watch Mode

```bash
npm run watch
```

## Architecture

House is built with:

- **TypeScript** - Type-safe code
- **Commander.js** - CLI framework
- **gray-matter** - Frontmatter parsing
- **glob** - File pattern matching
- **chalk** - Terminal styling
- **ora** - Progress spinners
- **form-data** - Multipart uploads
- **ffmpeg** - Audio recording (macOS)

### Project Structure

```
src/
├── index.ts              # CLI entry point and all commands
├── types.ts              # TypeScript interfaces and types
├── logger.ts             # Progress and error logging
├── outline-client.ts     # House API client wrapper
├── markdown-processor.ts # Markdown parsing and attachment detection
├── importer.ts           # Import orchestration and high-level operations
├── recorder.ts           # Audio recording for macOS
└── rate-limiter.ts       # Rate limiting and retry logic
```

## Troubleshooting

### "Collection ID is required"

You must specify a collection ID. List collections first:
```bash
house collections
```

### "API key is required"

Set the environment variable:
```bash
export HOUSE_API_KEY=your-api-key
```

Or pass it directly:
```bash
house import --api-key your-api-key --collection-id <id>
```

### Rate Limit Errors (429)

If you're hitting rate limits:

**Quick Fix:**
```bash
house import --collection-id <id> --rate-limit 300
```

**Understanding Rate Limits:**
- Default: 600 requests/min (10 req/sec) works for most servers
- Self-hosted: Check your server's rate limit configuration
- Cloud/shared: May have stricter limits (try 300 or lower)

**Best Practices:**
- Default 600 rpm is optimized for most use cases
- Use `--verbose` to monitor retry attempts
- Rate limits apply per API token
- Directory placeholders count toward the limit
- With 8 retries and progressive backoff, most transient errors will recover

### Attachment Upload Fails

Common issues:
- File too large (check House's upload limits)
- Unsupported file type
- Network issues
- Insufficient permissions

Use `--verbose` to see detailed error messages.

### No Files Found

House scans for `*.md` files and excludes:
- `node_modules/`
- `dist/`
- `.git/`

Ensure your markdown files have the `.md` extension.

### Dangerous Operations Disabled

If you see:
```
Error: This is a dangerous operation.
Use --allow-dangerous-operations to enable.
```

This is a safety feature to prevent accidental deletion or modification. Add the `--allow-dangerous-operations` flag:

```bash
house delete-document <id> --allow-dangerous-operations
```

**Dangerous operations include:**
- `delete-document` - Permanently deletes a document
- `move-document` - Moves a document to a different location
- `create-collection` - Creates a new collection
- `delete-collection` - Permanently deletes a collection

### Recording Issues (macOS)

**"ffmpeg is not installed"**:
```bash
brew install ffmpeg
```

**"System audio device not found"**:
- Install BlackHole: `brew install blackhole-2ch`
- Run `house record-setup` for detailed setup instructions
- You can still record microphone-only without BlackHole

**"Could not detect microphone device"**:
- Run `house list-audio-devices` to see available devices
- Manually specify device with `--mic-device <index>`
- Check System Preferences > Security & Privacy > Microphone permissions

**No audio in recording**:
- Check microphone permissions in System Preferences
- Verify device selection with `house list-audio-devices`
- Try recording with different devices using `--mic-device` option

**Can't hear system audio while recording**:
- You need to create a Multi-Output Device in Audio MIDI Setup
- Run `house record-setup` for step-by-step instructions
- This allows both recording and playback simultaneously

## License

MIT

## Contributing

Contributions welcome! Please open an issue or pull request.

## Related Projects

- [House](https://github.com/outline/outline) - The wiki and knowledge base
- [outline-cli](https://github.com/elliotberry/outline-cli) - Alternative CLI tool

## Support

For issues related to:
- **House utility**: Open an issue in this repository
- **House API**: Check [House documentation](https://getoutline.com/developers)
- **Baozi fork**: See main project documentation
