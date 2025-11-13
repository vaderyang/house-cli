#!/usr/bin/env node

import { Command } from 'commander';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { HouseConfig, HouseProfile } from './types';
import { Importer } from './importer';
import { AudioRecorder } from './recorder';
import { Logger } from './logger';
import { ConfigManager } from './config-manager';
import chalk from 'chalk';

// Load environment variables as fallback
dotenv.config();

/**
 * Create HouseConfig from profile and CLI options
 */
function createConfig(options: any): HouseConfig {
  let profile: HouseProfile | null = null;

  // Try to load profile if specified
  if (options.profile) {
    profile = ConfigManager.getProfile(options.profile);
    if (!profile) {
      console.error(chalk.red(`Error: Profile "${options.profile}" not found`));
      console.log('Available profiles:');
      const profiles = ConfigManager.listProfiles();
      profiles.forEach(p => {
        const marker = p.isDefault ? ' (default)' : '';
        console.log(`  ${p.name}${marker} - ${p.profile.name}`);
      });
      process.exit(1);
    }
  } else if (ConfigManager.configExists()) {
    // Use default profile if no profile specified and config exists
    profile = ConfigManager.getProfile();
  }

  // Build config with priority: CLI options > profile > environment variables > default
  return {
    apiKey: options.apiKey || profile?.apiKey || process.env.HOUSE_API_KEY || '',
    baseUrl: options.baseUrl || profile?.baseUrl || process.env.HOUSE_BASE_URL || 'https://house.netis.com',
    collectionId: options.collectionId || profile?.defaultCollection || process.env.DEFAULT_RECORDING_COLLECTION,
    parentDocumentId: options.parentDocumentId || profile?.defaultParentDocument || process.env.DEFAULT_RECORDING_PARENT,
    verbose: options.verbose || false,
    allowDangerousOperations: options.allowDangerousOperations || false,
  };
}

const program = new Command();

program
  .name('house')
  .description('House knowledge base command line tool')
  .version('1.0.0')
  .option('--profile <name>', 'Profile to use (from ~/.house/house.conf)')
  .option('--api-key <key>', 'House API key (overrides profile)')
  .option('--base-url <url>', 'House base URL (overrides profile)')
  .option('-v, --verbose', 'Show verbose output', false);

program
  .command('import')
  .description('Import markdown files from a directory')
  .argument('[directory]', 'Directory to scan for markdown files', '.')
  .option('-c, --collection-id <id>', 'Collection ID to import into')
  .option('-p, --parent-document-id <id>', 'Parent document ID (optional)')
  .option('--rate-limit <number>', 'Requests per minute (default: 600)', '600')
  .option('--no-retry', 'Disable retry on rate limit errors')
  .option('--replace <pairs...>', 'Text replacements in format "from:to" (e.g., "BPC-X:BPC" "old:new")')
  .option('--strip-tags <tags>', 'Comma-separated list of XML/HTML tags to strip (e.g., cite,comment)')
  .action(async (directory: string, options: any, command: any) => {
    try {
      // Merge global options with command-specific options
      const globalOptions = command.parent?.opts() || {};
      const mergedOptions = { ...globalOptions, ...options };

      // Parse replacements from "from:to" format
      let replacements: Array<{ from: string; to: string }> | undefined;
      if (options.replace && Array.isArray(options.replace)) {
        replacements = options.replace.map((pair: string) => {
          const [from, ...toParts] = pair.split(':');
          const to = toParts.join(':'); // Handle cases where 'to' contains ':'
          if (!from || to === undefined) {
            console.error(chalk.red(`Invalid replacement format: "${pair}". Expected "from:to"`));
            process.exit(1);
          }
          return { from, to };
        });
      }

      const config = createConfig(mergedOptions);

      // Add import-specific options
      config.requestsPerMinute = parseInt(options.rateLimit, 10);
      config.retryOnRateLimit = options.retry !== false;
      config.replacements = replacements;
      config.stripTags = options.stripTags ? options.stripTags.split(',').map((t: string) => t.trim()) : undefined;

      // Validate required config
      if (!config.apiKey) {
        console.error(chalk.red('Error: API key is required'));
        console.error('Set HOUSE_API_KEY environment variable or use --api-key option');
        process.exit(1);
      }

      if (!config.baseUrl) {
        console.error(chalk.red('Error: Base URL is required'));
        console.error('Set HOUSE_BASE_URL environment variable or use --base-url option');
        process.exit(1);
      }

      // Resolve directory path
      const resolvedDir = path.resolve(process.cwd(), directory);

      console.log(chalk.cyan('\n🏠 House - House CLI Utility\n'));
      console.log(chalk.gray(`Directory: ${resolvedDir}`));
      console.log(chalk.gray(`Base URL: ${config.baseUrl}`));
      console.log(chalk.gray(`Collection: ${config.collectionId || 'Not specified'}`));
      if (config.parentDocumentId) {
        console.log(chalk.gray(`Parent Document: ${config.parentDocumentId}`));
      }
      console.log('');

      const importer = new Importer(config);
      await importer.import(resolvedDir);
    } catch (error) {
      console.error(chalk.red('\nImport failed:'), (error as Error).message);
      if (options.verbose && error instanceof Error) {
        console.error(chalk.gray(error.stack));
      }
      process.exit(1);
    }
  });

