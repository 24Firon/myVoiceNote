
import React, { useState, useEffect } from 'react';
import { Project, Segment } from '../types';

interface SaveNoteModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (title: string, projectId: number, shouldClear: boolean) => void;
    projects: Project[];
    segmentToSave: Segment | null; // null indicates saving all segments
    addProject: (name: string) => Promise<Project>;
    onProjectCreated: () => void;
}

export const SaveNoteModal: React.FC<SaveNoteModalProps> = ({ isOpen, onClose, onSave, projects, segmentToSave, addProject, onProjectCreated }) => {
    const [title, setTitle] = useState('');
    const [selectedProjectId, setSelectedProjectId] = useState<number | ''>('');
    const [shouldClear, setShouldClear] = useState(true);
    const [showNewProject, setShowNewProject] = useState(false);
    const [newProjectName, setNewProjectName] = useState('');
    
    useEffect(() => {
        if (isOpen) {
            // Pre-fill title with a default value
            const now = new Date();
            let defaultTitle = `Note from ${now.toLocaleDateString()} ${now.toLocaleTimeString()}`;
            if (segmentToSave) {
                defaultTitle = segmentToSave.text.substring(0, 50) + (segmentToSave.text.length > 50 ? '...' : '');
            }
            setTitle(defaultTitle);
            
            // Pre-select the first project if available
            if (projects.length > 0 && projects[0].id) {
                setSelectedProjectId(projects[0].id);
            } else {
                 setSelectedProjectId('');
            }
            setShowNewProject(false);
            setNewProjectName('');
        }
    }, [isOpen, projects, segmentToSave]);

    if (!isOpen) return null;

    const handleSaveClick = () => {
        if (title.trim() && selectedProjectId !== '') {
            onSave(title.trim(), selectedProjectId as number, shouldClear);
        }
    };

    const handleCreateProject = async () => {
        if (newProjectName.trim()) {
            try {
                const newProject = await addProject(newProjectName.trim());
                await onProjectCreated(); // Refresh projects in parent
                setSelectedProjectId(newProject.id!);
                setShowNewProject(false);
                setNewProjectName('');
            } catch (e) {
                console.error("Failed to create project", e);
                // Optionally show an error to the user
            }
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
            <div className="w-full max-w-md p-6 bg-gray-800 rounded-lg shadow-xl" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-bold">{segmentToSave ? 'Archive Note' : 'Save Notes'} to Workspace</h2>
                    <button onClick={onClose} className="text-2xl leading-none text-gray-400 hover:text-white">&times;</button>
                </div>
                
                <div className="space-y-4">
                    <div>
                        <label htmlFor="noteTitle" className="block mb-1 text-sm font-medium text-gray-300">Note Title</label>
                        <input
                            type="text"
                            id="noteTitle"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                        />
                    </div>
                     <div>
                        <label htmlFor="project" className="block mb-1 text-sm font-medium text-gray-300">Project</label>
                        {!showNewProject ? (
                            <div className="flex items-center space-x-2">
                                <select
                                    id="project"
                                    value={selectedProjectId}
                                    onChange={(e) => setSelectedProjectId(Number(e.target.value))}
                                    className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                                >
                                    <option value="" disabled>Select a project</option>
                                    {projects.map(p => (
                                        <option key={p.id} value={p.id}>{p.name}</option>
                                    ))}
                                </select>
                                <button onClick={() => setShowNewProject(true)} className="px-3 py-2 bg-gray-600 hover:bg-gray-500 rounded-md" title="Create new project">
                                    <i className="fas fa-plus"></i>
                                </button>
                            </div>
                        ) : (
                            <div className="flex items-center space-x-2">
                                <input
                                    type="text"
                                    value={newProjectName}
                                    onChange={e => setNewProjectName(e.target.value)}
                                    placeholder="New project name..."
                                    className="w-full bg-gray-900/50 rounded-md px-3 py-2 text-sm focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                                    autoFocus
                                />
                                <button onClick={handleCreateProject} className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 rounded-md text-sm">Create</button>
                                <button onClick={() => setShowNewProject(false)} className="px-3 py-1 bg-gray-600 hover:bg-gray-500 rounded-md text-sm">Cancel</button>
                            </div>
                        )}
                         {projects.length === 0 && !showNewProject && <p className="mt-2 text-xs text-yellow-400">No projects found. Please create one.</p>}
                    </div>
                     {!segmentToSave && (
                        <div>
                            <label className="flex items-center space-x-3 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={shouldClear}
                                    onChange={(e) => setShouldClear(e.target.checked)}
                                    className="w-4 h-4 bg-gray-700 border-gray-300 rounded text-indigo-600 focus:ring-indigo-500"
                                />
                                <span className="text-sm font-medium text-gray-300">Clear daily notes after saving</span>
                            </label>
                        </div>
                     )}
                </div>

                <div className="flex justify-end mt-8 space-x-3">
                    <button 
                        onClick={onClose}
                        className="px-4 py-2 text-white bg-gray-600 rounded-md hover:bg-gray-500 transition-colors"
                    >
                        Cancel
                    </button>
                     <button 
                        onClick={handleSaveClick}
                        disabled={!title.trim() || selectedProjectId === ''}
                        className="px-4 py-2 text-white bg-indigo-600 rounded-md hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {segmentToSave ? 'Archive Note' : 'Save Notes'}
                    </button>
                </div>
            </div>
        </div>
    );
};