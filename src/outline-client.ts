import FormData from 'form-data';
import * as fs from 'fs';
import * as path from 'path';
import { Readable } from 'stream';
import mime from 'mime-types';
import {
  HouseConfig,
  HouseCollection,
  HouseDocument,
  HouseAttachment,
  HouseComment,
  MoveDocumentParams,
} from './types';
import { Logger } from './logger';

export class HouseClient {
  private config: HouseConfig;
  private logger: Logger;

  constructor(config: HouseConfig, logger: Logger) {
    this.config = config;
    this.logger = logger;
  }

  /**
   * Generate a human-readable URL for a document
   */
  getDocumentUrl(documentId: string): string {
    return `${this.config.baseUrl}/doc/${documentId}`;
  }

  /**
   * Generate a human-readable URL for a collection
   */
  getCollectionUrl(collectionId: string): string {
    return `${this.config.baseUrl}/collection/${collectionId}`;
  }

  /**
   * Build a human-readable document path showing hierarchy
   * Format: Collection Name/Parent Document Name/Document Name
   */
  async buildDocumentPath(documentId: string, collectionId?: string): Promise<string> {
    try {
      // Get document details
      const document = await this.getDocument(documentId);
      const pathParts: string[] = [];

      // Get and add collection name
      const collection = await this.getCollection(collectionId || document.collectionId);
      pathParts.push(collection.name);

      // If there's a parent document, get its title and add to path
      if (document.parentDocumentId) {
        const parentDocument = await this.getDocument(document.parentDocumentId);
        pathParts.push(parentDocument.title);
      }

      // Add the current document title
      pathParts.push(document.title);

      return pathParts.join('/');
    } catch (error) {
      this.logger.warn(`Failed to build document path: ${(error as Error).message}`);
      // Fallback to just the document title if hierarchy lookup fails
      try {
        const document = await this.getDocument(documentId);
        return document.title;
      } catch {
        return 'Unknown Document';
      }
    }
  }

  private async fetch(endpoint: string, options: RequestInit = {}): Promise<any> {
    const url = `${this.config.baseUrl}${endpoint}`;

    this.logger.info(`API Request: ${options.method || 'GET'} ${url}`);

    const headers = {
      'Authorization': `Bearer ${this.config.apiKey}`,
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.config.verbose) {
      this.logger.info(`Request headers: ${JSON.stringify(Object.keys(headers))}`);
      if (options.body) {
        this.logger.info(`Request body: ${options.body}`);
      }
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const text = await response.text();
      if (this.config.verbose) {
        this.logger.error('Response failed', new Error(`Status: ${response.status}, Body: ${text}`));
      }
      throw new Error(`API Error (${response.status}): ${text}`);
    }

    return response.json();
  }

  async listCollections(): Promise<HouseCollection[]> {
    this.logger.info('Fetching collections...');
    const result = await this.fetch('/api/collections.list', {
      method: 'POST',
    });
    return result.data || [];
  }

  async getCollection(id: string): Promise<HouseCollection> {
    this.logger.info(`Fetching collection ${id}...`);
    const result = await this.fetch('/api/collections.info', {
      method: 'POST',
      body: JSON.stringify({ id }),
    });
    return result.data;
  }

  async createDocument(data: {
    title: string;
    text: string;
    collectionId: string;
    parentDocumentId?: string;
    publish?: boolean;
  }): Promise<HouseDocument> {
    this.logger.info(`Creating document: ${data.title}`);

    const result = await this.fetch('/api/documents.create', {
      method: 'POST',
      body: JSON.stringify({
        ...data,
        publish: data.publish !== false,
      }),
    });

    this.logger.success(`Document created: ${result.data.id}`);
    return result.data;
  }

  async updateDocument(id: string, data: {
    title?: string;
    text?: string;
    publish?: boolean;
  }): Promise<HouseDocument> {
    this.logger.info(`Updating document: ${id}`);

    const result = await this.fetch('/api/documents.update', {
      method: 'POST',
      body: JSON.stringify({
        id,
        ...data,
      }),
    });

    return result.data;
  }