program
  .command('collections')
  .description('List available collections')
  .action(async (options: any, command: any) => {
    try {
      // Merge global options with command-specific options
      const globalOptions = command.parent?.opts() || {};
      const mergedOptions = { ...globalOptions, ...options };

      const config = createConfig(mergedOptions);

      // Validate required config
      if (!config.apiKey) {
        console.error(chalk.red('Error: API key is required'));
        console.error('Set HOUSE_API_KEY environment variable or use --api-key option');
        process.exit(1);
      }

      if (!config.baseUrl) {
        console.error(chalk.red('Error: Base URL is required'));
        console.error('Set HOUSE_BASE_URL environment variable or use --base-url option');
        process.exit(1);
      }

      console.log(chalk.cyan('\n🏠 House - House CLI Utility\n'));

      const importer = new Importer(config);
      await importer.listCollections();
    } catch (error) {
      console.error(chalk.red('\nFailed to list collections:'), (error as Error).message);
      if (options.verbose && error instanceof Error) {
        console.error(chalk.gray(error.stack));
      }
      process.exit(1);
    }
  });

program
  .command('documents')
  .description('List documents in a collection')
  .argument('<collection-id>', 'Collection ID to list documents from')
  .action(async (collectionId: string, options: any, command: any) => {
    // Merge global options with command-specific options
    const globalOptions = command.parent?.opts() || {};
    const mergedOptions = { ...globalOptions, ...options };

    try {
      const config = createConfig(mergedOptions);

      // Validate required config
      if (!config.apiKey) {
        console.error(chalk.red('Error: API key is required'));
        console.error('Set HOUSE_API_KEY environment variable or use --api-key option');
        process.exit(1);
      }

      if (!config.baseUrl) {
        console.error(chalk.red('Error: Base URL is required'));
        console.error('Set HOUSE_BASE_URL environment variable or use --base-url option');
        process.exit(1);
      }

      console.log(chalk.cyan('\n🏠 House - House CLI Utility\n'));

      const importer = new Importer(config);
      await importer.listDocuments(collectionId);
    } catch (error) {
      console.error(chalk.red('\nFailed to list documents:'), (error as Error).message);
      if (mergedOptions.verbose && error instanceof Error) {
        console.error(chalk.gray(error.stack));
      }
      process.exit(1);
    }
  });

program
  .command('read')
  .description('Read and display a document')
  .argument('<document-id>', 'Document ID to read')
  .action(async (documentId: string, options: any, command: any) => {
    // Merge global options with command-specific options
    const globalOptions = command.parent?.opts() || {};
    const mergedOptions = { ...globalOptions, ...options };

    try {
      const config = createConfig(mergedOptions);

      if (!config.apiKey || !config.baseUrl) {
        console.error(chalk.red('Error: API key and base URL are required'));
        process.exit(1);
      }

      const importer = new Importer(config);
      await importer.readDocument(documentId);
    } catch (error) {
      console.error(chalk.red('\nFailed to read document:'), (error as Error).message);
      if (mergedOptions.verbose && error instanceof Error) {
        console.error(chalk.gray(error.stack));
      }
      process.exit(1);
    }
  });

