import { registerPlugin } from '@capacitor/core';

export interface AmazonIvsBroadcastPlugin {
  startBroadcast(options: { streamKey: string; ingestUrl: string }): Promise<{ success: boolean }>;
  stopBroadcast(): Promise<void>;
}

export const AmazonIvsBroadcast = registerPlugin<AmazonIvsBroadcastPlugin>('AmazonIvsBroadcast');