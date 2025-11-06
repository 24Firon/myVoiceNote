
import { useEffect, useRef } from 'react';

type HotkeyCallback = (event: KeyboardEvent) => void;

const parseHotkey = (hotkey: string) => {
    const parts = hotkey.toLowerCase().split('+').map(p => p.trim());
    const key = parts.pop() || '';
    
    const modifiers = {
        ctrl: parts.includes('control') || parts.includes('ctrl'),
        shift: parts.includes('shift'),
        alt: parts.includes('alt') || parts.includes('option'),
        meta: parts.includes('meta') || parts.includes('command') || parts.includes('win'),
    };
    return { key, modifiers };
};

export const useHotkeys = (hotkey: string, callback: HotkeyCallback) => {
    const callbackRef = useRef(callback);

    useEffect(() => {
        callbackRef.current = callback;
    });

    useEffect(() => {
        const { key: targetKey, modifiers: targetModifiers } = parseHotkey(hotkey);

        if (!targetKey) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            // Normalize the event key to match the parsed hotkey format (' ' -> 'space')
            const eventKey = event.key.toLowerCase() === ' ' ? 'space' : event.key.toLowerCase();
            
            if (
                eventKey === targetKey &&
                event.ctrlKey === targetModifiers.ctrl &&
                event.shiftKey === targetModifiers.shift &&
                event.altKey === targetModifiers.alt &&
                event.metaKey === targetModifiers.meta
            ) {
                callbackRef.current(event);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [hotkey]);
};