program
  .command('search')
  .description('Search for documents')
  .argument('<query>', 'Search query')
  .option('-c, --collection-id <id>', 'Limit search to specific collection')
  .action(async (query: string, options: any, command: any) => {
    // Merge global options with command-specific options
    const globalOptions = command.parent?.opts() || {};
    const mergedOptions = { ...globalOptions, ...options };

    try {
      const config = createConfig(mergedOptions);

      if (!config.apiKey || !config.baseUrl) {
        console.error(chalk.red('Error: API key and base URL are required'));
        process.exit(1);
      }

      const importer = new Importer(config);
      await importer.searchDocuments(query, options.collectionId);
    } catch (error) {
      console.error(chalk.red('\nSearch failed:'), (error as Error).message);
      if (mergedOptions.verbose && error instanceof Error) {
        console.error(chalk.gray(error.stack));
      }
      process.exit(1);
    }
  });

program
  .command('comments')
  .description('Show comments on a document')
  .argument('<document-id>', 'Document ID to show comments for')
  .action(async (documentId: string, options: any, command: any) => {
    // Merge global options with command-specific options
    const globalOptions = command.parent?.opts() || {};
    const mergedOptions = { ...globalOptions, ...options };

    try {
      const config = createConfig(mergedOptions);

      if (!config.apiKey || !config.baseUrl) {
        console.error(chalk.red('Error: API key and base URL are required'));
        process.exit(1);
      }

      const importer = new Importer(config);
      await importer.showComments(documentId);
    } catch (error) {
      console.error(chalk.red('\nFailed to fetch comments:'), (error as Error).message);
      if (mergedOptions.verbose && error instanceof Error) {
        console.error(chalk.gray(error.stack));
      }
      process.exit(1);
    }
  });

program
  .command('upload-attachment')
  .description('Upload an attachment to a document')
  .argument('<document-id>', 'Document ID to upload attachment to')
  .argument('<file-path>', 'Path to file to upload')
  .option('-n, --name <name>', 'Custom name for attachment')
  .action(async (documentId: string, filePath: string, options: any, command: any) => {
    // Merge global options with command-specific options
    const globalOptions = command.parent?.opts() || {};
    const mergedOptions = { ...globalOptions, ...options };

    try {
      const config = createConfig(mergedOptions);

      if (!config.apiKey || !config.baseUrl) {
        console.error(chalk.red('Error: API key and base URL are required'));
        process.exit(1);
      }

      const importer = new Importer(config);
      await importer.uploadAttachment(documentId, path.resolve(filePath), options.name);
    } catch (error) {
      console.error(chalk.red('\nFailed to upload attachment:'), (error as Error).message);
      if (mergedOptions.verbose && error instanceof Error) {
        console.error(chalk.gray(error.stack));
      }
      process.exit(1);
    }
  });

// Dangerous operations
program
  .command('delete-document')
  .description('Delete a document (dangerous operation)')
  .argument('<document-id>', 'Document ID to delete')
  .option('--allow-dangerous-operations', 'Enable dangerous operations', false)
  .action(async (documentId: string, options: any, command: any) => {
    // Merge global options with command-specific options
    const globalOptions = command.parent?.opts() || {};
    const mergedOptions = { ...globalOptions, ...options };

    try {
      const config = createConfig(mergedOptions);
      config.allowDangerousOperations = options.allowDangerousOperations;

      if (!config.apiKey || !config.baseUrl) {
        console.error(chalk.red('Error: API key and base URL are required'));
        process.exit(1);
      }

      if (!config.allowDangerousOperations) {
        console.error(chalk.red('Error: This is a dangerous operation.'));
        console.error(chalk.yellow('Use --allow-dangerous-operations to enable.'));
        process.exit(1);
      }

      const importer = new Importer(config);
      await importer.deleteDocument(documentId);
    } catch (error) {
      console.error(chalk.red('\nFailed to delete document:'), (error as Error).message);
      if (mergedOptions.verbose && error instanceof Error) {
        console.error(chalk.gray(error.stack));
      }
      process.exit(1);
    }
  });

