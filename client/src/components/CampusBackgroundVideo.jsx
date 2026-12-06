import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import campusStudentsPhoto from '../assets/images/campus/campus-students.webp';

export default function CampusBackgroundVideo() {
  const { pathname } = useLocation();
  const videoRef = useRef(null);
  const manualPauseRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [volume, setVolume] = useState(0.6);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [playbackBlocked, setPlaybackBlocked] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;

    let active = true;
    video.muted = true;
    video.defaultMuted = true;
    video.volume = 0.6;

    const startMuted = async () => {
      try {
        await video.play();
        if (active) {
          setPlaybackBlocked(false);
          setError('');
        }
      } catch {
        if (active) setPlaybackBlocked(true);
      }
    };
    const resumeWhenVisible = () => {
      if (document.visibilityState === 'hidden') {
        if (!video.paused && !manualPauseRef.current) video.pause();
        return;
      }

      if (manualPauseRef.current || !video.paused || video.error) return;
      void video.play().then(() => {
        if (active) setPlaybackBlocked(false);
      }).catch(async () => {
        if (!active) return;
        if (!video.muted) {
          video.muted = true;
          setMuted(true);
          setSoundBlocked(true);
          try {
            await video.play();
            if (active) setPlaybackBlocked(false);
          } catch {
            if (active) setPlaybackBlocked(true);
          }
        } else {
          setPlaybackBlocked(true);
        }
      });
    };

    void startMuted();
    document.addEventListener('visibilitychange', resumeWhenVisible);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', resumeWhenVisible);
    };
  }, []);

  const resumePlayback = async () => {
    const video = videoRef.current;
    if (!video || !video.paused) return;
    manualPauseRef.current = false;
    try {
      await video.play();
      setPlaybackBlocked(false);
      setError('');
    } catch {
      if (!video.muted) {
        video.muted = true;
        setMuted(true);
        setSoundBlocked(true);
        try {
          await video.play();
          setPlaybackBlocked(false);
          setError('');
        } catch {
          setPlaybackBlocked(true);
        }
      } else {
        setPlaybackBlocked(true);
      }
    }
  };

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      manualPauseRef.current = false;
      void resumePlayback();
    } else {
      manualPauseRef.current = true;
      video.pause();
    }
  };

  const toggleSound = async () => {
    const video = videoRef.current;
    if (!video) return;

    if (video.muted) {
      video.muted = false;
      try {
        await video.play();
        setMuted(false);
        setSoundBlocked(false);
        setPlaybackBlocked(false);
        setError('');
      } catch {
        video.muted = true;
        setSoundBlocked(true);
        setMuted(true);
        if (video.paused) {
          try {
            await video.play();
            setPlaybackBlocked(false);
          } catch {
            setPlaybackBlocked(true);
          }
        }
      }
    } else {
      video.muted = true;
      setSoundBlocked(false);
    }
    setMuted(video.muted);
  };

  return (
    <>
      <div className="campus-background-media" aria-hidden="true">
        <video
          ref={videoRef}
          className="campus-background-video"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster={campusStudentsPhoto}
          onPlay={() => {
            setPlaying(true);
            setPlaybackBlocked(false);
          }}
          onPause={() => {
            setPlaying(false);
          }}
          onVolumeChange={(event) => setMuted(event.currentTarget.muted)}
          onError={() => {
            setPlaying(false);
            setPlaybackBlocked(true);
            setError('Campus video could not be loaded. Check that the video file is available.');
          }}
        >
          <source src="/campus-background.mp4" type="video/mp4" />
        </video>
        <div className="campus-background-tint" />
      </div>
      <div
        className={`campus-background-controls${['/login', '/register'].includes(pathname) ? ' is-auth' : ''}`}
        role="group"
        aria-label="Campus background video controls"
      >
        {error && <span className="campus-background-status" role="status">{error}</span>}
        {!error && playbackBlocked && <span className="campus-background-status" role="status">Tap play to resume video</span>}
        {!error && !playbackBlocked && soundBlocked && <span className="campus-background-status" role="status">Sound blocked; use the speaker control to retry</span>}
        <button
          type="button"
          aria-label={playing ? 'Pause campus background video' : 'Play campus background video'}
          title={playing ? 'Pause campus background video' : 'Play campus background video'}
          onClick={togglePlayback}
        >
          {playing ? <Pause size={17} /> : <Play size={17} />}
        </button>
        <button
          type="button"
          aria-label={muted ? 'Enable campus video sound' : 'Mute campus video sound'}
          title={muted ? 'Enable campus video sound' : 'Mute campus video sound'}
          onClick={toggleSound}
        >
          {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
        </button>
        <input
          type="range"
          className="campus-background-volume"
          aria-label="Campus video volume"
          min="0"
          max="1"
          step="0.05"
          value={volume}
          onChange={(event) => {
            const nextVolume = Number(event.target.value);
            setVolume(nextVolume);
            if (videoRef.current) videoRef.current.volume = nextVolume;
          }}
        />
      </div>
    </>
  );
}
