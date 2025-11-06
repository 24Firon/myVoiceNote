
import React, { useState, useRef, useEffect } from 'react';
import { Segment } from '../types';

interface TranscriptionBlockProps {
    segment: Segment;
    onCopy: (text: string) => void;
    onUpdate: (timestamp: number, text: string) => void;
    onDelete: (timestamp: number) => void;
    onDownload: (text: string, timestamp: number) => void;
    onTogglePin: (timestamp: number) => void;
    onArchive: (timestamp: number) => void;
    isDraggable: boolean;
}

export const TranscriptionBlock: React.FC<TranscriptionBlockProps> = ({ segment, onCopy, onUpdate, onDelete, onDownload, onTogglePin, onArchive, isDraggable }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editedText, setEditedText] = useState(segment.text);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const time = new Date(segment.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    useEffect(() => {
        if (isEditing) {
            textareaRef.current?.focus();
            textareaRef.current?.select();
        }
    }, [isEditing]);
    
    const handleSave = () => {
        if (editedText.trim() !== segment.text) {
            onUpdate(segment.timestamp, editedText.trim());
        }
        setIsEditing(false);
    };

    const handleCancel = () => {
        setEditedText(segment.text);
        setIsEditing(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            handleSave();
        }
        if (e.key === 'Escape') {
            handleCancel();
        }
    };
    
    if (isEditing) {
        return (
            <div className="bg-gray-700/80 p-3 rounded-lg flex flex-col">
                <textarea
                    ref={textareaRef}
                    value={editedText}
                    onChange={(e) => setEditedText(e.target.value)}
                    onKeyDown={handleKeyDown}
                    onBlur={handleSave} // Auto-save on blur
                    className="w-full bg-gray-900/50 rounded-md p-2 text-gray-200 resize-none border-0 focus:ring-2 focus:ring-indigo-500"
                    rows={Math.max(3, editedText.split('\n').length)}
                />
                <div className="flex justify-end space-x-2 mt-2">
                    <button onClick={handleCancel} className="px-3 py-1 text-xs bg-gray-600 hover:bg-gray-500 rounded-md">Cancel</button>
                    <button onClick={handleSave} className="px-3 py-1 text-xs bg-indigo-600 hover:bg-indigo-500 rounded-md">Save</button>
                </div>
            </div>
        );
    }

    return (
        <div 
            className={`group relative bg-gray-700/50 p-3 rounded-lg text-gray-200 transition-opacity duration-300 ${segment.isPunctuating || segment.isQueued ? 'opacity-70' : 'opacity-100'} ${isDraggable ? 'cursor-grab' : ''}`}
            draggable={isDraggable}
            data-timestamp={segment.timestamp}
        >
            <div className="absolute top-2 left-2 text-xs text-gray-400">{time}</div>
            <p className="whitespace-pre-wrap pt-4">{segment.text}</p>
             {(segment.isPunctuating || segment.isQueued) && (
                <div className="absolute bottom-2 right-3 text-xs text-gray-400 flex items-center space-x-2">
                    <span>{segment.isQueued ? 'Queued' : 'Punctuating'}</span>
                    <i className="fas fa-spinner fa-pulse"></i>
                </div>
            )}
            <div className="absolute top-2 right-2 flex space-x-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                <button
                    onClick={() => onTogglePin(segment.timestamp)}
                    className="p-1.5 bg-gray-600/50 rounded-md text-gray-400 hover:bg-gray-600 hover:text-white"
                    aria-label={segment.isPinned ? "Unpin segment" : "Pin segment"}
                    title={segment.isPinned ? "Unpin from daily scratchpad" : "Pin to daily scratchpad & save a copy to Workspace Inbox"}
                >
                    <i className={`fas fa-thumbtack fa-xs transition-transform ${segment.isPinned ? 'rotate-45 text-yellow-400' : ''}`}></i>
                </button>
                 <button
                    onClick={() => onArchive(segment.timestamp)}
                    disabled={segment.isPunctuating || segment.isQueued}
                    className="p-1.5 bg-gray-600/50 rounded-md text-gray-400 hover:bg-gray-600 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                    aria-label="Archive segment"
                    title="Archive segment (move to Workspace)"
                >
                    <i className="fas fa-archive fa-xs"></i>
                </button>
                 <button
                    onClick={() => setIsEditing(true)}
                    disabled={segment.isPunctuating || segment.isQueued}
                    className="p-1.5 bg-gray-600/50 rounded-md text-gray-400 hover:bg-gray-600 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                    aria-label="Edit segment"
                    title="Edit segment"
                >
                    <i className="fas fa-pencil-alt fa-xs"></i>
                </button>
                <button
                    onClick={() => onDownload(segment.text, segment.timestamp)}
                    disabled={segment.isPunctuating || segment.isQueued}
                    className="p-1.5 bg-gray-600/50 rounded-md text-gray-400 hover:bg-gray-600 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                    aria-label="Download segment"
                    title="Download segment"
                >
                    <i className="fas fa-download fa-xs"></i>
                </button>
                <button
                    onClick={() => onCopy(segment.text)}
                    disabled={segment.isPunctuating || segment.isQueued}
                    className="p-1.5 bg-gray-600/50 rounded-md text-gray-400 hover:bg-gray-600 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                    aria-label="Copy segment"
                    title="Copy segment"
                >
                    <i className="fas fa-copy fa-xs"></i>
                </button>
                <button
                    onClick={() => onDelete(segment.timestamp)}
                    className="p-1.5 bg-gray-600/50 rounded-md text-gray-400 hover:bg-red-500 hover:text-white"
                    aria-label="Delete segment"
                    title="Delete segment"
                >
                    <i className="fas fa-trash-alt fa-xs"></i>
                </button>
            </div>
        </div>
    );
};