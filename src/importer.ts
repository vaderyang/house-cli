import * as path from 'path';
import { HouseConfig, MarkdownFile, ImportResult } from './types';
import { Logger } from './logger';
import { HouseClient } from './outline-client';
import { MarkdownProcessor } from './markdown-processor';
import { RateLimiter } from './rate-limiter';

export class Importer {
  private config: HouseConfig;
  private logger: Logger;
  private client: HouseClient;
  private processor: MarkdownProcessor;
  private rateLimiter: RateLimiter;

  constructor(config: HouseConfig) {
    this.config = config;
    this.logger = new Logger(config.verbose);
    this.client = new HouseClient(config, this.logger);
    this.processor = new MarkdownProcessor(
      this.logger,
      config.stripTags || [],
      config.replacements || []
    );
    this.rateLimiter = new RateLimiter(
      config.requestsPerMinute || 600,
      config.retryOnRateLimit !== false,
      this.logger
    );

    if (config.verbose) {
      const rpm = config.requestsPerMinute || 600;
      const delayMs = this.rateLimiter.getDelayMs();
      this.logger.info(`Rate limit: ${rpm} requests/min (~${delayMs}ms between requests)`);

      if (config.replacements && config.replacements.length > 0) {
        this.logger.info(`Replacements: ${config.replacements.length} rule${config.replacements.length > 1 ? 's' : ''}`);
        config.replacements.forEach((r, i) => {
          this.logger.info(`  ${i + 1}. "${r.from}" → "${r.to}"`);
        });
      }

      if (config.stripTags && config.stripTags.length > 0) {
        this.logger.info(`Strip tags: ${config.stripTags.join(', ')}`);
      }
    }
  }

  async import(directory: string): Promise<ImportResult[]> {
    const results: ImportResult[] = [];

    try {
      // Validate collection
      if (!this.config.collectionId) {
        throw new Error('Collection ID is required. Use --collection-id or select from list.');
      }

      this.logger.startSpinner('Validating collection...');
      await this.client.getCollection(this.config.collectionId);
      this.logger.stopSpinner(true, 'Collection validated');

      // Find all markdown files
      this.logger.startSpinner('Scanning for markdown files...');
      const files = await this.processor.findMarkdownFiles(directory);
      this.logger.stopSpinner(true, `Found ${files.length} markdown files`);

      if (files.length === 0) {
        this.logger.warn('No markdown files found in directory');
        return results;
      }

      // Build directory hierarchy
      this.logger.startSpinner('Building directory structure...');
      const sortedFiles = this.buildDirectoryHierarchy(files, directory);
      this.logger.stopSpinner(true, 'Directory structure built');

      // Track created documents for directories and files
      const directoryDocumentMap = new Map<string, string>();

      // First, create placeholder documents for all directories
      this.logger.startSpinner('Creating directory placeholders...');
      const allDirectories = this.getAllDirectories(files, directory);
      const sortedDirectories = this.sortDirectoriesByDepth(allDirectories, directory);

      for (const dir of sortedDirectories) {
        try {
          const parentDocId = this.getDirectoryParent(dir, directory, directoryDocumentMap);
          const dirName = path.basename(dir);

          if (this.config.verbose) {
            this.logger.info(`Creating directory placeholder: ${dirName}`);
          }

          const dirDoc = await this.rateLimiter.executeWithRetry(
            () => this.client.createDocument({
              title: dirName,
              text: `# ${dirName}\n\nThis document represents the \`${path.relative(directory, dir)}\` directory.`,
              collectionId: this.config.collectionId!,
              parentDocumentId: parentDocId,
              publish: true,
            }),
            8,
            `directory: ${dirName}`
          );

          directoryDocumentMap.set(dir, dirDoc.id);
        } catch (error) {
          this.logger.error(`Failed to create directory placeholder: ${dir}`, error as Error);
        }
      }
      this.logger.stopSpinner(true, `Created ${sortedDirectories.length} directory placeholders`);

      // Import each file in hierarchical order
      for (let i = 0; i < sortedFiles.length; i++) {
        const file = sortedFiles[i];
        this.logger.progress(i + 1, sortedFiles.length, path.relative(directory, file));

        try {
          const fileDir = path.dirname(file);
          const parentDocId = directoryDocumentMap.get(fileDir) || this.config.parentDocumentId;

          if (this.config.verbose && parentDocId) {
            this.logger.info(`Parent document ID: ${parentDocId}`);
          }

          const result = await this.importFile(file, directory, parentDocId);
          results.push(result);
        } catch (error) {
          this.logger.error(`Failed to import: ${file}`, error as Error);
          results.push({
            success: false,
            file,
            error: (error as Error).message,
          });
        }
      }

      // Summary
      const successful = results.filter((r) => r.success).length;
      const failed = results.filter((r) => !r.success).length;

      console.log('\n' + '='.repeat(60));
      this.logger.success(`Import complete: ${successful} succeeded, ${failed} failed`);
      console.log('='.repeat(60) + '\n');

      return results;
    } catch (error) {
      this.logger.error('Import failed', error as Error);
      throw error;
    }
  }

