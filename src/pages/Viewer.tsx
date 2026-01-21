import React, { useEffect, useRef, useState } from 'react';
import { IonButton, IonContent, IonHeader, IonPage, IonTitle, IonToolbar } from '@ionic/react';

const Viewer: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerRef = useRef<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    // Load IVS Player script from CDN
    const loadIVSScript = () => {
      return new Promise<void>((resolve, reject) => {
        if (window.IVSPlayer) {
          resolve();
          return;
        }

        const script = document.createElement('script');
        script.src = "https://player.live-video.net/1.18.0/amazon-ivs-player.min.js";
        script.onload = () => {
          console.log('IVS Player script loaded');
          resolve();
        };
        script.onerror = () => {
          reject(new Error('Failed to load IVS Player script'));
        };
        document.head.appendChild(script);
      });
    };

    const initializePlayer = async () => {
      try {
        await loadIVSScript();
        if (!videoRef.current) {
          setError('Video element not available');
          return;
        }
        if (!window.IVSPlayer?.isPlayerSupported) {
          setError('IVS Player not supported in this browser');
          return;
        }
    
        // Create player
        const player = window.IVSPlayer.create();
        playerRef.current = player;
    
        // Attach to video element
        player.attachHTMLVideoElement(videoRef.current);
    
        // Replace with your Amazon IVS stream URL
        const streamUrl = 'https://e16959c7ff86.us-west-2.playback.live-video.net/api/video/v1/us-west-2.957053480850.channel.jwidsJyXyQTu.m3u8';
        
        // --- CORRECTED: Set up event listeners BEFORE loading the stream ---
        player.addEventListener(window.IVSPlayer.PlayerState.PLAYING, () => {
          console.log('✅ Playback started');
          setIsLoading(false); // Playback has successfully started.
        });

        player.addEventListener(window.IVSPlayer.PlayerState.READY, () => {
          console.log('✅ Player is ready');
          setIsLoading(false); // Playback has successfully started.
        });
        
        player.addEventListener(window.IVSPlayer.PlayerState.BUFFERING, () => {
          console.log('🔄 Player is buffering...');
          setIsLoading(true); // Rebuffering during playback can also trigger this.
        });

        player.addEventListener(window.IVSPlayer.PlayerState.PAUSED, () => {
          console.log('⏹️ Player is paused');
          setIsLoading(false); // Playback has successfully started.
        });
    
        player.addEventListener(window.IVSPlayer.PlayerState.ENDED, () => {
          // This event indicates the live stream has ended.
          console.log('⏹️ Stream ended by broadcaster or due to timeout');
          setIsLoading(false);
        });
    
        player.addEventListener(window.IVSPlayer.ErrorType.NETWORK, (err) => {
          console.error('❌ Network error:', err);
          setError('Network error: ' + err.code);
          setIsLoading(false);
          // You can add logic to attempt a reload or display a specific message here.
        });
    
        // You can also listen for the stream not found or other events here.
        // Note: STREAM_NOT_FOUND and STREAM_ERROR are typically for VOD. For live streams,
        // a 404 (stream offline) or network error is what you should watch for.
        player.addEventListener(window.IVSPlayer.PlayerEventType.ERROR, (error) => {
          console.error('❌ General Player Error:', error);
          setError(`Player Error: ${error.code}`);
          setIsLoading(false);
          // For live streams, a 404 error code is a strong indicator that the stream is offline.
          if (error.code === 404) {
            console.log('Stream is offline.');
            // You might want to poll here if you expect the stream to come back online.
          }
        });
    
        // Load the stream
        player.load(streamUrl);
        player.play();
        setIsLoading(true); // Set loading to true when you begin loading.
    
      } catch (err) {
        console.error('Failed to initialize player:', err);
        setError('Failed to initialize video player');
        setIsLoading(false);
      }
    };

    initializePlayer();

    // Cleanup on component unmount
    return () => {
      if (playerRef.current) {
        playerRef.current.pause();
        playerRef.current.detachHTMLVideoElement();
        playerRef.current.delete();
      }
    };
  }, []);

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle>Live Stream Viewer</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent className="ion-padding">
        <h2>Amazon IVS Stream</h2>
        
        {error && (
          <div style={{ 
            padding: '16px', 
            backgroundColor: '#ffebee', 
            color: '#c62828', 
            borderRadius: '8px', 
            marginBottom: '16px' 
          }}>
            <strong>Error:</strong> {error}
          </div>
        )}
        
        {isLoading && !error && (
          <div style={{ padding: '20px' }}>
            <div>Loading stream...</div>
          </div>
        )}
        
        <video
          ref={videoRef}
          controls
          style={{ 
            width: '100%', 
            maxWidth: '800px', 
            height: 'auto',
            display: error ? 'none' : 'block'
          }}
        />

        <IonButton expand="block" routerLink="/home" className="ion-margin-top">
          Back to Home
        </IonButton>
        
        <IonButton expand="block" routerLink="/publisher" className="ion-margin-top">
          Go to Publisher
        </IonButton>
      </IonContent>
    </IonPage>
  );
};

// Declare IVSPlayer on the window object
declare global {
  interface Window {
    IVSPlayer: any;
  }
}

export default Viewer;
