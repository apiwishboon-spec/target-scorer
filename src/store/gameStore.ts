import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface Level {
  id: string;
  name: string;
  difficulty: number;
  targetSize: number;
  bullseyeSize: number;
  rings: number;
  timeLimit: number | null;
}

export interface Shot {
  id: string;
  x: number;
  y: number;
  score: number;
  ring: number;
  timestamp: string;
}

export interface CalibrationSettings {
  offsetX: number;  // Target center X offset (0-100%, 50 = center)
  offsetY: number;  // Target center Y offset (0-100%, 50 = center)
  scale: number;    // Target scale multiplier (0.5-2.0)
}

export interface AISettings {
  enabled: boolean;           // AI scoring enabled
  autoCalibration: boolean;   // Use AI for auto calibration
  confidenceThreshold: number; // Minimum confidence for AI scoring (0-100)
  lastCalibrationResult: {
    detected: boolean;
    confidence: number;
    description: string;
  } | null;
}

export interface GameState {
  // Game status
  status: 'idle' | 'ready' | 'playing' | 'paused' | 'ended';
  
  // Current game info
  gameId: string | null;
  playerName: string;
  
  // Level configuration
  levels: Level[];
  currentLevel: Level | null;
  
  // Score tracking
  totalScore: number;
  shots: Shot[];
  hits: number;
  
  // Timer
  timeRemaining: number | null;
  timerActive: boolean;
  
  // Camera state
  cameraActive: boolean;
  detectionSensitivity: number;
  
  // Calibration
  calibration: CalibrationSettings;
  isCalibrating: boolean;
  
  // AI settings
  aiSettings: AISettings;
  isAICalibrating: boolean;
  
  // Target state
  targetHits: { x: number; y: number; score: number }[];
  
  // Last hit for animation
  lastHit: { x: number; y: number; score: number; time: number } | null;
  
  // Actions
  setPlayerName: (name: string) => void;
  setLevels: (levels: Level[]) => void;
  selectLevel: (level: Level) => void;
  startGame: () => void;
  pauseGame: () => void;
  resumeGame: () => void;
  endGame: () => void;
  resetGame: () => void;
  
  // Shot actions
  recordShot: (x: number, y: number, score: number, ring: number) => void;
  
  // Timer actions
  setTimeRemaining: (time: number | null) => void;
  decrementTimer: () => void;
  
  // Camera actions
  setCameraActive: (active: boolean) => void;
  setDetectionSensitivity: (sensitivity: number) => void;
  
  // Calibration actions
  setCalibration: (calibration: Partial<CalibrationSettings>) => void;
  setIsCalibrating: (calibrating: boolean) => void;
  resetCalibration: () => void;
  
  // AI actions
  setAISettings: (settings: Partial<AISettings>) => void;
  setIsAICalibrating: (calibrating: boolean) => void;
  
  // Target actions
  clearTargetHits: () => void;
  clearLastHit: () => void;
  
  // Sync action
  syncState: (state: Partial<GameState>) => void;
}

const DEFAULT_LEVELS: Level[] = [
  {
    id: 'beginner',
    name: 'Beginner',
    difficulty: 1,
    targetSize: 200,
    bullseyeSize: 40,
    rings: 5,
    timeLimit: null,
  },
  {
    id: 'easy',
    name: 'Easy',
    difficulty: 2,
    targetSize: 180,
    bullseyeSize: 35,
    rings: 5,
    timeLimit: 120,
  },
  {
    id: 'medium',
    name: 'Medium',
    difficulty: 3,
    targetSize: 150,
    bullseyeSize: 30,
    rings: 6,
    timeLimit: 90,
  },
  {
    id: 'hard',
    name: 'Hard',
    difficulty: 4,
    targetSize: 120,
    bullseyeSize: 25,
    rings: 7,
    timeLimit: 60,
  },
  {
    id: 'expert',
    name: 'Expert',
    difficulty: 5,
    targetSize: 100,
    bullseyeSize: 20,
    rings: 8,
    timeLimit: 45,
  },
];

const DEFAULT_CALIBRATION: CalibrationSettings = {
  offsetX: 50,
  offsetY: 50,
  scale: 1.0,
};

const DEFAULT_AI_SETTINGS: AISettings = {
  enabled: false,
  autoCalibration: false,
  confidenceThreshold: 70, // Higher default to reduce false positives
  lastCalibrationResult: null,
};

