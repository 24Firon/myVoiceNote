import React, { useRef, useEffect } from 'react';
import { Segment } from '../types';
import { TranscriptionBlock } from './TranscriptionBlock';

interface EditorProps {
    segments: Segment[];
    liveTranscript: string;
    onCopySegment: (text: string) => void;
    onUpdateSegment: (timestamp: number, text: string) => void;
    onDeleteSegment: (timestamp: number) => void;
    onDownloadSegment: (text: string, timestamp: number) => void;
    onTogglePin: (timestamp: number) => void;
    onArchiveSegment: (timestamp: number) => void;
    isRecording: boolean;
    hotkey: string;
}

export const Editor: React.FC<EditorProps> = ({ segments, liveTranscript, onCopySegment, onUpdateSegment, onDeleteSegment, onDownloadSegment, onTogglePin, onArchiveSegment, isRecording, hotkey }) => {
    const endOfContentRef = useRef<HTMLDivElement>(null);

    // Scroll to bottom when new segments are added or live transcript is active
    useEffect(() => {
        endOfContentRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [segments, liveTranscript]);

    return (
        <div className="relative flex-grow p-4 md:p-6 overflow-y-auto text-lg leading-relaxed flex flex-col">
            <div className="w-full flex-grow space-y-3">
                {segments.map((segment) => (
                    <TranscriptionBlock
                        key={segment.timestamp}
                        segment={segment}
                        onCopy={onCopySegment}
                        onUpdate={onUpdateSegment}
                        onDelete={onDeleteSegment}
                        onDownload={onDownloadSegment}
                        onTogglePin={onTogglePin}
                        onArchive={onArchiveSegment}
                        isDraggable={false}
                    />
                ))}

                {isRecording && liveTranscript && (
                    <p className="text-gray-400 italic">{liveTranscript}</p>
                )}
            </div>
            <div ref={endOfContentRef}></div>
            
            {segments.length === 0 && !liveTranscript && !isRecording && (
                 <div className="absolute inset-0 flex items-center justify-center text-gray-500 pointer-events-none text-center px-4">
                    Press "{hotkey}" to start transcribing...
                </div>
            )}
        </div>
    );
};