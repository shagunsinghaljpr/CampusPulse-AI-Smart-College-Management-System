import { useState } from 'react';
import { BrainCircuit, LoaderCircle, Sparkles } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import CampusAppFrame from '../components/CampusAppFrame';

const modesByRole = {
  student: [
    ['explain', 'Explain a topic step by step'], ['practice', 'Give me practice questions'],
    ['quiz', 'Create a quiz'], ['study-plan', 'Plan a study session']
  ],
  faculty: [
    ['lesson', 'Plan a lesson'], ['quiz', 'Draft a course quiz'],
    ['summary', 'Summarize supplied study material'], ['paper', 'Outline a question paper']
  ]
};

export default function AITrainerPage() {
  const { token, user } = useAuth();
  const [topic, setTopic] = useState('');
  const [mode, setMode] = useState('explain');
  const [sourceText, setSourceText] = useState('');
  const [answer, setAnswer] = useState('');
  const [provider, setProvider] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const role = user?.role === 'faculty' ? 'faculty' : 'student';
  const modes = modesByRole[role];

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    setAnswer('');
    setProvider('');
    const modeLabel = modes.find(([id]) => id === mode)?.[1] || 'Help me learn';
    const query = `${modeLabel} about: ${topic.trim()}${sourceText.trim() ? `\nUse only this supplied material where relevant:\n${sourceText.trim()}` : ''}\nAdapt the response to my role (${role}). Clearly mark missing information. Do not invent campus records or syllabus facts.`;
    try {
      const { data } = await api.post('/chat', { query }, { headers: { Authorization: `Bearer ${token}` }, timeout: 30000 });
      setAnswer(data.response);
      setProvider(data.provider || 'unknown');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'The learning assistant could not be reached.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <CampusAppFrame currentPage={role === 'faculty' ? 'Teaching Assistant' : 'AI Trainer'}>
      <main className="module-content module-frame-content ai-trainer-page">
        <div className="module-title">
          <span className="eyebrow alt">Guided learning</span>
          <h1>{role === 'faculty' ? 'Faculty Teaching Assistant' : 'AI Study Trainer'}</h1>
          <p>Use the configured CampusPulse assistant for topic explanations, practice, lesson planning, and study support.</p>
        </div>
        {provider === 'campus-knowledge' && <div className="notice-banner" role="status">Campus knowledge fallback is active. It can answer supported campus questions, but it does not generate study content. Configure Gemini on the backend for generative learning features.</div>}
        {error && <div className="error-banner module-alert" role="alert">{error}</div>}
        <div className="admin-analytics-grid ai-trainer-grid">
          <form className="panel-card glass-panel stack-form" onSubmit={submit}>
            <div className="admin-form-heading"><BrainCircuit size={19} /><h2>Choose a learning task</h2></div>
            <label htmlFor="trainer-mode">Task</label>
            <select id="trainer-mode" value={mode} onChange={(event) => setMode(event.target.value)}>
              {modes.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
            <label htmlFor="trainer-topic">Topic or learning objective</label>
            <input id="trainer-topic" value={topic} onChange={(event) => setTopic(event.target.value)} maxLength={300} required placeholder="e.g. normalization and functional dependencies" />
            <label htmlFor="trainer-source">Optional source material</label>
            <textarea id="trainer-source" value={sourceText} onChange={(event) => setSourceText(event.target.value)} maxLength={6000} rows={6} placeholder="Paste material you are permitted to use. Do not include private student records." />
            <button className="primary-btn small" type="submit" disabled={loading}>{loading ? <><LoaderCircle size={15} className="spin" /> Asking…</> : <><Sparkles size={15} /> Start learning</>}</button>
          </form>
          <section className="panel-card glass-panel" aria-busy={loading}>
            <div className="admin-form-heading"><Sparkles size={19} /><h2>Assistant response</h2></div>
            {!answer && !loading && <div className="empty-state glass-panel">Choose a task and enter a topic to get started.</div>}
            {loading && <p role="status">Waiting for the configured assistant…</p>}
            {answer && <>
              <span className={`pill tiny ${provider === 'gemini' ? 'success' : 'warning'}`}>{provider === 'gemini' ? 'Gemini response' : provider === 'campus-knowledge' ? 'Campus knowledge fallback' : 'Provider not identified'}</span>
              <div className="ai-trainer-answer" aria-live="polite">{answer}</div>
            </>}
          </section>
        </div>
      </main>
    </CampusAppFrame>
  );
}
