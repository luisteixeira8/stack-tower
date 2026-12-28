import { useEffect, useRef, useState } from 'react';
import { Button } from './components/Button/Button';
import { ChallengeList } from './components/ChallengeList/ChallengeList';
import { HowToPlay } from './components/HowToPlay/HowToPlay';
import { PowerUpBar, PowerUpIcon } from './components/PowerUpBar/PowerUpBar';
import { ScoreDisplay } from './components/ScoreDisplay/ScoreDisplay';
import { SoundToggle } from './components/SoundToggle/SoundToggle';
import { ThemeToggle } from './components/ThemeToggle/ThemeToggle';
import { difficultyProgress } from './game/difficulty';
import { POWER_UPS } from './game/powerUps';
import { zoneIndexForHeight } from './game/zones';
import { useGame } from './hooks/useGame';
import { audioService } from './services/audioService';
import { shareScore } from './services/shareService';
import { loadStats, saveStats } from './services/storageService';
import type { PersistedStats, SoundPreferences } from './types/game';

export function App() {
  const [stats, setStats] = useState<PersistedStats>(() => loadStats());
  const [shareMessage, setShareMessage] = useState('');
  const soundPreferences: SoundPreferences = {
    musicEnabled: stats.musicEnabled,
    ambientEnabled: stats.ambientEnabled,
    effectsEnabled: stats.effectsEnabled,
    hapticsEnabled: stats.hapticsEnabled
  };
  const { canvasRef, stageRef, snapshot, perfectVisible, toasts, start, place, activatePowerUp, togglePause, showMenu } = useGame(soundPreferences, stats.theme);
  const previousPhase = useRef(snapshot.phase);
  const [helpOpen, setHelpOpen] = useState(false);
  const [isNewRecord, setIsNewRecord] = useState(false);

  useEffect(() => {
    if (snapshot.phase === 'gameover' && previousPhase.current !== 'gameover') {
      const newRecord = snapshot.score > stats.bestScore;
      const next = {
        ...stats,
        bestScore: Math.max(stats.bestScore, snapshot.score),
        bestHeight: Math.max(stats.bestHeight, snapshot.height),
        challengesCompleted: stats.challengesCompleted + snapshot.challenges.filter(({ done }) => done).length,
        bestStreak: Math.max(stats.bestStreak, snapshot.bestStreak),
        totalGames: stats.totalGames + 1,
        lastPlayedAt: Date.now()
      };
      setIsNewRecord(newRecord);
      setStats(next);
      saveStats(next);
      if (newRecord) audioService.play('record', stats.effectsEnabled);
    }
    previousPhase.current = snapshot.phase;
  }, [snapshot.phase, snapshot.score, snapshot.bestStreak, snapshot.height, snapshot.challenges, stats]);

  const changeSound = async (channel: keyof SoundPreferences, enabled: boolean) => {
    const next = { ...stats, [channel]: enabled };
    setStats(next);
    saveStats(next);
    if (channel === 'hapticsEnabled') return;
    if (enabled) await audioService.unlock().catch(() => undefined);
    if (channel === 'musicEnabled') audioService.setMusicEnabled(enabled);
    if (channel === 'ambientEnabled') audioService.setAmbientEnabled(enabled);
  };

  const toggleTheme = () => {
    const next = { ...stats, theme: stats.theme === 'night' ? 'day' as const : 'night' as const };
    setStats(next);
    saveStats(next);
  };

  const handleStart = () => {
    setIsNewRecord(false);
    setShareMessage('');
    void start({ recordHeight: stats.bestHeight, challengesCompleted: stats.challengesCompleted });
  };

  const handleShare = async () => {
    try {
      const result = await shareScore(snapshot.score);
      setShareMessage(result === 'copied' ? 'Message copied!' : 'Score shared!');
    } catch {
      setShareMessage('Unable to share your score.');
    }
  };

  const bestScore = Math.max(stats.bestScore, snapshot.score);
  const progress = difficultyProgress(snapshot.speed);
  const highSky = zoneIndexForHeight(snapshot.height) >= 2;

  return (
    <main className={`app app--${snapshot.phase} app--${stats.theme} ${highSky ? 'app--high' : ''}`}>
      <canvas
        ref={canvasRef}
        className="game-canvas"
        aria-label="Stack Tower game area"
        onPointerDown={(event) => {
          if (event.target === event.currentTarget) {
            event.preventDefault();
            place();
          }
        }}
      />

      {snapshot.phase === 'menu' && (
        <section className="screen screen--menu" aria-labelledby="game-title">
          <div className="menu-topbar">
            <div className="menu-toggles">
              <ThemeToggle theme={stats.theme} onToggle={toggleTheme} />
              <SoundToggle preferences={soundPreferences} onChange={(channel, enabled) => void changeSound(channel, enabled)} />
            </div>
          </div>
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <i /><i /><i />
            </div>
            <h1 id="game-title">Stack<br /><span>Tower</span></h1>
            <p>Find the rhythm. Line up every block. Reach new heights.</p>
            {stats.bestHeight > 0 && (
              <p className="menu-stats">
                Tallest tower <b>{stats.bestHeight}</b> · Challenges done <b>{stats.challengesCompleted}</b>
              </p>
            )}
          </div>
          <div className="demo-stage" ref={stageRef} aria-hidden="true" />
          <div className="menu-actions glass-panel">
            {stats.bestScore > 0 && (
              <div className="best-card">
                <span>High score</span>
                <strong>{stats.bestScore}</strong>
              </div>
            )}
            <Button onClick={handleStart}>Play <span aria-hidden="true">→</span></Button>
            <p className="control-hint">
              <span className="for-touch">Tap to drop each block</span>
              <span className="for-keys">Click, or press <kbd>Space</kbd> or <kbd>Enter</kbd>, to drop each block</span>
            </p>
            <div className="menu-powers">
              <p>Land 3 perfects in a row to earn a power-up</p>
              <ul>
                {POWER_UPS.map(({ type, name, detail }) => (
                  <li key={type} className={`menu-power power-button--${type}`} title={detail}>
                    <PowerUpIcon type={type} />{name}
                  </li>
                ))}
              </ul>
            </div>
            <button className="help-link" type="button" onClick={() => setHelpOpen(true)}>How to play</button>
          </div>
          <p className="credit">Made by <a href="https://luisteixeira8.dev" target="_blank" rel="noopener">Luís Teixeira</a></p>
        </section>
      )}

      {snapshot.phase !== 'menu' && (
        <header className="hud">
          <ScoreDisplay label="Score" value={snapshot.score} emphasis />
          <ScoreDisplay label="Floors" value={snapshot.height} />
          <div className="hud-actions">
            <ThemeToggle theme={stats.theme} onToggle={toggleTheme} />
            <SoundToggle preferences={soundPreferences} onChange={(channel, enabled) => void changeSound(channel, enabled)} />
            {(snapshot.phase === 'playing' || snapshot.phase === 'paused') && (
              <button className="icon-button" type="button" aria-label={snapshot.phase === 'paused' ? 'Resume' : 'Pause'} onClick={togglePause}>
                {snapshot.phase === 'paused' ? '▶' : 'Ⅱ'}
              </button>
            )}
          </div>
          <div className="difficulty" aria-label={`Difficulty ${Math.round(progress * 100)} percent`}>
            <span style={{ transform: `scaleX(${Math.max(0.04, progress)})` }} />
          </div>
        </header>
      )}

      <div className="status-announcer" aria-live="polite">
        {toasts.length > 0 ? toasts[toasts.length - 1].text : perfectVisible ? 'Perfect placement!' : ''}
      </div>
      {snapshot.phase === 'playing' && (
        <div className="feed">
          {snapshot.height < 3 && (
            <section className="challenge-card glass-panel">
              <span className="eyebrow">Challenges</span>
              <ChallengeList challenges={snapshot.challenges} />
            </section>
          )}
          {toasts.map((toast) => (
            <div key={toast.id} className={`toast toast--${toast.tone}`} aria-hidden="true">{toast.text}</div>
          ))}
        </div>
      )}

      {(snapshot.phase === 'playing' || snapshot.phase === 'paused') && (
        <PowerUpBar
          powerUps={snapshot.powerUps}
          active={{ slow: snapshot.slowRemaining > 0, widen: false, shield: snapshot.shieldActive }}
          streak={snapshot.streak}
          disabled={snapshot.phase !== 'playing'}
          onUse={activatePowerUp}
        />
      )}

      {perfectVisible && <div key={snapshot.height} className="perfect-message" aria-hidden="true">PERFECT <small>×{snapshot.streak}</small></div>}

      {snapshot.phase === 'paused' && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="pause-title">
          <section className="modal glass-panel">
            <span className="eyebrow">Game on hold</span>
            <h2 id="pause-title">Paused</h2>
            <p>Your tower will be right here.</p>
            <ChallengeList challenges={snapshot.challenges} />
            <Button onClick={togglePause}>Resume</Button>
            <Button variant="secondary" onClick={handleStart}>Restart</Button>
            <div className="split-actions">
              <Button variant="ghost" onClick={() => setHelpOpen(true)}>How to play</Button>
              <Button variant="ghost" onClick={showMenu}>Back to menu</Button>
            </div>
          </section>
        </div>
      )}

      {snapshot.phase === 'gameover' && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="gameover-title">
          <section className="modal glass-panel gameover-card">
            <span className="eyebrow">{isNewRecord ? 'New record!' : 'The climb is over'}</span>
            <h2 id="gameover-title">{isNewRecord ? 'Unstoppable.' : 'Almost there.'}</h2>
            <div className="final-score">
              <span>Score</span>
              <strong>{snapshot.score}</strong>
            </div>
            <div className="result-row">
              <span>Best <b>{bestScore}</b></span>
              <span>Floors <b>{snapshot.height}</b></span>
              <span>Streak <b>×{snapshot.bestStreak}</b></span>
            </div>
            <ChallengeList challenges={snapshot.challenges} />
            <p className="result-copy">{snapshot.score < 10 ? 'A solid start. Your next tower could be the one.' : 'Great precision. Now keep that perfect streak going.'}</p>
            <Button onClick={handleStart}>Play again</Button>
            <div className="split-actions">
              <Button variant="secondary" onClick={showMenu}>Menu</Button>
              <Button variant="secondary" onClick={() => void handleShare()}>Share</Button>
            </div>
            {shareMessage && <p className="share-message" aria-live="polite">{shareMessage}</p>}
          </section>
        </div>
      )}

      {helpOpen && <HowToPlay onClose={() => setHelpOpen(false)} />}
    </main>
  );
}
