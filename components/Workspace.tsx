
import React, { useRef } from 'react';
import { Segment } from '../types';
import { TranscriptionBlock } from './TranscriptionBlock';

interface WorkspaceProps {
    segments: Segment[];
    onCopySegment: (text: string) => void;
    onUpdateSegment: (timestamp: number, text: string) => void;
    onDeleteSegment: (timestamp: number) => void;
    onDownloadSegment: (text: string, timestamp: number) => void;
    onTogglePin: (timestamp: number) => void;
    onReorder: (reorderedSegments: Segment[]) => void;
    onArchiveSegment: (timestamp: number) => void;
}

export const Workspace: React.FC<WorkspaceProps> = ({ segments, onCopySegment, onUpdateSegment, onDeleteSegment, onDownloadSegment, onTogglePin, onReorder, onArchiveSegment }) => {
    const dragItem = useRef<number | null>(null);
    const dragOverItem = useRef<number | null>(null);

    const onDragStart = (e: React.DragEvent<HTMLDivElement>, timestamp: number) => {
        dragItem.current = timestamp;
        // Optional: style the dragged item
        e.currentTarget.style.opacity = '0.4';
    };

    const onDragEnter = (e: React.DragEvent<HTMLDivElement>, timestamp: number) => {
        dragOverItem.current = timestamp;
    };

    const onDragEnd = (e: React.DragEvent<HTMLDivElement>) => {
        e.currentTarget.style.opacity = '1';
        dragItem.current = null;
        dragOverItem.current = null;
    };

    const onDrop = () => {
        if (dragItem.current === null || dragOverItem.current === null || dragItem.current === dragOverItem.current) {
            return;
        }

        const reordered = [...segments];
        const dragItemIndex = reordered.findIndex(s => s.timestamp === dragItem.current);
        const dragOverItemIndex = reordered.findIndex(s => s.timestamp === dragOverItem.current);
        
        const [removed] = reordered.splice(dragItemIndex, 1);
        reordered.splice(dragOverItemIndex, 0, removed);
        
        onReorder(reordered);
    };
    
    return (
        <div className="relative flex-grow flex flex-col p-4 md:p-6 overflow-y-auto">
             <h2 className="text-lg font-semibold text-gray-400 mb-4 border-b border-gray-700 pb-2">
                <i className="fas fa-thumbtack mr-2 text-yellow-400"></i>
                Workspace
            </h2>
            {segments.length > 0 ? (
                <div 
                    className="w-full flex-grow space-y-3"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={onDrop}
                >
                    {segments.map((segment) => (
                        <div 
                            key={segment.timestamp}
                            onDragStart={(e) => onDragStart(e, segment.timestamp)}
                            onDragEnter={(e) => onDragEnter(e, segment.timestamp)}
                            onDragEnd={onDragEnd}
                        >
                            <TranscriptionBlock
                                segment={segment}
                                onCopy={onCopySegment}
                                onUpdate={onUpdateSegment}
                                onDelete={onDeleteSegment}
                                onDownload={onDownloadSegment}
                                onTogglePin={onTogglePin}
                                onArchive={onArchiveSegment}
                                isDraggable={true}
                            />
                        </div>
                    ))}
                </div>
            ) : (
                <div className="flex-grow flex items-center justify-center text-gray-500 text-center px-4">
                    Pin notes from the feed to organize them here.
                </div>
            )}
        </div>
    );
};
