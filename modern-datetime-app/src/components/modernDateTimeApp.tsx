import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Calendar, Clock, Bell, Plus, X, ChevronLeft, ChevronRight, Sun as Sunrise, Sun as Sunset, Moon, Sun, Trash2, Edit2, Volume2, VolumeX } from 'lucide-react';

// Type definitions
interface Alarm {
  id: string;
  time: string;
  label: string;
  enabled: boolean;
  repeat: string[];
  snoozeUntil?: Date;
  soundEnabled: boolean;
}

interface TimeOfDay {
  greeting: string;
  icon: React.ReactNode;
  gradient: string;
}

interface NewAlarmState {
  time: string;
  label: string;
  repeat: string[];
  soundEnabled: boolean;
}

// Constants
const DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// Helper function to format time in 12-hour format
const formatTime12Hour = (time24: string): string => {
  const [hour, minute] = time24.split(':').map(Number);
  const hour12 = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  const period = hour >= 12 ? 'PM' : 'AM';
  return `${hour12}:${minute.toString().padStart(2, '0')} ${period}`;
};

// Create a pleasant alarm sound using Web Audio API with simpler approach
class AlarmSound {
  private audioContext: AudioContext | null = null;
  private oscillator1: OscillatorNode | null = null;
  private oscillator2: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private isPlaying = false;

  async play() {
    if (this.isPlaying) return;

    try {
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      
      // Create oscillators for a pleasant two-tone alarm
      this.oscillator1 = this.audioContext.createOscillator();
      this.oscillator2 = this.audioContext.createOscillator();
      this.gainNode = this.audioContext.createGain();

      // Set frequencies for a pleasant alarm sound
      this.oscillator1.frequency.setValueAtTime(800, this.audioContext.currentTime);
      this.oscillator2.frequency.setValueAtTime(1000, this.audioContext.currentTime);

      // Use sine waves for smoother sound
      this.oscillator1.type = 'sine';
      this.oscillator2.type = 'sine';

      // Create a gentle fade-in effect
      this.gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
      this.gainNode.gain.linearRampToValueAtTime(0.15, this.audioContext.currentTime + 0.5);

      // Connect the audio nodes
      this.oscillator1.connect(this.gainNode);
      this.oscillator2.connect(this.gainNode);
      this.gainNode.connect(this.audioContext.destination);

      // Start the oscillators
      this.oscillator1.start();
      this.oscillator2.start();

      this.isPlaying = true;

      // Create a pulsing effect by modulating the gain
      this.createPulseEffect();
    } catch (error) {
      console.error('Failed to play alarm sound:', error);
    }
  }

  private createPulseEffect() {
    if (!this.audioContext || !this.gainNode || !this.isPlaying) return;

    const now = this.audioContext.currentTime;
    
    // Create a gentle pulsing pattern
    this.gainNode.gain.cancelScheduledValues(now);
    this.gainNode.gain.setValueAtTime(0.15, now);
    this.gainNode.gain.exponentialRampToValueAtTime(0.05, now + 0.4);
    this.gainNode.gain.exponentialRampToValueAtTime(0.15, now + 0.8);

    // Schedule the next pulse
    setTimeout(() => this.createPulseEffect(), 800);
  }

  stop() {
    if (!this.isPlaying) return;

    try {
      if (this.gainNode && this.audioContext) {
        // Fade out smoothly
        this.gainNode.gain.cancelScheduledValues(this.audioContext.currentTime);
        this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, this.audioContext.currentTime);
        this.gainNode.gain.linearRampToValueAtTime(0, this.audioContext.currentTime + 0.2);
      }

      // Stop oscillators after fade out
      setTimeout(() => {
        if (this.oscillator1) {
          this.oscillator1.stop();
          this.oscillator1.disconnect();
          this.oscillator1 = null;
        }
        if (this.oscillator2) {
          this.oscillator2.stop();
          this.oscillator2.disconnect();
          this.oscillator2 = null;
        }
        if (this.gainNode) {
          this.gainNode.disconnect();
          this.gainNode = null;
        }
        if (this.audioContext) {
          this.audioContext.close();
          this.audioContext = null;
        }
      }, 200);

      this.isPlaying = false;
    } catch (error) {
      console.error('Failed to stop alarm sound:', error);
    }
  }
}

