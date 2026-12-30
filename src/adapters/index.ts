import { chatgpt } from './chatgpt';
import { claude } from './claude';
import { gemini } from './gemini';
import type { Adapter } from './types';

export const ADAPTERS: readonly Adapter[] = [chatgpt, gemini, claude];

export const adapterFor = (host: string): Adapter | undefined => ADAPTERS.find((a) => a.hosts.includes(host));
