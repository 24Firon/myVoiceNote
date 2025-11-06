
import { useState, useRef, useCallback } from 'react';
import { createBlob } from '../lib/audioUtils';

interface UseAudioCaptureProps {
    onAudio: (blob: { data: string; mimeType: string }) => void;
    onVolumeChange: (volume: number) => void;
    silenceDuration: number;
    onSilence: () => void;
}

export const useAudioCapture = ({ onAudio, onVolumeChange, silenceDuration, onSilence }: UseAudioCaptureProps) => {
    const audioContextRef = useRef<AudioContext | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const silenceTimerRef = useRef<number | null>(null);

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

        requestAnimationFrame(processAudio);
    }, [onVolumeChange, onSilence, silenceDuration]);

    const start = useCallback(async () => {
        if (streamRef.current) return;

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamRef.current = stream;

            audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
            const audioContext = audioContextRef.current;
            sourceRef.current = audioContext.createMediaStreamSource(stream);
            
            analyserRef.current = audioContext.createAnalyser();
            analyserRef.current.fftSize = 256;
            
            scriptProcessorRef.current = audioContext.createScriptProcessor(4096, 1, 1);
            scriptProcessorRef.current.onaudioprocess = (event) => {
                const inputData = event.inputBuffer.getChannelData(0);
                const pcmBlob = createBlob(inputData);
                onAudio(pcmBlob);
            };

            sourceRef.current.connect(analyserRef.current);
            sourceRef.current.connect(scriptProcessorRef.current);
            scriptProcessorRef.current.connect(audioContext.destination);

            processAudio();

        } catch (error) {
            console.error('Error starting audio capture:', error);
            throw error;
        }
    }, [onAudio, processAudio]);

    const stop = useCallback(() => {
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
        if (scriptProcessorRef.current) {
            scriptProcessorRef.current.disconnect();
            scriptProcessorRef.current = null;
        }
        if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
            audioContextRef.current.close();
            audioContextRef.current = null;
        }
        onVolumeChange(0);
    }, [onVolumeChange]);

    return { start, stop };
};
