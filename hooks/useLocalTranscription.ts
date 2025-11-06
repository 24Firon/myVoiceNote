
import { useState, useRef, useCallback, useEffect } from 'react';

// FIX: Add manual type definitions for the Web Speech API to fix "Cannot find name 'SpeechRecognition'" error.
// These interfaces are not always included in default TypeScript lib files.
interface SpeechRecognitionAlternative {
    readonly transcript: string;
    readonly confidence: number;
}

interface SpeechRecognitionResult {
    readonly isFinal: boolean;
    readonly length: number;
    item(index: number): SpeechRecognitionAlternative;
    [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultList {
    readonly length: number;
    item(index: number): SpeechRecognitionResult;
    [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEvent extends Event {
    readonly resultIndex: number;
    readonly results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent extends Event {
    readonly error: string;
    readonly message: string;
}

interface SpeechRecognition extends EventTarget {
    continuous: boolean;
    grammars: any;
    interimResults: boolean;
    lang: string;
    maxAlternatives: number;
    start(): void;
    stop(): void;
    abort(): void;
    onstart: ((this: SpeechRecognition, ev: Event) => any) | null;
    onresult: ((this: SpeechRecognition, ev: SpeechRecognitionEvent) => any) | null;
    onerror: ((this: SpeechRecognition, ev: SpeechRecognitionErrorEvent) => any) | null;
    onend: ((this: SpeechRecognition, ev: Event) => any) | null;
}

// For cross-browser compatibility
// FIX: Cast window to `any` to access non-standard `SpeechRecognition` property
// and rename variable to `SpeechRecognitionAPI` to avoid shadowing the global `SpeechRecognition` type.
const SpeechRecognitionAPI: { new (): SpeechRecognition } | undefined = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

interface UseLocalTranscriptionProps {
    onTranscriptionUpdate: (update: { text: string; isFinal: boolean }) => void;
    onVolumeChange: (volume: number) => void;
    onSilence: () => void;
    silenceDuration: number; // in ms
    language: string;
}

export const useLocalTranscription = ({
    onTranscriptionUpdate,
    onVolumeChange,
    onSilence,
    silenceDuration,
    language,
}: UseLocalTranscriptionProps) => {
    const [isListening, setIsListening] = useState(false);
    
    // FIX: The type `SpeechRecognition` now correctly refers to the global interface
    // because the local constant with the same name has been renamed.
    const recognitionRef = useRef<SpeechRecognition | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const silenceTimerRef = useRef<number | null>(null);
    const animationFrameRef = useRef<number | null>(null);
    const manualStopRef = useRef(false);

    const processAudio = useCallback(() => {
        if (!analyserRef.current) return;
        
        const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(dataArray);
        let sum = 0;
        for (const amplitude of dataArray) {
            sum += amplitude * amplitude;
        }
        const volume = Math.sqrt(sum / dataArray.length) / 100;
        onVolumeChange(volume);
        
        if (volume > 0.02) { // VAD threshold
            if (silenceTimerRef.current) {
                clearTimeout(silenceTimerRef.current);
                silenceTimerRef.current = null;
            }
        } else if (!silenceTimerRef.current) {
             silenceTimerRef.current = window.setTimeout(() => {
                onSilence();
             }, silenceDuration);
        }

        animationFrameRef.current = requestAnimationFrame(processAudio);
    }, [onVolumeChange, onSilence, silenceDuration]);
    
    
    const stop = useCallback(() => {
        manualStopRef.current = true;
        
        if (recognitionRef.current) {
            // Unsubscribe from events to prevent handlers from firing during cleanup
            recognitionRef.current.onstart = null;
            recognitionRef.current.onerror = null;
            recognitionRef.current.onend = null;
            recognitionRef.current.onresult = null;
            recognitionRef.current.stop();
        }
        
        if (animationFrameRef.current) {
            cancelAnimationFrame(animationFrameRef.current);
            animationFrameRef.current = null;
        }

        if (silenceTimerRef.current) {
            clearTimeout(silenceTimerRef.current);
            silenceTimerRef.current = null;
        }
        
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
        
        if (sourceRef.current) {
            sourceRef.current.disconnect();
            sourceRef.current = null;
        }
        
        if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
            audioContextRef.current.close().catch(console.error);
            audioContextRef.current = null;
        }
        
        onVolumeChange(0);
        setIsListening(false);
        recognitionRef.current = null;

    }, [onVolumeChange]);


    const start = useCallback(async () => {
        if (isListening) return;
        
        // FIX: Use renamed `SpeechRecognitionAPI` variable.
        if (!SpeechRecognitionAPI) {
            console.error("Speech Recognition API not supported in this browser.");
            throw new Error("Speech Recognition API not supported.");
        }

        manualStopRef.current = false;

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamRef.current = stream;

            audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
            const audioContext = audioContextRef.current;
            sourceRef.current = audioContext.createMediaStreamSource(stream);
            analyserRef.current = audioContext.createAnalyser();
            analyserRef.current.fftSize = 256;
            sourceRef.current.connect(analyserRef.current);
            processAudio();

            // FIX: Use renamed `SpeechRecognitionAPI` to create a new instance.
            const recognition = new SpeechRecognitionAPI();
            recognition.lang = language;
            recognition.continuous = true;
            recognition.interimResults = true;
            recognition.maxAlternatives = 1;
            recognitionRef.current = recognition;
            
            recognition.onstart = () => {
                setIsListening(true);
            };

            recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
                console.error('Speech recognition error:', event.error, event.message);
                // Critical errors that should stop the recognition entirely to prevent loops.
                const criticalErrors = ['not-allowed', 'service-not-allowed', 'network', 'audio-capture', 'aborted'];
                if (criticalErrors.includes(event.error)) {
                    stop();
                    // Propagate a user-friendly error message.
                    throw new Error(`Microphone error: ${event.error}. Please check permissions and connection.`);
                }
            };
            
            recognition.onend = () => {
                // Only restart if it wasn't a manual stop and no critical error occurred.
                if (!manualStopRef.current) {
                    recognition.start();
                } else {
                     setIsListening(false);
                }
            };

            recognition.onresult = (event: SpeechRecognitionEvent) => {
                let interimTranscript = '';
                let finalTranscript = '';

                for (let i = event.resultIndex; i < event.results.length; ++i) {
                    if (event.results[i].isFinal) {
                        finalTranscript += event.results[i][0].transcript;
                    } else {
                        interimTranscript += event.results[i][0].transcript;
                    }
                }
                
                if (finalTranscript) {
                    onTranscriptionUpdate({ text: finalTranscript, isFinal: true });
                }
                if (interimTranscript) {
                    onTranscriptionUpdate({ text: interimTranscript, isFinal: false });
                }
            };

            recognition.start();

        } catch (error) {
            console.error('Error starting local transcription:', error);
            stop(); // Ensure cleanup on failure
            throw error;
        }
    }, [isListening, language, processAudio, onTranscriptionUpdate, stop]);
    
    useEffect(() => {
        return () => {
            stop();
        };
    }, [stop]);

    return { start, stop, isListening };
};