program
  .command('move-document')
  .description('Move a document to a different collection or parent (dangerous operation)')
  .argument('<document-id>', 'Document ID to move')
  .option('-c, --collection-id <id>', 'New collection ID')
  .option('-p, --parent-document-id <id>', 'New parent document ID')
  .option('--allow-dangerous-operations', 'Enable dangerous operations', false)
  .action(async (documentId: string, options: any, command: any) => {
    // Merge global options with command-specific options
    const globalOptions = command.parent?.opts() || {};
    const mergedOptions = { ...globalOptions, ...options };

    try {
      const config = createConfig(mergedOptions);
      config.allowDangerousOperations = options.allowDangerousOperations;

      if (!config.apiKey || !config.baseUrl) {
        console.error(chalk.red('Error: API key and base URL are required'));
        process.exit(1);
      }

      if (!config.allowDangerousOperations) {
        console.error(chalk.red('Error: This is a dangerous operation.'));
        console.error(chalk.yellow('Use --allow-dangerous-operations to enable.'));
        process.exit(1);
      }

      if (!options.collectionId && !options.parentDocumentId) {
        console.error(chalk.red('Error: Must specify at least one of --collection-id or --parent-document-id'));
        process.exit(1);
      }

      const importer = new Importer(config);
      await importer.moveDocument(documentId, options.collectionId, options.parentDocumentId);
    } catch (error) {
      console.error(chalk.red('\nFailed to move document:'), (error as Error).message);
      if (mergedOptions.verbose && error instanceof Error) {
        console.error(chalk.gray(error.stack));
      }
      process.exit(1);
    }
  });

program
  .command('create-collection')
  .description('Create a new collection (dangerous operation)')
  .argument('<name>', 'Collection name')
  .option('-d, --description <text>', 'Collection description')
  .option('--allow-dangerous-operations', 'Enable dangerous operations', false)
  .action(async (name: string, options: any, command: any) => {
    // Merge global options with command-specific options
    const globalOptions = command.parent?.opts() || {};
    const mergedOptions = { ...globalOptions, ...options };

    try {
      const config = createConfig(mergedOptions);
      config.allowDangerousOperations = options.allowDangerousOperations;

      if (!config.apiKey || !config.baseUrl) {
        console.error(chalk.red('Error: API key and base URL are required'));
        process.exit(1);
      }

      if (!config.allowDangerousOperations) {
        console.error(chalk.red('Error: This is a dangerous operation.'));
        console.error(chalk.yellow('Use --allow-dangerous-operations to enable.'));
        process.exit(1);
      }

      const importer = new Importer(config);
      await importer.createCollection(name, options.description);
    } catch (error) {
      console.error(chalk.red('\nFailed to create collection:'), (error as Error).message);
      if (mergedOptions.verbose && error instanceof Error) {
        console.error(chalk.gray(error.stack));
      }
      process.exit(1);
    }
  });

program
  .command('delete-collection')
  .description('Delete a collection (dangerous operation)')
  .argument('<collection-id>', 'Collection ID to delete')
  .option('--allow-dangerous-operations', 'Enable dangerous operations', false)
  .action(async (collectionId: string, options: any, command: any) => {
    // Merge global options with command-specific options
    const globalOptions = command.parent?.opts() || {};
    const mergedOptions = { ...globalOptions, ...options };

    try {
      const config = createConfig(mergedOptions);
      config.allowDangerousOperations = options.allowDangerousOperations;

      if (!config.apiKey || !config.baseUrl) {
        console.error(chalk.red('Error: API key and base URL are required'));
        process.exit(1);
      }

      if (!config.allowDangerousOperations) {
        console.error(chalk.red('Error: This is a dangerous operation.'));
        console.error(chalk.yellow('Use --allow-dangerous-operations to enable.'));
        process.exit(1);
      }

      const importer = new Importer(config);
      await importer.deleteCollection(collectionId);
    } catch (error) {
      console.error(chalk.red('\nFailed to delete collection:'), (error as Error).message);
      if (mergedOptions.verbose && error instanceof Error) {
        console.error(chalk.gray(error.stack));
      }
      process.exit(1);
    }
  });

