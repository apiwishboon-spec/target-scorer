'use client';

import { useEffect } from 'react';
import { useGameStore } from '@/store/gameStore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Target, 
  Trophy, 
  Clock,
  Crosshair,
  Zap,
  BarChart3,
  Circle,
  ExternalLink,
  StopCircle,
  Hand
} from 'lucide-react';

export function ControlPanel() {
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
    setPlayerName,
    selectLevel,
    startGame,
    pauseGame,
    resumeGame,
    endGame,
    resetGame,
    setDetectionSensitivity,
    decrementTimer,
  } = useGameStore();
  
  // Timer countdown
  useEffect(() => {
    if (timerActive && timeRemaining !== null && timeRemaining > 0) {
      const interval = setInterval(decrementTimer, 1000);
      return () => clearInterval(interval);
    }
  }, [timerActive, timeRemaining, decrementTimer]);
  
  // Calculate statistics
  const accuracy = shots.length > 0 ? (hits / shots.length) * 100 : 0;
  const averageScore = shots.length > 0 ? totalScore / shots.length : 0;
  const bullseyes = shots.filter(s => s.score === 100).length;
  
  // Format time
  const formatTime = (seconds: number | null) => {
    if (seconds === null) return '--:--';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };
  
  // Get difficulty variant
  const getDifficultyVariant = (difficulty: number) => {
    const variants: ('default' | 'secondary' | 'destructive' | 'outline')[] = [
      'outline',
      'secondary',
      'default',
      'default',
      'destructive',
    ];
    return variants[difficulty - 1] || 'secondary';
  };
  
  // Open target in new window
  const openTargetWindow = () => {
    window.open('/target', '_blank', 'width=1280,height=720,menubar=no,toolbar=no');
  };
  
  return (
    <div className="h-full flex flex-col bg-gradient-to-b from-zinc-900 to-zinc-950 text-white">
      {/* Header */}
      <div className="p-4 border-b border-zinc-800 bg-zinc-900/80">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Target className="w-5 h-5 text-red-500" />
          Target Scorer
        </h1>
        <p className="text-zinc-500 text-xs mt-1">Click on target to score!</p>
      </div>
      
      <ScrollArea className="flex-1">
        <div className="p-3 space-y-3">
          {/* Open Target Button */}
          <Button
            onClick={openTargetWindow}
            className="w-full bg-green-600 hover:bg-green-700 text-white"
            size="lg"
          >
            <ExternalLink className="w-4 h-4 mr-2" />
            Open Target Window
          </Button>
          
          {/* Quick Start Info */}
          {status === 'idle' && !currentLevel && (
            <Card className="bg-blue-900/30 border-blue-700/50">
              <CardContent className="p-3">
                <div className="flex items-start gap-2">
                  <Hand className="w-5 h-5 text-blue-400 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-blue-300">Click-to-Score Mode</p>
                    <p className="text-xs text-blue-400/70 mt-1">
                      Select a level, start the game, then click directly on the target to register hits!
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
          
          {/* Player Name */}
          <Card className="bg-zinc-800/50 border-zinc-700">
            <CardHeader className="pb-2 pt-3 px-3">
              <CardTitle className="text-sm">Player Name</CardTitle>
            </CardHeader>
            <CardContent className="px-3 pb-3">
              <Input
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Enter your name"
                className="bg-zinc-700 border-zinc-600 text-white h-9"
                disabled={status === 'playing'}
              />
            </CardContent>
          </Card>
          
          {/* Level Selection */}
          <Card className="bg-zinc-800/50 border-zinc-700">
            <CardHeader className="pb-2 pt-3 px-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Zap className="w-4 h-4 text-yellow-500" />
                Difficulty
              </CardTitle>
            </CardHeader>
            <CardContent className="px-3 pb-3">
              <div className="grid grid-cols-1 gap-1.5">
                {levels.map((level) => (
                  <Button
                    key={level.id}
                    variant={currentLevel?.id === level.id ? 'default' : 'outline'}
                    className={`w-full justify-start h-auto py-2 ${
                      currentLevel?.id === level.id 
                        ? 'bg-primary hover:bg-primary/90' 
                        : 'bg-zinc-700/50 border-zinc-600 hover:bg-zinc-600/50'
                    }`}
                    onClick={() => selectLevel(level)}
                    disabled={status === 'playing'}
                  >
                    <div className="flex items-center justify-between w-full">
                      <div className="text-left">
                        <div className="font-medium text-sm">{level.name}</div>
                        <div className="text-xs opacity-70">
                          {level.timeLimit ? `${level.timeLimit}s • ` : ''}{level.rings} rings
                        </div>
                      </div>
                      <Badge variant={getDifficultyVariant(level.difficulty)} className="ml-2 text-xs">
                        Lv.{level.difficulty}
                      </Badge>
                    </div>
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
          
          {/* Detection Settings */}
          <Card className="bg-zinc-800/50 border-zinc-700">
            <CardHeader className="pb-2 pt-3 px-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Crosshair className="w-4 h-4 text-blue-400" />
                Detection (Camera Mode)
              </CardTitle>
            </CardHeader>
            <CardContent className="px-3 pb-3 space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-zinc-400">Motion Sensitivity</span>
                  <span className="text-zinc-300">{detectionSensitivity}%</span>
                </div>
                <Slider
                  value={[detectionSensitivity]}
                  onValueChange={([value]) => setDetectionSensitivity(value)}
                  max={100}
                  step={5}
                  className="w-full"
                />
                <p className="text-[10px] text-zinc-500 mt-1">
                  For camera detection (click mode is default)
                </p>
              </div>
            </CardContent>
          </Card>
          
          {/* Game Controls */}
          <Card className="bg-zinc-800/50 border-zinc-700">
            <CardContent className="p-3">
              <div className="grid grid-cols-2 gap-2">
                {status === 'idle' && (
                  <Button
                    className="col-span-2 bg-green-600 hover:bg-green-700 h-10"
                    onClick={startGame}
                    disabled={!currentLevel}
                  >
                    <Play className="w-4 h-4 mr-2" />
                    Start Game
                  </Button>
                )}
                
                {status === 'playing' && (
                  <>
                    <Button variant="secondary" onClick={pauseGame} className="h-10">
                      <Pause className="w-4 h-4 mr-2" />
                      Pause
                    </Button>
                    <Button variant="destructive" onClick={endGame} className="h-10">
                      <StopCircle className="w-4 h-4 mr-2" />
                      End
                    </Button>
                  </>
                )}
                
                {status === 'paused' && (
                  <>
                    <Button className="bg-green-600 hover:bg-green-700 h-10" onClick={resumeGame}>
                      <Play className="w-4 h-4 mr-2" />
                      Resume
                    </Button>
                    <Button variant="destructive" onClick={endGame} className="h-10">
                      <StopCircle className="w-4 h-4 mr-2" />
                      End
                    </Button>
                  </>
                )}
                
                {status === 'ended' && (
                  <Button
                    className="col-span-2 h-10"
                    variant="outline"
                    onClick={resetGame}
                  >
                    <RotateCcw className="w-4 h-4 mr-2" />
                    New Game
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
          
          {/* Timer */}
          {currentLevel?.timeLimit && (
            <Card className="bg-zinc-800/50 border-zinc-700">
              <CardContent className="pt-3 pb-3 px-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-blue-400" />
                    <span className="text-sm font-medium">Time</span>
                  </div>
                  <span className={`text-xl font-mono font-bold ${
                    (timeRemaining || 0) <= 10 ? 'text-red-400 animate-pulse' : 'text-white'
                  }`}>
                    {formatTime(timeRemaining)}
                  </span>
                </div>
                <Progress 
                  value={((currentLevel.timeLimit - (timeRemaining || 0)) / currentLevel.timeLimit) * 100}
                  className="h-2"
                />
              </CardContent>
            </Card>
          )}
          
          {/* Score Display */}
          <Card className="bg-gradient-to-br from-zinc-800 to-zinc-800/50 border-zinc-700">
            <CardHeader className="pb-2 pt-3 px-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Trophy className="w-4 h-4 text-yellow-500" />
                Score
              </CardTitle>
            </CardHeader>
            <CardContent className="px-3 pb-3">
              <div className="text-center mb-3">
                <div className="text-5xl font-bold text-primary">{totalScore}</div>
                <div className="text-zinc-500 text-xs">Total Points</div>
              </div>
              
              <Separator className="my-3 bg-zinc-700" />
              
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-xl font-bold">{shots.length}</div>
                  <div className="text-[10px] text-zinc-500">Shots</div>
                </div>
                <div>
                  <div className="text-xl font-bold text-green-400">{hits}</div>
                  <div className="text-[10px] text-zinc-500">Hits</div>
                </div>
                <div>
                  <div className="text-xl font-bold text-blue-400">{accuracy.toFixed(0)}%</div>
                  <div className="text-[10px] text-zinc-500">Accuracy</div>
                </div>
              </div>
            </CardContent>
          </Card>
          
          {/* Statistics */}
          <Card className="bg-zinc-800/50 border-zinc-700">
            <CardHeader className="pb-2 pt-3 px-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-green-400" />
                Statistics
              </CardTitle>
            </CardHeader>
            <CardContent className="px-3 pb-3">
              <div className="space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-zinc-400">Avg Score</span>
                  <span className="font-medium">{averageScore.toFixed(1)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-zinc-400 flex items-center gap-1">
                    <Circle className="w-3 h-3 text-yellow-500" />
                    Bullseyes
                  </span>
                  <span className="font-medium text-yellow-400">{bullseyes}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-zinc-400">Best Shot</span>
                  <span className="font-medium text-green-400">
                    {shots.length > 0 ? Math.max(...shots.map(s => s.score)) : 0}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
          
          {/* Recent Shots */}
          {shots.length > 0 && (
            <Card className="bg-zinc-800/50 border-zinc-700">
              <CardHeader className="pb-2 pt-3 px-3">
                <CardTitle className="text-sm">Recent Shots</CardTitle>
              </CardHeader>
              <CardContent className="px-3 pb-3">
                <ScrollArea className="h-28">
                  <div className="space-y-1">
                    {[...shots].reverse().slice(0, 10).map((shot, index) => (
                      <div 
                        key={shot.id}
                        className="flex justify-between items-center p-1.5 rounded bg-zinc-700/30"
                      >
                        <span className="text-xs text-zinc-400">
                          #{shots.length - index}
                        </span>
                        <Badge 
                          variant={shot.score === 100 ? 'default' : shot.score > 0 ? 'secondary' : 'destructive'}
                          className={`text-xs ${shot.score === 100 ? 'bg-yellow-500 text-black' : ''}`}
                        >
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
      </ScrollArea>
      
      {/* Status Footer */}
      <div className="p-3 border-t border-zinc-800 bg-zinc-900/80">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${
              status === 'playing' ? 'bg-green-500 animate-pulse' :
              status === 'paused' ? 'bg-yellow-500' :
              status === 'ended' ? 'bg-red-500' :
              'bg-zinc-500'
            }`} />
            <span className="text-xs text-zinc-400 capitalize">{status}</span>
          </div>
          {currentLevel && (
            <Badge variant="outline" className="border-zinc-600 text-xs">
              {currentLevel.name}
            </Badge>
          )}
        </div>
      </div>
    </div>
  );
}