// TimePicker Component (extracted)
const TimePicker: React.FC<{ value: string; onChange: (time: string) => void }> = ({ value, onChange }) => {
  const [hour, minute] = value.split(':').map(Number);
  
  // Convert 24-hour to 12-hour format for display
  const hour12 = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  const isPM = hour >= 12;
  
  const handleHourChange = (newHour12: number) => {
    // Convert 12-hour back to 24-hour format
    let newHour24 = newHour12;
    if (isPM && newHour12 !== 12) {
      newHour24 = newHour12 + 12;
    } else if (!isPM && newHour12 === 12) {
      newHour24 = 0;
    }
    onChange(`${newHour24.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`);
  };
  
  const handleAmPmToggle = () => {
    const newHour = isPM ? (hour === 12 ? 0 : hour - 12) : (hour === 0 ? 12 : hour + 12);
    onChange(`${newHour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`);
  };
  
  return (
    <div className="flex gap-4 items-center justify-center py-8">
      <div className="relative">
        <input
          type="range"
          min="1"
          max="12"
          value={hour12}
          onChange={(e) => handleHourChange(parseInt(e.target.value))}
          className="w-32 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
          aria-label="Hour"
        />
        <div className="text-4xl font-light mt-4 text-center">{hour12.toString().padStart(2, '0')}</div>
        <div className="text-xs text-gray-500 text-center mt-1">Hour</div>
      </div>
      <div className="text-4xl font-light">:</div>
      <div className="relative">
        <input
          type="range"
          min="0"
          max="59"
          value={minute}
          onChange={(e) => onChange(`${hour.toString().padStart(2, '0')}:${e.target.value.padStart(2, '0')}`)}
          className="w-32 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
          aria-label="Minute"
        />
        <div className="text-4xl font-light mt-4 text-center">{minute.toString().padStart(2, '0')}</div>
        <div className="text-xs text-gray-500 text-center mt-1">Minute</div>
      </div>
      <div className="relative">
        <button
          onClick={handleAmPmToggle}
          className="w-20 h-12 bg-gray-200 hover:bg-gray-300 rounded-lg transition-colors cursor-pointer text-lg font-medium"
          aria-label="Toggle AM/PM"
        >
          {isPM ? 'PM' : 'AM'}
        </button>
        <div className="text-xs text-gray-500 text-center mt-1">Period</div>
      </div>
    </div>
  );
};

