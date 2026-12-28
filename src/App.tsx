import { useCallback, useEffect, useRef, useState } from 'react';
import { BriefingModal } from './components/BriefingModal';
import { GameHud } from './components/GameHud';
import { LevelSelectModal } from './components/LevelSelectModal';
import { LoginScreen } from './components/LoginScreen';
import { ResultModal } from './components/ResultModal';
import { SoundEngine } from './game/audio';
import { FloodCityEngine } from './game/FloodCityEngine';
import { LEVELS, TOOLS } from './game/levels';
import {
  getLastPlayerName,
  getLeaderboard,
  getRememberPlayer,
  getSavedProfiles,
  loadOrCreateProfile,
  removeSavedProfile,
  saveLevelResult,
} from './game/storage';
import type {
  ActionFeedback,
  GameScreen,
  HudSnapshot,
  LeaderboardEntry,
  LevelConfig,
  PlayerProfile,
  ScoreBreakdown,
  ToolId,
} from './game/types';

function makeInitialHud(level: LevelConfig): HudSnapshot {
  return {
    timeRemaining: level.timeLimit,
    timeLimit: level.timeLimit,
    budget: level.budget,
    maxBudget: level.budget,
    satisfaction: 88,
    avgRoadWater: 45,
    maxRoadWater: 85,
    floodedRoadsCount: level.initialFloods.length,
    totalRoadsCount: 10,
    blockedDrainsRemaining: level.blockedDrains.length,
    rainIntensity: 0.65,
    rainLabel: level.rainPhases[0]?.label ?? 'ฝนตกปานกลาง',
    holdProgress: 0,
    pondsBuilt: 0,
    pumpsBuilt: 0,
    slopesBuilt: 0,
    drainsCleared: 0,
    paused: true,
  };
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FloodCityEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const [screen, setScreen] = useState<GameScreen>('login');
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [rememberPlayer, setRememberPlayerState] = useState<boolean>(() => getRememberPlayer());
  const [savedProfiles, setSavedProfiles] = useState<PlayerProfile[]>(() => getSavedProfiles());
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() => getLeaderboard());
  const [selectedLevel, setSelectedLevel] = useState<LevelConfig>(LEVELS[0]);
  const [hud, setHud] = useState<HudSnapshot>(() => makeInitialHud(LEVELS[0]));
  const [activeTool, setActiveTool] = useState<ToolId>('clear_drain');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [feedback, setFeedback] = useState<ActionFeedback | null>(null);
  const [result, setResult] = useState<ScoreBreakdown | null>(null);

  // Refs synced for stable callbacks inside Three.js engine loop
  const profileRef = useRef<PlayerProfile | null>(null);
  const levelRef = useRef<LevelConfig>(LEVELS[0]);
  profileRef.current = profile;
  levelRef.current = selectedLevel;

  const showFeedback = useCallback((item: ActionFeedback) => {
    setFeedback(item);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback(null);
      feedbackTimerRef.current = null;
    }, 2600);
  }, []);

  // Initialize Three.js WebGL Engine once in dedicated isolated ref container
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const sound = new SoundEngine();
    soundRef.current = sound;

    const engine = new FloodCityEngine(
      el,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onFeedback: (fb) => showFeedback(fb),
        onLevelEnd: (res) => {
          setResult(res);
          setScreen('result');
          engine.setInteractiveMode(false, false);
          if (profileRef.current) {
            const updated = saveLevelResult(profileRef.current, levelRef.current.id, res);
            setProfile(updated);
            setLeaderboard(getLeaderboard());
          }
        },
      },
      sound
    );
    engineRef.current = engine;

    // Showcase the lovely Level 2 town rotating gently behind the Login screen
    engine.loadLevel(LEVELS[1], false);

    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      engine.dispose();
      sound.dispose();
      engineRef.current = null;
      soundRef.current = null;
    };
  }, [showFeedback]);

  // Keyboard shortcuts during gameplay
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen !== 'playing') return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      const key = e.key.toLowerCase();
      const matchedTool = TOOLS.find((t) => t.hotkey === key);
      if (matchedTool) {
        setActiveTool(matchedTool.id);
        engineRef.current?.setActiveTool(matchedTool.id);
        return;
      }

      if (key === 'h') {
        setDockCollapsed((prev) => !prev);
      } else if (key === 'r') {
        engineRef.current?.resetCamera();
      } else if (e.code === 'Space') {
        e.preventDefault();
        setHud((prev) => {
          const nextPaused = !prev.paused;
          engineRef.current?.setPaused(nextPaused);
          return { ...prev, paused: nextPaused };
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen]);

  const handleLogin = (playerName: string, remember: boolean) => {
    soundRef.current?.unlock();
    const p = loadOrCreateProfile(playerName, remember);
    setRememberPlayerState(remember);
    setProfile(p);
    setSavedProfiles(getSavedProfiles());
    setLeaderboard(getLeaderboard());
    setScreen('levels');
  };

  const handleRemoveProfile = (playerName: string) => {
    removeSavedProfile(playerName);
    setSavedProfiles(getSavedProfiles());
    setLeaderboard(getLeaderboard());
    if (profile?.name.trim().toLowerCase() === playerName.trim().toLowerCase()) {
      setProfile(null);
    }
  };

  const handleSelectLevel = (level: LevelConfig) => {
    soundRef.current?.unlock();
    setSelectedLevel(level);
    setResult(null);
    setFeedback(null);
    setHud(makeInitialHud(level));
    setActiveTool('clear_drain');
    engineRef.current?.setActiveTool('clear_drain');
    engineRef.current?.loadLevel(level, false);
    setScreen('briefing');
  };

  const handleStartBriefedLevel = () => {
    soundRef.current?.unlock();
    setDockCollapsed(false);
    engineRef.current?.setInteractiveMode(true, false);
    setScreen('playing');
  };

  const handleReopenBriefing = () => {
    engineRef.current?.setPaused(true);
    setScreen('briefing');
  };

  const handleSelectTool = (tool: ToolId) => {
    setActiveTool(tool);
    engineRef.current?.setActiveTool(tool);
  };

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundRef.current?.unlock();
      soundRef.current?.setEnabled(next);
      return next;
    });
  };

  const handleTogglePause = () => {
    const nextPaused = !hud.paused;
    engineRef.current?.setPaused(nextPaused);
  };

  const handleRetryLevel = () => {
    setResult(null);
    setFeedback(null);
    setActiveTool('clear_drain');
    engineRef.current?.setActiveTool('clear_drain');
    engineRef.current?.loadLevel(selectedLevel, true);
    setScreen('playing');
  };

  const handleNextLevel = () => {
    const idx = LEVELS.findIndex((l) => l.id === selectedLevel.id);
    if (idx >= 0 && idx < LEVELS.length - 1) {
      handleSelectLevel(LEVELS[idx + 1]);
    } else {
      setScreen('levels');
      engineRef.current?.setInteractiveMode(false, true);
    }
  };

  const handleBackToLevels = () => {
    setFeedback(null);
    setResult(null);
    engineRef.current?.setInteractiveMode(false, true);
    setScreen('levels');
  };

  const handleSwitchUser = () => {
    setSavedProfiles(getSavedProfiles());
    setLeaderboard(getLeaderboard());
    setRememberPlayerState(getRememberPlayer());
    engineRef.current?.setInteractiveMode(false, true);
    setScreen('login');
  };

  const hasNextLevel = LEVELS.findIndex((l) => l.id === selectedLevel.id) < LEVELS.length - 1;

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-sky-200">
      {/* Dedicated Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {screen === 'login' && (
        <LoginScreen
          defaultName={rememberPlayer ? (profile?.name ?? getLastPlayerName()) : ''}
          initialRemember={rememberPlayer}
          savedProfiles={savedProfiles}
          leaderboard={leaderboard}
          onSubmitName={handleLogin}
          onRemoveProfile={handleRemoveProfile}
        />
      )}

      {screen === 'levels' && profile && (
        <LevelSelectModal
          profile={profile}
          onSelectLevel={handleSelectLevel}
          onSwitchUser={handleSwitchUser}
        />
      )}

      {screen === 'briefing' && (
        <BriefingModal
          level={selectedLevel}
          onStart={
            result === null && hud.timeRemaining < selectedLevel.timeLimit
              ? () => {
                  engineRef.current?.setPaused(false);
                  setScreen('playing');
                }
              : handleStartBriefedLevel
          }
          onBack={handleBackToLevels}
        />
      )}

      {screen === 'playing' && (
        <GameHud
          level={selectedLevel}
          hud={hud}
          activeTool={activeTool}
          dockCollapsed={dockCollapsed}
          soundEnabled={soundEnabled}
          feedback={feedback}
          onSelectTool={handleSelectTool}
          onToggleDock={() => setDockCollapsed((p) => !p)}
          onToggleSound={handleToggleSound}
          onTogglePause={handleTogglePause}
          onResetCamera={() => engineRef.current?.resetCamera()}
          onOpenBriefing={handleReopenBriefing}
          onBackToLevels={handleBackToLevels}
        />
      )}

      {screen === 'result' && result && (
        <ResultModal
          level={selectedLevel}
          result={result}
          hasNextLevel={hasNextLevel}
          onRetry={handleRetryLevel}
          onNextLevel={handleNextLevel}
          onBackToLevels={handleBackToLevels}
        />
      )}
    </main>
  );
}
