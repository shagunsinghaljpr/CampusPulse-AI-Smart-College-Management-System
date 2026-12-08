import { useMemo, useState } from 'react';
import { ClipboardCopy, Clock3, FileText, Sparkles, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import CampusAppFrame from '../components/CampusAppFrame';

const optionsByRole = {
  student: [
    ['study-explanation', 'Explain a study topic'],
    ['exam-prep', 'Prepare for an exam'],
    ['assignment-guidance', 'Get assignment guidance'],
    ['study-plan', 'Build a study plan']
  ],
  faculty: [
    ['lesson-plan', 'Draft a lesson plan'],
    ['quiz', 'Create a quiz outline'],
    ['material-summary', 'Plan a study material summary'],
    ['question-paper', 'Outline a question paper']
  ],
  admin: [
    ['report', 'Explain a campus report'],
    ['workflow', 'Clarify an administrative workflow'],
    ['notice', 'Draft an official notice outline'],
    ['analytics', 'Explain an analytics question']
  ]
};

const taskInstructions = {
  'study-explanation': 'Explain the topic accurately, define key terms, use a small example, and finish with three recall questions.',
  'exam-prep': 'Create an exam preparation guide with learning objectives, a prioritized revision list, practice questions, and a self-check rubric.',
  'assignment-guidance': 'Help me understand the assignment requirements and plan my own work. Do not write a submission for me.',
  'study-plan': 'Create a realistic study schedule with focused sessions, short breaks, revision checkpoints, and a progress check.',
  'lesson-plan': 'Draft a lesson plan with measurable outcomes, prerequisite knowledge, teaching sequence, learner activity, assessment, and references to verify.',
  quiz: 'Draft a quiz outline with learning outcomes, a balanced mix of question types, answer key criteria, and difficulty labels.',
  'material-summary': 'Create a summary outline that separates key ideas, definitions, examples, and points students should verify in the source material.',
  'question-paper': 'Draft a question-paper blueprint with topics, marks distribution, difficulty mix, and clear instructions. Do not invent syllabus coverage.',
  report: 'Explain how to interpret the report, identify which figures need validation, and list questions to check against the source data.',
  workflow: 'Describe the workflow as ordered steps, identify the responsible role at each step, and call out decisions that require policy confirmation.',
  notice: 'Draft a clear official notice outline with subject, audience, action required, deadline, and contact point. Mark missing facts for confirmation.',
  analytics: 'Explain the metric definitions, the data relationships involved, and what conclusions the available numbers do and do not support.'
};

function makePrompt(role, template, topic, context) {
  const option = (optionsByRole[role] || optionsByRole.student).find(([id]) => id === template);
  return [
    `Role: ${role}`,
    `Task: ${option?.[1] || 'Prepare a structured response'}`,
    `Topic or goal: ${topic.trim()}`,
    context.trim() ? `Context: ${context.trim()}` : '',
    `Instructions: ${taskInstructions[template] || 'Respond in clear, structured language and identify missing information.'}`,
    'Accuracy requirements: Separate known facts from assumptions. Do not invent campus records, policies, sources, dates, or results. Ask for missing facts instead of guessing.',
    'Output format: Use a concise title, organized sections, and a short checklist of next steps.'
  ].filter(Boolean).join('\n\n');
}

export default function PromptAssistantPage() {
  const { user } = useAuth();
  const role = user?.role || 'student';
  const options = optionsByRole[role] || optionsByRole.student;
  const [template, setTemplate] = useState(options[0][0]);
  const [topic, setTopic] = useState('');
  const [context, setContext] = useState('');
  const [generatedPrompt, setGeneratedPrompt] = useState('');
  const [history, setHistory] = useState(() => {
    try { return JSON.parse(localStorage.getItem(`campuspulse-prompts-${user?.id}`) || '[]'); }
    catch { return []; }
  });
  const [message, setMessage] = useState('');
  const assistantTitle = role === 'faculty' ? 'Faculty Prompt Assistant' : role === 'admin' ? 'Admin Prompt Assistant' : 'Student Prompt Assistant';
  const apiStatus = useMemo(() => 'Local structured template · no generative AI call', []);

  const persistHistory = (items) => {
    setHistory(items);
    try { localStorage.setItem(`campuspulse-prompts-${user?.id}`, JSON.stringify(items)); }
    catch { setMessage('Prompt created. Browser storage is unavailable, so history will not persist.'); }
  };

  const generate = (event) => {
    event.preventDefault();
    const value = makePrompt(role, template, topic, context);
    setGeneratedPrompt(value);
    const item = { id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, template, topic: topic.trim(), value, createdAt: new Date().toISOString() };
    persistHistory([item, ...history].slice(0, 12));
    setMessage('Structured prompt created from your inputs. It has not been sent to an AI provider.');
  };

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setMessage('Prompt copied.');
    } catch {
      setMessage('Clipboard access is unavailable. Select and copy the prompt text.');
    }
  };

  return (
    <CampusAppFrame currentPage={assistantTitle}>
      <main className="module-content module-frame-content prompt-assistant-page">
        <div className="module-title">
          <span className="eyebrow alt">Prompt tools</span>
          <h1>{assistantTitle}</h1>
          <p>Create a structured, role-specific prompt template. Review its facts and context before sending it to an AI service.</p>
        </div>
        <div className="panel-card glass-panel prompt-provider-note"><Sparkles size={18} /><span>{apiStatus}. This helper formats prompts locally and does not claim to generate an AI answer.</span></div>
        <div className="admin-analytics-grid prompt-assistant-grid">
          <section className="panel-card glass-panel">
            <div className="admin-form-heading"><FileText size={19} /><h2>Build a prompt</h2></div>
            <form className="stack-form" onSubmit={generate}>
              <label htmlFor="prompt-template">Template</label>
              <select id="prompt-template" value={template} onChange={(event) => setTemplate(event.target.value)}>
                {options.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
              <label htmlFor="prompt-topic">Topic or goal</label>
              <input id="prompt-topic" value={topic} onChange={(event) => setTopic(event.target.value)} maxLength={240} required placeholder="What should the prompt focus on?" />
              <label htmlFor="prompt-context">Relevant context (optional)</label>
              <textarea id="prompt-context" value={context} onChange={(event) => setContext(event.target.value)} maxLength={2000} rows={5} placeholder="Add course, audience, constraints, or facts to verify." />
              <button type="submit" className="primary-btn small"><Sparkles size={15} /> Create structured prompt</button>
            </form>
          </section>

          <section className="panel-card glass-panel">
            <div className="admin-form-heading"><ClipboardCopy size={19} /><h2>Prompt preview</h2></div>
            {generatedPrompt ? <>
              <textarea className="prompt-output" aria-label="Generated prompt template" readOnly value={generatedPrompt} rows={15} />
              <button className="secondary-btn small" type="button" onClick={copyPrompt}><ClipboardCopy size={15} /> Copy prompt</button>
            </> : <div className="empty-state glass-panel">Your prompt template will appear here.</div>}
            {message && <p className="app-empty" role="status">{message}</p>}
          </section>
        </div>

        <section className="panel-card glass-panel prompt-history-panel">
          <div className="admin-form-heading"><Clock3 size={19} /><h2>Recent prompt history</h2></div>
          {history.length ? <div className="admin-location-list">{history.map((item) => (
            <article className="admin-location-row" key={item.id}>
              <button className="link-btn secondary small" type="button" onClick={() => { setGeneratedPrompt(item.value); setTopic(item.topic); setTemplate(item.template); setMessage('Prompt restored from this browser’s local history.'); }}>
                <strong>{item.topic}</strong><span>{new Date(item.createdAt).toLocaleString()}</span>
              </button>
              <button className="secondary-btn tiny" type="button" aria-label={`Delete prompt ${item.topic}`} onClick={() => persistHistory(history.filter((entry) => entry.id !== item.id))}><Trash2 size={14} /></button>
            </article>
          ))}</div> : <p className="app-empty">No prompts saved in this browser yet.</p>}
        </section>
      </main>
    </CampusAppFrame>
  );
}
