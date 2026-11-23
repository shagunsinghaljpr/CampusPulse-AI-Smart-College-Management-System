import { useRef, useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  GraduationCap,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  UserRound,
  Volume2
} from 'lucide-react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fadeUp, easing } from '../animations';
import AiOrb from '../components/AiOrb';

const API_BASE = import.meta.env.VITE_API_URL || '/api';
const suggestions = [
  'Show my timetable for today',
  'What is my current attendance percentage?',
  'Latest official college announcements',
  'How do I reserve a room in Academic Block A?',
  'Where is the digital library reading room?'
];

export default function ChatbotPage() {
  const { token, user } = useAuth();
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [provider, setProvider] = useState('');
  const [error, setError] = useState('');
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [aiState, setAiState] = useState('idle'); // 'idle' | 'listening' | 'thinking' | 'responding' | 'error'
  const [isListeningVoice, setIsListeningVoice] = useState(false);
  const inputRef = useRef(null);
  const messagesEndRef = useRef(null);

  // Auto scroll to bottom when messages update, but only if user is near bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const copyToClipboard = (text, index) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const askAssistant = async (prompt = question) => {
    const trimmed = prompt.trim();
    if (!trimmed || loading) return;
    if (!token) {
      setError('Please sign in to ask questions about your personal timetable and records.');
      return;
    }

    const previousMessages = messages;
    setMessages((current) => [...current, { role: 'user', text: trimmed }]);
    setQuestion('');
    setError('');
    setLoading(true);
    setAiState('thinking');

    try {
      const response = await axios.post(
        `${API_BASE}/chat`,
        {
          query: trimmed,
          history: previousMessages.slice(-8).map((message) => ({
            role: message.role === 'assistant' ? 'model' : 'user',
            text: message.text
          }))
        },
        { headers: { Authorization: `Bearer ${token}` }, timeout: 25000 }
      );
      setAiState('responding');
      setTimeout(() => {
        setMessages((current) => [
          ...current,
          { role: 'assistant', text: response.data.response, timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
        ]);
        setProvider(response.data.provider);
        setAiState('idle');
      }, 400);
    } catch (err) {
      setMessages(previousMessages);
      setQuestion(trimmed);
      setError(err.response?.data?.message || 'Campus AI could not be reached. Please try again.');
      setAiState('error');
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const toggleVoiceInput = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      alert('Voice dictation is not supported in this browser. Please use keyboard input.');
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();

    if (isListeningVoice) {
      setIsListeningVoice(false);
      setAiState('idle');
      recognition.stop();
    } else {
      setIsListeningVoice(true);
      setAiState('listening');
      recognition.onresult = (e) => {
        const transcript = e.results[0][0].transcript;
        setQuestion(transcript);
        setIsListeningVoice(false);
        setAiState('idle');
      };
      recognition.onerror = () => {
        setIsListeningVoice(false);
        setAiState('idle');
      };
      recognition.start();
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    askAssistant();
  };

  return (
    <div className="page-shell chat-page">
      {/* Top Navigation */}
      <header className="module-topbar container">
        <Link to="/dashboard" className="brand-wrap">
          <div className="brand-mark">CP</div>
          <div className="brand-text">
            <span className="brand-title">CampusPulse</span>
            <span className="brand-tag">AI Platform</span>
          </div>
        </Link>
        <nav className="module-nav" aria-label="Campus modules">
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/notices">Notices</Link>
          <Link to="/timetable">Timetable</Link>
          <Link to="/attendance">Attendance</Link>
          <Link to="/library">Library</Link>
          {user?.role === 'admin' && <Link to="/admin">Administration</Link>}
        </nav>
        <Link to="/dashboard" className="link-btn secondary small">
          <ArrowLeft size={14} /> Back to Dashboard
        </Link>
      </header>

      <main className="container assistant-layout">
        {/* Distinctive AI Orb Hero Header (Section 9) */}
        <section className="assistant-hero-banner glass-panel">
          <div className="assistant-orb-column">
            <AiOrb state={aiState} size={76} />
          </div>
          <div className="assistant-hero-text">
            <div className="assistant-badge-row">
              <span className="eyebrow alt">
                <Sparkles size={13} /> College-Aware Intelligence
              </span>
              <span className="live-label">
                <span className="live-dot" /> {provider === 'gemini' ? 'Gemini 2.5 API' : 'Academic Context Engine'}
              </span>
            </div>
            <h1>Ask CampusPulse AI</h1>
            <p>
              Inquire about your personal course syllabus, lecture rooms, attendance records, exam schedules, and official university directives.
            </p>
          </div>
        </section>

        {/* Chat Window Panel */}
        <section className="assistant-window glass-panel" aria-label="Campus AI conversation">
          <div className="assistant-window-top">
            <div className="assistant-window-info">
              <div className="assistant-avatar">
                <Bot size={18} />
              </div>
              <div>
                <strong>Campus Intelligence Copilot</strong>
                <span>
                  {aiState === 'listening'
                    ? 'Listening to microphone input…'
                    : aiState === 'thinking'
                    ? 'Analyzing campus knowledge base…'
                    : aiState === 'responding'
                    ? 'Formulating response…'
                    : 'Online · Syllabus, attendance, and campus directives ready'}
                </span>
              </div>
            </div>
            <div className="assistant-window-status">
              <span className={`pill tiny ${aiState === 'error' ? 'warning' : 'success'}`}>
                State: {aiState}
              </span>
            </div>
          </div>

          <div className="assistant-messages" aria-live="polite">
            {!messages.length && (
              <motion.div
                className="assistant-welcome"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
              >
                <div className="assistant-welcome-icon">
                  <AiOrb state="idle" size={54} />
                </div>
                <h2>
                  Greetings{user?.name ? `, ${user.name.split(' ')[0]}` : ''}. What academic query can I resolve today?
                </h2>
                <p>
                  I'm connected to your enrolled course schedule, institutional attendance logs, and university notices.
                </p>

                <div className="suggestion-chips-section">
                  <span className="suggestion-label">Suggested Inquiries:</span>
                  <div className="suggestion-grid">
                    {suggestions.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        className="suggestion-chip"
                        onClick={() => askAssistant(suggestion)}
                      >
                        <Sparkles size={13} />
                        <span>{suggestion}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            <AnimatePresence initial={false}>
              {messages.map((message, index) => (
                <motion.div
                  key={`${index}-${message.role}`}
                  className={`chat-message ${message.role}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.28, ease: easing.standard }}
                >
                  <div className="message-avatar">
                    {message.role === 'assistant' ? <Bot size={16} /> : <UserRound size={16} />}
                  </div>
                  <div className="message-bubble-wrapper">
                    <div className="message-bubble">
                      {message.text}
                    </div>
                    {/* Timestamp & Copy feedback button */}
                    <div className="message-footer-actions">
                      {message.timestamp && (
                        <span className="message-time">{message.timestamp}</span>
                      )}
                      {message.role === 'assistant' && (
                        <button
                          type="button"
                          className="copy-bubble-btn"
                          onClick={() => copyToClipboard(message.text, index)}
                          aria-label="Copy response"
                          title="Copy answer"
                        >
                          {copiedIndex === index ? (
                            <>
                              <Check size={13} color="var(--success)" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy size={13} /> Copy
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {/* Thinking / Processing typing dots indicator (Section 9) */}
            {loading && (
              <div className="chat-message assistant">
                <div className="message-avatar">
                  <Bot size={16} />
                </div>
                <div className="message-bubble typing-bubble">
                  <span className="typing-dot dot-1" />
                  <span className="typing-dot dot-2" />
                  <span className="typing-dot dot-3" />
                  <span className="typing-text">Campus AI is thinking…</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {error && (
            <div className="error-banner assistant-error" role="alert">
              <span>{error}</span>
              <button
                type="button"
                className="secondary-btn tiny ms-auto"
                onClick={() => askAssistant()}
              >
                <RotateCcw size={12} /> Retry Request
              </button>
            </div>
          )}

          {/* Chat Composer Form */}
          <form className="assistant-composer" onSubmit={handleSubmit}>
            <button
              type="button"
              className={`voice-record-btn ${isListeningVoice ? 'recording' : ''}`}
              onClick={toggleVoiceInput}
              aria-label={isListeningVoice ? 'Stop voice input' : 'Dictate with voice'}
              title="Voice dictation"
            >
              {isListeningVoice ? <MicOff size={18} /> : <Mic size={18} />}
            </button>

            <textarea
              ref={inputRef}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  askAssistant();
                }
              }}
              aria-label="Ask CampusPulse AI a question"
              placeholder="Ask about your classes, attendance, exams, library books, or campus directions…"
              maxLength={2000}
              rows={1}
            />

            <button
              type="submit"
              className="send-button"
              disabled={!question.trim() || loading}
              aria-label="Send question"
            >
              <Send size={16} />
            </button>
          </form>

          <div className="assistant-disclaimer">
            CampusPulse AI responses are guidance derived from college data. For official policy rulings, please consult the Registrar.
          </div>
        </section>
      </main>
    </div>
  );
}
