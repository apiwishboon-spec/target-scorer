'use client';

import { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { useGameStore } from '@/store/gameStore';
import { Button } from '@/components/ui/button';
import { Camera, CameraOff, RefreshCw, ExternalLink, Hand } from 'lucide-react';

interface TargetViewProps {
  standalone?: boolean;
}

// Sound effect function
function playHitSound(score: number) {
  try {
    const audioContext = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    if (score === 100) {
      oscillator.frequency.setValueAtTime(523.25, audioContext.currentTime);
      oscillator.frequency.setValueAtTime(659.25, audioContext.currentTime + 0.1);
      oscillator.frequency.setValueAtTime(783.99, audioContext.currentTime + 0.2);
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.setValueAtTime(0.01, audioContext.currentTime + 0.4);
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.4);
    } else if (score > 0) {
      oscillator.frequency.setValueAtTime(440, audioContext.currentTime);
      oscillator.frequency.setValueAtTime(554.37, audioContext.currentTime + 0.1);
      gainNode.gain.setValueAtTime(0.2, audioContext.currentTime);
      gainNode.gain.setValueAtTime(0.01, audioContext.currentTime + 0.2);
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.2);
    } else {
      oscillator.frequency.setValueAtTime(200, audioContext.currentTime);
      gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
      gainNode.gain.setValueAtTime(0.01, audioContext.currentTime + 0.15);
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.15);
    }
  } catch {
    // Audio not supported
  }
}