const ModernDateTimeApp: React.FC = () => {
  // State management
  const [currentTime, setCurrentTime] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [userName, setUserName] = useState(() => localStorage.getItem('userName') || 'User');
  const [view, setView] = useState<'dashboard' | 'calendar' | 'alarms'>('dashboard');
  const [showAlarmModal, setShowAlarmModal] = useState(false);
  const [editingAlarm, setEditingAlarm] = useState<string | null>(null);
  const [activeAlarm, setActiveAlarm] = useState<Alarm | null>(null);
  const [triggeredAlarms, setTriggeredAlarms] = useState<Set<string>>(new Set());
  const [alarmSound, setAlarmSound] = useState<AlarmSound | null>(null);
  
  // Load alarms from localStorage
  const [alarms, setAlarms] = useState<Alarm[]>(() => {
    const saved = localStorage.getItem('alarms');
    if (saved) {
      return JSON.parse(saved).map((alarm: Alarm) => ({
        ...alarm,
        snoozeUntil: alarm.snoozeUntil ? new Date(alarm.snoozeUntil) : undefined
      }));
    }
    return [
      { id: '1', time: '07:00', label: 'Morning routine', enabled: true, repeat: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], soundEnabled: true },
      { id: '2', time: '09:00', label: 'Team standup', enabled: true, repeat: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], soundEnabled: true },
      { id: '3', time: '18:00', label: 'Evening workout', enabled: false, repeat: [], soundEnabled: true }
    ];
  });

  // New alarm state
  const [newAlarm, setNewAlarm] = useState<NewAlarmState>({
    time: '07:30',
    label: '',
    repeat: [],
    soundEnabled: true
  });

  // Save alarms to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem('alarms', JSON.stringify(alarms));
  }, [alarms]);

  // Update time every second
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Initialize alarm sound
  useEffect(() => {
    const sound = new AlarmSound();
    setAlarmSound(sound);
    return () => {
      sound.stop();
    };
  }, []);

  // Check for alarms with proper triggering logic
  useEffect(() => {
    const checkAlarms = () => {
      const now = new Date();
      const currentTimeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
      const currentDayIndex = (now.getDay() + 6) % 7; // Convert to Mon=0, Sun=6
      const currentDay = DAYS_OF_WEEK[currentDayIndex];
      
      alarms.forEach(alarm => {
        const alarmKey = `${alarm.id}-${currentTimeStr}-${now.toDateString()}`;
        
        // Check if alarm should trigger
        const shouldTrigger = alarm.enabled && 
                            alarm.time === currentTimeStr && 
                            !triggeredAlarms.has(alarmKey) &&
                            (!alarm.snoozeUntil || now >= alarm.snoozeUntil) &&
                            (alarm.repeat.length === 0 || alarm.repeat.includes(currentDay));
        
        if (shouldTrigger) {
          setActiveAlarm(alarm);
          setTriggeredAlarms(prev => new Set(prev).add(alarmKey));
          
          // Clear snooze if it was set
          if (alarm.snoozeUntil) {
            setAlarms(alarms.map(a => 
              a.id === alarm.id ? { ...a, snoozeUntil: undefined } : a
            ));
          }
        }
      });
      
      // Clean up old triggered alarms (older than 24 hours)
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const cleanedTriggers = new Set(
        Array.from(triggeredAlarms).filter(key => {
          const datePart = key.split('-').slice(2).join('-');
          return new Date(datePart) > yesterday;
        })
      );
      if (cleanedTriggers.size !== triggeredAlarms.size) {
        setTriggeredAlarms(cleanedTriggers);
      }
    };

    const timer = setInterval(checkAlarms, 1000);
    return () => clearInterval(timer);
  }, [alarms, triggeredAlarms]);

  // Play/stop alarm sound
  useEffect(() => {
    if (activeAlarm && activeAlarm.soundEnabled && alarmSound) {
      alarmSound.play().catch(e => console.log('Audio play failed:', e));
    } else if (alarmSound) {
      alarmSound.stop();
    }
  }, [activeAlarm, alarmSound]);

  // Memoized values
  const enabledAlarms = useMemo(() => 
    alarms.filter(a => a.enabled).sort((a, b) => a.time.localeCompare(b.time)), 
    [alarms]
  );

  const nextAlarm = useMemo(() => {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    
    // Find next alarm today
    const todayAlarm = enabledAlarms.find(alarm => {
      const [hours, minutes] = alarm.time.split(':').map(Number);
      const alarmMinutes = hours * 60 + minutes;
      return alarmMinutes > currentMinutes;
    });
    
    return todayAlarm || enabledAlarms[0];
  }, [enabledAlarms, currentTime]);

  // Get time of day for dynamic theming
  const getTimeOfDay = useCallback((): TimeOfDay => {
    const hour = currentTime.getHours();
    if (hour >= 5 && hour < 12) return { greeting: 'Good morning', icon: <Sunrise className="w-6 h-6" />, gradient: 'from-orange-400 to-pink-400' };
    if (hour >= 12 && hour < 17) return { greeting: 'Good afternoon', icon: <Sun className="w-6 h-6" />, gradient: 'from-blue-400 to-cyan-400' };
    if (hour >= 17 && hour < 21) return { greeting: 'Good evening', icon: <Sunset className="w-6 h-6" />, gradient: 'from-purple-400 to-pink-400' };
    return { greeting: 'Good night', icon: <Moon className="w-6 h-6" />, gradient: 'from-indigo-600 to-purple-600' };
  }, [currentTime]);

  const timeOfDay = getTimeOfDay();

  // Calendar navigation
  const navigateMonth = useCallback((direction: number) => {
    const newDate = new Date(selectedDate);
    newDate.setMonth(newDate.getMonth() + direction);
    setSelectedDate(newDate);
  }, [selectedDate]);

  // Generate calendar days
  const generateCalendarDays = useMemo(() => {
    const year = selectedDate.getFullYear();
    const month = selectedDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days: (number | null)[] = [];

    // Empty cells for alignment
    for (let i = 0; i < firstDay; i++) {
      days.push(null);
    }

    // Days of the month
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(i);
    }

    return days;
  }, [selectedDate]);

  // Alarm management functions
  const toggleAlarm = useCallback((id: string) => {
    setAlarms(alarms.map(alarm => 
      alarm.id === id ? { ...alarm, enabled: !alarm.enabled } : alarm
    ));
  }, [alarms]);

  const deleteAlarm = useCallback((id: string) => {
    if (window.confirm('Are you sure you want to delete this alarm?')) {
      setAlarms(alarms.filter(alarm => alarm.id !== id));
    }
  }, [alarms]);

  const startEditingAlarm = useCallback((alarm: Alarm) => {
    setEditingAlarm(alarm.id);
    setNewAlarm({
      time: alarm.time,
      label: alarm.label,
      repeat: alarm.repeat,
      soundEnabled: alarm.soundEnabled
    });
    setShowAlarmModal(true);
  }, []);

  const snoozeAlarm = useCallback((minutes: number) => {
    if (activeAlarm) {
      const snoozeUntil = new Date();
      snoozeUntil.setMinutes(snoozeUntil.getMinutes() + minutes);
      
      setAlarms(alarms.map(alarm => 
        alarm.id === activeAlarm.id ? { ...alarm, snoozeUntil } : alarm
      ));
      setActiveAlarm(null);
    }
  }, [activeAlarm, alarms]);

  const dismissAlarm = useCallback(() => {
    setActiveAlarm(null);
  }, []);

  const handleSaveAlarm = useCallback(() => {
    if (newAlarm.label.trim()) {
      if (editingAlarm) {
        // Update existing alarm
        setAlarms(alarms.map(alarm => 
          alarm.id === editingAlarm 
            ? { ...alarm, ...newAlarm }
            : alarm
        ));
      } else {
        // Create new alarm
        const alarm: Alarm = {
          id: Date.now().toString(),
          time: newAlarm.time,
          label: newAlarm.label,
          enabled: true,
          repeat: newAlarm.repeat,
          soundEnabled: newAlarm.soundEnabled
        };
        setAlarms([...alarms, alarm]);
      }
      
      // Reset modal state
      setShowAlarmModal(false);
      setEditingAlarm(null);
      setNewAlarm({ time: '07:30', label: '', repeat: [], soundEnabled: true });
    }
  }, [newAlarm, editingAlarm, alarms]);

  const toggleRepeatDay = useCallback((day: string) => {
    setNewAlarm(prev => ({
      ...prev,
      repeat: prev.repeat.includes(day)
        ? prev.repeat.filter(d => d !== day)
        : [...prev.repeat, day]
    }));
  }, []);

  // Keyboard navigation for calendar
  const handleCalendarKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') navigateMonth(-1);
    if (e.key === 'ArrowRight') navigateMonth(1);
    if (e.key === 'Home') setSelectedDate(new Date());
  }, [navigateMonth]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-4">
      {/* Navigation */}
      <nav className="max-w-6xl mx-auto mb-8">
        <div className="bg-white rounded-2xl shadow-sm p-4">
          <div className="flex justify-between items-center">
            <h1 className="text-2xl font-semibold text-gray-800">TimeSync</h1>
            <div className="flex gap-2">
              <button
                onClick={() => setView('dashboard')}
                className={`px-4 py-2 rounded-lg transition-all ${view === 'dashboard' ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                aria-label="Dashboard view"
              >
                <Clock className="w-5 h-5" />
              </button>
              <button
                onClick={() => setView('calendar')}
                className={`px-4 py-2 rounded-lg transition-all ${view === 'calendar' ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                aria-label="Calendar view"
              >
                <Calendar className="w-5 h-5" />
              </button>
              <button
                onClick={() => setView('alarms')}
                className={`px-4 py-2 rounded-lg transition-all ${view === 'alarms' ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
                aria-label="Alarms view"
              >
                <Bell className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto">
        {view === 'dashboard' && (
          <div className="grid md:grid-cols-2 gap-8">
            {/* Time Display */}
            <div className={`bg-gradient-to-br ${timeOfDay.gradient} rounded-3xl p-8 text-white shadow-xl`}>
              <div className="flex items-center gap-3 mb-4">
                {timeOfDay.icon}
                <h2 className="text-2xl font-light">{timeOfDay.greeting}, {userName}</h2>
              </div>
              <div className="text-6xl font-light mb-2">
                {currentTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
              </div>
              <div className="text-xl opacity-90">
                {currentTime.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </div>
              <div className="mt-6 text-sm opacity-80">
                Chicago, IL • Central Time
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-white rounded-3xl p-8 shadow-lg">
              <h3 className="text-xl font-semibold mb-6 text-gray-800">Quick Actions</h3>
              <div className="space-y-4">
                <button
                  onClick={() => {
                    setEditingAlarm(null);
                    setNewAlarm({ time: '07:30', label: '', repeat: [], soundEnabled: true });
                    setShowAlarmModal(true);
                  }}
                  className="w-full bg-gray-900 text-white rounded-xl p-4 flex items-center justify-between hover:bg-gray-800 transition-colors"
                >
                  <span className="flex items-center gap-3">
                    <Plus className="w-5 h-5" />
                    Set New Alarm
                  </span>
                  <Bell className="w-5 h-5" />
                </button>
                
                <div className="bg-gray-50 rounded-xl p-4">
                  <h4 className="font-medium text-gray-700 mb-2">Next Alarm</h4>
                  {nextAlarm ? (
                    <div>
                      <div className="text-2xl font-light">
                        {formatTime12Hour(nextAlarm.time)} - {nextAlarm.label}
                      </div>
                      {nextAlarm.repeat.length > 0 && (
                        <div className="text-sm text-gray-600 mt-1">
                          Repeats: {nextAlarm.repeat.join(', ')}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-gray-500">No alarms set</div>
                  )}
                </div>

                <div className="bg-gray-50 rounded-xl p-4">
                  <h4 className="font-medium text-gray-700 mb-2">Today's Schedule</h4>
                  <div className="text-sm text-gray-600">
                    {enabledAlarms.length} active alarm{enabledAlarms.length !== 1 ? 's' : ''}
                  </div>
                </div>

                <div className="bg-gray-50 rounded-xl p-4">
                  <h4 className="font-medium text-gray-700 mb-2">Settings</h4>
                  <div className="space-y-2">
                    <button
                      onClick={() => {
                        const name = prompt('Enter your name:', userName);
                        if (name) {
                          setUserName(name);
                          localStorage.setItem('userName', name);
                        }
                      }}
                      className="block text-sm text-gray-600 hover:text-gray-800 transition-colors"
                    >
                      Change name ({userName})
                    </button>
                    <button
                      onClick={() => {
                        if (alarmSound) {
                          alarmSound.play();
                          setTimeout(() => alarmSound.stop(), 3000); // Play for 3 seconds
                        }
                      }}
                      className="block text-sm text-blue-600 hover:text-blue-800 transition-colors"
                    >
                      Test alarm sound
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {view === 'calendar' && (
          <div className="bg-white rounded-3xl p-8 shadow-lg" onKeyDown={handleCalendarKeyDown} tabIndex={0}>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-semibold text-gray-800">
                {selectedDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </h2>
              <div className="flex gap-2">
                <button
                  onClick={() => navigateMonth(-1)}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setSelectedDate(new Date())}
                  className="px-4 py-2 text-sm bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors"
                >
                  Today
                </button>
                <button
                  onClick={() => navigateMonth(1)}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                  aria-label="Next month"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                <div key={day} className="text-center text-sm font-medium text-gray-600 py-2">
                  {day}
                </div>
              ))}
              {generateCalendarDays.map((day, index) => (
                <div
                  key={index}
                  className={`
                    aspect-square flex items-center justify-center rounded-lg cursor-pointer transition-all
                    ${day === currentTime.getDate() && 
                      selectedDate.getMonth() === currentTime.getMonth() && 
                      selectedDate.getFullYear() === currentTime.getFullYear()
                      ? 'bg-gray-900 text-white font-semibold' 
                      : day ? 'hover:bg-gray-100' : ''}
                  `}
                >
                  {day}
                </div>
              ))}
            </div>
          </div>
        )}

        {view === 'alarms' && (
          <div className="bg-white rounded-3xl p-8 shadow-lg">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-semibold text-gray-800">Alarms</h2>
              <button
                onClick={() => {
                  setEditingAlarm(null);
                  setNewAlarm({ time: '07:30', label: '', repeat: [], soundEnabled: true });
                  setShowAlarmModal(true);
                }}
                className="bg-gray-900 text-white rounded-lg px-4 py-2 flex items-center gap-2 hover:bg-gray-800 transition-colors"
              >
                <Plus className="w-5 h-5" />
                Add Alarm
              </button>
            </div>

            <div className="space-y-4">
              {alarms.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  No alarms set. Create your first alarm!
                </div>
              ) : (
                alarms.map(alarm => (
                  <div key={alarm.id} className="bg-gray-50 rounded-xl p-4 flex justify-between items-center group">
                    <div className="flex items-center gap-4 flex-1">
                      <div className="text-3xl font-light">{formatTime12Hour(alarm.time)}</div>
                      <div className="flex-1">
                        <div className="font-medium text-gray-800">{alarm.label}</div>
                        {alarm.repeat.length > 0 && (
                          <div className="text-sm text-gray-600">
                            {alarm.repeat.join(', ')}
                          </div>
                        )}
                        {alarm.snoozeUntil && (
                          <div className="text-sm text-orange-600">
                            Snoozed until {alarm.snoozeUntil.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
                          </div>
                        )}
                      </div>
                      {alarm.soundEnabled ? (
                        <Volume2 className="w-4 h-4 text-gray-400" />
                      ) : (
                        <VolumeX className="w-4 h-4 text-gray-400" />
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => startEditingAlarm(alarm)}
                        className="p-2 text-gray-600 hover:bg-gray-200 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                        aria-label="Edit alarm"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => deleteAlarm(alarm.id)}
                        className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                        aria-label="Delete alarm"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => toggleAlarm(alarm.id)}
                        className={`relative w-14 h-8 rounded-full transition-colors ml-2 ${
                          alarm.enabled ? 'bg-gray-900' : 'bg-gray-300'
                        }`}
                        aria-label="Toggle alarm"
                      >
                        <div
                          className={`absolute top-1 w-6 h-6 bg-white rounded-full transition-transform ${
                            alarm.enabled ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Alarm Modal */}
      {showAlarmModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-2xl font-semibold">
                {editingAlarm ? 'Edit Alarm' : 'New Alarm'}
              </h3>
              <button
                onClick={() => {
                  setShowAlarmModal(false);
                  setEditingAlarm(null);
                }}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <TimePicker
              value={newAlarm.time}
              onChange={(time) => setNewAlarm(prev => ({ ...prev, time }))}
            />

            <input
              type="text"
              placeholder="Alarm label (e.g., Wake up, Meeting reminder)"
              value={newAlarm.label}
              onChange={(e) => setNewAlarm(prev => ({ ...prev, label: e.target.value }))}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl mb-4 focus:outline-none focus:ring-2 focus:ring-gray-900"
              autoFocus
            />

            <div className="mb-6">
              <label className="text-sm font-medium text-gray-700 mb-2 block">Repeat</label>
              <div className="flex gap-2 flex-wrap">
                {DAYS_OF_WEEK.map(day => (
                  <button
                    key={day}
                    onClick={() => toggleRepeatDay(day)}
                    className={`px-3 py-2 text-sm border rounded-lg transition-colors ${
                      newAlarm.repeat.includes(day)
                        ? 'bg-gray-900 text-white border-gray-900'
                        : 'border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-6">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newAlarm.soundEnabled}
                  onChange={(e) => setNewAlarm(prev => ({ ...prev, soundEnabled: e.target.checked }))}
                  className="w-5 h-5 text-gray-900 rounded focus:ring-gray-900"
                />
                <span className="text-sm font-medium text-gray-700">Enable alarm sound</span>
              </label>
            </div>

            <button
              onClick={handleSaveAlarm}
              disabled={!newAlarm.label.trim()}
              className="w-full bg-gray-900 text-white rounded-xl py-3 hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {editingAlarm ? 'Save Changes' : 'Create Alarm'}
            </button>
          </div>
        </div>
      )}

      {/* Active Alarm Notification */}
      {activeAlarm && (
        <div className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full text-center animate-pulse">
            <Bell className="w-16 h-16 mx-auto mb-4 text-gray-900 animate-bounce" />
            <h3 className="text-3xl font-light mb-2">{formatTime12Hour(activeAlarm.time)}</h3>
            <p className="text-xl text-gray-600 mb-8">{activeAlarm.label}</p>
            
            <div className="space-y-3">
              <button
                onClick={dismissAlarm}
                className="w-full bg-gray-900 text-white rounded-xl py-3 hover:bg-gray-800 transition-colors text-lg font-medium"
              >
                Dismiss
              </button>
              <div className="grid grid-cols-3 gap-3">
                <button
                  onClick={() => snoozeAlarm(5)}
                  className="bg-gray-200 text-gray-800 rounded-xl py-3 hover:bg-gray-300 transition-colors"
                >
                  5 min
                </button>
                <button
                  onClick={() => snoozeAlarm(10)}
                  className="bg-gray-200 text-gray-800 rounded-xl py-3 hover:bg-gray-300 transition-colors"
                >
                  10 min
                </button>
                <button
                  onClick={() => snoozeAlarm(15)}
                  className="bg-gray-200 text-gray-800 rounded-xl py-3 hover:bg-gray-300 transition-colors"
                >
                  15 min
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ModernDateTimeApp;