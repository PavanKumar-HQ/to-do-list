import React, { useState } from 'react';
import { Sparkles, Search, ShieldCheck, Check, Cpu, ArrowRight, RefreshCw } from 'lucide-react';
import {
  LocalAIService,
  getLocalAIConfig,
  saveLocalAIConfig,
  type RecallAnswer,
  type ProposedAction
} from '../../services/localAIService';
import { formatDisplayDate } from '../../utils/dates';
import { useToast } from '../common/ToastContext';

interface AssistantViewProps {
  onNavigateTo?: (screen: string) => void;
}

export const AssistantView: React.FC<AssistantViewProps> = ({ onNavigateTo }) => {
  const { showToast } = useToast();
  const [query, setQuery] = useState('');
  const [answer, setAnswer] = useState<RecallAnswer | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const [config, setConfig] = useState(getLocalAIConfig);
  const [runtimeStatus, setRuntimeStatus] = useState<{ checked: boolean; available: boolean; models: string[]; error?: string }>({
    checked: false,
    available: false,
    models: []
  });

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setIsLoading(true);
    try {
      const res = await LocalAIService.ask(query.trim());
      setAnswer(res);
    } finally {
      setIsLoading(false);
    }
  };

  const handleProbeRuntime = async () => {
    const res = await LocalAIService.checkRuntime(config.endpoint);
    setRuntimeStatus({ checked: true, ...res });
    if (res.available && res.models.length > 0 && !config.model) {
      const updated = { ...config, model: res.models[0] };
      setConfig(updated);
      saveLocalAIConfig(updated);
    }
  };

  const handleApproveAction = async (action: ProposedAction) => {
    await LocalAIService.executeApprovedAction(action);
    setAnswer((prev) =>
      prev
        ? {
            ...prev,
            proposedActions: prev.proposedActions.map((a) => (a.id === action.id ? { ...a, approved: true } : a))
          }
        : prev
    );
    showToast('Approved action executed', { type: 'success' });
  };

  const sampleQuestions = [
    'What decisions did I record?',
    'What am I waiting on?',
    'Show high priority tasks',
    'What ideas or memories have I saved?'
  ];

  return (
    <div className="page-wrapper" style={{ maxWidth: '960px', margin: '0 auto', padding: '18px 18px 80px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Sparkles size={20} color="var(--accent)" /> Local Recall & Optional AI
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>
            Source-grounded recall across your local records. Local AI is optional; deterministic retrieval always works offline.
          </p>
        </div>
      </div>

      {/* Query Box */}
      <form onSubmit={handleAsk} className="card" style={{ padding: '14px', marginBottom: '14px', display: 'flex', gap: '8px' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask about your decisions, tasks, memories, open loops, or projects..."
            style={{ paddingLeft: '36px' }}
          />
        </div>
        <button type="submit" disabled={isLoading} className="btn btn-primary">
          {isLoading ? 'Searching...' : 'Recall'}
        </button>
      </form>

      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '16px' }}>
        {sampleQuestions.map((sq) => (
          <button
            key={sq}
            type="button"
            onClick={() => setQuery(sq)}
            className="btn btn-secondary btn-sm"
            style={{ borderRadius: '9999px', fontSize: '12px' }}
          >
            {sq}
          </button>
        ))}
      </div>

      {/* Answer & Citations */}
      {answer && (
        <div className="card" style={{ padding: '16px', marginBottom: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', color: 'var(--text-muted)' }}>
            <span>
              Mode: <strong>{answer.mode === 'local_llm' ? `Local LLM (${answer.modelUsed})` : 'Deterministic Local Retrieval'}</strong>
            </span>
            <span>{answer.citations.length} source{answer.citations.length === 1 ? '' : 's'} cited</span>
          </div>

          <div style={{ whiteSpace: 'pre-wrap', fontSize: '14px', lineHeight: 1.6, color: 'var(--text-primary)' }}>
            {answer.answerText}
          </div>

          {answer.citations.length > 0 && (
            <div style={{ paddingTop: '10px', borderTop: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                Source Citations
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {answer.citations.map((c, idx) => (
                  <div
                    key={`${c.entityType}_${c.entityId}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      background: 'var(--bg-subtle)',
                      fontSize: '12.5px'
                    }}
                  >
                    <div>
                      <strong>[{idx + 1}] {c.title}</strong>{' '}
                      <span style={{ color: 'var(--text-muted)' }}>
                        ({c.entityType.replace('_', ' ')}{c.date ? ` · ${formatDisplayDate(c.date)}` : ''})
                      </span>
                    </div>
                    {onNavigateTo && (
                      <button
                        type="button"
                        onClick={() => {
                          const map: Record<string, string> = {
                            task: 'tasks',
                            memory: 'memory',
                            note: 'notes',
                            project: 'projects',
                            decision: 'loops',
                            open_loop: 'loops'
                          };
                          onNavigateTo(map[c.entityType] || 'home');
                        }}
                        className="btn-ghost btn-sm"
                      >
                        Open <ArrowRight size={12} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {answer.proposedActions.length > 0 && (
            <div style={{ paddingTop: '10px', borderTop: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <ShieldCheck size={13} color="var(--accent)" /> Proposed Actions (Requires Your Approval)
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {answer.proposedActions.map((act) => (
                  <div key={act.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px', borderRadius: '8px', background: 'var(--accent-light)' }}>
                    <span style={{ fontSize: '13px', fontWeight: 500 }}>{act.label}</span>
                    {act.approved ? (
                      <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Check size={13} /> Approved
                      </span>
                    ) : (
                      <button type="button" onClick={() => handleApproveAction(act)} className="btn btn-primary btn-sm">
                        Approve & Run
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Optional Local Model Configuration */}
      <div className="card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '14px' }}>
            <Cpu size={16} color="var(--accent)" /> Optional Local Model Runtime (Ollama-compatible)
          </div>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => {
                const updated = { ...config, enabled: e.target.checked };
                setConfig(updated);
                saveLocalAIConfig(updated);
              }}
              style={{ accentColor: 'var(--accent)' }}
            />
            Enable Local LLM Synthesis
          </label>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '8px', alignItems: 'center' }}>
          <input
            type="url"
            value={config.endpoint}
            onChange={(e) => {
              const updated = { ...config, endpoint: e.target.value };
              setConfig(updated);
              saveLocalAIConfig(updated);
            }}
            placeholder="http://localhost:11434"
          />
          <input
            type="text"
            value={config.model}
            onChange={(e) => {
              const updated = { ...config, model: e.target.value };
              setConfig(updated);
              saveLocalAIConfig(updated);
            }}
            placeholder="Model name (e.g. llama3.2)"
          />
          <button type="button" onClick={handleProbeRuntime} className="btn btn-secondary btn-sm" style={{ gap: '5px' }}>
            <RefreshCw size={13} /> Check Runtime
          </button>
        </div>

        {runtimeStatus.checked && (
          <div style={{ fontSize: '12px', color: runtimeStatus.available ? 'var(--success)' : 'var(--text-muted)' }}>
            {runtimeStatus.available
              ? `Connected to local runtime. Available models: ${runtimeStatus.models.join(', ') || 'none installed'}`
              : `Local runtime unavailable (${runtimeStatus.error || 'offline'}). Deterministic retrieval remains active.`}
          </div>
        )}
      </div>
    </div>
  );
};
