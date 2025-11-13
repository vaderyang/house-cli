import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import chalk from 'chalk';
import { UploadJob } from './types';
import { Importer } from './importer';
import { HouseConfig } from './types';
import { ConfigManager } from './config-manager';
import { Logger } from './logger';

export class UploadQueue {
  private static queuePath = path.join(os.homedir(), '.house', 'upload-queue.json');
  private static jobs: UploadJob[] = [];

  /**
   * Load upload queue from file
   */
  static loadQueue(): UploadJob[] {
    try {
      if (fs.existsSync(this.queuePath)) {
        const queueData = fs.readFileSync(this.queuePath, 'utf8');
        const parsedQueue = JSON.parse(queueData);
        this.jobs = Array.isArray(parsedQueue) ? parsedQueue : [];
        return this.jobs;
      }
    } catch (error) {
      console.warn('Warning: Failed to load upload queue:', error);
    }

    this.jobs = [];
    return this.jobs;
  }

  /**
   * Save upload queue to file
   */
  static saveQueue(): void {
    try {
      const queueDir = path.dirname(this.queuePath);
      if (!fs.existsSync(queueDir)) {
        fs.mkdirSync(queueDir, { recursive: true });
      }
      fs.writeFileSync(this.queuePath, JSON.stringify(this.jobs, null, 2));
    } catch (error) {
      console.error('Error saving upload queue:', error);
    }
  }

