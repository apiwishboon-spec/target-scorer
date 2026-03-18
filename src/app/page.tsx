'use client';

import { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { useGameStore } from '@/store/gameStore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Target, 
  Zap,
  StopCircle,
  Camera,
  CameraOff,
  AlertCircle,
  Monitor,
  Crosshair,
  Sparkles,
  Loader2,
  Brain
} from 'lucide-react';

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

export default function ControlPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const prevFrameRef = useRef<ImageData | null>(null);
  const animationRef = useRef<number | null>(null);
  const isDetectingRef = useRef(false);
  const cooldownRef = useRef(false);
  const isDraggingRef = useRef(false);
  
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState({ width: 640, height: 480 });
  const [cameraStarting, setCameraStarting] = useState(true);
  const [cameraOn, setCameraOn] = useState(false);
  const [previewWidth, setPreviewWidth] = useState(640);
  const [previewHeight, setPreviewHeight] = useState(480);
  const [aiCalibrating, setAiCalibrating] = useState(false);
  const [aiMessage, setAiMessage] = useState<string | null>(null);
  const aiCooldownRef = useRef(false);
  
  const {
    status,
    playerName,
    levels,
    currentLevel,
    totalScore,
    shots,
    hits,
    timeRemaining,
    timerActive,
    detectionSensitivity,
    targetHits,
    lastHit,
    calibration,
    isCalibrating,
    aiSettings,
    setPlayerName,
    selectLevel,
    startGame,
    pauseGame,
    resumeGame,
    endGame,
    resetGame,
    setDetectionSensitivity,
    decrementTimer,
    recordShot,
    clearLastHit,
    setCameraActive,
    setCalibration,
    setIsCalibrating,
    resetCalibration,
    setAISettings,
  } = useGameStore();
  
  // Update preview dimensions on resize
  useEffect(() => {
    const updatePreviewSize = () => {
      if (previewRef.current) {
        setPreviewWidth(previewRef.current.offsetWidth);
        setPreviewHeight(previewRef.current.offsetHeight);
      }
    };
    
    updatePreviewSize();
    window.addEventListener('resize', updatePreviewSize);
    return () => window.removeEventListener('resize', updatePreviewSize);
  }, [cameraOn]);
  
  // Calculate score based on distance from center (with calibration)
  const getScoreFromPosition = useCallback((x: number, y: number) => {
    if (!currentLevel) return { score: 0, ring: -1 };
    
    // Apply calibration
    const centerX = (calibration.offsetX / 100) * dimensions.width;
    const centerY = (calibration.offsetY / 100) * dimensions.height;
    const scaledTargetSize = currentLevel.targetSize * calibration.scale;
    const scaledBullseyeSize = currentLevel.bullseyeSize * calibration.scale;
    
    const distance = Math.sqrt(Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2));
    
    if (distance > scaledTargetSize) return { score: 0, ring: -1 };
    if (distance <= scaledBullseyeSize) return { score: 100, ring: 0 };
    
    const ringWidth = (scaledTargetSize - scaledBullseyeSize) / currentLevel.rings;
    const ringNumber = Math.ceil((distance - scaledBullseyeSize) / ringWidth);
    const scorePerRing = Math.floor(90 / currentLevel.rings);
    const score = Math.max(10, 100 - ringNumber * scorePerRing);
    
    return { score, ring: ringNumber };
  }, [currentLevel, calibration, dimensions]);
  
  // Capture frame as base64
  const captureFrame = useCallback((): string | null => {
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    if (!video) return null;
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    
    ctx.drawImage(video, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.8);
  }, []);
  
  // AI Auto Calibration
  const runAICalibration = async () => {
    if (!cameraOn || aiCalibrating) return;
    
    setAiCalibrating(true);
    setAiMessage('Analyzing camera feed...');
    
    try {
      const imageData = captureFrame();
      if (!imageData) {
        setAiMessage('Failed to capture frame');
        return;
      }
      
      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'calibrate',
          imageData,
        }),
      });
      
      const data = await response.json();
      
      if (data.success && data.calibration?.detected) {
        const { centerX, centerY, estimatedSize, confidence, description } = data.calibration;
        
        setCalibration({
          offsetX: centerX,
          offsetY: centerY,
          scale: estimatedSize ? estimatedSize / 50 : 1, // Normalize to ~1 scale
        });
        
        setAISettings({
          lastCalibrationResult: {
            detected: true,
            confidence,
            description,
          }
        });
        
        setAiMessage(`Target detected! Confidence: ${Math.round(confidence * 100)}%`);
      } else {
        setAiMessage(data.calibration?.description || 'No target detected');
        setAISettings({
          lastCalibrationResult: {
            detected: false,
            confidence: 0,
            description: data.calibration?.description || 'No target detected',
          }
        });
      }
    } catch (error) {
      console.error('AI calibration error:', error);
      setAiMessage('AI calibration failed');
    } finally {
      setAiCalibrating(false);
      // Clear message after 5 seconds
      setTimeout(() => setAiMessage(null), 5000);
    }
  };
  
  // AI Scoring - analyze frame for hits
  const analyzeHitWithAI = useCallback(async (beforeImage: string, afterImage: string): Promise<{
    hit: boolean;
    x: number;
    y: number;
    score: number;
    confidence: number;
  } | null> => {
    try {
      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'analyze_shot',
          beforeImage,
          afterImage,
          targetInfo: currentLevel ? {
            centerX: calibration.offsetX,
            centerY: calibration.offsetY,
            rings: currentLevel.rings,
          } : null,
        }),
      });
      
      const data = await response.json();
      
      if (data.success && data.analysis?.hitOnTarget) {
        return {
          hit: true,
          x: (data.analysis.hitX / 100) * dimensions.width,
          y: (data.analysis.hitY / 100) * dimensions.height,
          score: data.analysis.score || 50,
          confidence: data.analysis.confidence || 0.8,
        };
      }
      
      return null;
    } catch (error) {
      console.error('AI scoring error:', error);
      return null;
    }
  }, [currentLevel, calibration, dimensions]);
  
  // Start camera
  const startCamera = async () => {
    try {
      setCameraStarting(true);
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
        setCameraOn(true);
        setCameraActive(true);
        setCameraStarting(false);
      }
    } catch (err) {
      console.error('Camera error:', err);
      setCameraError('Camera access denied. Please allow camera permissions.');
      setCameraStarting(false);
    }
  };
  
  // Stop camera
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
    setCameraOn(false);
    setCameraActive(false);
  };
  
  // Auto-start camera on mount
  useEffect(() => {
    let mounted = true;
    
    const initCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            facingMode: 'environment',
          },
        });
        
        if (mounted && videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          
          const { videoWidth, videoHeight } = videoRef.current;
          setDimensions({ width: videoWidth, height: videoHeight });
          setCameraOn(true);
          setCameraActive(true);
          setCameraStarting(false);
        }
      } catch (err) {
        console.error('Camera error:', err);
        if (mounted) {
          setCameraError('Camera access denied. Please allow camera permissions.');
          setCameraStarting(false);
        }
      }
    };
    
    initCamera();
    
    return () => {
      mounted = false;
      if (videoRef.current?.srcObject) {
        const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
        tracks.forEach(track => track.stop());
        videoRef.current.srcObject = null;
      }
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      isDetectingRef.current = false;
      setCameraActive(false);
    };
  }, [setCameraActive]);
  
  // Update preview canvas with proper aspect ratio
  useEffect(() => {
    if (!cameraOn || !videoRef.current || !previewCanvasRef.current) return;
    
    const updatePreview = () => {
      const video = videoRef.current;
      const canvas = previewCanvasRef.current;
      if (!video || !canvas) return;
      
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      
      // Clear canvas
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, previewWidth, previewHeight);
      
      // Calculate proper aspect ratio for object-fit: cover behavior
      const videoAspect = video.videoWidth / video.videoHeight;
      const canvasAspect = previewWidth / previewHeight;
      
      let drawWidth: number, drawHeight: number, drawX: number, drawY: number;
      
      if (canvasAspect > videoAspect) {
        // Canvas is wider - fit to width, crop top/bottom
        drawWidth = previewWidth;
        drawHeight = previewWidth / videoAspect;
        drawX = 0;
        drawY = (previewHeight - drawHeight) / 2;
      } else {
        // Canvas is taller - fit to height, crop sides
        drawHeight = previewHeight;
        drawWidth = previewHeight * videoAspect;
        drawX = (previewWidth - drawWidth) / 2;
        drawY = 0;
      }
      
      // Draw video with proper aspect ratio
      ctx.drawImage(video, drawX, drawY, drawWidth, drawHeight);
      
      requestAnimationFrame(updatePreview);
    };
    
    const animId = requestAnimationFrame(updatePreview);
    return () => cancelAnimationFrame(animId);
  }, [cameraOn, previewWidth, previewHeight]);
  
  // Detection loop with improved filtering
  useEffect(() => {
    if (!cameraOn || status !== 'playing' || isCalibrating) {
      isDetectingRef.current = false;
      return;
    }
    
    const canvas = canvasRef.current;
    let beforeFrame: string | null = null;
    let frameCount = 0;
    
    const detectFrame = async () => {
      const video = videoRef.current;
      
      if (!video || !canvas || !isDetectingRef.current || cooldownRef.current || aiCooldownRef.current) {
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
      frameCount++;
      
      if (prevFrameRef.current && !cooldownRef.current && !aiCooldownRef.current) {
        const prevFrame = prevFrameRef.current;
        const diffThreshold = 255 - (detectionSensitivity * 2.55);
        
        // Higher minimum pixels to reduce false positives
        const minPixels = 1000;
        
        // Track changed pixels with their locations
        let changedPixels: { x: number; y: number }[] = [];
        
        for (let i = 0; i < currentFrame.data.length; i += 4) {
          const rDiff = Math.abs(currentFrame.data[i] - prevFrame.data[i]);
          const gDiff = Math.abs(currentFrame.data[i + 1] - prevFrame.data[i + 1]);
          const bDiff = Math.abs(currentFrame.data[i + 2] - prevFrame.data[i + 2]);
          
          // All channels must show significant change
          if (rDiff > diffThreshold && gDiff > diffThreshold && bDiff > diffThreshold) {
            const pixelIndex = i / 4;
            changedPixels.push({
              x: pixelIndex % width,
              y: Math.floor(pixelIndex / width),
            });
          }
        }
        
        // Only process if enough pixels changed (reduces noise)
        if (changedPixels.length >= minPixels) {
          // Find motion cluster - get center of the motion
          const avgX = changedPixels.reduce((sum, p) => sum + p.x, 0) / changedPixels.length;
          const avgY = changedPixels.reduce((sum, p) => sum + p.y, 0) / changedPixels.length;
          
          // Calculate spread of motion - if too spread out, it's probably not a shot
          const spread = Math.sqrt(
            changedPixels.reduce((sum, p) => sum + Math.pow(p.x - avgX, 2) + Math.pow(p.y - avgY, 2), 0) / changedPixels.length
          );
          
          // Motion should be concentrated (not whole screen movement)
          const maxSpread = Math.min(width, height) * 0.3; // Max 30% of screen
          
          if (spread < maxSpread) {
            if (aiSettings.enabled) {
              // Use AI scoring
              aiCooldownRef.current = true;
              
              const afterImage = canvas.toDataURL('image/jpeg', 0.6);
              
              if (beforeFrame) {
                try {
                  const aiResult = await analyzeHitWithAI(beforeFrame, afterImage);
                  
                  // Require higher confidence for AI detection
                  const minConfidence = Math.max(aiSettings.confidenceThreshold, 70) / 100;
                  
                  if (aiResult && aiResult.hit && aiResult.confidence >= minConfidence) {
                    const { x, y, score } = aiResult;
                    const { ring } = getScoreFromPosition(x, y);
                    
                    recordShot(Math.round(x), Math.round(y), score, ring);
                    playHitSound(score);
                    
                    // Longer cooldown after successful hit
                    setTimeout(() => {
                      aiCooldownRef.current = false;
                      if (canvas && ctx) {
                        prevFrameRef.current = ctx.getImageData(0, 0, width, height);
                      }
                    }, 1500);
                  } else {
                    // AI didn't detect a hit - no fallback to prevent false positives
                    console.log('AI did not confirm hit, skipping');
                    setTimeout(() => {
                      aiCooldownRef.current = false;
                    }, 500);
                  }
                } catch (error) {
                  console.error('AI analysis error:', error);
                  aiCooldownRef.current = false;
                }
              } else {
                aiCooldownRef.current = false;
              }
              
              // Store frame for next comparison
              beforeFrame = afterImage;
            } else {
              // Standard motion detection scoring
              const { score, ring } = getScoreFromPosition(avgX, avgY);
              
              recordShot(Math.round(avgX), Math.round(avgY), score, ring);
              playHitSound(score);
              
              cooldownRef.current = true;
              setTimeout(() => {
                cooldownRef.current = false;
                if (canvas && ctx) {
                  prevFrameRef.current = ctx.getImageData(0, 0, width, height);
                }
              }, 1000); // Longer cooldown
            }
          }
        }
      } else {
        // Store before frame for AI comparison every 10 frames
        if (aiSettings.enabled && frameCount % 10 === 0) {
          beforeFrame = canvas.toDataURL('image/jpeg', 0.6);
        }
      }
      
      // Update previous frame reference
      if (!cooldownRef.current && !aiCooldownRef.current) {
        prevFrameRef.current = currentFrame;
      }
      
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
  }, [cameraOn, status, dimensions, detectionSensitivity, recordShot, getScoreFromPosition, isCalibrating, aiSettings.enabled, aiSettings.confidenceThreshold, analyzeHitWithAI]);
  
  // Clear last hit animation
  useEffect(() => {
    if (lastHit) {
      const timer = setTimeout(() => clearLastHit(), 1000);
      return () => clearTimeout(timer);
    }
  }, [lastHit, clearLastHit]);
  
  // Timer countdown
  useEffect(() => {
    if (timerActive && timeRemaining !== null && timeRemaining > 0) {
      const interval = setInterval(decrementTimer, 1000);
      return () => clearInterval(interval);
    }
  }, [timerActive, timeRemaining, decrementTimer]);
  
  // Stats
  const accuracy = shots.length > 0 ? (hits / shots.length) * 100 : 0;
  const averageScore = shots.length > 0 ? totalScore / shots.length : 0;
  const bullseyes = shots.filter(s => s.score === 100).length;
  
  const formatTime = (seconds: number | null) => {
    if (seconds === null) return '--:--';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };
  
  const getDifficultyVariant = (difficulty: number) => {
    const variants: ('default' | 'secondary' | 'destructive' | 'outline')[] = ['outline', 'secondary', 'default', 'default', 'destructive'];
    return variants[difficulty - 1] || 'secondary';
  };
  
  const openTargetWindow = () => {
    window.open('/target', '_blank', 'width=1280,height=720,menubar=no,toolbar=no');
  };

  // Handle calibration drag - convert preview coords to camera coords
  const handleCalibrationDrag = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!isCalibrating || !previewRef.current) return;
    
    const rect = previewRef.current.getBoundingClientRect();
    let clientX: number, clientY: number;
    
    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }
    
    // Convert to preview percentage
    const previewX = (clientX - rect.left) / rect.width;
    const previewY = (clientY - rect.top) / rect.height;
    
    // Calculate aspect ratio correction (same logic as overlay)
    const cameraAspect = dimensions.width / dimensions.height;
    const previewAspect = previewWidth / previewHeight;
    
    let cameraX: number, cameraY: number;
    
    if (cameraAspect > previewAspect) {
      // Camera is wider - sides are cropped in preview
      const scale = previewHeight / dimensions.height;
      const croppedWidth = dimensions.width * scale;
      const xOffset = (previewWidth - croppedWidth) / 2;
      
      // Convert preview position to camera position
      cameraX = ((previewX * previewWidth) - xOffset) / (dimensions.width * scale);
      cameraY = previewY;
    } else {
      // Camera is taller - top/bottom cropped in preview
      const scale = previewWidth / dimensions.width;
      const croppedHeight = dimensions.height * scale;
      const yOffset = (previewHeight - croppedHeight) / 2;
      
      // Convert preview position to camera position
      cameraX = previewX;
      cameraY = ((previewY * previewHeight) - yOffset) / (dimensions.height * scale);
    }
    
    // Convert to percentage (0-100) and clamp
    setCalibration({
      offsetX: Math.max(0, Math.min(100, cameraX * 100)),
      offsetY: Math.max(0, Math.min(100, cameraY * 100)),
    });
  }, [isCalibrating, setCalibration, dimensions, previewWidth, previewHeight]);

  // Target overlay for camera preview - fixed aspect ratio
  const cameraOverlay = useMemo(() => {
    if (!currentLevel || !previewWidth || !previewHeight) return null;

    // Calculate aspect ratio correction
    const cameraAspect = dimensions.width / dimensions.height;
    const previewAspect = previewWidth / previewHeight;

    // Convert camera coordinates to preview percentage coordinates
    // The camera image is drawn to fit the preview, maintaining aspect ratio (object-cover)
    // So we need to calculate where the target appears in the preview

    // Target size in camera pixels, scaled by calibration
    const targetRadiusPx = currentLevel.targetSize * calibration.scale;
    const bullseyeRadiusPx = currentLevel.bullseyeSize * calibration.scale;

    // Target center in camera pixels
    const centerXpx = (calibration.offsetX / 100) * dimensions.width;
    const centerYpx = (calibration.offsetY / 100) * dimensions.height;

    // Convert to preview coordinates (0-100%)
    // Account for object-fit: cover which may crop the image
    let offsetXpreview: number, offsetYpreview: number, scale: number;

    if (cameraAspect > previewAspect) {
      // Camera is wider than preview - sides are cropped
      scale = previewHeight / dimensions.height;
      const croppedWidth = dimensions.width * scale;
      const xOffset = (previewWidth - croppedWidth) / 2;
      offsetXpreview = ((centerXpx * scale) + xOffset) / previewWidth * 100;
      offsetYpreview = (centerYpx * scale) / previewHeight * 100;
    } else {
      // Camera is taller than preview - top/bottom cropped
      scale = previewWidth / dimensions.width;
      const croppedHeight = dimensions.height * scale;
      const yOffset = (previewHeight - croppedHeight) / 2;
      offsetXpreview = (centerXpx * scale) / previewWidth * 100;
      offsetYpreview = ((centerYpx * scale) + yOffset) / previewHeight * 100;
    }

    // Convert radius to preview percentage
    const targetRadiusPct = (targetRadiusPx * scale) / previewWidth * 100;
    const bullseyeRadiusPct = (bullseyeRadiusPx * scale) / previewWidth * 100;

    return (
      <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
        {/* Outer circle */}
        <circle
          cx={offsetXpreview}
          cy={offsetYpreview}
          r={targetRadiusPct}
          fill="none"
          stroke={isCalibrating ? '#00ff00' : '#ffffff'}
          strokeWidth="0.5"
          opacity="0.8"
          strokeDasharray={isCalibrating ? "1,1" : "none"}
        />

        {/* Rings */}
        {Array.from({ length: currentLevel.rings }).map((_, i) => {
          const ringRadius = bullseyeRadiusPct + (targetRadiusPct - bullseyeRadiusPct) * ((i + 1) / currentLevel.rings);
          return (
            <circle
              key={i}
              cx={offsetXpreview}
              cy={offsetYpreview}
              r={ringRadius}
              fill="none"
              stroke={isCalibrating ? 'rgba(0,255,0,0.5)' : 'rgba(255,255,255,0.4)'}
              strokeWidth="0.25"
            />
          );
        })}

        {/* Bullseye */}
        <circle
          cx={offsetXpreview}
          cy={offsetYpreview}
          r={bullseyeRadiusPct}
          fill="rgba(255,50,50,0.5)"
          stroke={isCalibrating ? '#00ff00' : '#ff3333'}
          strokeWidth="0.3"
        />

        {/* Crosshair */}
        <line x1={offsetXpreview - targetRadiusPct} y1={offsetYpreview} x2={offsetXpreview + targetRadiusPct} y2={offsetYpreview} stroke={isCalibrating ? 'rgba(0,255,0,0.5)' : 'rgba(255,255,255,0.3)'} strokeWidth="0.15" />
        <line x1={offsetXpreview} y1={offsetYpreview - targetRadiusPct} x2={offsetXpreview} y2={offsetYpreview + targetRadiusPct} stroke={isCalibrating ? 'rgba(0,255,0,0.5)' : 'rgba(255,255,255,0.3)'} strokeWidth="0.15" />

        {/* Hit markers - also need to convert coordinates */}
        {targetHits.slice(-5).map((hit, index) => {
          let hitX: number, hitY: number;
          if (cameraAspect > previewAspect) {
            hitX = ((hit.x * scale) + (previewWidth - dimensions.width * scale) / 2) / previewWidth * 100;
            hitY = (hit.y * scale) / previewHeight * 100;
          } else {
            hitX = (hit.x * scale) / previewWidth * 100;
            hitY = ((hit.y * scale) + (previewHeight - dimensions.height * scale) / 2) / previewHeight * 100;
          }
          return (
            <circle
              key={index}
              cx={hitX}
              cy={hitY}
              r="0.8"
              fill={hit.score === 100 ? '#FFD700' : hit.score > 0 ? '#00FF00' : '#FF0000'}
              stroke="white"
              strokeWidth="0.2"
            />
          );
        })}

        {/* Last hit */}
        {lastHit && (() => {
          let hitX: number, hitY: number;
          if (cameraAspect > previewAspect) {
            hitX = ((lastHit.x * scale) + (previewWidth - dimensions.width * scale) / 2) / previewWidth * 100;
            hitY = (lastHit.y * scale) / previewHeight * 100;
          } else {
            hitX = (lastHit.x * scale) / previewWidth * 100;
            hitY = ((lastHit.y * scale) + (previewHeight - dimensions.height * scale) / 2) / previewHeight * 100;
          }
          return (
            <text
              x={hitX}
              y={hitY - 2}
              fill={lastHit.score === 100 ? '#FFD700' : lastHit.score > 0 ? '#00FF00' : '#FF6666'}
              fontSize="3"
              textAnchor="middle"
              fontWeight="bold"
            >
              {lastHit.score === 100 ? '🎯' : `+${lastHit.score}`}
            </text>
          );
        })()}

        {/* Calibration indicator */}
        {isCalibrating && (
          <text x={offsetXpreview} y={offsetYpreview - targetRadiusPct - 1.5} fill="#00ff00" fontSize="2.5" textAnchor="middle" fontWeight="bold">
            CALIBRATING
          </text>
        )}
      </svg>
    );
  }, [currentLevel, calibration, dimensions, previewWidth, previewHeight, targetHits, lastHit, isCalibrating]);
  
  return (
    <div className="min-h-screen bg-zinc-900 text-white">
      {/* Hidden video and canvas for processing */}
      <video ref={videoRef} className="hidden" playsInline muted autoPlay />
      <canvas ref={canvasRef} width={dimensions.width} height={dimensions.height} className="hidden" />
      
      <div className="flex flex-col h-screen">
        {/* Top Bar */}
        <div className="flex items-center justify-between p-2 bg-zinc-800 border-b border-zinc-700">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-red-500" />
            <h1 className="font-bold text-sm">Target Scorer</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={openTargetWindow} size="sm" className="bg-green-600 hover:bg-green-700 text-xs">
              <Monitor className="w-3 h-3 mr-1" /> Project Target
            </Button>
          </div>
        </div>
        
        <div className="flex flex-col lg:flex-row flex-1 overflow-hidden">
          {/* Camera Preview - Left Side */}
          <div className="lg:w-1/2 h-64 lg:h-full relative bg-black p-2">
            <div 
              ref={previewRef}
              className="relative w-full h-full bg-black rounded-lg overflow-hidden"
              onMouseDown={(e) => { if (isCalibrating) { isDraggingRef.current = true; handleCalibrationDrag(e); }}}
              onMouseMove={(e) => { if (isDraggingRef.current && isCalibrating) handleCalibrationDrag(e); }}
              onMouseUp={() => { isDraggingRef.current = false; }}
              onMouseLeave={() => { isDraggingRef.current = false; }}
              onTouchStart={handleCalibrationDrag}
              onTouchMove={handleCalibrationDrag}
              style={{ cursor: isCalibrating ? 'crosshair' : 'default' }}
            >
              {cameraStarting && !cameraError && (
                <div className="absolute inset-0 flex items-center justify-center z-10 bg-black">
                  <div className="text-center">
                    <Camera className="w-10 h-10 mx-auto mb-2 animate-pulse" />
                    <p className="text-sm">Starting Camera...</p>
                  </div>
                </div>
              )}
              
              {cameraError && (
                <div className="absolute inset-0 flex items-center justify-center z-10 bg-black">
                  <div className="text-center p-4">
                    <AlertCircle className="w-10 h-10 mx-auto mb-2 text-red-500" />
                    <p className="text-red-400 mb-3 text-sm">{cameraError}</p>
                    <Button onClick={startCamera} variant="outline" size="sm">
                      <Camera className="w-4 h-4 mr-2" /> Retry
                    </Button>
                  </div>
                </div>
              )}
              
              {cameraOn && (
                <>
                  <canvas 
                    ref={previewCanvasRef}
                    width={previewWidth}
                    height={previewHeight}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  
                  {/* Target overlay */}
                  {currentLevel && cameraOverlay}
                  
                  {/* Status overlay */}
                  <div className="absolute top-2 left-2 flex items-center gap-1.5 bg-black/60 px-2 py-1 rounded-full text-xs">
                    <div className={`w-2 h-2 rounded-full ${status === 'playing' ? 'bg-green-500 animate-pulse' : status === 'paused' ? 'bg-yellow-500' : status === 'ended' ? 'bg-red-500' : 'bg-zinc-500'}`} />
                    <span className="font-medium">{status === 'playing' ? 'LIVE' : status.toUpperCase()}</span>
                  </div>
                  
                  {currentLevel && (
                    <div className="absolute top-2 right-2 bg-black/60 px-2 py-1 rounded-full text-xs">
                      {currentLevel.name}
                    </div>
                  )}
                  
                  {isCalibrating && (
                    <div className="absolute bottom-2 left-2 right-2 bg-green-600/80 px-2 py-1 rounded text-xs text-center">
                      <Crosshair className="w-3 h-3 inline mr-1" />
                      Drag to move target
                    </div>
                  )}
                  
                  <Button onClick={stopCamera} variant="destructive" size="sm" className="absolute bottom-2 right-2 text-xs">
                    <CameraOff className="w-3 h-3 mr-1" /> Stop
                  </Button>
                </>
              )}
              
              {!cameraOn && !cameraStarting && !cameraError && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <Button onClick={startCamera} size="sm">
                    <Camera className="w-4 h-4 mr-2" /> Start Camera
                  </Button>
                </div>
              )}
            </div>
            
            {/* Calibration Controls */}
            {cameraOn && currentLevel && (
              <Card className="mt-2 bg-zinc-800/50 border-zinc-700">
                <CardContent className="p-2">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1">
                      <Crosshair className="w-3 h-3 text-green-400" />
                      <span className="text-xs font-medium">Calibration</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button 
                        size="sm" 
                        variant={isCalibrating ? 'default' : 'outline'} 
                        onClick={() => setIsCalibrating(!isCalibrating)}
                        className={`text-xs h-6 ${isCalibrating ? 'bg-green-600' : ''}`}
                      >
                        {isCalibrating ? 'Done' : 'Manual'}
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline" 
                        onClick={runAICalibration}
                        disabled={aiCalibrating}
                        className="text-xs h-6 bg-purple-600/20 border-purple-500/50 hover:bg-purple-600/40"
                      >
                        {aiCalibrating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                        <span className="ml-1">AI</span>
                      </Button>
                      <Button size="sm" variant="ghost" onClick={resetCalibration} className="text-xs h-6">
                        Reset
                      </Button>
                    </div>
                  </div>
                  
                  {/* AI Message */}
                  {aiMessage && (
                    <div className={`text-xs p-1.5 rounded mb-2 ${aiMessage.includes('detected') ? 'bg-green-600/20 text-green-400' : 'bg-yellow-600/20 text-yellow-400'}`}>
                      {aiMessage}
                    </div>
                  )}
                  
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <label className="text-zinc-400 block mb-0.5">X</label>
                      <Slider 
                        value={[calibration.offsetX]} 
                        onValueChange={([v]) => setCalibration({ offsetX: v })} 
                        max={100} 
                        step={1} 
                      />
                      <span className="text-zinc-500 text-[10px]">{calibration.offsetX}%</span>
                    </div>
                    <div>
                      <label className="text-zinc-400 block mb-0.5">Y</label>
                      <Slider 
                        value={[calibration.offsetY]} 
                        onValueChange={([v]) => setCalibration({ offsetY: v })} 
                        max={100} 
                        step={1} 
                      />
                      <span className="text-zinc-500 text-[10px]">{calibration.offsetY}%</span>
                    </div>
                    <div>
                      <label className="text-zinc-400 block mb-0.5">Size</label>
                      <Slider 
                        value={[calibration.scale * 100]} 
                        onValueChange={([v]) => setCalibration({ scale: v / 100 })} 
                        min={50}
                        max={200}
                        step={5} 
                      />
                      <span className="text-zinc-500 text-[10px]">{Math.round(calibration.scale * 100)}%</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
            
            {/* AI Scoring Settings */}
            {cameraOn && currentLevel && (
              <Card className="mt-2 bg-zinc-800/50 border-zinc-700 border-purple-500/30">
                <CardContent className="p-2">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-1.5">
                      <Brain className="w-3 h-3 text-purple-400" />
                      <span className="text-xs font-medium">AI Scoring</span>
                    </div>
                    <Switch 
                      checked={aiSettings.enabled}
                      onCheckedChange={(checked) => setAISettings({ enabled: checked })}
                    />
                  </div>
                  
                  {aiSettings.enabled && (
                    <div className="space-y-2">
                      <div>
                        <div className="flex justify-between text-[10px] text-zinc-400 mb-0.5">
                          <span>Confidence Threshold</span>
                          <span>{aiSettings.confidenceThreshold}%</span>
                        </div>
                        <Slider 
                          value={[aiSettings.confidenceThreshold]} 
                          onValueChange={([v]) => setAISettings({ confidenceThreshold: v })} 
                          min={0}
                          max={100}
                          step={5} 
                        />
                      </div>
                      <p className="text-[9px] text-zinc-500">
                        AI will analyze shots and only register hits above this confidence level.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
          
          {/* Controls - Right Side */}
          <div className="lg:w-1/2 overflow-auto bg-zinc-900 p-2">
            <div className="max-w-md mx-auto space-y-2">
              {/* Player & Level */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-zinc-400 mb-0.5 block">Player</label>
                  <Input value={playerName} onChange={(e) => setPlayerName(e.target.value)} placeholder="Name" className="bg-zinc-800 border-zinc-700 h-8 text-xs" disabled={status === 'playing'} />
                </div>
                {currentLevel?.timeLimit && (
                  <div>
                    <label className="text-[10px] text-zinc-400 mb-0.5 block">Time</label>
                    <div className={`h-8 px-2 flex items-center justify-center rounded-md bg-zinc-800 font-mono text-xs ${(timeRemaining || 0) <= 10 ? 'text-red-400 animate-pulse' : ''}`}>
                      {formatTime(timeRemaining)}
                    </div>
                  </div>
                )}
              </div>
              
              {/* Level Selection */}
              <Card className="bg-zinc-800/50 border-zinc-700">
                <CardHeader className="p-2">
                  <CardTitle className="text-xs flex items-center gap-1"><Zap className="w-3 h-3 text-yellow-500" /> Level</CardTitle>
                </CardHeader>
                <CardContent className="p-2 pt-0">
                  <div className="grid grid-cols-5 gap-1">
                    {levels.map((level) => (
                      <Button key={level.id} variant={currentLevel?.id === level.id ? 'default' : 'outline'} className={`h-auto py-1 px-0.5 ${currentLevel?.id === level.id ? 'bg-primary' : 'bg-zinc-700/50'}`} onClick={() => selectLevel(level)} disabled={status === 'playing'}>
                        <div className="text-center">
                          <div className="text-[9px] font-medium">{level.name}</div>
                          <Badge variant={getDifficultyVariant(level.difficulty)} className="mt-0.5 text-[8px] px-0.5">L{level.difficulty}</Badge>
                        </div>
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>
              
              {/* Detection Sensitivity */}
              <Card className="bg-zinc-800/50 border-zinc-700">
                <CardContent className="p-2">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[10px] text-zinc-400">Detection</span>
                    <span className="text-[10px] font-medium">{detectionSensitivity}%</span>
                  </div>
                  <Slider value={[detectionSensitivity]} onValueChange={([v]) => setDetectionSensitivity(v)} max={100} step={5} />
                </CardContent>
              </Card>
              
              {/* Game Controls */}
              <div className="grid grid-cols-2 gap-1">
                {status === 'idle' && (
                  <Button className="col-span-2 bg-green-600 hover:bg-green-700 h-9 text-xs" onClick={startGame} disabled={!currentLevel}>
                    <Play className="w-3 h-3 mr-1" /> Start Game
                  </Button>
                )}
                {status === 'playing' && (
                  <>
                    <Button variant="secondary" onClick={pauseGame} className="h-9 text-xs"><Pause className="w-3 h-3 mr-1" /> Pause</Button>
                    <Button variant="destructive" onClick={endGame} className="h-9 text-xs"><StopCircle className="w-3 h-3 mr-1" /> End</Button>
                  </>
                )}
                {status === 'paused' && (
                  <>
                    <Button className="bg-green-600 hover:bg-green-700 h-9 text-xs" onClick={resumeGame}><Play className="w-3 h-3 mr-1" /> Resume</Button>
                    <Button variant="destructive" onClick={endGame} className="h-9 text-xs"><StopCircle className="w-3 h-3 mr-1" /> End</Button>
                  </>
                )}
                {status === 'ended' && (
                  <Button className="col-span-2 h-9 text-xs" variant="outline" onClick={resetGame}><RotateCcw className="w-3 h-3 mr-1" /> New Game</Button>
                )}
              </div>
              
              {/* Score */}
              <Card className="bg-gradient-to-br from-zinc-800 to-zinc-800/50 border-zinc-700">
                <CardContent className="p-3 text-center">
                  <div className="text-4xl font-bold text-primary">{totalScore}</div>
                  <div className="text-[9px] text-zinc-500 mb-2">POINTS</div>
                  <Separator className="my-2 bg-zinc-700" />
                  <div className="grid grid-cols-3 gap-1">
                    <div><div className="text-base font-bold">{shots.length}</div><div className="text-[8px] text-zinc-500">SHOTS</div></div>
                    <div><div className="text-base font-bold text-green-400">{hits}</div><div className="text-[8px] text-zinc-500">HITS</div></div>
                    <div><div className="text-base font-bold text-blue-400">{accuracy.toFixed(0)}%</div><div className="text-[8px] text-zinc-500">ACC</div></div>
                  </div>
                </CardContent>
              </Card>
              
              {/* Stats */}
              <div className="grid grid-cols-3 gap-1 text-center">
                <Card className="bg-zinc-800/50 border-zinc-700 p-1.5"><div className="text-sm font-bold">{averageScore.toFixed(1)}</div><div className="text-[8px] text-zinc-500">AVG</div></Card>
                <Card className="bg-zinc-800/50 border-zinc-700 p-1.5"><div className="text-sm font-bold text-yellow-400">{bullseyes}</div><div className="text-[8px] text-zinc-500">BULLSEYE</div></Card>
                <Card className="bg-zinc-800/50 border-zinc-700 p-1.5"><div className="text-sm font-bold text-green-400">{shots.length > 0 ? Math.max(...shots.map(s => s.score)) : 0}</div><div className="text-[8px] text-zinc-500">BEST</div></Card>
              </div>
              
              {/* Recent Shots */}
              {shots.length > 0 && (
                <Card className="bg-zinc-800/50 border-zinc-700">
                  <CardHeader className="p-2"><CardTitle className="text-xs">Recent</CardTitle></CardHeader>
                  <CardContent className="p-2 pt-0">
                    <ScrollArea className="h-14">
                      <div className="space-y-0.5">
                        {[...shots].reverse().slice(0, 5).map((shot, i) => (
                          <div key={shot.id} className="flex justify-between items-center text-[10px] p-1 bg-zinc-700/30 rounded">
                            <span className="text-zinc-400">#{shots.length - i}</span>
                            <Badge variant={shot.score === 100 ? 'default' : shot.score > 0 ? 'secondary' : 'destructive'} className={shot.score === 100 ? 'bg-yellow-500 text-black text-[9px]' : 'text-[9px]'}>
                              {shot.score === 100 ? '🎯' : shot.score > 0 ? `+${shot.score}` : 'MISS'}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
