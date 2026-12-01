import React, { useState, useEffect } from 'react';
import { 
  Calendar as CalendarIcon, 
  Clock, 
  Check, 
  X, 
  Sparkles, 
  ShieldCheck, 
  Sun, 
  Moon, 
  Zap, 
  Power,
  RotateCcw
} from 'lucide-react';

export interface DaySchedule {
  day: string;
  isWorking: boolean;
  start: string; // "09:00"
  end: string;   // "18:00"
}

export interface WorkerAvailabilitySchedule {
  isOnline: boolean;
  days: Record<string, DaySchedule>;
  emergency24x7: boolean;
  lunchBreak: string;
  updatedAt: string;
}

const DEFAULT_DAYS: Record<string, DaySchedule> = {
  Monday: { day: 'Monday', isWorking: true, start: '08:00', end: '20:00' },
  Tuesday: { day: 'Tuesday', isWorking: true, start: '08:00', end: '20:00' },
  Wednesday: { day: 'Wednesday', isWorking: true, start: '08:00', end: '20:00' },
  Thursday: { day: 'Thursday', isWorking: true, start: '08:00', end: '20:00' },
  Friday: { day: 'Friday', isWorking: true, start: '08:00', end: '20:00' },
  Saturday: { day: 'Saturday', isWorking: true, start: '09:00', end: '19:00' },
  Sunday: { day: 'Sunday', isWorking: false, start: '10:00', end: '16:00' }
};

interface AvailabilityCalendarModalProps {
  isOpen: boolean;
  onClose: () => void;
  workerName: string;
  initialSchedule?: WorkerAvailabilitySchedule;
  onSaveSchedule: (schedule: WorkerAvailabilitySchedule) => void;
}

