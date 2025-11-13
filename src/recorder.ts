import { exec, spawn } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { Logger } from './logger';

const execAsync = promisify(exec);

export interface RecordingOptions {
  duration?: number; // Duration in seconds (optional, Shift+Backspace to stop)
  outputPath?: string; // Custom output path (defaults to temp file)
  sampleRate?: number; // Sample rate in Hz (default: 44100)
  bitrate?: string; // MP3 bitrate (default: 192k)
  micDevice?: string; // Microphone device name (auto-detected if not provided)
  systemDevice?: string; // System audio device name (requires BlackHole)
}

export interface RecordingResult {
  filePath: string;
  duration: number;
  size: number;
}

export class AudioRecorder {
  private logger: Logger;

  constructor(logger: Logger) {
    this.logger = logger;
  }

  /**
   * Check if ffmpeg is installed
   */
  async checkFFmpeg(): Promise<boolean> {
    try {
      await execAsync('which ffmpeg');
      return true;
    } catch {
      return false;
    }
  }

  /**
   * List available audio devices on macOS
   */
  async listAudioDevices(): Promise<string[]> {
    try {
      // ffmpeg returns exit code 1 when listing devices (expected behavior)
      // so we need to catch and parse the output from the error
      const { stdout } = await execAsync('ffmpeg -f avfoundation -list_devices true -i "" 2>&1');
      return this.parseDeviceList(stdout);
    } catch (error: any) {
      // ffmpeg exits with error code but still outputs device list
      if (error.stdout) {
        return this.parseDeviceList(error.stdout);
      }
      this.logger.error('Failed to list audio devices', error as Error);
      return [];
    }
  }

  private parseDeviceList(output: string): string[] {
    const lines = output.split('\n');
    const devices: string[] = [];

    let inAudioSection = false;
    for (const line of lines) {
      if (line.includes('AVFoundation audio devices:')) {
        inAudioSection = true;
        continue;
      }
      // Audio section continues until we hit an error or end of output
      if (inAudioSection && (line.includes('Error opening') || (line.includes('AVFoundation') && !line.includes('indev')))) {
        break;
      }
      if (inAudioSection) {
        // Extract device name from line like "[AVFoundation indev @ 0x...] [0] MacBook Pro Microphone"
        const match = line.match(/\[AVFoundation indev[^\]]+\]\s+\[(\d+)\]\s+(.+)$/);
        if (match) {
          devices.push(`[${match[1]}] ${match[2].trim()}`);
        }
      }
    }