  async uploadAttachment(
    filePath: string,
    documentId: string,
    name?: string,
    options?: {
      preset?: string; // e.g., "audioTranscription" for automatic transcription
    }
  ): Promise<HouseAttachment> {
    const fileName = name || path.basename(filePath);
    const contentType = mime.lookup(filePath) || 'application/octet-stream';

    this.logger.info(`Uploading attachment: ${fileName} (${contentType})`);

    // Verify file exists and get size
    const stats = fs.statSync(filePath);
    this.logger.info(`File size: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);

    // Step 1: Request upload credentials from Outline API
    this.logger.info('Requesting upload credentials...');

    // Build request body with optional preset for transcription
    const requestBody: any = {
      name: fileName,
      documentId,
      contentType,
      size: stats.size,
    };

    // Add preset if provided (e.g., "audioTranscription" for automatic transcription)
    if (options?.preset) {
      requestBody.preset = options.preset;
      this.logger.info(`Using preset: ${options.preset}`);
    }

    const createResponse = await this.fetch('/api/attachments.create', {
      method: 'POST',
      body: JSON.stringify(requestBody),
    });

    const { data } = createResponse;
    const { uploadUrl, form: uploadForm, attachment } = data;

    this.logger.info(`Upload URL received: ${uploadUrl}`);
    if (uploadForm) {
      this.logger.info(`Upload form data: ${JSON.stringify(uploadForm)}`);
    }

    // Step 2: Upload the actual file to the provided URL
    // Handle both absolute URLs (S3, etc.) and relative URLs (local storage)
    const finalUploadUrl = uploadUrl.startsWith('http')
      ? uploadUrl
      : `${this.config.baseUrl}${uploadUrl}`;

    this.logger.info(`Final upload URL: ${finalUploadUrl}`);

    // Step 2: Upload file to storage using the presigned form data
    const form = new FormData();

    // For local storage, we may need to add the token to the form data
    const isLocalStorage = !uploadUrl.startsWith('http');

    // Add the token as a form field for local storage
    if (isLocalStorage) {
      form.append('token', this.config.apiKey);
      this.logger.info('Adding token to form data for local storage');
    }

    if (uploadForm) {
      Object.entries(uploadForm).forEach(([key, value]) => {
        // For local storage, include all fields from the server
        if (isLocalStorage) {
          form.append(key, String(value));
          if (this.config.verbose && value !== '') {
            this.logger.info(`Adding form field: ${key} = ${value}`);
          }
        } else {
          // For S3, include all fields
          form.append(key, String(value));
        }
      });
    }

    // Add the actual file LAST (must be last per AWS S3 / storage provider requirements)
    form.append('file', fs.createReadStream(filePath), {
      filename: fileName,
      contentType,
    });

    this.logger.info('Uploading file to storage...');

    // For S3, don't add Authorization header - the presigned URL handles auth
    // For local storage, the token is in the form data
    const uploadHeaders: any = { ...form.getHeaders() };

    if (this.config.verbose) {
      this.logger.info(`Upload headers: ${JSON.stringify(Object.keys(uploadHeaders))}`);
      this.logger.info(`Form boundary: ${uploadHeaders['content-type']}`);
    }

    // Important: form-data needs to be properly converted to a buffer for fetch
    // The form-data library provides a getBuffer method for this
    const formBuffer = await new Promise<Buffer>((resolve, reject) => {
      form.getLength((err: Error | null, length: number) => {
        if (err) {
          reject(err);
          return;
        }

        if (this.config.verbose) {
          this.logger.info(`Form content length: ${length} bytes`);
        }

        const buffers: Buffer[] = [];
        form.on('data', (chunk: any) => {
          // Ensure chunk is a Buffer
          const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          buffers.push(buffer);
        });

        form.on('end', () => {
          const finalBuffer = Buffer.concat(buffers);
          if (this.config.verbose) {
            this.logger.info(`Form buffer size: ${finalBuffer.length} bytes`);
          }
          resolve(finalBuffer);
        });

        form.on('error', reject);

        // Important: Resume the stream to start emitting data
        form.resume();
      });
    });

    const uploadResponse = await fetch(finalUploadUrl, {
      method: 'POST',
      headers: uploadHeaders,
      body: formBuffer,
    });

    if (!uploadResponse.ok) {
      const text = await uploadResponse.text();
      if (this.config.verbose) {
        this.logger.error('Upload failed response', new Error(`Status: ${uploadResponse.status}, Body: ${text}`));
        this.logger.error('Response headers', new Error(JSON.stringify(Object.fromEntries(uploadResponse.headers.entries()))));
      }
      throw new Error(`File upload to storage failed (${uploadResponse.status}): ${text}`);
    }

    this.logger.success(`Attachment uploaded: ${attachment.url}`);
    return attachment;
  }

  async listDocuments(collectionId: string): Promise<HouseDocument[]> {
    this.logger.info(`Fetching documents for collection ${collectionId}...`);

    const result = await this.fetch('/api/documents.list', {
      method: 'POST',
      body: JSON.stringify({
        collectionId,
      }),
    });

    return result.data || [];
  }

  async searchDocuments(query: string, collectionId?: string): Promise<HouseDocument[]> {
    this.logger.info(`Searching documents: ${query}`);

    const result = await this.fetch('/api/documents.search', {
      method: 'POST',
      body: JSON.stringify({
        query,
        ...(collectionId && { collectionId }),
      }),
    });

    // The search API returns an array of search result objects with a 'document' property
    // Structure: [{ ranking: number, context: string, document: HouseDocument }, ...]
    if (Array.isArray(result)) {
      return result.map((item: any) => item.document || item);
    }
    if (result.data && Array.isArray(result.data)) {
      return result.data.map((item: any) => item.document || item);
    }
    if (result.data && result.data.documents && Array.isArray(result.data.documents)) {
      return result.data.documents;
    }

    this.logger.warn('Unexpected search response structure');
    return [];
  }

  async getDocument(id: string): Promise<HouseDocument> {
    this.logger.info(`Fetching document ${id}...`);

    const result = await this.fetch('/api/documents.info', {
      method: 'POST',
      body: JSON.stringify({ id }),
    });

    return result.data;
  }

  async getComments(documentId: string): Promise<HouseComment[]> {
    this.logger.info(`Fetching comments for document ${documentId}...`);

    const result = await this.fetch('/api/comments.list', {
      method: 'POST',
      body: JSON.stringify({ documentId }),
    });

    return result.data || [];
  }

  async deleteDocument(id: string): Promise<void> {
    if (!this.config.allowDangerousOperations) {
      throw new Error('Dangerous operations are disabled. Use --allow-dangerous-operations to enable.');
    }

    this.logger.info(`Deleting document ${id}...`);

    await this.fetch('/api/documents.delete', {
      method: 'POST',
      body: JSON.stringify({ id }),
    });

    this.logger.success(`Document deleted: ${id}`);
  }

  async moveDocument(id: string, params: MoveDocumentParams): Promise<HouseDocument> {
    if (!this.config.allowDangerousOperations) {
      throw new Error('Dangerous operations are disabled. Use --allow-dangerous-operations to enable.');
    }

    this.logger.info(`Moving document ${id}...`);

    const result = await this.fetch('/api/documents.move', {
      method: 'POST',
      body: JSON.stringify({
        id,
        ...params,
      }),
    });

    this.logger.success(`Document moved: ${id}`);
    return result.data;
  }

  async createCollection(data: {
    name: string;
    description?: string;
    color?: string;
    icon?: string;
  }): Promise<HouseCollection> {
    if (!this.config.allowDangerousOperations) {
      throw new Error('Dangerous operations are disabled. Use --allow-dangerous-operations to enable.');
    }

    this.logger.info(`Creating collection: ${data.name}`);

    const result = await this.fetch('/api/collections.create', {
      method: 'POST',
      body: JSON.stringify(data),
    });

    this.logger.success(`Collection created: ${result.data.id}`);
    return result.data;
  }

  async deleteCollection(id: string): Promise<void> {
    if (!this.config.allowDangerousOperations) {
      throw new Error('Dangerous operations are disabled. Use --allow-dangerous-operations to enable.');
    }

    this.logger.info(`Deleting collection ${id}...`);

    await this.fetch('/api/collections.delete', {
      method: 'POST',
      body: JSON.stringify({ id }),
    });

    this.logger.success(`Collection deleted: ${id}`);
  }
}
