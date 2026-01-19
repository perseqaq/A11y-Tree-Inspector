// Minimal Chrome types for extension development

declare namespace chrome {
  namespace events {
    interface Event {
      addListener(
        callback: (...args: unknown[]) => void
      ): void;
      removeListener(
        callback: (...args: unknown[]) => void
      ): void;
      hasListener(
        callback: (...args: unknown[]) => void
      ): boolean;
    }
  }

  namespace runtime {
    interface MessageSender {
      tab?: Tab;
      frameId?: number;
      id?: string;
      url?: string;
    }

    interface SendMessageOptions {
      includeTlsChannelId?: boolean;
    }

    export type SendMessageResponseHandler = (response?: unknown) => void;

    export function sendMessage(
      message: unknown,
      options?: SendMessageOptions,
      callback?: SendMessageResponseHandler
    ): void;

    export function sendMessage(
      extensionId: string,
      message: unknown,
      options?: SendMessageOptions,
      callback?: SendMessageResponseHandler
    ): void;

    export const onMessage: events.Event;
    export const onSuspend: events.Event;

    export function getURL(path: string): string;
    export function getManifest(): Manifest;
    export function getPlatformInfo(callback: (platformInfo: PlatformInfo) => void): void;
    export function getPlatformInfo(): Promise<PlatformInfo>;
  }

  namespace tabs {
    interface Tab {
      active: boolean;
      audible?: boolean;
      autoDiscardable?: boolean;
      discarded?: boolean;
      favIconUrl?: string;
      groupId?: number;
      height?: number;
      highlighted: boolean;
      id: number;
      incognito?: boolean;
      index: number;
      mutedInfo?: MutedInfo;
      pinned: boolean;
      selected: boolean;
      status?: 'loading' | 'complete';
      title?: string;
      url?: string;
      width?: number;
      windowId: number;
      openerTabId?: number;
    }

    interface MutedInfo {
      extensionId?: string;
      muted: boolean;
      reason?: 'user' | 'capture' | 'extension';
    }

    interface QueryInfo {
      active?: boolean;
      audible?: boolean;
      currentWindow?: boolean;
      discarded?: boolean;
      highlighted?: boolean;
      index?: number;
      lastFocusedWindow?: boolean;
      muted?: boolean;
      pinned?: boolean;
      status?: 'loading' | 'complete';
      title?: string;
      url?: string | string[];
      windowId?: number;
      windowType?: 'normal' | 'popup' | 'panel' | 'app' | 'devtools';
    }

    export function query(queryInfo: QueryInfo, callback: (result: Tab[]) => void): void;
    export function query(queryInfo: QueryInfo): Promise<Tab[]>;

    export const onRemoved: events.Event;
  }

  namespace debugger {
    interface Debuggee {
      tabId?: number;
      extensionId?: string;
      targetId?: string;
    }

    export function attach(
      target: Debuggee,
      version: string,
      callback?: () => void
    ): void;

    export function detach(
      target: Debuggee,
      callback?: () => void
    ): void;

    export function sendCommand(
      target: Debuggee,
      method: string,
      commandParams?: object,
      callback?: (result?: object) => void
    ): void;

    export const onDetach: events.Event;
    export const onEvent: events.Event;
  }

  interface PlatformInfo {
    os: 'android' | 'cros' | 'linux' | 'mac' | 'openbsd' | 'win' | 'fuchsia';
    arch: 'arm' | 'arm64' | 'mips' | 'mips64' | 'x86-32' | 'x86-64';
    nacl_arch: 'arm' | 'arm64' | 'mips' | 'mips64' | 'x86-32' | 'x86-64';
  }

  interface Manifest {
    manifest_version: number;
    name: string;
    version: string;
    description?: string;
    permissions?: string[];
    host_permissions?: string[];
    background?: {
      service_worker?: string;
      type?: 'module';
    };
    action?: {
      default_popup?: string;
      default_icon?: string | Record<string, string>;
    };
    icons?: Record<string, string>;
    content_scripts?: Array<{
      matches: string[];
      js: string[];
      run_at?: string;
    }>;
  }
}

export {};
