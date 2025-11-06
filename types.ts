
export interface Segment {
    id?: number;
    timestamp: number;
    text: string;
    isQueued?: boolean;
    isPunctuating?: boolean;
    isPinned?: boolean;
    pinnedOrder?: number;
}

export interface Settings {
    language: string;
    silenceDuration: number; // in seconds
    saveInterval: number; // in seconds
    hotkey: string; // e.g., ' ', 'Control+Shift+X'
    autoCopy: boolean;
}

export interface Profile {
    name: string;
    path: string; // File system path/handle
    template: string; // Markdown template
}

export enum RecordingState {
    IDLE,
    CONNECTING,
    RECORDING,
    PROCESSING,
}

export interface Project {
    id?: number;
    name: string;
    createdAt: number;
}

export interface Note {
    id?: number;
    projectId: number;
    title: string;
    content: string;
    createdAt: number;
    updatedAt: number;
}
