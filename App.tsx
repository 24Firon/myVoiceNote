
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { GoogleGenAI } from '@google/genai';
import JSZip from 'jszip';
import { useHotkeys } from './hooks/useHotkeys';
import { useLocalTranscription } from './hooks/useLocalTranscription';
import { useJournal } from './hooks/useJournal';
import { Hud } from './components/Hud';
import { Editor } from './components/Editor';
import { Toolbar } from './components/Toolbar';
import { SettingsPanel } from './components/SettingsPanel';
import { WorkspaceManager } from './components/WorkspaceManager';
import { Workspace } from './components/Workspace';
import { SaveNoteModal } from './components/SaveNoteModal';
import { Profile, Settings, Segment, Project } from './types';
import { formatToMarkdown } from './lib/markdownUtils';

const getInitialSettings = (): Settings => {
    const savedSettings = localStorage.getItem('myVoiceNoteSettings');
    const defaultSettings: Settings = {
        language: 'de-DE',
        silenceDuration: 3,
        saveInterval: 2,
        hotkey: 'Space',
        autoCopy: false,
    };
    if (savedSettings) {
        try {
            return { ...defaultSettings, ...JSON.parse(savedSettings) };
        } catch (e) {
            console.error("Failed to parse settings from localStorage, using defaults.", e);
            return defaultSettings;
        }
    }
    return defaultSettings;
};

