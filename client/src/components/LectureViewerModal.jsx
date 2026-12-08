import { Clock, Download, User, Video } from 'lucide-react';
import Modal from './Modal';

export default function LectureViewerModal({ isOpen, onClose, lecture }) {
  if (!lecture) return null;

  const downloadPreviewNotes = () => {
    const text = [
      lecture.title || 'Lecture preview',
      lecture.course || 'Course not specified',
      `Faculty: ${lecture.faculty || 'Not specified'}`,
      '',
      lecture.summary || 'No lecture summary was supplied.',
      '',
      'Preview only. This file contains sample metadata, not a transcript or recording.'
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${(lecture.title || 'lecture-preview').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-preview.txt`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={lecture.title || 'Lecture preview'} maxWidth={680}>
      <div className="lecture-viewer-body">
        <div className="lecture-player-screen" aria-label={lecture.mediaUrl ? 'Recorded lecture video' : 'Recorded lecture preview'}>
          {lecture.mediaUrl ? (
            <video className="lecture-media-player" controls preload="metadata" src={lecture.mediaUrl}>
              Your browser cannot play this video.
            </video>
          ) : (
            <div className="lecture-media-empty" role="status">
              <Video size={32} />
              <strong>No recording is attached</strong>
              <span>This is sample lecture metadata. Playback and progress tracking are unavailable.</span>
            </div>
          )}
        </div>

        <div className="lecture-meta-details">
          <div className="lecture-instructor-row">
            <div className="lecture-instructor-avatar"><User size={16} /></div>
            <div>
              <strong>{lecture.faculty || 'Faculty not specified'}</strong>
              <span>{lecture.course || 'Course not specified'}</span>
            </div>
            {lecture.duration && <span className="pill muted ms-auto"><Clock size={12} /> {lecture.duration} · sample</span>}
          </div>
          <p className="lecture-summary">{lecture.summary || 'No lecture summary is available.'}</p>
          {!lecture.mediaUrl && <p className="lecture-preview-notice">Preview only: this entry is not connected to a real lecture recording.</p>}
          <div className="lecture-actions-row">
            <button type="button" className="secondary-btn small" onClick={downloadPreviewNotes}>
              <Download size={15} /> Download preview notes
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