    return devices;
  }

  /**
   * Auto-detect microphone device
   */
  async detectMicDevice(): Promise<string | null> {
    const devices = await this.listAudioDevices();

    // Look for common microphone device names
    const micPatterns = ['microphone', 'mic', 'built-in'];
    for (const pattern of micPatterns) {
      const device = devices.find(d => d.toLowerCase().includes(pattern));
      if (device) {
        const match = device.match(/\[(\d+)\]/);
        return match ? match[1] : null;
      }
    }

    // Fallback to first device
    if (devices.length > 0) {
      const match = devices[0].match(/\[(\d+)\]/);
      return match ? match[1] : null;
    }

    return null;
  }

  /**
   * Find BlackHole device for system audio capture
   */
  async detectSystemAudioDevice(): Promise<string | null> {
    const devices = await this.listAudioDevices();

    // Look for BlackHole or other virtual audio devices
    const virtualPatterns = ['blackhole', 'soundflower', 'virtual'];
    for (const pattern of virtualPatterns) {
      const device = devices.find(d => d.toLowerCase().includes(pattern));
      if (device) {
        const match = device.match(/\[(\d+)\]/);
        return match ? match[1] : null;
      }
    }

    return null;
  }

  /**
   * Record audio from microphone and system audio to separate channels in MP3
   * Left channel: Microphone
   * Right channel: System Audio (requires BlackHole)
   */
  async record(options: RecordingOptions = {}): Promise<RecordingResult> {
    // Check ffmpeg
    const hasFFmpeg = await this.checkFFmpeg();
    if (!hasFFmpeg) {
      throw new Error(
        'ffmpeg is not installed. Install it with: brew install ffmpeg'
      );
    }

    // Auto-detect devices if not provided
    let micDevice = options.micDevice;
    let systemDevice = options.systemDevice;

    if (!micDevice) {
      const detected = await this.detectMicDevice();
      if (!detected) {
        throw new Error('Could not detect microphone device');
      }
      micDevice = detected;
      this.logger.info(`Auto-detected microphone device: ${micDevice}`);
    }

    if (!systemDevice) {
      const detected = await this.detectSystemAudioDevice();
      if (!detected) {
        this.logger.warn('System audio device not found. Install BlackHole: brew install blackhole-2ch');
        this.logger.warn('Recording microphone only...');
      } else {
        systemDevice = detected;
        this.logger.info(`Auto-detected system audio device: ${systemDevice}`);
      }
    }

    // Prepare output path
    const outputPath = options.outputPath || path.join(
      os.tmpdir(),
      `recording-${Date.now()}.mp3`
    );

    const sampleRate = options.sampleRate || 44100;
    const bitrate = options.bitrate || '192k';

    this.logger.info('Starting recording...');
    this.logger.info(`Output: ${outputPath}`);
    this.logger.info(`Sample rate: ${sampleRate} Hz`);
    this.logger.info(`Bitrate: ${bitrate}`);

    if (systemDevice) {
      this.logger.info('Recording: Mic (left channel) + System Audio (right channel)');
    } else {
      this.logger.info('Recording: Mic (mono)');
    }

    // Show keyboard shortcuts
    console.log('\nRecording Controls:');
    console.log('   Stop safely: Ctrl+C or Shift+Backspace');
    console.log('   Status: Recording... (press a key to stop)\n');

    const startTime = Date.now();
    let ffmpegProcess: any;
    let pcmProcess: any;
    let isRecording = true;
    let sigintHandler: (() => void) | null = null;
    let statusInterval: NodeJS.Timeout | null = null;

    // Build ffmpeg command
    let ffmpegArgs: string[];

    if (systemDevice) {
      // Record both mic and system audio to separate channels
      ffmpegArgs = [
        '-f', 'avfoundation',
        '-i', `:${micDevice}`, // Microphone input
        '-f', 'avfoundation',
        '-i', `:${systemDevice}`, // System audio input
        '-filter_complex', '[0:a][1:a]amerge=inputs=2[aout]', // Merge to stereo
        '-map', '[aout]',
        '-ar', sampleRate.toString(),
        '-b:a', bitrate,
        '-y', // Overwrite output file
        outputPath,
      ];
    } else {
      // Record microphone only
      ffmpegArgs = [
        '-f', 'avfoundation',
        '-i', `:${micDevice}`,
        '-ar', sampleRate.toString(),
        '-b:a', bitrate,
        '-y',
        outputPath,
      ];
    }

    // Add duration if specified
    if (options.duration) {
      ffmpegArgs.splice(0, 0, '-t', options.duration.toString());
      this.logger.info(`Recording for ${options.duration} seconds...`);
    }

    // Clean up function to remove handlers
    const cleanup = () => {
      if (sigintHandler) {
        process.removeListener('SIGINT', sigintHandler);
        sigintHandler = null;
      }
      if (statusInterval) {
        clearInterval(statusInterval);
        statusInterval = null;
      }
      if (levelCheckInterval) {
        clearInterval(levelCheckInterval);
        levelCheckInterval = null;
      }
      if (pcmProcess) {
        pcmProcess.kill('SIGTERM');
        pcmProcess = null;
      }
      isRecording = false;

      // Clear the status line
      if (process.stdout.isTTY) {
        process.stdout.clearLine(0);
        process.stdout.cursorTo(0);
      }
    };

    // Audio level monitoring variables
    let audioLevel = 0;
    let levelCheckInterval: NodeJS.Timeout | null = null;

    // Create status indicator function with fixed-width formatting
    const updateStatus = () => {
      if (!isRecording) return;

      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1).padStart(5, ' ');
      const dots = '...'.substring(0, Math.floor(Number(elapsed)) % 4);

      // Create audio level gauge (0-20 bars)
      const levelBars = Math.max(0, Math.min(20, Math.round(audioLevel * 20 / 100)));
      const emptyBars = 20 - levelBars;
      const levelGauge = '[' + '='.repeat(levelBars) + ' '.repeat(emptyBars) + ']';
      const levelPercent = Math.max(0, Math.min(100, Math.round(audioLevel))).toString().padStart(3, ' ');

      if (process.stdout.isTTY) {
        process.stdout.clearLine(0);
        process.stdout.cursorTo(0);
        // Fixed width formatting: Recording: [time] | Audio: [gauge] [%] | Ctrl+C/Shift+Backspace to stop
        process.stdout.write(`🔴 Recording: ${elapsed}s${dots.padEnd(3)} | Audio: ${levelGauge} ${levelPercent}% | Ctrl+C/Shift+Backspace to stop`);
      }
    };

    // Real PCM audio level monitoring using ffmpeg (based on your approach)
    const monitorAudioLevels = () => {
      const FRAME_MS = 50; // 电平刷新间隔
      const SR = sampleRate; // 采样率
      const SAMPLES_PER_FRAME = Math.floor(SR * FRAME_MS / 1000);
      const BYTES_PER_SAMPLE = 2; // s16le
      const FRAME_BYTES = SAMPLES_PER_FRAME * BYTES_PER_SAMPLE;

      // Build ffmpeg command to output raw PCM data
      const pcmArgs = [
        '-f', 'avfoundation',
        ...(systemDevice ?
          ['-i', `:${systemDevice}`, '-i', `:${micDevice}`, '-filter_complex', 'amix=inputs=2:duration=longest:dropout_transition=2'] :
          ['-i', `:${micDevice}`]
        ),
        '-ac', '1',
        '-ar', SR.toString(),
        '-f', 's16le',
        '-'
      ];

      pcmProcess = spawn('ffmpeg', pcmArgs, { stdio: ['ignore', 'pipe', 'pipe'] });

      let leftover = Buffer.alloc(0);
      let peakHold = 0; // 峰值保持
      let peakHoldDecay = 0.85; // 峰值回落速率（每帧）

      // Silence ffmpeg stderr output to prevent scrolling
      pcmProcess.stderr.on('data', (data: any) => {
        // Discard stderr output to prevent scrolling
      });

      pcmProcess.stdout.on('data', (chunk: Buffer) => {
        if (!isRecording) return;

        leftover = Buffer.concat([leftover, chunk]);
        while (leftover.length >= FRAME_BYTES) {
          const frame = leftover.subarray(0, FRAME_BYTES);
          leftover = leftover.subarray(FRAME_BYTES);

          const samples = new Int16Array(frame.buffer, frame.byteOffset, frame.byteLength / 2);
          let sumSq = 0;
          let absMax = 0;

          for (let i = 0; i < samples.length; i++) {
            const v = samples[i] / 32768; // 归一化到 [-1,1)
            sumSq += v * v;
            const a = Math.abs(v);
            if (a > absMax) absMax = a;
          }

          const rms = Math.sqrt(sumSq / samples.length);
          peakHold = Math.max(peakHold * peakHoldDecay, absMax);

          // Calculate RMS and convert to realistic audio levels
          // Typical room noise: -40dB to -30dB
          // Normal speech: -20dB to -10dB
          // Loud speech: -10dB to -5dB
          // Maximum: 0dB

          let rmsDb = rms > 0.00001 ? 20 * Math.log10(rms) : -50; // -50dB floor for silence
          let peakDb = peakHold > 0.00001 ? 20 * Math.log10(peakHold) : -50;

          // Apply a more realistic floor and ceiling
          rmsDb = Math.max(-50, Math.min(0, rmsDb));
          peakDb = Math.max(-50, Math.min(0, peakDb));

          // Convert to 0-100% scale with proper mapping
          // -50dB (room silence) = 5%
          // -30dB (quiet room) = 15%
          // -20dB (normal speech) = 30%
          // -10dB (loud speech) = 60%
          // -5dB (very loud) = 80%
          // 0dB (maximum) = 100%

          let rmsLevel;
          if (rmsDb <= -30) {
            rmsLevel = 5 + ((rmsDb + 50) / 20) * 10; // -50dB to -30dB: 5% to 15%
          } else if (rmsDb <= -20) {
            rmsLevel = 15 + ((rmsDb + 30) / 10) * 15; // -30dB to -20dB: 15% to 30%
          } else if (rmsDb <= -10) {
            rmsLevel = 30 + ((rmsDb + 20) / 10) * 30; // -20dB to -10dB: 30% to 60%
          } else if (rmsDb <= -5) {
            rmsLevel = 60 + ((rmsDb + 10) / 5) * 20; // -10dB to -5dB: 60% to 80%
          } else {
            rmsLevel = 80 + (rmsDb + 5) * 4; // -5dB to 0dB: 80% to 100%
          }

          let peakLevel;
          if (peakDb <= -30) {
            peakLevel = 5 + ((peakDb + 50) / 20) * 10;
          } else if (peakDb <= -20) {
            peakLevel = 15 + ((peakDb + 30) / 10) * 15;
          } else if (peakDb <= -10) {
            peakLevel = 30 + ((peakDb + 20) / 10) * 30;
          } else if (peakDb <= -5) {
            peakLevel = 60 + ((peakDb + 10) / 5) * 20;
          } else {
            peakLevel = 80 + (peakDb + 5) * 4;
          }

          // Use RMS for continuous display, peaks for emphasis
          audioLevel = Math.max(rmsLevel, peakLevel * 0.4); // Peaks have 40% influence
          audioLevel = Math.max(2, Math.min(100, audioLevel)); // Clamp to 2-100%
        }
      });

      pcmProcess.on('error', (error: any) => {
        console.log('PCM audio monitoring failed, using simulation');

        // Fallback to simulation if PCM capture fails
        let counter = 0;
        levelCheckInterval = setInterval(() => {
          if (!isRecording) return;

          counter++;
          // Simulate realistic levels based on typical microphone behavior
          const baseNoise = 0.1; // 10% noise floor
          const variation = Math.sin(counter * 0.1) * 0.05;
          const speechActivity = Math.random() > 0.85 ? Math.random() * 0.4 : 0;

          audioLevel = Math.max(0.05, Math.min(0.8, baseNoise + variation + speechActivity));
        }, 100);
      });

      pcmProcess.on('close', () => {
        if (isRecording) {
          // Restart if recording is still ongoing
          setTimeout(monitorAudioLevels, 100);
        }
      });
    };

    // Setup stdin for keypress detection
    const setupKeypressDetection = () => {
      if (process.stdin.setRawMode) {
        process.stdin.setRawMode(true);
        process.stdin.resume();
        process.stdin.setEncoding('utf8');

        process.stdin.on('data', (key: string) => {
          // Check for Ctrl+C (SIGINT - '\x03') or Shift+Backspace (ASCII 127 is backspace, with shift modifier)
          if (key === '\x03' || key === '\x7f' || key === '\u001b[3~') { // Ctrl+C or Backspace or Delete
            if (!isRecording) return;

            process.stdin.setRawMode(false);
            process.stdin.pause();
            process.stdin.removeAllListeners('data');

            handleStopRecording();
          }
        });
      }
    };

    // Handle stop recording
    const handleStopRecording = () => {
      if (!isRecording || !ffmpegProcess) return;

      console.log('\nStopping recording gracefully...');
      isRecording = false;

      // Stop both ffmpeg processes
      setTimeout(() => {
        if (ffmpegProcess && !ffmpegProcess.killed) {
          ffmpegProcess.kill('SIGINT');
        }
        if (pcmProcess && !pcmProcess.killed) {
          pcmProcess.kill('SIGTERM');
        }
      }, 100);
    };

    return new Promise<RecordingResult>((resolve, reject) => {
      ffmpegProcess = spawn('ffmpeg', ffmpegArgs);

      let hasError = false;

      ffmpegProcess.stderr.on('data', (data: any) => {
        // Silently ignore all ffmpeg output to prevent scrolling
        // Only show actual errors, not normal progress
        const msg = data.toString();
        if (msg.includes('Error') || msg.includes('error') || msg.includes('Failed')) {
          hasError = true;
          this.logger.error('FFmpeg error', new Error(msg));
        }
      });

      ffmpegProcess.on('close', (code: any) => {
        cleanup();
        const duration = (Date.now() - startTime) / 1000;

        if (code === 0 || code === 255) {
          // 255 is normal exit when interrupted with Shift+Backspace
          try {
            const stats = fs.statSync(outputPath);

            // Validate that the recording has actual content
            if (stats.size === 0) {
              // Remove empty file
              try {
                fs.unlinkSync(outputPath);
              } catch {}
              reject(new Error('Recording was interrupted too early - no audio data captured'));
              return;
            }

            // Check minimum duration (at least 0.5 seconds to prevent accidental captures)
            if (duration < 0.5 && !options.duration) {
              this.logger.warn('Recording seems very short - was it intentional?');
            }

            console.log(`\nRecording saved: ${outputPath}`);
            console.log(`Duration: ${duration.toFixed(2)}s`);
            console.log(`Size: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);

            resolve({
              filePath: outputPath,
              duration,
              size: stats.size,
            });
          } catch (error) {
            reject(new Error('Recording failed: output file not created'));
          }
        } else {
          reject(new Error(`FFmpeg exited with code ${code}`));
        }
      });

      ffmpegProcess.on('error', (error: any) => {
        cleanup();
        reject(error);
      });

      // Handle Ctrl+C gracefully
      sigintHandler = () => {
        handleStopRecording();
      };

      process.on('SIGINT', sigintHandler);

      // Start status updates, keypress detection, and audio monitoring
    setupKeypressDetection();
    monitorAudioLevels();
    statusInterval = setInterval(updateStatus, 100);

    // Initial status
    updateStatus();
    });
  }

  /**
   * Print setup instructions for system audio recording
   */
  printSetupInstructions(): void {
    console.log('\n' + '='.repeat(80));
    console.log('macOS Audio Recording Setup');
    console.log('='.repeat(80));
    console.log('\nTo record system audio, you need to install BlackHole:\n');
    console.log('1. Install BlackHole:');
    console.log('   brew install blackhole-2ch\n');
    console.log('2. Create a Multi-Output Device in Audio MIDI Setup:');
    console.log('   - Open "Audio MIDI Setup" (in /Applications/Utilities)');
    console.log('   - Click "+" and select "Create Multi-Output Device"');
    console.log('   - Check both "BlackHole 2ch" and your output device (e.g., MacBook Pro Speakers)');
    console.log('   - This allows you to hear audio while recording\n');
    console.log('3. Set the Multi-Output Device as your system output:');
    console.log('   - Go to System Preferences > Sound > Output');
    console.log('   - Select the Multi-Output Device you created\n');
    console.log('For microphone-only recording, no setup is required.\n');
    console.log('='.repeat(80) + '\n');
  }
}