// Recording commands
program
  .command('record')
  .description('Record audio (mic + system audio) and upload to House')
  .option('-t, --title <title>', 'Document title (defaults to timestamp)')
  .option('-d, --duration <seconds>', 'Recording duration in seconds (Shift+Backspace to stop if not specified)')
  .option('--collection-id <id>', 'Collection ID (or set DEFAULT_RECORDING_COLLECTION)')
  .option('--parent-document-id <id>', 'Parent document ID (or set DEFAULT_RECORDING_PARENT)')
  .option('--keep-file', 'Keep the recording file after upload', false)
  .option('--mic-device <device>', 'Microphone device index')
  .option('--system-device <device>', 'System audio device index (BlackHole)')
  .option('--sample-rate <rate>', 'Sample rate in Hz (default: 44100)', '44100')
  .option('--bitrate <rate>', 'MP3 bitrate (default: 192k)', '192k')
  .option('--transcribe', 'Enable automatic audio transcription (default: enabled)', true)
  .option('--no-transcribe', 'Disable automatic audio transcription')
  .action(async (options: any, command: any) => {
    // Merge global options with command-specific options
    const globalOptions = command.parent?.opts() || {};
    const mergedOptions = { ...globalOptions, ...options };

    try {
      const config = createConfig(mergedOptions);

      if (!config.apiKey || !config.baseUrl) {
        console.error(chalk.red('Error: API key and base URL are required'));
        process.exit(1);
      }

      const collectionId = options.collectionId || config.collectionId;
      // Only use profile default if option is undefined (not provided), allow empty string to override
      const parentDocumentId = options.parentDocumentId !== undefined
        ? options.parentDocumentId
        : config.parentDocumentId;

      if (!collectionId) {
        console.error(chalk.red('Error: Collection ID is required'));
        console.error('Use --collection-id or set default collection in profile');
        process.exit(1);
      }

      console.log(chalk.cyan('\n🎙️  House Audio Recorder\n'));

      const logger = new Logger(mergedOptions.verbose);
      const recorder = new AudioRecorder(logger);

      // Record audio
      const result = await recorder.record({
        duration: options.duration ? parseInt(options.duration, 10) : undefined,
        sampleRate: parseInt(options.sampleRate, 10),
        bitrate: options.bitrate,
        micDevice: options.micDevice,
        systemDevice: options.systemDevice,
      });

      // Upload to House
      console.log(chalk.cyan('\nUploading to House...\n'));

      const importer = new Importer(config);
      const title = options.title || `Recording ${new Date().toLocaleString()}`;

      const document = await importer.createDocument({
        title,
        text: `# ${title}\n\nAudio recording captured on ${new Date().toLocaleString()}.\n\nDuration: ${result.duration.toFixed(2)} seconds\nSize: ${(result.size / 1024 / 1024).toFixed(2)} MB`,
        collectionId,
        parentDocumentId,
      });

      let attachmentSuccess = false;
      try {
        const fileName = path.basename(result.filePath);

        // Determine if transcription should be enabled (default: true)
        const shouldTranscribe = options.transcribe !== false;

        // Prepare upload options with transcription preset if enabled
        const uploadOptions = shouldTranscribe ? { preset: 'audioTranscription' } : undefined;

        if (shouldTranscribe) {
          console.log(chalk.blue('   Automatic transcription enabled...'));
        } else {
          console.log(chalk.yellow('    Transcription disabled'));
        }

        const attachment = await importer.uploadAttachment(document.id, result.filePath, fileName, uploadOptions);
        console.log(chalk.green(`\n✅ Recording uploaded successfully as attachment!`));
        attachmentSuccess = true;

        // Update document to include audio player/link
        // Use Outline's attachment format: [filename filesize](attachment-url)
        const sizeInBytes = attachment.size;
        const updatedText = `# ${title}\n\nAudio recording captured on ${new Date().toLocaleString()}.\n\nDuration: ${result.duration.toFixed(2)} seconds  \nSize: ${(result.size / 1024 / 1024).toFixed(2)} MB\n\n## Recording\n\n[${fileName} ${sizeInBytes}](${attachment.url})`;

        await importer.updateDocument(document.id, { text: updatedText });

        if (config.verbose) {
          console.log(chalk.gray('   Document updated with audio link'));
        }
      } catch (attachmentError) {
        console.log(chalk.yellow(`\n⚠️  Attachment upload failed: ${(attachmentError as Error).message}`));
        console.log(chalk.yellow(`   Document created but file not attached.`));
        console.log(chalk.yellow(`   Recording file saved at: ${result.filePath}`));
        console.log(chalk.yellow(`   You can manually upload it to the document.`));
      }

      console.log(chalk.gray(`   Document ID: ${document.id}`));
      console.log(chalk.gray(`   Title: ${title}`));

      // Display human-readable document URL and path
      const documentUrl = importer.getDocumentUrl(document.id);
      console.log(chalk.blue(`    Document: ${documentUrl}`));

      // Build and display document path
      const documentPath = await importer.buildDocumentPath(document.id, collectionId);
      console.log(chalk.cyan(`   📍 Path: ${documentPath}`));

      // Clean up file only if attachment succeeded and --keep-file is not specified
      if (attachmentSuccess && !options.keepFile) {
        const fs = await import('fs');
        fs.unlinkSync(result.filePath);
        console.log(chalk.gray(`   Recording file deleted\n`));
      } else if (attachmentSuccess && options.keepFile) {
        console.log(chalk.gray(`   Recording saved: ${result.filePath}\n`));
      } else {
        console.log(chalk.gray(`   Recording kept at: ${result.filePath}\n`));
      }
    } catch (error) {
      console.error(chalk.red('\nRecording failed:'), (error as Error).message);
      if (mergedOptions.verbose && error instanceof Error) {
        console.error(chalk.gray(error.stack));
      }
      process.exit(1);
    }
  });

