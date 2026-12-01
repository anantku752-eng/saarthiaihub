import React, { useState, useRef, useEffect } from 'react';
import { 
  Sparkles, 
  Mic, 
  HelpCircle, 
  GripHorizontal, 
  X, 
  Bot,
  MessageSquare
} from 'lucide-react';

interface DraggableAiMitraDockProps {
  onOpenAiChat: () => void;
  onOpenVoiceAssistant: () => void;
  onOpenVoiceLegend: () => void;
}

export const DraggableAiMitraDock: React.FC<DraggableAiMitraDockProps> = ({
  onOpenAiChat,
  onOpenVoiceAssistant,
  onOpenVoiceLegend
}) => {
  // Initial position docked near the bottom right above the navigation bar
  const [position, setPosition] = useState<{ x: number; y: number }>(() => {
    if (typeof window !== 'undefined') {
      const initX = Math.max(16, window.innerWidth - 180);
      const initY = Math.max(80, window.innerHeight - 150);
      return { x: initX, y: initY };
    }
    return { x: 300, y: 550 };
  });

  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [hasMoved, setHasMoved] = useState(false);
  const dockRef = useRef<HTMLDivElement>(null);

  // Keep within viewport bounds on window resize
  useEffect(() => {
    const handleResize = () => {
      setPosition(prev => {
        const maxX = Math.max(16, window.innerWidth - 200);
        const maxY = Math.max(60, window.innerHeight - 100);
        return {
          x: Math.min(Math.max(16, prev.x), maxX),
          y: Math.min(Math.max(60, prev.y), maxY)
        };
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Mouse Drag Handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    // Only drag from handle or non-button areas
    setIsDragging(true);
    setHasMoved(false);
    setDragOffset({
      x: e.clientX - position.x,
      y: e.clientY - position.y
    });
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      setHasMoved(true);
      const newX = e.clientX - dragOffset.x;
      const newY = e.clientY - dragOffset.y;
      const maxX = Math.max(16, window.innerWidth - 190);
      const maxY = Math.max(50, window.innerHeight - 80);

      setPosition({
        x: Math.min(Math.max(16, newX), maxX),
        y: Math.min(Math.max(50, newY), maxY)
      });
    };

    const handleMouseUp = () => {
      if (isDragging) {
        setIsDragging(false);
      }
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragOffset]);

  // Touch Drag Handlers for Mobile Web
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      setIsDragging(true);
      setHasMoved(false);
      setDragOffset({
        x: touch.clientX - position.x,
        y: touch.clientY - position.y
      });
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || e.touches.length !== 1) return;
    setHasMoved(true);
    const touch = e.touches[0];
    const newX = touch.clientX - dragOffset.x;
    const newY = touch.clientY - dragOffset.y;
    const maxX = Math.max(16, window.innerWidth - 190);
    const maxY = Math.max(50, window.innerHeight - 80);

    setPosition({
      x: Math.min(Math.max(16, newX), maxX),
      y: Math.min(Math.max(50, newY), maxY)
    });
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
  };

  return (
    <div
      ref={dockRef}
      style={{
        transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
        touchAction: 'none'
      }}
      className={`fixed top-0 left-0 z-40 select-none transition-shadow ${
        isDragging ? 'cursor-grabbing scale-105 shadow-2xl opacity-95' : 'cursor-default shadow-xl'
      }`}
    >
      <div className="bg-slate-900/90 hover:bg-slate-900 backdrop-blur-md text-white rounded-full p-1.5 pl-2.5 pr-2 border-2 border-indigo-400/50 flex items-center gap-1.5 shadow-2xl ring-4 ring-indigo-950/30">
        {/* Drag Grip Handle */}
        <div 
          onMouseDown={handleMouseDown}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="cursor-grab active:cursor-grabbing p-1 text-slate-400 hover:text-white flex items-center justify-center -ml-1"
          title="Drag dock anywhere on screen"
        >
          <GripHorizontal size={14} className="rotate-90" />
        </div>

        {/* AI Mitra Chat Button */}
        <button
          type="button"
          onClick={() => {
            if (!hasMoved) onOpenAiChat();
          }}
          className="flex items-center gap-1.5 px-2.5 py-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-full font-black text-xs shadow-md active:scale-95 transition-all cursor-pointer"
          title="Open AI Mitra 24x7 Assistant"
        >
          <Sparkles size={13} className="text-amber-300 animate-spin-slow" />
          <span>AI Mitra</span>
        </button>

        {/* Voice Trigger Microphone */}
        <button
          type="button"
          onClick={() => {
            if (!hasMoved) onOpenVoiceAssistant();
          }}
          className="w-7 h-7 rounded-full bg-indigo-500/30 hover:bg-indigo-500 text-indigo-300 hover:text-white flex items-center justify-center transition-all cursor-pointer active:scale-95"
          title="Hands-free Voice AI Assistant"
        >
          <Mic size={13} />
        </button>

        {/* Voice Legend / Help Modal Trigger */}
        <button
          type="button"
          onClick={() => {
            if (!hasMoved) onOpenVoiceLegend();
          }}
          className="w-7 h-7 rounded-full bg-slate-800 hover:bg-slate-700 text-amber-400 flex items-center justify-center transition-all cursor-pointer active:scale-95"
          title="View Voice Command Legend & Accessibility Tips"
        >
          <HelpCircle size={13} />
        </button>
      </div>
    </div>
  );
};

export default DraggableAiMitraDock;