// BroadcastChannel for cross-tab sync
const broadcastChannel = typeof window !== 'undefined' 
  ? new BroadcastChannel('rubber-band-target-sync') 
  : null;

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      // Initial state
      status: 'idle',
      gameId: null,
      playerName: 'Player',
      levels: DEFAULT_LEVELS,
      currentLevel: null,
      totalScore: 0,
      shots: [],
      hits: 0,
      timeRemaining: null,
      timerActive: false,
      cameraActive: false,
      detectionSensitivity: 50,
      calibration: DEFAULT_CALIBRATION,
      isCalibrating: false,
      aiSettings: DEFAULT_AI_SETTINGS,
      isAICalibrating: false,
      targetHits: [],
      lastHit: null,
      
      // Actions
      setPlayerName: (name) => {
        set({ playerName: name });
        broadcastChannel?.postMessage({ type: 'sync', payload: { playerName: name } });
      },
      
      setLevels: (levels) => {
        set({ levels });
        broadcastChannel?.postMessage({ type: 'sync', payload: { levels } });
      },
      
      selectLevel: (level) => {
        const newState = { 
          currentLevel: level,
          timeRemaining: level.timeLimit,
        };
        set(newState);
        broadcastChannel?.postMessage({ type: 'sync', payload: newState });
      },
      
      startGame: () => {
        const { currentLevel } = get();
        const newState = {
          status: 'playing' as const,
          gameId: `game_${Date.now()}`,
          totalScore: 0,
          shots: [],
          hits: 0,
          timeRemaining: currentLevel?.timeLimit || null,
          timerActive: !!currentLevel?.timeLimit,
          targetHits: [],
          lastHit: null,
          isCalibrating: false,
        };
        set(newState);
        broadcastChannel?.postMessage({ type: 'sync', payload: newState });
      },
      
      pauseGame: () => {
        const newState = { status: 'paused' as const, timerActive: false };
        set(newState);
        broadcastChannel?.postMessage({ type: 'sync', payload: newState });
      },
      
      resumeGame: () => {
        const newState = { status: 'playing' as const, timerActive: true };
        set(newState);
        broadcastChannel?.postMessage({ type: 'sync', payload: newState });
      },
      
      endGame: () => {
        const newState = { status: 'ended' as const, timerActive: false };
        set(newState);
        broadcastChannel?.postMessage({ type: 'sync', payload: newState });
      },
      
      resetGame: () => {
        const { currentLevel } = get();
        const newState = {
          status: 'idle' as const,
          gameId: null,
          totalScore: 0,
          shots: [],
          hits: 0,
          timeRemaining: currentLevel?.timeLimit || null,
          timerActive: false,
          targetHits: [],
          lastHit: null,
        };
        set(newState);
        broadcastChannel?.postMessage({ type: 'sync', payload: newState });
      },
      
      recordShot: (x, y, score, ring) => {
        const state = get();
        const shot: Shot = {
          id: `shot_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          x,
          y,
          score,
          ring,
          timestamp: new Date().toISOString(),
        };
        
        const newLastHit = { x, y, score, time: Date.now() };
        
        const newState = {
          shots: [...state.shots, shot],
          totalScore: state.totalScore + score,
          hits: score > 0 ? state.hits + 1 : state.hits,
          targetHits: [...state.targetHits, { x, y, score }],
          lastHit: newLastHit,
        };
        
        set(newState);
        broadcastChannel?.postMessage({ type: 'hit', payload: { shot, lastHit: newLastHit } });
        broadcastChannel?.postMessage({ type: 'sync', payload: newState });
      },
      
      setTimeRemaining: (time) => {
        set({ timeRemaining: time });
        broadcastChannel?.postMessage({ type: 'sync', payload: { timeRemaining: time } });
      },
      
      decrementTimer: () => {
        const { timeRemaining, timerActive } = get();
        if (timerActive && timeRemaining !== null && timeRemaining > 0) {
          const newTime = timeRemaining - 1;
          const newState: Partial<GameState> = { timeRemaining: newTime };
          set(newState);
          
          if (newTime <= 0) {
            const endState = { status: 'ended' as const, timerActive: false };
            set(endState);
            broadcastChannel?.postMessage({ type: 'sync', payload: endState });
          } else {
            broadcastChannel?.postMessage({ type: 'sync', payload: newState });
          }
        }
      },
      
      setCameraActive: (active) => {
        set({ cameraActive: active });
        broadcastChannel?.postMessage({ type: 'sync', payload: { cameraActive: active } });
      },
      
      setDetectionSensitivity: (sensitivity) => {
        set({ detectionSensitivity: sensitivity });
        broadcastChannel?.postMessage({ type: 'sync', payload: { detectionSensitivity: sensitivity } });
      },
      
      setCalibration: (calibration) => {
        const newCalibration = { ...get().calibration, ...calibration };
        set({ calibration: newCalibration });
        broadcastChannel?.postMessage({ type: 'sync', payload: { calibration: newCalibration } });
      },
      
      setIsCalibrating: (calibrating) => {
        set({ isCalibrating: calibrating });
      },
      
      resetCalibration: () => {
        set({ calibration: DEFAULT_CALIBRATION });
        broadcastChannel?.postMessage({ type: 'sync', payload: { calibration: DEFAULT_CALIBRATION } });
      },
      
      setAISettings: (settings) => {
        const newSettings = { ...get().aiSettings, ...settings };
        set({ aiSettings: newSettings });
        broadcastChannel?.postMessage({ type: 'sync', payload: { aiSettings: newSettings } });
      },
      
      setIsAICalibrating: (calibrating) => {
        set({ isAICalibrating: calibrating });
      },
      
      clearTargetHits: () => {
        set({ targetHits: [] });
        broadcastChannel?.postMessage({ type: 'sync', payload: { targetHits: [] } });
      },
      
      clearLastHit: () => set({ lastHit: null }),
      
      syncState: (newState) => set(newState),
    }),
    {
      name: 'rubber-band-target-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        status: state.status,
        playerName: state.playerName,
        currentLevel: state.currentLevel,
        totalScore: state.totalScore,
        shots: state.shots,
        hits: state.hits,
        timeRemaining: state.timeRemaining,
        detectionSensitivity: state.detectionSensitivity,
        calibration: state.calibration,
        aiSettings: state.aiSettings,
        targetHits: state.targetHits,
        gameId: state.gameId,
      }),
    }
  )
);

// Listen for cross-tab messages
if (broadcastChannel) {
  broadcastChannel.onmessage = (event) => {
    const { type, payload } = event.data;
    
    if (type === 'sync') {
      useGameStore.getState().syncState(payload);
    } else if (type === 'hit') {
      useGameStore.getState().syncState({
        shots: payload.shot ? [...useGameStore.getState().shots, payload.shot] : useGameStore.getState().shots,
        lastHit: payload.lastHit,
      });
    }
  };
}
