import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { HouseProfile, HouseConfigFile } from './types';

export class ConfigManager {
  private static configPath = path.join(os.homedir(), '.house', 'house.conf');
  private static config: HouseConfigFile | null = null;

  /**
   * Load configuration from file
   */
  static loadConfig(): HouseConfigFile {
    if (this.config) {
      return this.config;
    }

    try {
      if (fs.existsSync(this.configPath)) {
        const configData = fs.readFileSync(this.configPath, 'utf8');
        const parsedConfig = JSON.parse(configData) as HouseConfigFile;
        if (parsedConfig && parsedConfig.version && parsedConfig.profiles) {
          this.config = parsedConfig;
          return this.config;
        }
      }
    } catch (error) {
      console.warn('Warning: Failed to load config file:', error);
    }

    // Return default config if file doesn't exist or is invalid
    const defaultConfig: HouseConfigFile = {
      version: '1.0.0',
      defaultProfile: 'default',
      profiles: {}
    };
    this.config = defaultConfig;
    return defaultConfig;
  }

  /**
   * Save configuration to file
   */
  static saveConfig(config: HouseConfigFile): void {
    // Ensure directory exists
    const configDir = path.dirname(this.configPath);
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }

    fs.writeFileSync(this.configPath, JSON.stringify(config, null, 2));
    this.config = config;
  }

  /**
   * Get a specific profile
   */
  static getProfile(profileName?: string): HouseProfile | null {
    const config = this.loadConfig();
    const profileKey = profileName || config.defaultProfile;

    if (!profileKey || !config.profiles[profileKey]) {
      return null;
    }

    return config.profiles[profileKey];
  }

  /**
   * List all available profiles
   */
  static listProfiles(): { name: string; profile: HouseProfile; isDefault: boolean }[] {
    const config = this.loadConfig();

    return Object.entries(config.profiles).map(([key, profile]) => ({
      name: key,
      profile,
      isDefault: key === config.defaultProfile
    }));
  }

  /**
   * Add or update a profile
   */
  static saveProfile(profileName: string, profile: HouseProfile): void {
    const config = this.loadConfig();

    // If this is set as default, update default profile
    if (profile.isDefault) {
      // Remove default flag from other profiles
      Object.values(config.profiles).forEach(p => p.isDefault = false);
      config.defaultProfile = profileName;
    }

    config.profiles[profileName] = profile;
    this.saveConfig(config);
  }

  /**
   * Delete a profile
   */
  static deleteProfile(profileName: string): boolean {
    const config = this.loadConfig();

    if (!config.profiles[profileName]) {
      return false;
    }

    // Don't allow deleting the default profile
    if (profileName === config.defaultProfile) {
      throw new Error('Cannot delete the default profile');
    }

    delete config.profiles[profileName];
    this.saveConfig(config);
    return true;
  }

  /**
   * Set a profile as default
   */
  static setDefaultProfile(profileName: string): void {
    const config = this.loadConfig();

    if (!config.profiles[profileName]) {
      throw new Error(`Profile "${profileName}" does not exist`);
    }

    // Remove default flag from all profiles
    Object.values(config.profiles).forEach(p => p.isDefault = false);

    // Set new default
    config.profiles[profileName].isDefault = true;
    config.defaultProfile = profileName;

    this.saveConfig(config);
  }

  /**
   * Check if config file exists
   */
  static configExists(): boolean {
    return fs.existsSync(this.configPath);
  }
}