const AvailabilityCalendarModal: React.FC<AvailabilityCalendarModalProps> = ({
  isOpen,
  onClose,
  workerName,
  initialSchedule,
  onSaveSchedule
}) => {
  const [schedule, setSchedule] = useState<WorkerAvailabilitySchedule>(() => {
    try {
      const saved = localStorage.getItem('saarthi_worker_availability');
      if (saved) return JSON.parse(saved);
    } catch {}
    return initialSchedule || {
      isOnline: true,
      days: DEFAULT_DAYS,
      emergency24x7: false,
      lunchBreak: '13:00 - 14:00',
      updatedAt: new Date().toISOString()
    };
  });

  const [activeTab, setActiveTab] = useState<'schedule' | 'presets'>('schedule');
  const [saveToast, setSaveToast] = useState(false);

  if (!isOpen) return null;

  const toggleDayWorking = (dayName: string) => {
    setSchedule(prev => ({
      ...prev,
      days: {
        ...prev.days,
        [dayName]: {
          ...prev.days[dayName],
          isWorking: !prev.days[dayName].isWorking
        }
      }
    }));
  };

  const updateDayHours = (dayName: string, field: 'start' | 'end', val: string) => {
    setSchedule(prev => ({
      ...prev,
      days: {
        ...prev.days,
        [dayName]: {
          ...prev.days[dayName],
          [field]: val
        }
      }
    }));
  };

  const applyPreset = (presetName: string) => {
    if (presetName === 'full_time') {
      const updated: Record<string, DaySchedule> = {};
      Object.keys(DEFAULT_DAYS).forEach(day => {
        updated[day] = {
          day,
          isWorking: day !== 'Sunday',
          start: '09:00',
          end: '19:00'
        };
      });
      setSchedule(prev => ({ ...prev, days: updated, emergency24x7: false, isOnline: true }));
    } else if (presetName === '24x7') {
      const updated: Record<string, DaySchedule> = {};
      Object.keys(DEFAULT_DAYS).forEach(day => {
        updated[day] = {
          day,
          isWorking: true,
          start: '00:00',
          end: '23:59'
        };
      });
      setSchedule(prev => ({ ...prev, days: updated, emergency24x7: true, isOnline: true }));
    } else if (presetName === 'morning') {
      const updated: Record<string, DaySchedule> = {};
      Object.keys(DEFAULT_DAYS).forEach(day => {
        updated[day] = {
          day,
          isWorking: day !== 'Sunday',
          start: '07:00',
          end: '14:00'
        };
      });
      setSchedule(prev => ({ ...prev, days: updated, emergency24x7: false, isOnline: true }));
    } else if (presetName === 'evening') {
      const updated: Record<string, DaySchedule> = {};
      Object.keys(DEFAULT_DAYS).forEach(day => {
        updated[day] = {
          day,
          isWorking: true,
          start: '16:00',
          end: '22:00'
        };
      });
      setSchedule(prev => ({ ...prev, days: updated, emergency24x7: false, isOnline: true }));
    }
  };

  const handleSave = () => {
    const finalSchedule = {
      ...schedule,
      updatedAt: new Date().toISOString()
    };
    try {
      localStorage.setItem('saarthi_worker_availability', JSON.stringify(finalSchedule));
    } catch {}
    onSaveSchedule(finalSchedule);
    setSaveToast(true);
    setTimeout(() => {
      setSaveToast(false);
      onClose();
    }, 1200);
  };

  // Check today's working status
  const currentDayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const todaySchedule = schedule.days[currentDayName] || schedule.days['Monday'];

  return (
    <div className="fixed inset-0 z-[350] bg-black/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl overflow-hidden border border-slate-100 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0B2447] via-[#116D6E] to-[#19376D] p-5 text-white flex justify-between items-center relative overflow-hidden">
          <div className="flex items-center gap-3 relative z-10">
            <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center border border-white/20 shadow-inner">
              <CalendarIcon size={24} className="text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black tracking-tight">Availability & Shift Calendar</h3>
                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950">
                  Live Radar
                </span>
              </div>
              <p className="text-[11px] text-teal-200 font-medium">
                Set your daily hours to control your visibility on Google Maps
              </p>
            </div>
          </div>

          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all cursor-pointer relative z-10"
          >
            <X size={16} />
          </button>
        </div>

        {/* Master Online Toggle Banner */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className={`w-3.5 h-3.5 rounded-full ${schedule.isOnline ? 'bg-emerald-500 animate-ping' : 'bg-slate-400'}`} />
            <div>
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <span>Map Visibility:</span>
                <span className={schedule.isOnline ? 'text-emerald-700 font-black' : 'text-slate-500'}>
                  {schedule.isOnline ? '🟢 Live Online on Map' : '⚪ Offline / Hidden from Map'}
                </span>
              </h4>
              <p className="text-[10px] text-slate-500">
                Today ({currentDayName}): {todaySchedule?.isWorking ? `${todaySchedule.start} - ${todaySchedule.end}` : 'Marked as Day Off'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSchedule(prev => ({ ...prev, isOnline: !prev.isOnline }))}
            className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-xs cursor-pointer ${
              schedule.isOnline
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
            }`}
          >
            <Power size={13} />
            <span>{schedule.isOnline ? 'Active (Online)' : 'Go Online'}</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 bg-white">
          <button
            onClick={() => setActiveTab('schedule')}
            className={`flex-1 py-3 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
              activeTab === 'schedule'
                ? 'border-teal-600 text-teal-800 bg-teal-50/40'
                : 'border-transparent text-slate-400 hover:text-slate-700'
            }`}
          >
            Daily Work Shifts (7 Days)
          </button>
          <button
            onClick={() => setActiveTab('presets')}
            className={`flex-1 py-3 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
              activeTab === 'presets'
                ? 'border-teal-600 text-teal-800 bg-teal-50/40'
                : 'border-transparent text-slate-400 hover:text-slate-700'
            }`}
          >
            Quick Shift Presets
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {activeTab === 'schedule' ? (
            <div className="space-y-2.5">
              {(Object.values(schedule.days) as DaySchedule[]).map((daySched) => {
                const isToday = daySched.day === currentDayName;
                return (
                  <div 
                    key={daySched.day}
                    className={`p-3 rounded-2xl border transition-all ${
                      isToday 
                        ? 'bg-teal-50/70 border-teal-300 shadow-2xs' 
                        : daySched.isWorking
                        ? 'bg-white border-slate-200'
                        : 'bg-slate-100/70 border-slate-200 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-black uppercase ${isToday ? 'text-teal-950 font-extrabold' : 'text-slate-800'}`}>
                          {daySched.day}
                        </span>
                        {isToday && (
                          <span className="text-[9px] bg-teal-600 text-white font-black uppercase px-1.5 py-0.2 rounded-full">
                            Today
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleDayWorking(daySched.day)}
                        className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
                          daySched.isWorking
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {daySched.isWorking ? '✓ Available to Work' : 'Day Off'}
                      </button>
                    </div>

                    {daySched.isWorking ? (
                      <div className="flex items-center gap-3 text-xs font-mono">
                        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-xl flex-1">
                          <Sun size={12} className="text-amber-500" />
                          <span className="text-[10px] text-slate-500 uppercase font-sans font-bold">Start:</span>
                          <input 
                            type="time" 
                            value={daySched.start} 
                            onChange={(e) => updateDayHours(daySched.day, 'start', e.target.value)}
                            className="bg-transparent font-black text-slate-900 outline-none flex-1 text-xs cursor-pointer"
                          />
                        </div>

                        <span className="text-slate-400 font-bold">to</span>

                        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-xl flex-1">
                          <Moon size={12} className="text-indigo-500" />
                          <span className="text-[10px] text-slate-500 uppercase font-sans font-bold">End:</span>
                          <input 
                            type="time" 
                            value={daySched.end} 
                            onChange={(e) => updateDayHours(daySched.day, 'end', e.target.value)}
                            className="bg-transparent font-black text-slate-900 outline-none flex-1 text-xs cursor-pointer"
                          />
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-400 italic">
                        Marked as off duty. You will not receive standard dispatch calls during this day.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-500 font-medium">
                Choose a ready-to-go working preset to automatically configure your 7-day schedule:
              </p>

              <div 
                onClick={() => applyPreset('full_time')}
                className="p-3.5 rounded-2xl border border-slate-200 hover:border-teal-500 hover:bg-teal-50/30 transition-all cursor-pointer flex items-center justify-between"
              >
                <div>
                  <h4 className="text-xs font-black text-slate-900 uppercase">Full-Time Professional (Mon - Sat)</h4>
                  <p className="text-[11px] text-slate-500">09:00 AM to 07:00 PM • Sunday Off</p>
                </div>
                <span className="text-xs font-black text-teal-600 bg-teal-50 px-2 py-1 rounded-xl">Apply</span>
              </div>

              <div 
                onClick={() => applyPreset('24x7')}
                className="p-3.5 rounded-2xl border border-slate-200 hover:border-amber-500 hover:bg-amber-50/30 transition-all cursor-pointer flex items-center justify-between"
              >
                <div>
                  <h4 className="text-xs font-black text-slate-900 uppercase flex items-center gap-1">
                    <Zap size={14} className="text-amber-500" /> Emergency 24x7 Specialist
                  </h4>
                  <p className="text-[11px] text-slate-500">All 7 Days • Priority SOS Dispatch • Higher Earnings</p>
                </div>
                <span className="text-xs font-black text-amber-700 bg-amber-50 px-2 py-1 rounded-xl">Apply</span>
              </div>

              <div 
                onClick={() => applyPreset('morning')}
                className="p-3.5 rounded-2xl border border-slate-200 hover:border-teal-500 hover:bg-teal-50/30 transition-all cursor-pointer flex items-center justify-between"
              >
                <div>
                  <h4 className="text-xs font-black text-slate-900 uppercase">Early Bird Morning Shift</h4>
                  <p className="text-[11px] text-slate-500">07:00 AM to 02:00 PM • Great for residential maintenance</p>
                </div>
                <span className="text-xs font-black text-teal-600 bg-teal-50 px-2 py-1 rounded-xl">Apply</span>
              </div>

              <div 
                onClick={() => applyPreset('evening')}
                className="p-3.5 rounded-2xl border border-slate-200 hover:border-teal-500 hover:bg-teal-50/30 transition-all cursor-pointer flex items-center justify-between"
              >
                <div>
                  <h4 className="text-xs font-black text-slate-900 uppercase">Evening / Post-Work Shift</h4>
                  <p className="text-[11px] text-slate-500">04:00 PM to 10:00 PM • Perfect for emergency home callouts</p>
                </div>
                <span className="text-xs font-black text-teal-600 bg-teal-50 px-2 py-1 rounded-xl">Apply</span>
              </div>
            </div>
          )}
        </div>

        {/* Footer with Save Action */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <div className="text-xs font-bold text-slate-500 flex items-center gap-1">
            <Clock size={13} className="text-teal-600" />
            <span>Map automatically reflects hours in real-time</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-xl transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-xs font-black uppercase tracking-wider rounded-xl shadow-md transition-all active:scale-95 cursor-pointer flex items-center gap-1.5"
            >
              <Check size={14} />
              <span>{saveToast ? 'Saved & Synced!' : 'Save Work Schedule'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AvailabilityCalendarModal;
