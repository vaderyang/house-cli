import chalk from 'chalk';
import ora, { Ora } from 'ora';

export class Logger {
  private verbose: boolean;
  private spinner: Ora | null = null;

  constructor(verbose: boolean = false) {
    this.verbose = verbose;
  }

  info(message: string): void {
    if (this.verbose) {
      console.log(chalk.blue('ℹ'), message);
    }
  }

  success(message: string): void {
    console.log(chalk.green('✓'), message);
  }

  error(message: string, error?: Error): void {
    console.error(chalk.red('✗'), message);
    if (error && this.verbose) {
      console.error(chalk.gray(error.stack || error.message));
    }
  }

  warn(message: string): void {
    console.warn(chalk.yellow('⚠'), message);
  }

  startSpinner(message: string): void {
    if (this.verbose) {
      this.spinner = ora(message).start();
    }
  }

  updateSpinner(message: string): void {
    if (this.spinner) {
      this.spinner.text = message;
    }
  }

  stopSpinner(success: boolean = true, message?: string): void {
    if (this.spinner) {
      if (success) {
        this.spinner.succeed(message);
      } else {
        this.spinner.fail(message);
      }
      this.spinner = null;
    }
  }

  progress(current: number, total: number, item: string): void {
    const percentage = Math.round((current / total) * 100);
    const bar = '█'.repeat(Math.floor(percentage / 2)) + '░'.repeat(50 - Math.floor(percentage / 2));
    console.log(chalk.cyan(`[${current}/${total}]`), bar, chalk.gray(`${percentage}%`), item);
  }
}
