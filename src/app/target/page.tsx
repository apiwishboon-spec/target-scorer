'use client';

import { useMemo, useEffect } from 'react';
import { useGameStore } from '@/store/gameStore';
import { Button } from '@/components/ui/button';
import { ExternalLink } from 'lucide-react';

export default function TargetPage() {
  const {
    status,
    currentLevel,
    targetHits,
    lastHit,
    totalScore,
    hits,
    shots,
    clearLastHit,
  } = useGameStore();
  
  const accuracy = shots.length > 0 ? (hits / shots.length) * 100 : 0;
  
  // Clear last hit animation
  useEffect(() => {
    if (lastHit) {
      const timer = setTimeout(() => clearLastHit(), 1500);
      return () => clearTimeout(timer);
    }
  }, [lastHit, clearLastHit]);
  
  // Target overlay for projection
  const targetSVG = useMemo(() => {
    if (!currentLevel) {
      return (
        <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
          <rect x="0" y="0" width="100" height="100" fill="white" />
          <text x="50" y="45" fill="#333" fontSize="4" textAnchor="middle" fontWeight="bold">
            SELECT A LEVEL
          </text>
          <text x="50" y="55" fill="#666" fontSize="2.5" textAnchor="middle">
            Open Control Panel to start
          </text>
        </svg>
      );
    }
    
    const targetRadius = 45;
    const bullseyeRadius = 8;
    const ringWidth = (targetRadius - bullseyeRadius) / currentLevel.rings;
    
    return (
      <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
        {/* Background */}
        <rect x="0" y="0" width="100" height="100" fill="white" />
        
        {/* Ring zones with alternating colors */}
        {[...Array(currentLevel.rings)].map((_, i) => {
          const outerRadius = bullseyeRadius + ringWidth * (i + 1);
          const isEvenRing = i % 2 === 0;
          return (
            <circle
              key={`ring-zone-${i}`}
              cx="50"
              cy="50"
              r={outerRadius}
              fill={isEvenRing ? '#ffffff' : '#ff3333'}
              stroke="#333"
              strokeWidth="0.2"
            />
          );
        })}
        
        {/* Bullseye */}
        <circle cx="50" cy="50" r={bullseyeRadius} fill="#ff3333" stroke="#333" strokeWidth="0.3" />
        <circle cx="50" cy="50" r={bullseyeRadius * 0.5} fill="#ffcc00" stroke="#333" strokeWidth="0.2" />
        
        {/* Outer circle */}
        <circle
          cx="50"
          cy="50"
          r={targetRadius}
          fill="none"
          stroke="#333"
          strokeWidth="0.6"
        />
        
        {/* Ring lines */}
        {Array.from({ length: currentLevel.rings }).map((_, i) => {
          const ringRadius = bullseyeRadius + ringWidth * (i + 1);
          return (
            <circle
              key={`ring-line-${i}`}
              cx="50"
              cy="50"
              r={ringRadius}
              fill="none"
              stroke="#333"
              strokeWidth="0.2"
            />
          );
        })}
        
        {/* Crosshair lines */}
        <line x1={50 - targetRadius} y1="50" x2={50 - bullseyeRadius} y2="50" stroke="#333" strokeWidth="0.2" />
        <line x1={50 + bullseyeRadius} y1="50" x2={50 + targetRadius} y2="50" stroke="#333" strokeWidth="0.2" />
        <line x1="50" y1={50 - targetRadius} x2="50" y2={50 - bullseyeRadius} stroke="#333" strokeWidth="0.2" />
        <line x1="50" y1={50 + bullseyeRadius} x2="50" y2={50 + targetRadius} stroke="#333" strokeWidth="0.2" />
        
        {/* Score labels */}
        {Array.from({ length: currentLevel.rings }).map((_, i) => {
          const ringRadius = bullseyeRadius + ringWidth * (i + 0.5);
          const scorePerRing = Math.floor(90 / currentLevel.rings);
          const score = Math.max(10, 100 - (i + 1) * scorePerRing);
          const angle = -45;
          const x = 50 + ringRadius * Math.cos(angle * Math.PI / 180) * 0.8;
          const y = 50 - ringRadius * Math.sin(angle * Math.PI / 180) * 0.8;
          return (
            <text
              key={`score-label-${i}`}
              x={x}
              y={y}
              fill="#333"
              fontSize="2.5"
              fontWeight="bold"
              textAnchor="middle"
              dominantBaseline="middle"
            >
              {score}
            </text>
          );
        })}
        
        {/* Bullseye label */}
        <text x="50" y="50" fill="#333" fontSize="3" fontWeight="bold" textAnchor="middle" dominantBaseline="middle">
          100
        </text>
        
        {/* Hit markers */}
        {targetHits.map((hit, index) => (
          <g key={`hit-${index}`}>
            <circle
              cx={hit.x / 640 * 100}
              cy={hit.y / 480 * 100}
              r="1.2"
              fill={
                hit.score === 100 ? '#FFD700' :
                hit.score > 0 ? '#228B22' :
                '#DC143C'
              }
              stroke="#333"
              strokeWidth="0.2"
            />
          </g>
        ))}
        
        {/* Last hit animation */}
        {lastHit && (
          <g>
            <circle
              cx={lastHit.x / 640 * 100}
              cy={lastHit.y / 480 * 100}
              r="5"
              fill="none"
              stroke={lastHit.score === 100 ? '#FFD700' : lastHit.score > 0 ? '#228B22' : '#DC143C'}
              strokeWidth="0.8"
              className="animate-ping"
            />
            <text
              x={lastHit.x / 640 * 100}
              y={(lastHit.y / 480 * 100) - 6}
              fill={lastHit.score === 100 ? '#FFD700' : lastHit.score > 0 ? '#228B22' : '#DC143C'}
              fontSize="7"
              textAnchor="middle"
              fontWeight="bold"
              style={{ textShadow: '1px 1px 2px white, -1px -1px 2px white' }}
            >
              {lastHit.score === 100 ? '🎯 BULLSEYE!' : lastHit.score > 0 ? `+${lastHit.score}` : 'MISS'}
            </text>
          </g>
        )}
      </svg>
    );
  }, [currentLevel, targetHits, lastHit]);
  
  return (
    <div className="h-screen w-screen bg-white flex items-center justify-center overflow-hidden relative">
      {/* Target */}
      <div className="w-full h-full">
        {targetSVG}
      </div>
      
      {/* Status overlay - top */}
      <div className="absolute top-4 left-1/2 transform -translate-x-1/2 flex items-center gap-4 bg-black/80 text-white px-6 py-2 rounded-full text-sm">
        <div className={`w-3 h-3 rounded-full ${
          status === 'playing' ? 'bg-green-500 animate-pulse' : 
          status === 'paused' ? 'bg-yellow-500' : 
          status === 'ended' ? 'bg-red-500' : 'bg-zinc-500'
        }`} />
        <span className="font-medium">
          {status === 'playing' ? 'LIVE' : status === 'paused' ? 'PAUSED' : status === 'ended' ? 'GAME ENDED' : 'READY'}
        </span>
        {currentLevel && (
          <span className="text-zinc-400">| {currentLevel.name}</span>
        )}
      </div>
      
      {/* Score overlay - bottom left */}
      {shots.length > 0 && (
        <div className="absolute bottom-4 left-4 bg-black/80 text-white px-4 py-2 rounded-lg">
          <div className="text-3xl font-bold">{totalScore}</div>
          <div className="text-xs text-zinc-400">{hits}/{shots.length} hits • {accuracy.toFixed(0)}%</div>
        </div>
      )}
      
      {/* Game over overlay */}
      {status === 'ended' && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
          <div className="bg-white text-black p-8 rounded-2xl text-center shadow-2xl">
            <h2 className="text-3xl font-bold mb-2">Game Over!</h2>
            <div className="text-5xl font-bold text-primary mb-4">{totalScore}</div>
            <p className="text-zinc-600">Points Scored</p>
            <div className="mt-4 grid grid-cols-3 gap-4 text-center text-sm">
              <div><div className="font-bold text-lg">{shots.length}</div><div className="text-zinc-500">Shots</div></div>
              <div><div className="font-bold text-lg text-green-600">{hits}</div><div className="text-zinc-500">Hits</div></div>
              <div><div className="font-bold text-lg text-blue-600">{accuracy.toFixed(0)}%</div><div className="text-zinc-500">Accuracy</div></div>
            </div>
          </div>
        </div>
      )}
      
      {/* Control panel link */}
      <div className="absolute bottom-4 right-4">
        <a href="/" target="_blank">
          <Button variant="secondary" size="sm">
            <ExternalLink className="w-4 h-4 mr-2" />
            Controls
          </Button>
        </a>
      </div>
    </div>
  );
}