  private buildDirectoryHierarchy(files: string[], baseDir: string): string[] {
    // Sort files by directory depth (shallowest first) and then alphabetically
    // This ensures parent directories are processed before their children
    return files.sort((a, b) => {
      const aRelative = path.relative(baseDir, a);
      const bRelative = path.relative(baseDir, b);

      const aDepth = aRelative.split(path.sep).length;
      const bDepth = bRelative.split(path.sep).length;

      if (aDepth !== bDepth) {
        return aDepth - bDepth;
      }

      return aRelative.localeCompare(bRelative);
    });
  }

  private getAllDirectories(files: string[], baseDir: string): Set<string> {
    const directories = new Set<string>();

    for (const file of files) {
      let currentDir = path.dirname(file);

      // Walk up the directory tree until we reach the base directory
      while (currentDir !== baseDir && currentDir !== path.dirname(currentDir)) {
        directories.add(currentDir);
        currentDir = path.dirname(currentDir);
      }
    }

    return directories;
  }

  private sortDirectoriesByDepth(directories: Set<string>, baseDir: string): string[] {
    return Array.from(directories).sort((a, b) => {
      const aRelative = path.relative(baseDir, a);
      const bRelative = path.relative(baseDir, b);

      const aDepth = aRelative.split(path.sep).length;
      const bDepth = bRelative.split(path.sep).length;

      // Sort by depth first (shallowest first)
      if (aDepth !== bDepth) {
        return aDepth - bDepth;
      }

      // Then alphabetically
      return aRelative.localeCompare(bRelative);
    });
  }

  private getDirectoryParent(
    dir: string,
    baseDir: string,
    directoryDocumentMap: Map<string, string>
  ): string | undefined {
    const parentDir = path.dirname(dir);

    // If parent is the base directory, use the global parent document
    if (parentDir === baseDir) {
      return this.config.parentDocumentId;
    }

    // Otherwise, use the parent directory's document
    return directoryDocumentMap.get(parentDir) || this.config.parentDocumentId;
  }