export function TargetView({ standalone = false }: TargetViewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const targetContainerRef = useRef<HTMLDivElement>(null);
  const prevFrameRef = useRef<ImageData | null>(null);
  const animationRef = useRef<number | null>(null);
  const isDetectingRef = useRef(false);
  const cooldownRef = useRef(false);
  
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState({ width: 640, height: 480 });
  const [localCameraActive, setLocalCameraActive] = useState(false);
  const [clickMode, setClickMode] = useState(true); // Default to click mode
  const [containerSize, setContainerSize] = useState({ width: 640, height: 480 });
  
  const {
    status,
    currentLevel,
    detectionSensitivity,
    targetHits,
    lastHit,
    setCameraActive,
    recordShot,
    clearLastHit,
  } = useGameStore();
  
  // Calculate score based on distance from center
  const getScoreFromPosition = useCallback((x: number, y: number, centerX: number, centerY: number) => {
    if (!currentLevel) return { score: 0, ring: -1 };
    
    const distance = Math.sqrt(Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2));
    const { targetSize, bullseyeSize, rings } = currentLevel;
    
    if (distance > targetSize) return { score: 0, ring: -1 };
    if (distance <= bullseyeSize) return { score: 100, ring: 0 };
    
    const ringWidth = (targetSize - bullseyeSize) / rings;
    const ringNumber = Math.ceil((distance - bullseyeSize) / ringWidth);
    const scorePerRing = Math.floor(90 / rings);
    const score = Math.max(10, 100 - ringNumber * scorePerRing);
    
    return { score, ring: ringNumber };
  }, [currentLevel]);
  
  // Handle click on target
  const handleTargetClick = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (status !== 'playing' || !currentLevel || !targetContainerRef.current) return;
    
    const rect = targetContainerRef.current.getBoundingClientRect();
    let clientX: number, clientY: number;
    
    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }
    
    // Calculate position relative to container
    const x = ((clientX - rect.left) / rect.width) * dimensions.width;
    const y = ((clientY - rect.top) / rect.height) * dimensions.height;
    
    const centerX = dimensions.width / 2;
    const centerY = dimensions.height / 2;
    
    const { score, ring } = getScoreFromPosition(x, y, centerX, centerY);
    
    recordShot(Math.round(x), Math.round(y), score, ring);
    playHitSound(score);
  }, [status, currentLevel, dimensions, getScoreFromPosition, recordShot]);
  
  // Update container size on resize
  useEffect(() => {
    const updateSize = () => {
      if (targetContainerRef.current) {
        setContainerSize({
          width: targetContainerRef.current.offsetWidth,
          height: targetContainerRef.current.offsetHeight,
        });
      }
    };
    
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [localCameraActive]);
  
  // Detection loop for camera mode
  useEffect(() => {
    if (!localCameraActive || status !== 'playing' || clickMode) {
      isDetectingRef.current = false;
      return;
    }
    
    const canvas = canvasRef.current;
    
    const detectFrame = () => {
      const video = videoRef.current;
      
      if (!video || !canvas || !isDetectingRef.current || cooldownRef.current) {
        if (isDetectingRef.current) {
          animationRef.current = requestAnimationFrame(detectFrame);
        }
        return;
      }
      
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      
      const { width, height } = dimensions;
      ctx.drawImage(video, 0, 0, width, height);
      
      const currentFrame = ctx.getImageData(0, 0, width, height);
      
      if (prevFrameRef.current && !cooldownRef.current) {
        const prevFrame = prevFrameRef.current;
        const diffThreshold = 255 - (detectionSensitivity * 2.55);
        const minPixels = 500;
        
        let changedPixels: { x: number; y: number }[] = [];
        
        for (let i = 0; i < currentFrame.data.length; i += 4) {
          const rDiff = Math.abs(currentFrame.data[i] - prevFrame.data[i]);
          const gDiff = Math.abs(currentFrame.data[i + 1] - prevFrame.data[i + 1]);
          const bDiff = Math.abs(currentFrame.data[i + 2] - prevFrame.data[i + 2]);
          
          if (rDiff > diffThreshold && gDiff > diffThreshold && bDiff > diffThreshold) {
            const pixelIndex = i / 4;
            changedPixels.push({
              x: pixelIndex % width,
              y: Math.floor(pixelIndex / width),
            });
          }
        }
        
        if (changedPixels.length >= minPixels) {
          const centerX = width / 2;
          const centerY = height / 2;
          
          const avgX = changedPixels.reduce((sum, p) => sum + p.x, 0) / changedPixels.length;
          const avgY = changedPixels.reduce((sum, p) => sum + p.y, 0) / changedPixels.length;
          
          const { score, ring } = getScoreFromPosition(avgX, avgY, centerX, centerY);
          
          recordShot(Math.round(avgX), Math.round(avgY), score, ring);
          playHitSound(score);
          
          cooldownRef.current = true;
          setTimeout(() => {
            cooldownRef.current = false;
            if (canvas && ctx) {
              prevFrameRef.current = ctx.getImageData(0, 0, width, height);
            }
          }, 300);
        }
      }
      
      prevFrameRef.current = currentFrame;
      
      if (isDetectingRef.current) {
        animationRef.current = requestAnimationFrame(detectFrame);
      }
    };
    
    isDetectingRef.current = true;
    animationRef.current = requestAnimationFrame(detectFrame);
    
    return () => {
      isDetectingRef.current = false;
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [localCameraActive, status, dimensions, detectionSensitivity, recordShot, getScoreFromPosition, clickMode]);
  
  // Camera controls
  const startCamera = async () => {
    try {
      setCameraError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'environment',
        },
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        
        const { videoWidth, videoHeight } = videoRef.current;
        setDimensions({ width: videoWidth, height: videoHeight });
        setLocalCameraActive(true);
        setCameraActive(true);
      }
    } catch (err) {
      console.error('Camera error:', err);
      setCameraError('Unable to access camera. Please check permissions.');
    }
  };
  
  const stopCamera = () => {
    if (videoRef.current?.srcObject) {
      const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
      tracks.forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }
    isDetectingRef.current = false;
    setLocalCameraActive(false);
    setCameraActive(false);
  };
  
  // Clear last hit animation after delay
  useEffect(() => {
    if (lastHit) {
      const timer = setTimeout(() => {
        clearLastHit();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [lastHit, clearLastHit]);
  
  // Draw target overlay
  const targetOverlay = useMemo(() => {
    if (!currentLevel) return null;
    
    const { targetSize, bullseyeSize, rings } = currentLevel;
    
    return (
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none"
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Background rings with colors */}
        {[...Array(rings)].map((_, i) => {
          const outerRadius = bullseyeSize + (targetSize - bullseyeSize) * ((i + 1) / rings);
          const innerRadius = bullseyeSize + (targetSize - bullseyeSize) * (i / rings);
          const hue = 0; // Red base
          const lightness = 30 + (i * 8);
          return (
            <circle
              key={`ring-fill-${i}`}
              cx="50"
              cy="50"
              r={outerRadius / 3}
              fill={`hsl(${hue}, 70%, ${lightness}%)`}
              opacity="0.3"
            />
          );
        })}
        
        {/* Outer circle */}
        <circle
          cx="50"
          cy="50"
          r={targetSize / 3}
          fill="none"
          stroke="white"
          strokeWidth="1"
          opacity="0.9"
        />
        
        {/* Ring lines */}
        {Array.from({ length: rings }).map((_, i) => {
          const ringRadius = (bullseyeSize + (targetSize - bullseyeSize) * ((i + 1) / rings)) / 3;
          return (
            <circle
              key={i}
              cx="50"
              cy="50"
              r={ringRadius}
              fill="none"
              stroke="rgba(255,255,255,0.7)"
              strokeWidth="0.5"
            />
          );
        })}
        
        {/* Bullseye */}
        <circle
          cx="50"
          cy="50"
          r={bullseyeSize / 3}
          fill="rgba(255,50,50,0.6)"
          stroke="#ff3333"
          strokeWidth="0.8"
        />
        <circle
          cx="50"
          cy="50"
          r={bullseyeSize / 6}
          fill="rgba(255,100,100,0.8)"
          stroke="#ff6666"
          strokeWidth="0.4"
        />
        
        {/* Score labels on rings */}
        {Array.from({ length: rings }).map((_, i) => {
          const ringRadius = (bullseyeSize + (targetSize - bullseyeSize) * ((i + 0.5) / rings)) / 3;
          const scorePerRing = Math.floor(90 / rings);
          const score = Math.max(10, 100 - (i + 1) * scorePerRing);
          return (
            <text
              key={`score-${i}`}
              x={50 + ringRadius * 0.7}
              y={50 - ringRadius * 0.7}
              fill="white"
              fontSize="3"
              fontWeight="bold"
              opacity="0.7"
            >
              {score}
            </text>
          );
        })}
        
        {/* Bullseye label */}
        <text x="50" y="50" fill="white" fontSize="4" fontWeight="bold" textAnchor="middle" dominantBaseline="middle">
          100
        </text>
        
        {/* Crosshair */}
        <line x1={50 - targetSize / 3} y1="50" x2={50 - bullseyeSize / 3} y2="50" stroke="rgba(255,255,255,0.5)" strokeWidth="0.3" />
        <line x1={50 + bullseyeSize / 3} y1="50" x2={50 + targetSize / 3} y2="50" stroke="rgba(255,255,255,0.5)" strokeWidth="0.3" />
        <line x1="50" y1={50 - targetSize / 3} x2="50" y2={50 - bullseyeSize / 3} stroke="rgba(255,255,255,0.5)" strokeWidth="0.3" />
        <line x1="50" y1={50 + bullseyeSize / 3} x2="50" y2={50 + targetSize / 3} stroke="rgba(255,255,255,0.5)" strokeWidth="0.3" />
        
        {/* Hit markers */}
        {targetHits.map((hit, index) => (
          <g key={index}>
            <circle
              cx={hit.x / dimensions.width * 100}
              cy={hit.y / dimensions.height * 100}
              r="1.5"
              fill={
                hit.score === 100 ? 'rgba(255, 215, 0, 0.95)' :
                hit.score > 0 ? 'rgba(50, 255, 50, 0.9)' :
                'rgba(255, 50, 50, 0.8)'
              }
              stroke="white"
              strokeWidth="0.5"
            />
            {index === targetHits.length - 1 && !lastHit && (
              <text
                x={hit.x / dimensions.width * 100}
                y={(hit.y / dimensions.height * 100) - 3}
                fill="white"
                fontSize="4"
                textAnchor="middle"
                fontWeight="bold"
                style={{ textShadow: '1px 1px 2px black' }}
              >
                {hit.score > 0 ? `+${hit.score}` : 'MISS'}
              </text>
            )}
          </g>
        ))}
        
        {/* Last hit animation */}
        {lastHit && (
          <g>
            <circle
              cx={lastHit.x / dimensions.width * 100}
              cy={lastHit.y / dimensions.height * 100}
              r="4"
              fill="none"
              stroke={lastHit.score === 100 ? '#FFD700' : lastHit.score > 0 ? '#00FF00' : '#FF0000'}
              strokeWidth="0.8"
              className="animate-ping"
            />
            <text
              x={lastHit.x / dimensions.width * 100}
              y={(lastHit.y / dimensions.height * 100) - 6}
              fill={lastHit.score === 100 ? '#FFD700' : lastHit.score > 0 ? '#00FF00' : '#FF6666'}
              fontSize="7"
              textAnchor="middle"
              fontWeight="bold"
              style={{ textShadow: '2px 2px 4px black' }}
            >
              {lastHit.score === 100 ? '🎯 BULLSEYE!' : lastHit.score > 0 ? `+${lastHit.score}` : 'MISS'}
            </text>
          </g>
        )}
      </svg>
    );
  }, [currentLevel, targetHits, dimensions, lastHit]);
  
  return (
    <div 
      ref={targetContainerRef}
      className="relative w-full h-full bg-black flex items-center justify-center overflow-hidden"
      onClick={clickMode ? handleTargetClick : undefined}
      onTouchStart={clickMode ? handleTargetClick : undefined}
      style={{ cursor: (status === 'playing' && currentLevel && clickMode) ? 'crosshair' : 'default' }}
    >
      {!localCameraActive ? (
        <div className="flex flex-col items-center gap-4 text-white">
          {cameraError ? (
            <>
              <CameraOff className="w-16 h-16 text-red-500" />
              <p className="text-red-400 text-center max-w-md">{cameraError}</p>
            </>
          ) : (
            <>
              <Camera className="w-16 h-16 animate-pulse" />
              <p className="text-xl">Target View</p>
              <p className="text-zinc-400">Click to start camera (optional)</p>
            </>
          )}
          <Button onClick={startCamera} variant="outline" className="mt-4">
            <RefreshCw className="w-4 h-4 mr-2" />
            Start Camera
          </Button>
          {standalone && (
            <a href="/" target="_blank" className="mt-4">
              <Button variant="secondary">
                <ExternalLink className="w-4 h-4 mr-2" />
                Open Control Panel
              </Button>
            </a>
          )}
        </div>
      ) : (
        <>
          <video
            ref={videoRef}
            className="absolute inset-0 w-full h-full object-cover"
            playsInline
            muted
          />
          <canvas
            ref={canvasRef}
            width={dimensions.width}
            height={dimensions.height}
            className="absolute inset-0 w-full h-full object-contain opacity-0"
          />
        </>
      )}
      
      {/* Target Overlay */}
      {currentLevel && targetOverlay}
      
      {/* No level selected message */}
      {!currentLevel && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70">
          <div className="text-center text-white p-6">
            <p className="text-xl font-bold mb-2">Select a Level</p>
            <p className="text-zinc-400">Choose a difficulty in the Control Panel</p>
          </div>
        </div>
      )}
      
      {/* Click to score indicator */}
      {status === 'playing' && currentLevel && clickMode && (
        <div className="absolute bottom-4 left-4 bg-green-600/80 px-3 py-1.5 rounded-full backdrop-blur-sm flex items-center gap-2">
          <Hand className="w-4 h-4" />
          <span className="text-white text-sm font-medium">Click to Score</span>
        </div>
      )}
      
      {/* Status indicator */}
      <div className="absolute top-4 left-4 flex items-center gap-2 bg-black/60 px-4 py-2 rounded-full backdrop-blur-sm">
        <div className={`w-3 h-3 rounded-full ${
          status === 'playing' ? 'bg-green-500 animate-pulse' : 
          status === 'paused' ? 'bg-yellow-500' : 
          status === 'ended' ? 'bg-red-500' : 'bg-zinc-500'
        }`} />
        <span className="text-white text-sm font-medium">
          {status === 'playing' ? 'LIVE' : status === 'paused' ? 'PAUSED' : status === 'ended' ? 'ENDED' : 'READY'}
        </span>
      </div>
      
      {/* Level badge */}
      {currentLevel && (
        <div className="absolute top-4 right-4 bg-black/60 px-4 py-2 rounded-full backdrop-blur-sm">
          <span className="text-white text-sm font-medium">{currentLevel.name}</span>
        </div>
      )}
      
      {/* Controls */}
      <div className="absolute bottom-4 right-4 flex gap-2">
        {localCameraActive && (
          <Button 
            onClick={(e) => { e.stopPropagation(); setClickMode(!clickMode); }} 
            variant={clickMode ? 'default' : 'secondary'} 
            size="sm"
          >
            <Hand className="w-4 h-4 mr-2" />
            {clickMode ? 'Click Mode' : 'Camera Mode'}
          </Button>
        )}
        {standalone && (
          <a href="/" target="_blank">
            <Button variant="secondary" size="sm" onClick={(e) => e.stopPropagation()}>
              <ExternalLink className="w-4 h-4 mr-2" />
              Controls
            </Button>
          </a>
        )}
        {localCameraActive && (
          <Button onClick={(e) => { e.stopPropagation(); stopCamera(); }} variant="destructive" size="sm">
            <CameraOff className="w-4 h-4 mr-2" />
            Stop Camera
          </Button>
        )}
      </div>
    </div>
  );
}
