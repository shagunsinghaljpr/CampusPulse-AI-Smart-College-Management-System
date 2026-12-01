import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useLocation } from 'react-router-dom';

export default function CampusBackgroundVideo() {
  const { pathname } = useLocation();
  const videoRef = useRef(null);
  const hasPlayedRef = useRef(false);
  const manualPauseRef = useRef(false);
  const userMutedRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [playbackBlocked, setPlaybackBlocked] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;

    let active = true;
    const removeSoundGestureListeners = () => {
      window.removeEventListener('pointerdown', enableSound);
      window.removeEventListener('keydown', enableSound);
    };
    const playMuted = async () => {
      video.muted = true;
      setMuted(true);
      setSoundBlocked(true);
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
    const startWithFallback = async () => {
      video.muted = false;
      try {
        await video.play();
        if (active) {
          setMuted(false);
          setSoundBlocked(false);
          setPlaybackBlocked(false);
          setError('');
          userMutedRef.current = false;
          removeSoundGestureListeners();
        }
      } catch {
        if (!active) return;
        await playMuted();
      }
    };
    const enableSound = async (event) => {
      if (event.target instanceof Element && event.target.closest('.campus-background-controls')) return;
      video.muted = false;
      try {
        await video.play();
        if (!active) return;
        setMuted(false);
        setSoundBlocked(false);
        setPlaybackBlocked(false);
        setError('');
        userMutedRef.current = false;
        removeSoundGestureListeners();
      } catch {
        if (active) await playMuted();
      }
    };
    const resumeWhenVisible = () => {
      if (document.visibilityState !== 'visible' || !video.paused || manualPauseRef.current) return;
      if (video.muted) {
        void video.play().then(() => {
          if (active) setPlaybackBlocked(false);
        }).catch(() => {
          if (active) setPlaybackBlocked(true);
        });
      } else {
        void startWithFallback();
      }
    };

    void startWithFallback();
    window.addEventListener('pointerdown', enableSound);
    window.addEventListener('keydown', enableSound);
    document.addEventListener('visibilitychange', resumeWhenVisible);

    return () => {
      active = false;
      window.removeEventListener('pointerdown', enableSound);
      window.removeEventListener('keydown', enableSound);
      document.removeEventListener('visibilitychange', resumeWhenVisible);
    };
  }, []);

  const resumePlayback = async () => {
    const video = videoRef.current;
    if (!video || !video.paused) return;
    manualPauseRef.current = false;
    if (userMutedRef.current) {
      try {
        await video.play();
        setPlaybackBlocked(false);
        setError('');
      } catch {
        setPlaybackBlocked(true);
      }
      return;
    }
    video.muted = false;
    try {
      await video.play();
      setMuted(false);
      setSoundBlocked(false);
      setPlaybackBlocked(false);
      setError('');
    } catch {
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
      userMutedRef.current = false;
      video.muted = false;
      try {
        await video.play();
        setSoundBlocked(false);
        setPlaybackBlocked(false);
        setError('');
      } catch {
        video.muted = true;
        setSoundBlocked(true);
        setMuted(true);
        try {
          await video.play();
          setPlaybackBlocked(false);
        } catch {
          setPlaybackBlocked(true);
        }
      }
    } else {
      userMutedRef.current = true;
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
          loop
          playsInline
          preload="auto"
          onPlay={() => {
            hasPlayedRef.current = true;
            setPlaying(true);
            setPlaybackBlocked(false);
          }}
          onPause={() => {
            setPlaying(false);
            if (manualPauseRef.current || !hasPlayedRef.current || document.visibilityState !== 'visible') return;
            hasPlayedRef.current = false;
            window.setTimeout(() => {
              const video = videoRef.current;
              if (!video?.paused || document.visibilityState !== 'visible') return;
              if (video.muted) {
                void video.play().catch(() => setPlaybackBlocked(true));
              } else {
                void resumePlayback();
              }
            }, 250);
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
        {!error && !playbackBlocked && soundBlocked && <span className="campus-background-status" role="status">Tap for sound</span>}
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
      </div>
    </>
  );
}