  private async importFile(
    filePath: string,
    baseDir: string,
    parentDocumentId?: string
  ): Promise<ImportResult> {
    try {
      // Parse markdown file
      const markdownFile = this.processor.parseMarkdownFile(filePath, baseDir);
      const title = this.processor.extractTitle(markdownFile);

      this.logger.info(`Importing: ${title}`);

      // Create document with rate limiting
      const document = await this.rateLimiter.executeWithRetry(
        () => this.client.createDocument({
          title,
          text: markdownFile.content,
          collectionId: this.config.collectionId!,
          parentDocumentId,
          publish: true,
        }),
        8,
        `document: ${title}`
      );

      // Upload attachments and update document
      if (markdownFile.localAttachments.length > 0) {
        this.logger.info(`Processing ${markdownFile.localAttachments.length} attachments...`);

        const attachmentMap = new Map<string, string>();

        for (const attachmentPath of markdownFile.localAttachments) {
          try {
            const attachment = await this.rateLimiter.executeWithRetry(
              () => this.client.uploadAttachment(attachmentPath, document.id),
              8,
              `attachment: ${path.basename(attachmentPath)}`
            );
            attachmentMap.set(attachmentPath, attachment.url);
          } catch (error) {
            this.logger.warn(`Failed to upload attachment: ${attachmentPath}`);
            this.logger.error('', error as Error);
          }
        }

        // Update document with new attachment URLs
        if (attachmentMap.size > 0) {
          const fileDir = path.dirname(filePath);
          const updatedContent = this.processor.replaceLocalAttachmentUrls(
            markdownFile.content,
            fileDir,
            attachmentMap
          );

          await this.rateLimiter.executeWithRetry(
            () => this.client.updateDocument(document.id, {
              text: updatedContent,
            }),
            8,
            `update document: ${title}`
          );

          this.logger.success(`Updated document with ${attachmentMap.size} attachment URLs`);
        }
      }

      this.logger.success(`Imported: ${title} (${document.id})`);

      return {
        success: true,
        file: filePath,
        documentId: document.id,
      };
    } catch (error) {
      return {
        success: false,
        file: filePath,
        error: (error as Error).message,
      };
    }
  }

  async listCollections(): Promise<void> {
    this.logger.info('Fetching collections...');

    const collections = await this.client.listCollections();

    console.log('\nAvailable Collections:\n');
    console.log('ID'.padEnd(40), 'Name');
    console.log('-'.repeat(80));

    for (const collection of collections) {
      console.log(collection.id.padEnd(40), collection.name);
    }

    console.log('\nUse --collection-id <ID> to specify a collection\n');
  }

  async listDocuments(collectionId: string): Promise<void> {
    this.logger.info(`Fetching documents for collection ${collectionId}...`);

    // Validate collection exists
    this.logger.startSpinner('Validating collection...');
    const collection = await this.client.getCollection(collectionId);
    this.logger.stopSpinner(true, 'Collection validated');

    // Get documents
    const documents = await this.client.listDocuments(collectionId);

    console.log(`\nDocuments in Collection: ${collection.name}\n`);
    console.log('ID'.padEnd(40), 'Title');
    console.log('-'.repeat(80));

    for (const doc of documents) {
      console.log(doc.id.padEnd(40), doc.title);
    }

    console.log(`\nTotal: ${documents.length} documents\n`);
  }

  async readDocument(documentId: string): Promise<void> {
    const document = await this.client.getDocument(documentId);

    console.log('\n' + '='.repeat(80));
    console.log(`Title: ${document.title}`);
    console.log(`ID: ${document.id}`);
    console.log(`Collection: ${document.collectionId}`);
    if (document.parentDocumentId) {
      console.log(`Parent Document: ${document.parentDocumentId}`);
    }
    if (document.publishedAt) {
      console.log(`Published: ${new Date(document.publishedAt).toLocaleString()}`);
    }
    console.log('='.repeat(80) + '\n');
    console.log(document.text);
    console.log('\n' + '='.repeat(80) + '\n');
  }

  async searchDocuments(query: string, collectionId?: string): Promise<void> {
    this.logger.info(`Searching for: "${query}"`);

    const documents = await this.client.searchDocuments(query, collectionId);

    if (collectionId) {
      console.log(`\nSearch Results in Collection ${collectionId}:\n`);
    } else {
      console.log('\nSearch Results (All Collections):\n');
    }

    if (!documents || documents.length === 0) {
      console.log('No results found.\n');
      return;
    }

    console.log('ID'.padEnd(40), 'Title');
    console.log('-'.repeat(80));

    for (const doc of documents) {
      const id = doc.id || 'unknown';
      const title = doc.title || '(untitled)';
      console.log(id.padEnd(40), title);
    }

    console.log(`\nTotal: ${documents.length} results\n`);
  }