  /**
   * Add a job to the queue
   */
  static addJob(job: Omit<UploadJob, 'id' | 'createdAt' | 'attempts'>): UploadJob {
    const newJob: UploadJob = {
      ...job,
      id: `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date().toISOString(),
      attempts: 0,
      status: 'pending'
    };

    this.loadQueue();
    this.jobs.push(newJob);
    this.saveQueue();

    return newJob;
  }

  /**
   * Get all pending jobs
   */
  static getPendingJobs(): UploadJob[] {
    this.loadQueue();
    return this.jobs.filter(job => job.status === 'pending' || job.status === 'failed');
  }

  /**
   * Get all jobs
   */
  static getAllJobs(): UploadJob[] {
    this.loadQueue();
    return this.jobs;
  }

  /**
   * Update job status
   */
  static updateJobStatus(jobId: string, status: UploadJob['status'], error?: string): void {
    this.loadQueue();
    const jobIndex = this.jobs.findIndex(job => job.id === jobId);

    if (jobIndex !== -1) {
      this.jobs[jobIndex].status = status;
      this.jobs[jobIndex].lastAttempt = new Date().toISOString();
      this.jobs[jobIndex].attempts += 1;

      if (error) {
        this.jobs[jobIndex].error = error;
      }

      this.saveQueue();
    }
  }

  /**
   * Mark job as completed with result
   */
  static completeJob(jobId: string, result: UploadJob['result']): void {
    this.loadQueue();
    const jobIndex = this.jobs.findIndex(job => job.id === jobId);

    if (jobIndex !== -1) {
      this.jobs[jobIndex].status = 'completed';
      this.jobs[jobIndex].result = result;
      this.jobs[jobIndex].lastAttempt = new Date().toISOString();
      this.saveQueue();
    }
  }

  /**
   * Clear all jobs from queue
   */
  static clearQueue(options: { all?: boolean; completed?: boolean; failed?: boolean; olderThanHours?: number } = {}): number {
    this.loadQueue();
    const originalCount = this.jobs.length;

    if (options.all) {
      // Clear all jobs
      this.jobs = [];
    } else if (options.completed) {
      // Clear only completed jobs
      this.jobs = this.jobs.filter(job => job.status !== 'completed');
    } else if (options.failed) {
      // Clear only failed jobs
      this.jobs = this.jobs.filter(job => job.status !== 'failed');
    } else if (options.olderThanHours) {
      // Clear jobs older than specified hours
      const cutoffTime = new Date(Date.now() - options.olderThanHours * 60 * 60 * 1000);
      this.jobs = this.jobs.filter(job => {
        const lastAttempt = job.lastAttempt ? new Date(job.lastAttempt) : new Date(job.createdAt);
        return lastAttempt > cutoffTime;
      });
    } else {
      // Default: clear only completed and failed jobs, keep pending jobs
      this.jobs = this.jobs.filter(job => job.status === 'pending' || job.status === 'processing');
    }

    this.saveQueue();
    return originalCount - this.jobs.length; // Return number of jobs cleared
  }

  /**
   * Get queue statistics
   */
  static getQueueStats(): { total: number; pending: number; processing: number; completed: number; failed: number } {
    this.loadQueue();
    const stats = {
      total: this.jobs.length,
      pending: 0,
      processing: 0,
      completed: 0,
      failed: 0
    };

    for (const job of this.jobs) {
      stats[job.status]++;
    }

    return stats;
  }

  /**
   * Delete completed or failed jobs
   */
  static cleanupJobs(olderThanHours: number = 24): void {
    this.loadQueue();
    const cutoffTime = new Date(Date.now() - olderThanHours * 60 * 60 * 1000);

    this.jobs = this.jobs.filter(job => {
      if (job.status === 'completed' || job.status === 'failed') {
        const lastAttempt = job.lastAttempt ? new Date(job.lastAttempt) : new Date(job.createdAt);
        return lastAttempt > cutoffTime;
      }
      return true;
    });

    this.saveQueue();
  }

  /**
   * Process pending jobs
   */
  static async processPendingJobs(verbose: boolean = false): Promise<void> {
    const pendingJobs = this.getPendingJobs();

    if (pendingJobs.length === 0) {
      if (verbose) {
        console.log('No pending upload jobs.');
      }
      return;
    }

    const logger = new Logger(verbose);
    console.log(`\n🔄 Processing ${pendingJobs.length} pending upload jobs...\n`);

    for (const job of pendingJobs) {
      if (job.attempts >= job.maxAttempts) {
        console.log(chalk.yellow(`⚠️  Skipping job ${job.id} - max attempts reached`));
        continue;
      }

      console.log(`Processing job ${job.id} (${job.type}) - Attempt ${job.attempts + 1}/${job.maxAttempts}`);

      try {
        await this.processJob(job);
        console.log(chalk.green(`✅ Job ${job.id} completed successfully`));
      } catch (error) {
        const errorMsg = (error as Error).message;
        console.log(chalk.red(`❌ Job ${job.id} failed: ${errorMsg}`));
        this.updateJobStatus(job.id, 'failed', errorMsg);
      }
    }

    // Clean up old jobs
    this.cleanupJobs();
  }

  /**
   * Process a single job
   */
  private static async processJob(job: UploadJob): Promise<void> {
    this.updateJobStatus(job.id, 'processing');

    // Load profile for this job
    const profile = ConfigManager.getProfile(job.profile);
    if (!profile) {
      throw new Error(`Profile "${job.profile}" not found`);
    }

    const config: HouseConfig = {
      apiKey: profile.apiKey,
      baseUrl: profile.baseUrl,
      verbose: false,
    };

    const importer = new Importer(config);

    if (job.type === 'document') {
      // Create document
      const document = await importer.createDocument({
        title: job.data.title!,
        text: job.data.text!,
        collectionId: job.data.collectionId!,
        parentDocumentId: job.data.parentDocumentId,
      });

      // Display human-readable document URL and path
      const documentUrl = importer.getDocumentUrl(document.id);
      console.log(chalk.green(`    Document created: ${documentUrl}`));

      // Build and display document path
      const documentPath = await importer.buildDocumentPath(document.id, job.data.collectionId!);
      console.log(chalk.cyan(`   📍 Path: ${documentPath}`));

      this.completeJob(job.id, {
        documentId: document.id,
      });
    } else if (job.type === 'attachment') {
      // Upload attachment
      if (!job.data.filePath || !fs.existsSync(job.data.filePath)) {
        throw new Error(`File not found: ${job.data.filePath}`);
      }

      const attachment = await importer.uploadAttachment(
        job.data.documentId!,
        job.data.filePath,
        job.data.fileName,
        job.data.preset ? { preset: job.data.preset } : undefined
      );

      // Update document to include attachment link if it's an audio file
      if (job.data.fileName && job.data.fileName.endsWith('.mp3')) {
        const stats = fs.statSync(job.data.filePath);
        const updatedText = `## 🎵 Recording\n\n[${job.data.fileName} ${attachment.size}](${attachment.url})`;
        await importer.updateDocument(job.data.documentId!, { text: updatedText });
      }

      // Display document URL for attachment upload
      const documentUrl = importer.getDocumentUrl(job.data.documentId!);
      console.log(chalk.green(`   📎 Attachment uploaded to: ${documentUrl}`));

      // Build and display document path
      const documentPath = await importer.buildDocumentPath(job.data.documentId!);
      console.log(chalk.cyan(`   📍 Path: ${documentPath}`));

      this.completeJob(job.id, {
        attachmentId: attachment.id,
        url: attachment.url,
      });
    }
  }

  /**
   * Add recording job to queue (when server is unavailable)
   */
  static addRecordingJob(options: {
    title: string;
    text: string;
    collectionId: string;
    parentDocumentId?: string;
    filePath: string;
    fileName: string;
    profile: string;
    preset?: string; // e.g., "audioTranscription"
  }): UploadJob {
    // Add document job
    const savedDocumentJob = this.addJob({
      type: 'document',
      status: 'pending',
      maxAttempts: 5,
      profile: options.profile,
      data: {
        title: options.title,
        text: options.text,
        collectionId: options.collectionId,
        parentDocumentId: options.parentDocumentId,
      }
    });

    // Add attachment job
    return this.addJob({
      type: 'attachment',
      status: 'pending',
      maxAttempts: 5,
      profile: options.profile,
      data: {
        filePath: options.filePath,
        fileName: options.fileName,
        documentId: 'PENDING_DOCUMENT_ID', // Will be updated after document job completes
        preset: options.preset,
      }
    });
  }
}