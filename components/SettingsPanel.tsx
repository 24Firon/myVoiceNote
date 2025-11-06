
import React, { useState, useEffect, useCallback } from 'react';
import { Settings } from '../types';

interface SettingsPanelProps {
    isOpen: boolean;
    onClose: () => void;
    settings: Settings;
    onSettingsChange: (newSettings: Settings) => void;
}

const formatHotkeyForDisplay = (hotkey: string) => {
    return hotkey.split('+').map(key =>
        <kbd key={key} className="px-2 py-1.5 text-xs font-semibold text-gray-800 bg-gray-100 border border-gray-200 rounded-lg">{key.trim()}</kbd>
    ).reduce((prev, curr) => <>{prev} + {curr}</>);
};


export const SettingsPanel: React.FC<SettingsPanelProps> = ({ isOpen, onClose, settings, onSettingsChange }) => {
    const [isRecordingHotkey, setIsRecordingHotkey] = useState(false);

    const handleHotkeyRecording = useCallback((e: KeyboardEvent) => {
        e.preventDefault();
        e.stopPropagation();

        // If the key is a lone modifier, ignore it and wait for the full combo.
        if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) {
            return;
        }

        const parts: string[] = [];
        if (e.ctrlKey) parts.push('Control');
        if (e.shiftKey) parts.push('Shift');
        if (e.altKey) parts.push('Alt');
        if (e.metaKey) parts.push('Meta');
        
        const key = e.key === ' ' ? 'Space' : e.key;
        let displayKey = key;
        // Only capitalize single character keys for better display
        if (key.length === 1 && key.match(/[a-z]/i)) {
            displayKey = key.toUpperCase();
        }
        
        parts.push(displayKey);

        onSettingsChange({ ...settings, hotkey: parts.join('+') });
        setIsRecordingHotkey(false);
    }, [onSettingsChange, settings]);

    useEffect(() => {
        if (!isRecordingHotkey) return;
    
        const handleKeyDown = (e: KeyboardEvent) => {
            handleHotkeyRecording(e);
        };
        
        window.addEventListener('keydown', handleKeyDown, { capture: true });
    
        return () => {
            window.removeEventListener('keydown', handleKeyDown, { capture: true });
        };
    }, [isRecordingHotkey, handleHotkeyRecording]);


    if (!isOpen) return null;

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        const isCheckbox = type === 'checkbox';
        const checked = isCheckbox ? (e.target as HTMLInputElement).checked : undefined;
        
        onSettingsChange({
            ...settings,
            [name]: isCheckbox ? checked : (name === 'silenceDuration' || name === 'saveInterval' ? parseFloat(value) : value),
        });
    };
    
    return (
        <div className="fixed inset-0 bg-black/60 z-50 flex justify-center items-center" onClick={onClose}>
            <div className="bg-gray-800 rounded-lg shadow-xl w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-xl font-bold">Settings</h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-white text-2xl leading-none">&times;</button>
                </div>
                
                <div className="space-y-6">
                    <div>
                        <label htmlFor="language" className="block text-sm font-medium text-gray-300 mb-1">Language</label>
                        <select
                            id="language"
                            name="language"
                            value={settings.language}
                            onChange={handleInputChange}
                            className="w-full bg-gray-700 border border-gray-600 rounded-md px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500"
                        >
                            <option value="de-DE">Deutsch (Deutschland)</option>
                            <option value="en-US">English (United States)</option>
                        </select>
                    </div>
                    <div>
                        <label htmlFor="silenceDuration" className="block text-sm font-medium text-gray-300 mb-1">
                            Auto-Stop after Silence ({settings.silenceDuration}s)
                        </label>
                        <input
                            type="range"
                            id="silenceDuration"
                            name="silenceDuration"
                            min="1"
                            max="10"
                            step="0.5"
                            value={settings.silenceDuration}
                            onChange={handleInputChange}
                            className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Push-to-Talk Hotkey</label>
                        <button
                            onClick={() => setIsRecordingHotkey(true)}
                            className="w-full bg-gray-700 border border-gray-600 rounded-md px-3 py-2 text-left hover:bg-gray-600"
                        >
                            {isRecordingHotkey ? <span className="text-yellow-400">Press any key combination...</span> : <span className="space-x-1">{formatHotkeyForDisplay(settings.hotkey)}</span>}
                        </button>
                    </div>
                     <div>
                        <label className="flex items-center space-x-3 cursor-pointer">
                            <input
                                type="checkbox"
                                name="autoCopy"
                                checked={settings.autoCopy}
                                onChange={handleInputChange}
                                className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 bg-gray-700"
                            />
                            <span className="text-sm font-medium text-gray-300">Auto-copy new segments</span>
                        </label>
                    </div>
                </div>
                <div className="mt-8 text-right">
                    <button 
                        onClick={onClose}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md transition-colors"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};