
import React from 'react';

interface ToolbarProps {
    onSaveToWorkspace: () => void;
    onCopy: () => void;
    onDownloadMD: () => void;
    onDownloadZIP: () => void;
    isRecording: boolean;
    isActionable: boolean;
}

export const Toolbar: React.FC<ToolbarProps> = ({ onSaveToWorkspace, onCopy, onDownloadMD, onDownloadZIP, isRecording, isActionable }) => {
    const buttonClasses = "flex items-center space-x-2 px-3 py-2 text-sm rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
    const primaryButtonClasses = "bg-indigo-600 hover:bg-indigo-700 text-white";
    const secondaryButtonClasses = "bg-gray-700 hover:bg-gray-600 text-gray-200";

    return (
        <div className="flex items-center justify-end flex-wrap gap-2 p-3 bg-gray-900/50 border-t border-gray-700">
            <button
                onClick={onCopy}
                disabled={isRecording || !isActionable}
                className={`${buttonClasses} ${secondaryButtonClasses}`}
                title="Copy all segments to clipboard"
            >
                <i className="fas fa-copy"></i>
                <span>Copy All</span>
            </button>
             <button
                onClick={onDownloadMD}
                disabled={isRecording || !isActionable}
                className={`${buttonClasses} ${secondaryButtonClasses}`}
                title="Download all segments as a single Markdown file"
            >
                <i className="fas fa-file-alt"></i>
                <span>Download All (.md)</span>
            </button>
             <button
                onClick={onDownloadZIP}
                disabled={isRecording || !isActionable}
                className={`${buttonClasses} ${secondaryButtonClasses}`}
                title="Download all segments as a ZIP archive of Markdown files"
            >
                <i className="fas fa-file-archive"></i>
                <span>Download All (.zip)</span>
            </button>
            <button
                onClick={onSaveToWorkspace}
                disabled={isRecording || !isActionable}
                className={`${buttonClasses} ${primaryButtonClasses}`}
                title="Save all unpinned segments to the workspace"
            >
                <i className="fas fa-save"></i>
                <span>Save All to Workspace</span>
            </button>
        </div>
    );
};