
import React from 'react';

interface HudProps {
    isRecording: boolean;
    volume: number;
    onToggleRecording: () => void;
}

const VolumeMeter: React.FC<{ volume: number }> = ({ volume }) => {
    const bars = 30;
    const activeBars = Math.round(volume * bars);

    return (
        <div className="flex items-center space-x-1 h-8 bg-gray-700/50 px-3 rounded-full">
            {[...Array(bars)].map((_, i) => (
                <div
                    key={i}
                    className={`w-1 transition-all duration-75 ${
                        i < activeBars ? 'bg-green-500' : 'bg-gray-600'
                    }`}
                    style={{ height: `${Math.max(2, (i / bars) * 20 * (i < activeBars ? volume * 2 : 1) )}px` }}
                />
            ))}
        </div>
    );
};


export const Hud: React.FC<HudProps> = ({ isRecording, volume, onToggleRecording }) => {
    const getStatusText = () => {
        if (isRecording) return "Listening...";
        return "Idle";
    };
    
    const statusColor = isRecording ? "bg-red-500" : "bg-gray-500";
    const statusPulse = isRecording ? "animate-pulse" : "";

    return (
        <div className="flex items-center justify-center space-x-4 p-3 bg-gray-800 rounded-lg shadow-lg">
            <div className="flex items-center space-x-2">
                <div className={`w-3 h-3 rounded-full ${statusColor} ${statusPulse} transition-colors`}></div>
                <span className="text-sm font-medium text-gray-300 w-24">{getStatusText()}</span>
            </div>
            
            <button
                onClick={onToggleRecording}
                className={`relative w-20 h-20 rounded-full transition-all duration-200 ease-in-out flex items-center justify-center
                    ${isRecording ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'}
                    focus:outline-none focus:ring-4 focus:ring-offset-2 focus:ring-offset-gray-900 ${isRecording ? 'focus:ring-red-500' : 'focus:ring-green-500'}`}
            >
                <i className={`fas ${isRecording ? 'fa-stop' : 'fa-microphone-alt'} text-white text-3xl transition-transform ${isRecording ? 'scale-90' : 'scale-100'}`}></i>
            </button>
            
            <VolumeMeter volume={volume} />
        </div>
    );
};