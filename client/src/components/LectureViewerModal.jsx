import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Play, Pause, Volume2, CheckCircle, FileText, Clock, User, Download, X } from 'lucide-react';
import Modal from './Modal';

export default function LectureViewerModal({ isOpen, onClose, lecture }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(35);

  useEffect(() => {
    let interval;
    if (isPlaying && progress < 100) {
      interval = setInterval(() => {
        setProgress((prev) => Math.min(prev + 1, 100));
      }, 300);
    }
    return () => clearInterval(interval);
  }, [isPlaying, progress]);

  if (!lecture) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={lecture.title || 'Recorded Lecture'} maxWidth={680}>
      <div className="lecture-viewer-body">
        {/* Mock Video/Audio Canvas Player */}
        <div className="lecture-player-screen">
          <div className="lecture-screen-backdrop">
            {/* Animated Equalizer Waveform while playing */}
            <div className="lecture-waveform-container" aria-hidden="true">
              {[18, 42, 28, 60, 36, 52, 24, 48, 64, 32, 56, 20, 44, 58, 30].map((height, i) => (
                <motion.span
                  key={i}
                  className="lecture-wave-bar"
                  animate={{
                    height: isPlaying ? [height * 0.4, height, height * 0.3] : height * 0.3
                  }}
                  transition={{
                    duration: 0.8 + (i % 3) * 0.2,
                    repeat: Infinity,
                    ease: 'easeInOut'
                  }}
                  style={{ height: height * 0.3 }}
                />
              ))}
            </div>
            <span className="lecture-screen-tag">{lecture.course || 'Advanced Algorithms & AI'}</span>
          </div>

          {/* Player controls */}
          <div className="lecture-controls-strip">
            <button
              type="button"
              className="player-play-btn"
              onClick={() => setIsPlaying(!isPlaying)}
              aria-label={isPlaying ? 'Pause lecture' : 'Play lecture'}
            >
              {isPlaying ? <Pause size={18} /> : <Play size={18} />}
            </button>
            <div className="player-timeline-wrap">
              <div className="player-timeline-bar">
                <div className="player-timeline-fill" style={{ width: `${progress}%` }} />
              </div>
              <div className="player-time-labels">
                <span>{Math.floor((progress * 45) / 100)}:20</span>
                <span>45:00</span>
              </div>
            </div>
            <div className="player-meta-badges">
              <span className="pill tiny"><Volume2 size={12} /> High Quality</span>
              <span className="pill tiny muted">{progress}% watched</span>
            </div>
          </div>
        </div>

        {/* Metadata info */}
        <div className="lecture-meta-details">
          <div className="lecture-instructor-row">
            <div className="lecture-instructor-avatar">
              <User size={16} />
            </div>
            <div>
              <strong>{lecture.faculty || 'Dr. Eleanor Vance'}</strong>
              <span>Department of Computer Science & Systems</span>
            </div>
            <span className="pill muted ms-auto">
              <Clock size={12} /> {lecture.duration || '45 mins'}
            </span>
          </div>

          <p className="lecture-summary">
            {lecture.summary ||
              'Comprehensive lecture examining search heuristics, state-space exploration algorithms, and graph optimization techniques with practical college lab exercises.'}
          </p>

          <div className="lecture-actions-row">
            <button
              type="button"
              className="secondary-btn small"
              onClick={() => {
                const blob = new Blob([
                  `${lecture.title}\n${lecture.course}\nFaculty: ${lecture.faculty}\n\n${lecture.summary || ''}`
                ], { type: 'text/plain;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const anchor = document.createElement('a');
                anchor.href = url;
                anchor.download = `${lecture.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-notes.txt`;
                anchor.click();
                URL.revokeObjectURL(url);
              }}
            >
              <Download size={15} /> Download Lecture Notes
            </button>
            <button
              type="button"
              className="primary-btn small"
              onClick={() => {
                setProgress(100);
                setIsPlaying(false);
              }}
            >
              <CheckCircle size={15} /> Mark as Reviewed
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