program
  .command('record-setup')
  .description('Show setup instructions for audio recording on macOS')
  .action(() => {
    const logger = new Logger(false);
    const recorder = new AudioRecorder(logger);
    recorder.printSetupInstructions();
  });

program
  .command('list-audio-devices')
  .description('List available audio devices for recording')
  .action(async (options: any, command: any) => {
    // Merge global options with command-specific options
    const globalOptions = command.parent?.opts() || {};
    const mergedOptions = { ...globalOptions, ...options };

    try {
      const logger = new Logger(mergedOptions.verbose);
      const recorder = new AudioRecorder(logger);

      console.log(chalk.cyan('\n🎤 Available Audio Devices\n'));

      const devices = await recorder.listAudioDevices();

      if (devices.length === 0) {
        console.log(chalk.yellow('No audio devices found.'));
        console.log('\nMake sure ffmpeg is installed: brew install ffmpeg\n');
        return;
      }

      for (const device of devices) {
        console.log(`  ${device}`);
      }

      console.log('\nUse the device index with --mic-device or --system-device options\n');
    } catch (error) {
      console.error(chalk.red('\nFailed to list devices:'), (error as Error).message);
      if (mergedOptions.verbose && error instanceof Error) {
        console.error(chalk.gray(error.stack));
      }
      process.exit(1);
    }
  });

program
  .command('profiles')
  .description('List and manage profiles')
  .action(() => {
    console.log(chalk.cyan('\n🏠 House Profiles\n'));

    const profiles = ConfigManager.listProfiles();

    if (profiles.length === 0) {
      console.log(chalk.yellow('No profiles found. Run "house setup" to create a profile.\n'));
      return;
    }

    profiles.forEach(p => {
      const defaultMarker = p.isDefault ? chalk.green(' (default)') : '';
      console.log(`${chalk.blue(p.name)}${defaultMarker}`);
      console.log(`  Name: ${p.profile.name}`);
      console.log(`  URL: ${p.profile.baseUrl}`);
      if (p.profile.defaultCollection) {
        console.log(`  Default Collection: ${p.profile.defaultCollection}`);
      }
      console.log('');
    });
  });

program
  .command('setup')
  .description('Setup a new profile or update existing one')
  .option('--name <name>', 'Profile name')
  .action(async (options: any) => {
    const readline = require('readline');
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    const question = (prompt: string): Promise<string> => {
      return new Promise((resolve) => {
        rl.question(prompt, resolve);
      });
    };

    try {
      console.log(chalk.cyan('\n🏠 House Setup\n'));

      let profileName = options.name;

      if (!profileName) {
        profileName = await question('Profile name (e.g., work, personal, local): ');
      }

      if (!profileName.trim()) {
        console.error(chalk.red('Profile name is required'));
        process.exit(1);
      }

      const name = await question('Profile display name: ');
      const baseUrl = await question('Base URL (e.g., https://house.netis.com): ');
      const apiKey = await question('API key: ');

      console.log('\nOptional settings (press Enter to skip):');
      const defaultCollection = await question('Default collection ID: ');
      const defaultParent = await question('Default parent document ID: ');

      const setDefault = await question('Set as default profile? (y/N): ');

      const profile: HouseProfile = {
        name: name || profileName,
        baseUrl: baseUrl.trim(),
        apiKey: apiKey.trim(),
        defaultCollection: defaultCollection.trim() || undefined,
        defaultParentDocument: defaultParent.trim() || undefined,
        isDefault: setDefault.toLowerCase() === 'y'
      };

      ConfigManager.saveProfile(profileName, profile);

      console.log(chalk.green(`\n✅ Profile "${profileName}" saved successfully!`));
      console.log(chalk.gray(`\nYou can now use: house --profile ${profileName} <command>\n`));

    } catch (error) {
      console.error(chalk.red('\nSetup failed:'), (error as Error).message);
      process.exit(1);
    } finally {
      rl.close();
    }
  });

program.parse();
