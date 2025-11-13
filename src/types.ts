export interface HouseConfig {
  apiKey: string;
  baseUrl: string;
  collectionId?: string;
  parentDocumentId?: string;
  verbose: boolean;
  requestsPerMinute?: number; // Rate limit: requests per minute (default: 600)
  retryOnRateLimit?: boolean; // Retry when rate limited (default: true)
  stripTags?: string[]; // XML/HTML tags to strip from markdown (e.g., ['cite', 'comment'])
  replacements?: Array<{ from: string; to: string }>; // Text replacements (applied before stripping)
  allowDangerousOperations?: boolean; // Enable dangerous operations like delete/move (default: false)
}

export interface HouseProfile {
  name: string;
  baseUrl: string;
  apiKey: string;
  defaultCollection?: string;
  defaultParentDocument?: string;
  isDefault?: boolean;
}

export interface HouseConfigFile {
  version: string;
  defaultProfile: string;
  profiles: Record<string, HouseProfile>;
}

export interface UploadJob {
  id: string;
  type: 'attachment' | 'document';
  status: 'pending' | 'processing' | 'completed' | 'failed';
  createdAt: string;
  lastAttempt?: string;
  attempts: number;
  maxAttempts: number;
  profile: string;
  data: {
    // Document upload data
    title?: string;
    text?: string;
    collectionId?: string;
    parentDocumentId?: string;
    // Attachment upload data
    filePath?: string;
    fileName?: string;
    documentId?: string;
    // Transcription options
    preset?: string; // e.g., "audioTranscription"
  };
  result?: {
    documentId?: string;
    attachmentId?: string;
    url?: string;
  };
  error?: string;
}

export interface RecordingConfig {
  collectionId: string;
  parentDocumentId?: string;
}

export interface HouseCollection {
  id: string;
  name: string;
  description?: string;
}

export interface HouseDocument {
  id: string;
  title: string;
  text: string;
  collectionId: string;
  parentDocumentId?: string;
  publishedAt?: string;
}

export interface HouseAttachment {
  id: string;
  documentId: string;
  contentType: string;
  name: string;
  size: number;
  url: string;
}

export interface MarkdownFile {
  path: string;
  relativePath: string;
  content: string;
  frontmatter?: Record<string, any>;
  localAttachments: string[];
}

export interface ImportResult {
  success: boolean;
  file: string;
  documentId?: string;
  error?: string;
}

export interface HouseComment {
  id: string;
  documentId: string;
  createdAt: string;
  updatedAt: string;
  createdBy: {
    id: string;
    name: string;
  };
  data: {
    text?: string;
  };
}

export interface MoveDocumentParams {
  collectionId?: string;
  parentDocumentId?: string;
}
