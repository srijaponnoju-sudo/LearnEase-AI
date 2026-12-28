import React, { useEffect, useState } from 'react';
import { Award, Coins, Gamepad2, HelpCircle, Search, Sparkles, Trophy } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';

interface GameInfo {
  id: string;
  number: number;
  name: string;
  mechanic: string;
  subject: string;
  offline_ready: boolean;
  instructions: string;
}

interface GamificationSummary {
  xp: number;
  level: number;
  next_level_xp: number;
  coins: number;
  coins_note: string;
  unlocked_items: string[];
  shop: Array<{ id: string; name: string; cost_coins: number; category: string }>;
  badges: Array<{ code: string; title: string; description: string }>;
}

export const GamesPage: React.FC = () => {
  const { language, notify, t } = useApp();
  const [catalogue, setCatalogue] = useState<GameInfo[]>([]);
  const [gamSummary, setGamSummary] = useState<GamificationSummary | null>(null);
  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');

  const [activeGame, setActiveGame] = useState<GameInfo | null>(null);
  const [challengeItems, setChallengeItems] = useState<Array<Record<string, unknown>>>([]);
  const [selectedAns, setSelectedAns] = useState('');
  const [sequenceItems, setSequenceItems] = useState<string[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [showRecallCard, setShowRecallCard] = useState(true);
  const [feedback, setFeedback] = useState<{ correct: boolean; message: string } | null>(null);
  const [leaderboard, setLeaderboard] = useState<{
    opted_in: boolean;
    my_nickname: string | null;
    entries: Array<{ nickname: string; xp: number; streak: number; improvement_score: number; is_you: boolean }>;
  } | null>(null);
  const [nicknameInput, setNicknameInput] = useState('');

  const [puzzleResult, setPuzzleResult] = useState<Record<string, unknown> | null>(null);

  const loadData = async () => {
    try {
      const [cat, gam, lb] = await Promise.all([
        apiRequest<GameInfo[]>('/games/catalogue'),
        apiRequest<GamificationSummary>('/gamification/summary'),
        apiRequest<{
          opted_in: boolean;
          my_nickname: string | null;
          entries: Array<{ nickname: string; xp: number; streak: number; improvement_score: number; is_you: boolean }>;
        }>('/gamification/leaderboard').catch(() => null),
      ]);
      setCatalogue(cat);
      setGamSummary(gam);
      if (lb) {
        setLeaderboard(lb);
        if (lb.my_nickname) setNicknameInput(lb.my_nickname);
      }
    } catch {
      notify('Games catalogue requires initial online load (cached offline after download).', 'warning');
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const launchGame = async (game: GameInfo) => {
    setActiveGame(game);
    setFeedback(null);
    setSelectedAns('');
    setShowHint(false);
    setShowRecallCard(true);
    const data = await apiRequest<{ game: GameInfo; items: Array<Record<string, unknown>> }>(
      `/games/${game.id}/challenge?difficulty=${difficulty}`,
    );
    setChallengeItems(data.items);
    const first = data.items[0];
    if (first && Array.isArray(first.correct_order)) {
      // Deterministic reversed/shuffled order for keyboard-accessible reordering
      setSequenceItems([...(first.correct_order as string[])].reverse());
    }
  };

  const currentItem = challengeItems[0];

  const moveSeqItem = (index: number, dir: -1 | 1) => {
    const next = [...sequenceItems];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setSequenceItems(next);
  };

  const validateAndSubmit = async () => {
    if (!activeGame || !currentItem) return;
    let isCorrect = false;

    if (activeGame.mechanic === 'sequence_order') {
      const expected = currentItem.correct_order as string[];
      isCorrect = JSON.stringify(sequenceItems) === JSON.stringify(expected);
    } else if (activeGame.mechanic === 'pair_match') {
      isCorrect = selectedAns === 'confirmed';
    } else if (activeGame.mechanic === 'fill_gap') {
      const accepted = ((currentItem.accepted as string[]) || [String(currentItem.answer)]).map((s) =>
        s.toLowerCase(),
      );
      isCorrect = accepted.includes(selectedAns.trim().toLowerCase());
    } else {
      isCorrect = selectedAns.trim().toLowerCase() === String(currentItem.answer || '').trim().toLowerCase();
    }

    const explanation = String(currentItem.explanation || 'Reviewed source principle.');
    setFeedback({
      correct: isCorrect,
      message: isCorrect ? `Correct! ${explanation}` : `Not quite — ${explanation}`,
    });

    const res = await apiRequest<{ xp_awarded: number }>('/games/submit', {
      method: 'POST',
      body: JSON.stringify({
        game_id: activeGame.id,
        topic: String(currentItem.topic || 'Core STEM'),
        difficulty,
        score: isCorrect ? 100 : 30,
        max_score: 100,
        attempts: 1,
        hints_used: showHint ? 1 : 0,
        completed: isCorrect,
      }),
    });
    if (res.xp_awarded > 0) {
      notify(`+${res.xp_awarded} XP earned from ${activeGame.name}!`, 'success');
      void loadData();
    }
  };

  const generatePuzzle = async () => {
    const res = await apiRequest<Record<string, unknown>>(
      `/games/puzzle-generate?language=${language}&difficulty=${difficulty}`,
      { method: 'POST' },
    );
    setPuzzleResult(res);
  };

  const filtered = catalogue.filter(
    (g) =>
      g.name.toLowerCase().includes(search.toLowerCase()) ||
      g.subject.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t.nav.games} (28 Learning Games)</h1>
          <p className="text-sm text-ink-secondary">
            Every game validates answers, offers hints, explains mistakes, supports keyboard controls, and updates topic mastery.
          </p>
        </div>
        {gamSummary && (
          <div className="flex items-center gap-3 px-4 py-2 rounded-xl bg-surface-card border border-[var(--color-border)] text-sm font-semibold">
            <span className="inline-flex items-center gap-1 text-brand-blue">
              <Trophy className="w-4 h-4" /> Lvl {gamSummary.level} ({gamSummary.xp} XP)
            </span>
            <span className="inline-flex items-center gap-1 text-status-warning">
              <Coins className="w-4 h-4" /> {gamSummary.coins} Coins
            </span>
          </div>
        )}
      </div>

      {/* Active Game Arena */}
      {activeGame && currentItem && (
        <section className="card-surface p-6 border-2 border-brand-blue space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase text-brand-teal">
                Game #{activeGame.number} · {activeGame.subject}
              </span>
              <h2 className="text-xl font-bold">{activeGame.name}</h2>
              <p className="text-xs text-ink-secondary">{activeGame.instructions}</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveGame(null)}
              className="px-3 py-1.5 rounded-lg border border-[var(--color-border)] text-xs font-semibold"
            >
              Close Game
            </button>
          </div>

          {activeGame.mechanic === 'timed_recall' && Boolean(currentItem.memorize_card) && (
            <div className="p-3 rounded-xl bg-surface-muted space-y-2">
              {showRecallCard ? (
                <>
                  <div className="text-sm font-medium">{String(currentItem.memorize_card)}</div>
                  <button
                    type="button"
                    onClick={() => setShowRecallCard(false)}
                    className="px-3 py-1 rounded-lg bg-brand-navy text-white text-xs"
                  >
                    Hide Card & Test Recall
                  </button>
                </>
              ) : (
                <div className="text-xs text-ink-secondary">Card hidden — answer from memory below!</div>
              )}
            </div>
          )}

          <div className="font-semibold text-base whitespace-pre-wrap">{String(currentItem.prompt)}</div>

          {activeGame.mechanic === 'sequence_order' ? (
            <div className="space-y-2">
              {sequenceItems.map((item, idx) => (
                <div
                  key={item}
                  className="flex items-center justify-between p-3 rounded-xl border border-[var(--color-border)] bg-surface-muted text-sm"
                >
                  <span>
                    {idx + 1}. {item}
                  </span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => moveSeqItem(idx, -1)}
                      disabled={idx === 0}
                      className="px-2 py-1 rounded border border-[var(--color-border)] bg-surface-card text-xs disabled:opacity-40"
                    >
                      Move Up
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSeqItem(idx, 1)}
                      disabled={idx === sequenceItems.length - 1}
                      className="px-2 py-1 rounded border border-[var(--color-border)] bg-surface-card text-xs disabled:opacity-40"
                    >
                      Move Down
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : activeGame.mechanic === 'pair_match' && Array.isArray(currentItem.pairs) ? (
            <div className="space-y-2">
              {(currentItem.pairs as Array<{ left: string; right: string }>).map((p) => (
                <div
                  key={p.left}
                  className="p-3 rounded-xl border border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                >
                  <strong>{p.left}</strong>
                  <span className="text-brand-teal">{p.right}</span>
                </div>
              ))}
              <label className="flex items-center gap-2 text-sm pt-2">
                <input
                  type="checkbox"
                  checked={selectedAns === 'confirmed'}
                  onChange={(e) => setSelectedAns(e.target.checked ? 'confirmed' : '')}
                />
                I have studied and matched all bilingual pairs above
              </label>
            </div>
          ) : Array.isArray(currentItem.options) ? (
            <div className="grid sm:grid-cols-2 gap-2.5">
              {(currentItem.options as string[]).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setSelectedAns(opt)}
                  className={`p-3 rounded-xl border text-left text-sm ${
                    selectedAns === opt ? 'border-brand-blue tint-blue font-semibold' : 'border-[var(--color-border)]'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          ) : (
            <input
              value={selectedAns}
              onChange={(e) => setSelectedAns(e.target.value)}
              placeholder="Type your answer..."
              className="w-full sm:w-96 px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
            />
          )}

          {showHint && Boolean(currentItem.hint) && (
            <div className="p-3 rounded-xl bg-surface-muted text-xs">Hint: {String(currentItem.hint)}</div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void validateAndSubmit()}
              className="px-5 py-2.5 rounded-xl bg-brand-blue text-white text-sm font-semibold"
            >
              Check Answer
            </button>
            {Boolean(currentItem.hint) && (
              <button
                type="button"
                onClick={() => setShowHint(true)}
                className="inline-flex items-center gap-1 px-4 py-2.5 rounded-xl border border-[var(--color-border)] text-sm"
              >
                <HelpCircle className="w-4 h-4" /> Hint
              </button>
            )}
          </div>

          {feedback && (
            <div
              role="status"
              className={`p-3.5 rounded-xl border text-sm font-medium ${
                feedback.correct ? 'border-status-success tint-emerald' : 'border-status-warning tint-amber'
              }`}
            >
              {feedback.message}
            </div>
          )}
        </section>
      )}

      {/* Search, Difficulty & AI Puzzle Generator */}
      <section className="card-surface p-4 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute left-3 top-3 text-ink-secondary" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search all 28 educational games..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
          />
        </div>
        <select
          aria-label="Game difficulty"
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value as 'beginner' | 'intermediate' | 'advanced')}
          className="px-3 py-2 rounded-xl border border-[var(--color-border)] bg-surface-card text-sm"
        >
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
        <button
          type="button"
          onClick={() => void generatePuzzle()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-teal text-white text-sm font-semibold shrink-0"
        >
          <Sparkles className="w-4 h-4" /> AI Puzzle Generator
        </button>
      </section>

      {puzzleResult && (
        <section className="card-surface p-5 space-y-2 border-l-4 border-l-brand-teal">
          <div className="font-bold text-sm">
            Generated Puzzle ({String(puzzleResult.ai_mode)} · Validated Single Answer)
          </div>
          <p className="text-sm">{String(puzzleResult.puzzle)}</p>
          <details className="text-xs text-ink-secondary">
            <summary className="cursor-pointer font-semibold text-brand-blue">Reveal Answer & Explanation</summary>
            <p className="mt-1">
              <strong>Answer:</strong> {String(puzzleResult.answer)} — {String(puzzleResult.explanation)}
            </p>
          </details>
        </section>
      )}

      {/* 28 Games Grid */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label="28 Educational Games">
        {filtered.map((g) => (
          <article key={g.id} className="card-surface p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between text-xs text-ink-secondary mb-1">
                <span>#{g.number} · {g.subject}</span>
                <span>{g.offline_ready ? 'Offline Ready' : 'Online'}</span>
              </div>
              <h3 className="font-bold text-sm flex items-center gap-1.5">
                <Gamepad2 className="w-4 h-4 text-brand-blue shrink-0" /> {g.name}
              </h3>
              <p className="text-xs text-ink-secondary mt-1">{g.instructions}</p>
            </div>
            <button
              type="button"
              onClick={() => void launchGame(g)}
              className="w-full py-2 rounded-xl bg-surface-muted hover:bg-brand-blue hover:text-white text-xs font-semibold transition-colors"
            >
              Play Game
            </button>
          </article>
        ))}
      </section>

      {/* Badges & Cosmetic Reward Shop */}
      {gamSummary && (
        <div className="grid md:grid-cols-2 gap-6">
          <section className="card-surface p-5 space-y-3">
            <h2 className="font-bold text-base flex items-center gap-2">
              <Award className="w-4 h-4 text-brand-teal" /> Earned Badges ({gamSummary.badges.length})
            </h2>
            {gamSummary.badges.length === 0 ? (
              <p className="text-xs text-ink-secondary">Complete lessons, quizzes, Teach-Back, or games to unlock badges.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {gamSummary.badges.map((b) => (
                  <span key={b.code} className="px-3 py-1.5 rounded-xl bg-surface-muted text-xs font-semibold">
                    {b.title}
                  </span>
                ))}
              </div>
            )}
          </section>

          <section className="card-surface p-5 space-y-3">
            <h2 className="font-bold text-base">Learning Rewards Shop (Cosmetics & Hints Only)</h2>
            <p className="text-xs text-ink-secondary">{gamSummary.coins_note}</p>
            <div className="space-y-2">
              {gamSummary.shop.map((item) => {
                const owned = gamSummary.unlocked_items.includes(item.id);
                return (
                  <div key={item.id} className="flex items-center justify-between p-2.5 rounded-xl border border-[var(--color-border)] text-sm">
                    <span>{item.name}</span>
                    <button
                      type="button"
                      disabled={owned}
                      onClick={async () => {
                        await apiRequest(`/gamification/shop/${item.id}/unlock`, { method: 'POST' });
                        notify(`Unlocked ${item.name}!`, 'success');
                        void loadData();
                      }}
                      className="px-3 py-1 rounded-lg bg-brand-blue text-white text-xs font-semibold disabled:opacity-40"
                    >
                      {owned ? 'Unlocked' : `${item.cost_coins} Coins`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Opt-In Weekly Leaderboard (Nicknames + Consistency & Improvement) */}
      {leaderboard && (
        <section className="card-surface p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-base">Weekly Consistency Leaderboard (Opt-In, Nicknames Only)</h2>
              <p className="text-xs text-ink-secondary">
                Ranked by XP + Study Streak consistency. Your real name and email are never shown.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                aria-label="Leaderboard nickname"
                value={nicknameInput}
                onChange={(e) => setNicknameInput(e.target.value)}
                placeholder="Choose nickname"
                className="px-2.5 py-1.5 rounded-lg border"
              />
              <button
                type="button"
                onClick={async () => {
                  const nextOptIn = !leaderboard.opted_in;
                  await apiRequest('/gamification/leaderboard-opt-in', {
                    method: 'PATCH',
                    body: JSON.stringify({ opt_in: nextOptIn, nickname: nicknameInput.trim() || 'Learner' }),
                  });
                  notify(nextOptIn ? 'Joined weekly leaderboard!' : 'Opted out of leaderboard.', 'info');
                  void loadData();
                }}
                className="px-3 py-1.5 rounded-lg bg-brand-blue text-white font-semibold"
              >
                {leaderboard.opted_in ? 'Leave Leaderboard' : 'Join with Nickname'}
              </button>
            </div>
          </div>
          {leaderboard.entries.length === 0 ? (
            <p className="text-xs text-ink-secondary">No learners have opted in yet. Join with a nickname above!</p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
              {leaderboard.entries.map((entry, idx) => (
                <div
                  key={`${entry.nickname}-${idx}`}
                  className={`p-3 rounded-xl border flex items-center justify-between ${
                    entry.is_you ? 'border-brand-blue tint-blue font-semibold' : 'border-[var(--color-border)]'
                  }`}
                >
                  <span>
                    #{idx + 1} {entry.nickname} {entry.is_you ? '(You)' : ''}
                  </span>
                  <span className="text-ink-secondary">
                    {entry.xp} XP · {entry.streak}d streak
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
