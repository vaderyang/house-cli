import * as fs from 'fs';
import * as path from 'path';
import matter from 'gray-matter';
import { glob } from 'glob';
import { MarkdownFile } from './types';
import { Logger } from './logger';

export class MarkdownProcessor {
  private logger: Logger;
  private stripTags: string[];
  private replacements: Array<{ from: string; to: string }>;

  constructor(
    logger: Logger,
    stripTags: string[] = [],
    replacements: Array<{ from: string; to: string }> = []
  ) {
    this.logger = logger;
    this.stripTags = stripTags;
    this.replacements = replacements;
  }

  async findMarkdownFiles(directory: string): Promise<string[]> {
    this.logger.info(`Scanning directory: ${directory}`);

    const pattern = path.join(directory, '**/*.md');
    const files = await glob(pattern, {
      ignore: ['**/node_modules/**', '**/dist/**', '**/.git/**'],
      absolute: true,
    });

    this.logger.success(`Found ${files.length} markdown files`);
    return files;
  }

  parseMarkdownFile(filePath: string, baseDir: string): MarkdownFile {
    this.logger.info(`Parsing: ${filePath}`);

    const content = fs.readFileSync(filePath, 'utf-8');
    const { data: frontmatter, content: markdownContent } = matter(content);

    const relativePath = path.relative(baseDir, filePath);
    const fileDir = path.dirname(filePath);

    let processedContent = markdownContent;

    // Apply text replacements first (before stripping tags)
    if (this.replacements.length > 0) {
      processedContent = this.applyReplacements(processedContent);
    }

    // Strip specified XML/HTML tags if configured
    if (this.stripTags.length > 0) {
      processedContent = this.stripXmlTags(processedContent);
    }

    // Find local attachments referenced in markdown
    const localAttachments = this.findLocalAttachments(processedContent, fileDir);

    return {
      path: filePath,
      relativePath,
      content: processedContent,
      frontmatter,
      localAttachments,
    };
  }

  private applyReplacements(content: string): string {
    let replacedContent = content;
    let totalReplacements = 0;

    for (const replacement of this.replacements) {
      // Escape special regex characters in the 'from' string
      const escapedFrom = replacement.from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      // Use global flag to replace all occurrences
      const regex = new RegExp(escapedFrom, 'g');

      // Count replacements for logging
      const matches = replacedContent.match(regex);
      const count = matches ? matches.length : 0;

      if (count > 0) {
        replacedContent = replacedContent.replace(regex, replacement.to);
        totalReplacements += count;

        if (this.logger) {
          this.logger.info(`Replaced "${replacement.from}" → "${replacement.to}" (${count} occurrence${count > 1 ? 's' : ''})`);
        }
      }
    }

    if (totalReplacements > 0) {
      this.logger.info(`Total replacements applied: ${totalReplacements}`);
    }

    return replacedContent;
  }

  private stripXmlTags(content: string): string {
    let strippedContent = content;
    let tagsStripped = 0;

    for (const tag of this.stripTags) {
      // Escape special regex characters in tag name
      const escapedTag = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      // Match both self-closing and paired tags:
      // <tag>...</tag> or <tag ... /> or <tag ...>...</tag>
      // Use non-greedy matching to handle multiple occurrences correctly
      const regex = new RegExp(
        `<${escapedTag}(?:\\s[^>]*)?>.*?</${escapedTag}>|<${escapedTag}(?:\\s[^>]*)?/>`,
        'gis'
      );

      const matches = strippedContent.match(regex);
      if (matches) {
        tagsStripped += matches.length;
        strippedContent = strippedContent.replace(regex, '');
      }
    }

    if (tagsStripped > 0) {
      this.logger.info(`Stripped ${tagsStripped} XML/HTML tag(s): ${this.stripTags.join(', ')}`);
    }

    return strippedContent;
  }

  private findLocalAttachments(content: string, fileDir: string): string[] {
    const attachments: string[] = [];

    // Match markdown image syntax: ![alt](path)
    const imageRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
    let match;

    while ((match = imageRegex.exec(content)) !== null) {
      const imagePath = match[2];

      // Skip remote URLs
      if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
        continue;
      }

      // Resolve relative path
      const absolutePath = path.resolve(fileDir, imagePath);

      if (fs.existsSync(absolutePath)) {
        attachments.push(absolutePath);
      } else {
        this.logger.warn(`Attachment not found: ${imagePath}`);
      }
    }

    // Match markdown link syntax for potential attachments: [text](path)
    const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;

    while ((match = linkRegex.exec(content)) !== null) {
      const linkPath = match[2];

      // Skip remote URLs and anchor links
      if (
        linkPath.startsWith('http://') ||
        linkPath.startsWith('https://') ||
        linkPath.startsWith('#') ||
        linkPath.endsWith('.md')
      ) {
        continue;
      }

      // Resolve relative path
      const absolutePath = path.resolve(fileDir, linkPath);

      if (fs.existsSync(absolutePath) && fs.statSync(absolutePath).isFile()) {
        attachments.push(absolutePath);
      }
    }

    if (attachments.length > 0) {
      this.logger.info(`Found ${attachments.length} local attachments`);
    }

    return [...new Set(attachments)]; // Remove duplicates
  }

  replaceLocalAttachmentUrls(
    content: string,
    fileDir: string,
    attachmentMap: Map<string, string>
  ): string {
    let updatedContent = content;

    // Replace image URLs
    const imageRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
    updatedContent = updatedContent.replace(imageRegex, (match, alt, imagePath) => {
      if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
        return match; // Keep remote URLs as-is
      }

      const absolutePath = path.resolve(fileDir, imagePath);
      const newUrl = attachmentMap.get(absolutePath);

      if (newUrl) {
        this.logger.info(`Replaced: ${imagePath} -> ${newUrl}`);
        return `![${alt}](${newUrl})`;
      }

      return match;
    });

    // Replace link URLs for attachments
    const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
    updatedContent = updatedContent.replace(linkRegex, (match, text, linkPath) => {
      if (
        linkPath.startsWith('http://') ||
        linkPath.startsWith('https://') ||
        linkPath.startsWith('#') ||
        linkPath.endsWith('.md')
      ) {
        return match; // Keep these as-is
      }

      const absolutePath = path.resolve(fileDir, linkPath);
      const newUrl = attachmentMap.get(absolutePath);

      if (newUrl) {
        this.logger.info(`Replaced: ${linkPath} -> ${newUrl}`);
        return `[${text}](${newUrl})`;
      }

      return match;
    });

    return updatedContent;
  }

  extractTitle(markdownFile: MarkdownFile): string {
    // Try frontmatter first
    if (markdownFile.frontmatter?.title) {
      return String(markdownFile.frontmatter.title);
    }

    // Try first H1 heading
    const h1Match = markdownFile.content.match(/^#\s+(.+)$/m);
    if (h1Match) {
      return h1Match[1].trim();
    }

    // Fallback to filename
    return path.basename(markdownFile.path, '.md');
  }
}
