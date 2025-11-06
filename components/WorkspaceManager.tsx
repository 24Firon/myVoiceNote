
import React, { useState, useEffect, useCallback } from 'react';
import { useJournal } from '../hooks/useJournal';
import { Project, Note } from '../types';

interface WorkspaceManagerProps {
    onProjectsUpdate: () => void;
}

export const WorkspaceManager: React.FC<WorkspaceManagerProps> = ({ onProjectsUpdate }) => {
    const { 
        getProjects, addProject, deleteProject, 
        getNotesByProject, updateNote, deleteNote 
    } = useJournal();

    const [projects, setProjects] = useState<Project[]>([]);
    const [notes, setNotes] = useState<Note[]>([]);
    const [selectedProject, setSelectedProject] = useState<Project | null>(null);
    const [selectedNote, setSelectedNote] = useState<Note | null>(null);
    const [newProjectName, setNewProjectName] = useState('');
    const [editedNoteContent, setEditedNoteContent] = useState('');

    const loadProjects = useCallback(async () => {
        const fetchedProjects = await getProjects();
        setProjects(fetchedProjects);
    }, [getProjects]);

    useEffect(() => {
        loadProjects();
    }, [loadProjects]);

    useEffect(() => {
        if (selectedProject) {
            const loadNotes = async () => {
                const fetchedNotes = await getNotesByProject(selectedProject.id!);
                setNotes(fetchedNotes);
            };
            loadNotes();
        } else {
            setNotes([]);
        }
        setSelectedNote(null);
    }, [selectedProject, getNotesByProject]);

    useEffect(() => {
        setEditedNoteContent(selectedNote?.content || '');
    }, [selectedNote]);

    const handleAddProject = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newProjectName.trim()) {
            const newProject = await addProject(newProjectName.trim());
            setProjects(prev => [newProject, ...prev]);
            setNewProjectName('');
            setSelectedProject(newProject);
            onProjectsUpdate(); // Notify parent component
        }
    };

    const handleDeleteProject = async (e: React.MouseEvent, projectId: number) => {
        e.stopPropagation();
        if (window.confirm('Are you sure you want to delete this project and all its notes?')) {
            await deleteProject(projectId);
            setProjects(prev => prev.filter(p => p.id !== projectId));
            if (selectedProject?.id === projectId) {
                setSelectedProject(null);
            }
            onProjectsUpdate(); // Notify parent component
        }
    };

    const handleSelectNote = (note: Note) => {
        setSelectedNote(note);
    };

    const handleUpdateNote = async () => {
        if (!selectedNote || editedNoteContent === selectedNote.content) return;
        const updated = await updateNote({ ...selectedNote, content: editedNoteContent });
        setSelectedNote(updated);
        setNotes(prev => prev.map(n => n.id === updated.id ? updated : n));
    };

    const handleDeleteNote = async (e: React.MouseEvent, noteId: number) => {
        e.stopPropagation();
        if (window.confirm('Are you sure you want to delete this note?')) {
            await deleteNote(noteId);
            setNotes(prev => prev.filter(n => n.id !== noteId));
            if (selectedNote?.id === noteId) {
                setSelectedNote(null);
            }
        }
    };

    return (
        <div className="flex-grow grid grid-cols-1 md:grid-cols-12 gap-4 overflow-hidden h-full">
            {/* Projects Column */}
            <div className="md:col-span-3 bg-gray-800 rounded-lg shadow-lg flex flex-col h-full overflow-hidden">
                <h2 className="text-lg font-semibold p-4 border-b border-gray-700">Projects</h2>
                <div className="overflow-y-auto flex-grow">
                    {projects.map(project => (
                        <div
                            key={project.id}
                            onClick={() => setSelectedProject(project)}
                            className={`group flex justify-between items-center p-3 cursor-pointer transition-colors ${selectedProject?.id === project.id ? 'bg-indigo-600 text-white' : 'hover:bg-gray-700'}`}
                        >
                           <span className="truncate">{project.name}</span>
                            <button onClick={(e) => handleDeleteProject(e, project.id!)} className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500 transition-opacity ml-2">
                                <i className="fas fa-trash-alt fa-sm"></i>
                            </button>
                        </div>
                    ))}
                </div>
                <form onSubmit={handleAddProject} className="p-2 border-t border-gray-700">
                    <input
                        type="text"
                        value={newProjectName}
                        onChange={e => setNewProjectName(e.target.value)}
                        placeholder="New project name..."
                        className="w-full bg-gray-900/50 rounded-md px-3 py-2 text-sm focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                    />
                </form>
            </div>

            {/* Notes Column */}
            <div className="md:col-span-4 bg-gray-800 rounded-lg shadow-lg flex flex-col h-full overflow-hidden">
                <h2 className="text-lg font-semibold p-4 border-b border-gray-700 truncate">{selectedProject ? `Notes in ${selectedProject.name}` : 'Select a Project'}</h2>
                 <div className="overflow-y-auto flex-grow">
                    {selectedProject ? notes.map(note => (
                        <div
                            key={note.id}
                            onClick={() => handleSelectNote(note)}
                            className={`group p-3 cursor-pointer border-l-4 transition-colors ${selectedNote?.id === note.id ? 'border-indigo-500 bg-gray-700/50' : 'border-transparent hover:bg-gray-700/30'}`}
                        >
                            <div className="flex justify-between items-center">
                                <h3 className="font-semibold truncate">{note.title}</h3>
                                <button onClick={(e) => handleDeleteNote(e, note.id!)} className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500 transition-opacity ml-2">
                                    <i className="fas fa-trash-alt fa-sm"></i>
                                </button>
                            </div>
                            <p className="text-xs text-gray-400 mt-1">
                                {new Date(note.updatedAt).toLocaleString()}
                            </p>
                        </div>
                    )) : (
                         <div className="p-4 text-gray-500">Please select a project to see its notes.</div>
                    )}
                 </div>
            </div>

            {/* Editor Column */}
            <div className="md:col-span-5 bg-gray-800 rounded-lg shadow-lg flex flex-col h-full overflow-hidden">
                {selectedNote ? (
                    <>
                        <div className="p-4 border-b border-gray-700 flex justify-between items-center">
                            <h2 className="text-lg font-semibold truncate">{selectedNote.title}</h2>
                            <button 
                                onClick={handleUpdateNote} 
                                className="px-3 py-1 text-sm bg-indigo-600 hover:bg-indigo-700 rounded-md disabled:opacity-50"
                                disabled={editedNoteContent === selectedNote.content}
                            >
                                Save Changes
                            </button>
                        </div>
                        <textarea
                            value={editedNoteContent}
                            onChange={e => setEditedNoteContent(e.target.value)}
                            className="w-full h-full p-4 bg-transparent text-gray-200 resize-none focus:outline-none font-mono"
                            placeholder="Note content..."
                        />
                    </>
                ) : (
                    <div className="flex-grow flex items-center justify-center text-gray-500 p-4">
                        Select a note to view or edit its content.
                    </div>
                )}
            </div>
        </div>
    );
};