  async showComments(documentId: string): Promise<void> {
    this.logger.info(`Fetching comments for document ${documentId}...`);

    const comments = await this.client.getComments(documentId);

    console.log(`\nComments for Document ${documentId}:\n`);

    if (comments.length === 0) {
      console.log('No comments found.\n');
      return;
    }

    for (const comment of comments) {
      console.log('-'.repeat(80));
      console.log(`Author: ${comment.createdBy.name}`);
      console.log(`Created: ${new Date(comment.createdAt).toLocaleString()}`);
      if (comment.updatedAt !== comment.createdAt) {
        console.log(`Updated: ${new Date(comment.updatedAt).toLocaleString()}`);
      }
      console.log('');
      console.log(comment.data.text || '(no text)');
      console.log('');
    }

    console.log('-'.repeat(80));
    console.log(`\nTotal: ${comments.length} comments\n`);
  }

  async uploadAttachment(
    documentId: string,
    filePath: string,
    name?: string,
    options?: {
      preset?: string; // e.g., "audioTranscription" for automatic transcription
    }
  ): Promise<any> {
    this.logger.info(`Uploading attachment to document ${documentId}...`);

    const attachment = await this.client.uploadAttachment(filePath, documentId, name, options);

    console.log('\nAttachment uploaded successfully:');
    console.log(`  ID: ${attachment.id}`);
    console.log(`  Name: ${attachment.name}`);
    console.log(`  URL: ${attachment.url}`);
    console.log(`  Size: ${(attachment.size / 1024).toFixed(2)} KB`);
    console.log(`  Type: ${attachment.contentType}\n`);

    return attachment;
  }

  async deleteDocument(documentId: string): Promise<void> {
    await this.client.deleteDocument(documentId);
    console.log(`\nDocument ${documentId} deleted successfully.\n`);
  }

  async moveDocument(documentId: string, collectionId?: string, parentDocumentId?: string): Promise<void> {
    const document = await this.client.moveDocument(documentId, {
      collectionId,
      parentDocumentId,
    });

    console.log('\nDocument moved successfully:');
    console.log(`  ID: ${document.id}`);
    console.log(`  Title: ${document.title}`);
    console.log(`  New Collection: ${document.collectionId}`);
    if (document.parentDocumentId) {
      console.log(`  New Parent: ${document.parentDocumentId}`);
    }
    console.log('');
  }

  async createCollection(name: string, description?: string): Promise<void> {
    const collection = await this.client.createCollection({ name, description });

    console.log('\nCollection created successfully:');
    console.log(`  ID: ${collection.id}`);
    console.log(`  Name: ${collection.name}`);
    if (collection.description) {
      console.log(`  Description: ${collection.description}`);
    }
    console.log('');
  }

  async deleteCollection(collectionId: string): Promise<void> {
    await this.client.deleteCollection(collectionId);
    console.log(`\nCollection ${collectionId} deleted successfully.\n`);
  }

  async createDocument(data: {
    title: string;
    text: string;
    collectionId: string;
    parentDocumentId?: string;
  }): Promise<any> {
    // Remove parentDocumentId if it's an empty string
    const cleanedData = { ...data };
    if (cleanedData.parentDocumentId === '') {
      delete cleanedData.parentDocumentId;
    }
    return await this.client.createDocument(cleanedData);
  }

  async updateDocument(id: string, data: {
    title?: string;
    text?: string;
    publish?: boolean;
  }): Promise<any> {
    return await this.client.updateDocument(id, data);
  }

  /**
   * Generate a human-readable URL for a document
   */
  getDocumentUrl(documentId: string): string {
    return this.client.getDocumentUrl(documentId);
  }

  /**
   * Generate a human-readable URL for a collection
   */
  getCollectionUrl(collectionId: string): string {
    return this.client.getCollectionUrl(collectionId);
  }

  /**
   * Build a human-readable document path showing hierarchy
   * Format: Collection Name/Parent Document Name/Document Name
   */
  async buildDocumentPath(documentId: string, collectionId?: string): Promise<string> {
    return await this.client.buildDocumentPath(documentId, collectionId);
  }
}