const App: React.FC = () => {
    const [isRecording, setIsRecording] = useState(false);
    const [segments, setSegments] = useState<Segment[]>([]);
    const [liveTranscript, setLiveTranscript] = useState('');
    const [currentTranscript, setCurrentTranscript] = useState('');
    const [volume, setVolume] = useState(0);
    const [settings, setSettings] = useState<Settings>(getInitialSettings);
    const [profile] = useState<Profile>({ name: 'Default', path: '', template: '' });
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
    const [appView, setAppView] = useState<'transcription' | 'workspace'>('transcription');
    const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
    const [segmentToSave, setSegmentToSave] = useState<Segment | null>(null);
    const [projects, setProjects] = useState<Project[]>([]);
    
    // Punctuation Queue State
    const [punctuationQueue, setPunctuationQueue] = useState<Segment[]>([]);
    const [isPunctuationWorkerBusy, setIsPunctuationWorkerBusy] = useState(false);
    const [isPunctuationRateLimited, setIsPunctuationRateLimited] = useState(false);
    
    const wasListeningRef = useRef(false);

    const { 
        addSegment, getTodaysSegments, updateSegment, deleteSegment, batchUpdateSegments, 
        getProjects, addProject, addNote, clearTodaysSegments, findOrCreateProjectByName
    } = useJournal();

    const refreshProjects = useCallback(async () => {
        const projectData = await getProjects();
        setProjects(projectData);
    }, [getProjects]);
    
    const handleSettingsChange = (newSettings: Settings) => {
        setSettings(newSettings);
        localStorage.setItem('myVoiceNoteSettings', JSON.stringify(newSettings));
    };
    
    const showNotification = useCallback((message: string, type: 'success' | 'error', duration: number = 3000) => {
        setNotification({ message, type });
        setTimeout(() => setNotification(null), duration);
    }, []);

    const onTranscriptionUpdate = useCallback(({ text, isFinal }: { text: string; isFinal: boolean }) => {
        const noiseTags = ["<noise>", "[noise]", "(noise)"];
        if (noiseTags.includes(text.trim().toLowerCase())) {
            showNotification("Noise detected. Please speak clearly.", "error", 2000);
            return; 
        }

        if (isFinal && text.trim()) {
            setCurrentTranscript(prev => (prev + ' ' + text.trim()).trim());
            setLiveTranscript('');
        } else {
            setLiveTranscript(text);
        }
    }, [showNotification]);

    const onSilenceRef = useRef<() => void>();
    
    const { start, stop, isListening } = useLocalTranscription({
        onTranscriptionUpdate,
        onVolumeChange: setVolume,
        silenceDuration: settings.silenceDuration * 1000,
        onSilence: () => onSilenceRef.current?.(),
        language: settings.language,
    });

    const handleSilence = useCallback(() => {
        if (isRecording) {
            console.log('Silence detected, stopping recording.');
            stop();
        }
    }, [isRecording, stop]);

    useEffect(() => {
        onSilenceRef.current = handleSilence;
    }, [handleSilence]);

    // Punctuation Worker Effect
    useEffect(() => {
        if (punctuationQueue.length === 0 || isPunctuationWorkerBusy || isPunctuationRateLimited) {
            return;
        }

        const processQueue = async () => {
            setIsPunctuationWorkerBusy(true);
            const segmentToProcess = punctuationQueue[0];

            try {
                setSegments(prev => prev.map(s => s.timestamp === segmentToProcess.timestamp ? { ...s, isQueued: false, isPunctuating: true } : s));
                
                const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
                const prompt = `Füge die korrekte deutsche Zeichensetzung und Großschreibung zu dem folgenden Text hinzu. Gib nur den korrigierten Text zurück, ohne Kommentare, Einleitungen oder Anführungszeichen am Anfang und Ende.\n\nText: ${segmentToProcess.text}`;
                
                const response = await ai.models.generateContent({
                    model: 'gemini-2.5-flash',
                    contents: prompt,
                });

                // FIX: Called .trim() as a function to ensure a string is returned.
                const punctuatedText = response.text.trim();

                if (settings.autoCopy) {
                    try {
                        await navigator.clipboard.writeText(punctuatedText);
                        showNotification('Segment copied to clipboard!', 'success');
                    } catch (err) {
                        console.error('Failed to auto-copy text: ', err);
                        showNotification('Auto-copy failed.', 'error');
                    }
                }
                
                const finalSegmentData = { ...segmentToProcess, text: punctuatedText, isPunctuating: false, isQueued: false };
                const addedSegment = await addSegment(finalSegmentData);
                setSegments(prev => prev.map(seg => seg.timestamp === segmentToProcess.timestamp ? addedSegment : seg));

            } catch (error) {
                console.error("Error punctuating text:", error);
                
                let errorMessage = "Could not punctuate text. Check API Key.";
                let isRateLimitError = false;

                if (error instanceof Error && (error.message.includes('RESOURCE_EXHAUSTED') || error.message.includes('429'))) {
                    isRateLimitError = true;
                }

                if (isRateLimitError) {
                    errorMessage = "API quota exceeded. Punctuation paused for 1 minute.";
                    if (!isPunctuationRateLimited) {
                        setIsPunctuationRateLimited(true);
                        setTimeout(() => {
                            setIsPunctuationRateLimited(false);
                            showNotification("Punctuation is active again.", "success", 4000);
                        }, 60000);
                    }
                }
                
                showNotification(errorMessage, "error", 5000);

                const erroredSegmentData = { ...segmentToProcess, isPunctuating: false, isQueued: false, text: `${segmentToProcess.text} (Punctuation failed)` };
                const addedErroredSegment = await addSegment(erroredSegmentData);
                setSegments(prev => prev.map(seg => seg.timestamp === segmentToProcess.timestamp ? addedErroredSegment : seg));
            } finally {
                setPunctuationQueue(prev => prev.slice(1));
                setIsPunctuationWorkerBusy(false);
            }
        };
        
        processQueue();

    }, [punctuationQueue, isPunctuationWorkerBusy, addSegment, settings.autoCopy, showNotification, isPunctuationRateLimited]);
    
    useEffect(() => {
        setIsRecording(isListening);

        if (wasListeningRef.current && !isListening) {
            const combinedTranscript = (currentTranscript + ' ' + liveTranscript).trim();
            
            if (combinedTranscript) {
                const newSegment: Segment = { 
                    text: combinedTranscript, 
                    timestamp: Date.now(), 
                    isPunctuating: false, 
                    isQueued: true, 
                    isPinned: false 
                };
                
                setSegments(prev => [...prev, newSegment]);
                setPunctuationQueue(prev => [...prev, newSegment]);
                setCurrentTranscript('');
                setLiveTranscript('');
            }
        }

        wasListeningRef.current = isListening;
    }, [isListening, currentTranscript, liveTranscript]);
    
    const toggleRecording = useCallback(async () => {
        if (notification) setNotification(null);
        if (isListening) {
            stop();
        } else {
            try {
                setLiveTranscript('');
                setCurrentTranscript('');
                await start();
            } catch (err) {
                const errorMessage = err instanceof Error ? err.message : "An unknown error occurred.";
                console.error("Failed to start recording:", err);
                showNotification(errorMessage, "error", 5000);
            }
        }
    }, [isListening, start, stop, notification, showNotification]);

    const hotkeyCallback = useCallback((e: KeyboardEvent) => {
        e.preventDefault();
        const target = e.target as HTMLElement;
        if (target.tagName.toLowerCase() !== 'textarea' && target.tagName.toLowerCase() !== 'input' && appView === 'transcription') {
            toggleRecording();
        }
    }, [toggleRecording, appView]);

    useHotkeys(settings.hotkey, hotkeyCallback);

    useEffect(() => {
        const loadContent = async () => {
            const content = await getTodaysSegments();
            setSegments(content);
            await refreshProjects();
        };
        loadContent();
    }, [getTodaysSegments, refreshProjects]);

    const handleSaveToWorkspace = () => {
        if (segments.length === 0) {
            showNotification("Nothing to save.", "error");
            return;
        }
        setSegmentToSave(null); // Indicates we're saving all segments
        setIsSaveModalOpen(true);
    };

    const handleArchiveSegment = (timestamp: number) => {
        const segment = segments.find(s => s.timestamp === timestamp);
        if (segment) {
            setSegmentToSave(segment);
            setIsSaveModalOpen(true);
        }
    };

    const handleConfirmSave = async (title: string, projectId: number, shouldClear: boolean) => {
        try {
            if (segmentToSave) {
                // Archiving a single segment
                await addNote({ title, projectId, content: segmentToSave.text });
                showNotification('Note archived!', 'success');
                if (segmentToSave.id) {
                    await deleteSegment(segmentToSave.id);
                    setSegments(prev => prev.filter(s => s.id !== segmentToSave.id));
                }
            } else {
                // Saving all daily segments
                const combinedText = segments.filter(s => !s.isPinned).map(s => s.text).join('\n\n');
                if (!combinedText) {
                    showNotification('No unpinned notes to save.', 'error');
                    return;
                }
                await addNote({ title, projectId, content: combinedText });
                showNotification('Notes saved to workspace!', 'success');
                if (shouldClear) {
                    await clearTodaysSegments();
                    setSegments(prev => prev.filter(s => s.isPinned)); // Keep pinned segments
                    showNotification('Daily notes cleared!', 'success', 4000);
                }
            }
        } catch (error) {
            showNotification('Failed to save note.', 'error');
            console.error(error);
        } finally {
            setIsSaveModalOpen(false);
            setSegmentToSave(null);
        }
    };
    
    const downloadFile = (filename: string, content: string, mime: string) => {
        const blob = new Blob([content], { type: mime });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    const handleDownloadAllAsMd = () => {
        if (segments.length === 0) {
            showNotification("Nothing to download.", "error");
            return;
        }
        const combinedText = segments.map(s => s.text).join('\n\n');
        const content = formatToMarkdown(combinedText, profile);
        downloadFile(`myVoiceNote-${new Date().toISOString()}.md`, content, 'text/markdown;charset=utf-8');
        showNotification('Downloaded all as Markdown!', 'success');
    };

    const handleDownloadAllAsZip = async () => {
        if (segments.length === 0) {
            showNotification("Nothing to download.", "error");
            return;
        }
        const zip = new JSZip();
        segments.forEach(segment => {
            const content = formatToMarkdown(segment.text, profile);
            zip.file(`segment-${segment.timestamp}.md`, content);
        });
        const zipBlob = await zip.generateAsync({ type: "blob" });
        const url = URL.createObjectURL(zipBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `myVoiceNote-All-${new Date().toISOString()}.zip`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        showNotification('Downloaded all as ZIP!', 'success');
    };

    const handleCopyAll = async () => {
        const combinedText = segments.map(s => s.text).join('\n\n');

        if (!combinedText) {
            showNotification("Nothing to copy.", "error");
            return;
        }
        try {
            await navigator.clipboard.writeText(combinedText);
            showNotification('Copied all to clipboard!', 'success');
        } catch (err) {
            console.error('Failed to copy text: ', err);
            showNotification('Could not copy to clipboard.', 'error');
        }
    };

    const handleCopySegment = useCallback(async (text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            showNotification('Segment copied!', 'success', 2000);
        } catch (err) {
            console.error('Failed to copy segment: ', err);
            showNotification('Could not copy segment.', 'error', 2000);
        }
    }, [showNotification]);

    const handleUpdateSegment = useCallback(async (timestamp: number, newText: string) => {
        const segmentToUpdate = segments.find(s => s.timestamp === timestamp);
        if (segmentToUpdate) {
            const updated = { ...segmentToUpdate, text: newText };
            await updateSegment(updated);
            setSegments(prev => prev.map(s => s.timestamp === timestamp ? updated : s));
            showNotification('Segment updated!', 'success', 2000);
        }
    }, [segments, updateSegment, showNotification]);

    const handleDeleteSegment = useCallback(async (timestamp: number) => {
        const segmentToDelete = segments.find(s => s.timestamp === timestamp);
        if (segmentToDelete && segmentToDelete.id) {
            await deleteSegment(segmentToDelete.id);
            setSegments(prev => prev.filter(s => s.timestamp !== timestamp));
            showNotification('Segment deleted!', 'success', 2000);
        }
    }, [segments, deleteSegment, showNotification]);

    const handleDownloadSegment = useCallback((text: string, timestamp: number) => {
        const content = formatToMarkdown(text, profile);
        downloadFile(`segment-${timestamp}.md`, content, 'text/markdown;charset=utf-8');
        showNotification('Segment downloaded!', 'success', 2000);
    }, [profile, showNotification]);
    
    const handleTogglePin = useCallback(async (timestamp: number) => {
        const segmentToToggle = segments.find(s => s.timestamp === timestamp);
        if (!segmentToToggle) return;

        const isNowPinned = !segmentToToggle.isPinned;

        if (isNowPinned) {
            // Pinning: Also save a safe copy to the "Inbox" project in the workspace
            try {
                const inboxProject = await findOrCreateProjectByName('Inbox');
                if (inboxProject && inboxProject.id) {
                     const noteTitle = segmentToToggle.text.length > 40 
                        ? segmentToToggle.text.substring(0, 40) + '...'
                        : segmentToToggle.text;
                    await addNote({ title: noteTitle, projectId: inboxProject.id, content: segmentToToggle.text });
                    showNotification('Note also saved to Inbox!', 'success', 2500);
                    await refreshProjects();
                } else {
                     throw new Error("Could not create or find Inbox project.");
                }
            } catch (error) {
                console.error("Failed to save pinned note to Inbox:", error);
                showNotification('Could not save copy to Inbox.', 'error');
            }
        }

        // Update the segment's pinned state for the UI
        const pinnedCount = segments.filter(s => s.isPinned).length;
        const updated = { 
            ...segmentToToggle, 
            isPinned: isNowPinned,
            pinnedOrder: isNowPinned ? (segmentToToggle.pinnedOrder ?? pinnedCount) : undefined
        };
        await updateSegment(updated);
        setSegments(prev => prev.map(s => s.timestamp === timestamp ? updated : s));

    }, [segments, updateSegment, findOrCreateProjectByName, addNote, showNotification, refreshProjects]);

    const handleReorderPinned = useCallback(async (reorderedSegments: Segment[]) => {
        const updatedSegments = reorderedSegments.map((segment, index) => ({
            ...segment,
            pinnedOrder: index,
        }));
        setSegments(prev => {
            const unpinned = prev.filter(s => !s.isPinned);
            return [...unpinned, ...updatedSegments];
        });
        await batchUpdateSegments(updatedSegments);
    }, [batchUpdateSegments]);

    const chronologicalSegments = useMemo(() => segments.filter(s => !s.isPinned).sort((a, b) => a.timestamp - b.timestamp), [segments]);
    const pinnedSegments = useMemo(() => segments.filter(s => s.isPinned).sort((a, b) => (a.pinnedOrder ?? 0) - (b.pinnedOrder ?? 0)), [segments]);

    return (
        <div className="flex flex-col h-screen font-sans bg-gray-900 text-gray-200 p-4 sm:p-6 md:p-8 max-w-7xl mx-auto w-full">
            <header className="flex justify-between items-center mb-4">
                <h1 className="text-2xl font-bold text-gray-100 flex items-center">
                    <img src="https://img.icons8.com/nolan/64/microphone.png" alt="logo" className="w-8 h-8 mr-2"/>
                    myVoiceNote
                </h1>
                <div className="flex items-center space-x-4">
                     <button 
                        onClick={() => setAppView(appView === 'transcription' ? 'workspace' : 'transcription')} 
                        className="text-gray-400 hover:text-white transition-colors"
                        title={appView === 'transcription' ? "Open Workspace" : "Open Transcription"}
                    >
                        <i className={`fas ${appView === 'transcription' ? 'fa-folder-open' : 'fa-microphone-alt'} fa-lg`}></i>
                    </button>
                    <button onClick={() => setIsSettingsOpen(true)} className="text-gray-400 hover:text-white transition-colors" title="Settings">
                        <i className="fas fa-cog fa-lg"></i>
                    </button>
                </div>
            </header>

            {notification && (
                <div className={`fixed top-5 right-5 p-4 rounded-lg shadow-lg text-white ${notification.type === 'success' ? 'bg-green-600' : 'bg-red-600'} transition-opacity duration-300 z-50`}>
                    {notification.message}
                </div>
            )}
            
            {appView === 'transcription' ? (
                <>
                    <Hud
                        isRecording={isRecording}
                        volume={volume}
                        onToggleRecording={toggleRecording}
                    />

                    <div className="flex-grow grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4 overflow-hidden">
                        <main className="flex flex-col bg-gray-800 rounded-lg shadow-2xl overflow-hidden">
                            <Editor
                                segments={chronologicalSegments}
                                liveTranscript={(currentTranscript + ' ' + liveTranscript).trim()}
                                onCopySegment={handleCopySegment}
                                onUpdateSegment={handleUpdateSegment}
                                onDeleteSegment={handleDeleteSegment}
                                onDownloadSegment={handleDownloadSegment}
                                onTogglePin={handleTogglePin}
                                onArchiveSegment={handleArchiveSegment}
                                isRecording={isRecording}
                                hotkey={settings.hotkey}
                            />
                            <Toolbar
                                onSaveToWorkspace={handleSaveToWorkspace}
                                onCopy={handleCopyAll}
                                onDownloadMD={handleDownloadAllAsMd}
                                onDownloadZIP={handleDownloadAllAsZip}
                                isRecording={isRecording}
                                isActionable={segments.length > 0}
                            />
                        </main>
                        <aside className="flex flex-col bg-gray-800/50 rounded-lg shadow-2xl overflow-hidden">
                            <Workspace
                                segments={pinnedSegments}
                                onCopySegment={handleCopySegment}
                                onUpdateSegment={handleUpdateSegment}
                                onDeleteSegment={handleDeleteSegment}
                                onDownloadSegment={handleDownloadSegment}
                                onTogglePin={handleTogglePin}
                                onReorder={handleReorderPinned}
                                onArchiveSegment={handleArchiveSegment}
                            />
                        </aside>
                    </div>
                </>
            ) : (
                <WorkspaceManager onProjectsUpdate={refreshProjects} />
            )}


            <SettingsPanel
                isOpen={isSettingsOpen}
                onClose={() => setIsSettingsOpen(false)}
                settings={settings}
                onSettingsChange={handleSettingsChange}
            />
            
            <SaveNoteModal
                isOpen={isSaveModalOpen}
                onClose={() => setIsSaveModalOpen(false)}
                onSave={handleConfirmSave}
                projects={projects}
                segmentToSave={segmentToSave}
                addProject={addProject}
                onProjectCreated={refreshProjects}
            />
            
            <footer className="text-center text-xs text-gray-500 mt-4">
              {appView === 'transcription' && <p>Press <kbd className="px-2 py-1.5 text-xs font-semibold text-gray-800 bg-gray-100 border border-gray-200 rounded-lg">{settings.hotkey}</kbd> to talk. Optimized for German.</p>}
            </footer>
        </div>
    );
};

export default App;
