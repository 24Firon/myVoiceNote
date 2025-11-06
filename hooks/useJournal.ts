
import { useState, useEffect, useCallback } from 'react';
import { openDB, IDBPDatabase } from 'idb';
import { Segment, Project, Note } from '../types';

const DB_NAME = 'myVoiceNoteDB';
const SEGMENT_STORE = 'segments';
const PROJECT_STORE = 'projects';
const NOTE_STORE = 'notes';
const VERSION = 3; // Incremented version for new schema

export const useJournal = () => {
    const [db, setDb] = useState<IDBPDatabase | null>(null);

    useEffect(() => {
        const initDB = async () => {
            const database = await openDB(DB_NAME, VERSION, {
                upgrade(db, oldVersion, newVersion, tx) {
                    if (oldVersion < 2) {
                        if (!db.objectStoreNames.contains(SEGMENT_STORE)) {
                            const store = db.createObjectStore(SEGMENT_STORE, { keyPath: 'id', autoIncrement: true });
                            store.createIndex('timestamp', 'timestamp');
                            store.createIndex('isPinned', 'isPinned');
                        }
                    }
                     if (oldVersion < 3) {
                        if (!db.objectStoreNames.contains(PROJECT_STORE)) {
                           const projectStore = db.createObjectStore(PROJECT_STORE, { keyPath: 'id', autoIncrement: true });
                           projectStore.createIndex('createdAt', 'createdAt');
                           projectStore.createIndex('name', 'name', { unique: true });
                        }
                        if (!db.objectStoreNames.contains(NOTE_STORE)) {
                            const noteStore = db.createObjectStore(NOTE_STORE, { keyPath: 'id', autoIncrement: true });
                            noteStore.createIndex('projectId', 'projectId');
                            noteStore.createIndex('updatedAt', 'updatedAt');
                        }
                    }
                },
            });
            setDb(database);
        };
        initDB();
    }, []);

    // --- Segments ---
    const addSegment = useCallback(async (segment: Omit<Segment, 'id'>): Promise<Segment> => {
        if (!db) throw new Error("Database not initialized");
        const id = await db.add(SEGMENT_STORE, segment);
        return { ...segment, id: id as number };
    }, [db]);

    const updateSegment = useCallback(async (segment: Segment) => {
        if (!db) return;
        await db.put(SEGMENT_STORE, segment);
    }, [db]);
    
    const batchUpdateSegments = useCallback(async (segments: Segment[]) => {
        if (!db) return;
        const tx = db.transaction(SEGMENT_STORE, 'readwrite');
        await Promise.all(segments.map(segment => tx.store.put(segment)));
        await tx.done;
    }, [db]);

    const deleteSegment = useCallback(async (id: number) => {
        if (!db) return;
        await db.delete(SEGMENT_STORE, id);
    }, [db]);

    const clearTodaysSegments = useCallback(async () => {
        if (!db) return;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const startOfToday = today.getTime();
        const segmentsToDelete = await db.getAllFromIndex(SEGMENT_STORE, 'timestamp', IDBKeyRange.lowerBound(startOfToday));
        
        // Filter out pinned segments, they should not be cleared.
        const unpinnedSegments = segmentsToDelete.filter(s => !s.isPinned);

        if(unpinnedSegments.length === 0) return;

        const tx = db.transaction(SEGMENT_STORE, 'readwrite');
        await Promise.all(unpinnedSegments.map(s => s.id && tx.store.delete(s.id)));
        await tx.done;
    }, [db]);

    const getTodaysSegments = useCallback(async (): Promise<Segment[]> => {
        if (!db) return [];
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const startOfToday = today.getTime();
        return await db.getAllFromIndex(SEGMENT_STORE, 'timestamp', IDBKeyRange.lowerBound(startOfToday));
    }, [db]);

    // --- Projects ---
    const addProject = useCallback(async (name: string): Promise<Project> => {
        if (!db) throw new Error("Database not initialized");
        const project = { name, createdAt: Date.now() };
        const id = await db.add(PROJECT_STORE, project);
        return { ...project, id: id as number };
    }, [db]);

    const getProjects = useCallback(async (): Promise<Project[]> => {
        if (!db) return [];
        return (await db.getAll(PROJECT_STORE)).sort((a,b) => b.createdAt - a.createdAt);
    }, [db]);
    
    const findOrCreateProjectByName = useCallback(async (name: string): Promise<Project> => {
        if (!db) throw new Error("Database not initialized");
        const tx = db.transaction(PROJECT_STORE, 'readwrite');
        const index = tx.store.index('name');
        let project = await index.get(name);
        if (!project) {
            const projectData = { name, createdAt: Date.now() };
            const id = await tx.store.add(projectData);
            project = { ...projectData, id: id as number};
        }
        await tx.done;
        return project;
    }, [db]);

    const deleteProject = useCallback(async (projectId: number) => {
        if (!db) return;
        const tx = db.transaction([NOTE_STORE, PROJECT_STORE], 'readwrite');
        const noteStore = tx.objectStore(NOTE_STORE);
        const projectStore = tx.objectStore(PROJECT_STORE);
        const notesToDelete = await noteStore.index('projectId').getAll(projectId);

        await Promise.all(notesToDelete.map(note => note.id && noteStore.delete(note.id)));
        await projectStore.delete(projectId);
        await tx.done;
    }, [db]);

    // --- Notes ---
    const addNote = useCallback(async (note: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>): Promise<Note> => {
        if (!db) throw new Error("Database not initialized");
        const now = Date.now();
        const fullNote = { ...note, createdAt: now, updatedAt: now };
        const id = await db.add(NOTE_STORE, fullNote);
        return { ...fullNote, id: id as number };
    }, [db]);

    const getNotesByProject = useCallback(async (projectId: number): Promise<Note[]> => {
        if (!db) return [];
        return (await db.getAllFromIndex(NOTE_STORE, 'projectId', projectId)).sort((a,b) => b.updatedAt - a.updatedAt);
    }, [db]);

    const updateNote = useCallback(async (note: Note): Promise<Note> => {
        if (!db) throw new Error("Database not initialized");
        const noteToUpdate = { ...note, updatedAt: Date.now() };
        await db.put(NOTE_STORE, noteToUpdate);
        return noteToUpdate;
    }, [db]);

    const deleteNote = useCallback(async (id: number) => {
        if (!db) return;
        await db.delete(NOTE_STORE, id);
    }, [db]);

    return { 
        addSegment, getTodaysSegments, updateSegment, deleteSegment, batchUpdateSegments, clearTodaysSegments,
        addProject, getProjects, deleteProject, findOrCreateProjectByName,
        addNote, getNotesByProject, updateNote, deleteNote
    };
};