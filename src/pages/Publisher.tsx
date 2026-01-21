import React, { useEffect, useRef, useState } from 'react';
import { IonButton, IonContent, IonPage, IonText, IonAlert } from '@ionic/react';
import { Capacitor } from '@capacitor/core';
import IVSBroadcastClient from 'amazon-ivs-web-broadcast';
import "./IVSStreamPage.css";
const Publisher: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const broadcastClientRef = useRef<any>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [useFrontCamera, setUseFrontCamera] = useState(false);

  // IVS Configuration
  const streamKey = "sk_us-west-2_RxnwjYlj1Xo1_aiEyqOm4nfTWEE87RfjI7T8oDeiBYH";
  const ingestEndpoint = "e16959c7ff86.global-contribute.live-video.net";

  // Initialize IVS client
  const initializeClient = () => {
    try {
      return IVSBroadcastClient.create({
        streamConfig: IVSBroadcastClient.BASIC_LANDSCAPE,
      });
    } catch (err) {
      console.error('Failed to create IVS client:', err);
      setError('Failed to initialize broadcast client');
      return null;
    }
  };

  const startBroadcasting = async () => {
    if (Capacitor.getPlatform() !== 'android') {
      setError('Publisher functionality is only available on Android.');
      return;
    }
    
    if (!broadcastClientRef.current) {
      setError('Broadcast client is not ready yet.');
      return;
    }

    console.log("Starting broadcast...");
    setError(null);

    try {
      // Validate we have necessary components
      if (!streamKey || !ingestEndpoint) {
        throw new Error('Stream key or ingest endpoint is missing');
      }

      // Start the broadcast
      await broadcastClientRef.current.startBroadcast(streamKey, ingestEndpoint);
      setIsStreaming(true);
      console.log('Broadcast started successfully!');
    } catch (error: any) {
      console.error('Broadcast failed:', error);
      
      // More specific error handling
      if (error.name === 'NotAllowedError') {
        setError('Permission denied. Please check camera/microphone permissions.');
      } else if (error.name === 'NotFoundError') {
        setError('Camera or microphone not found.');
      } else if (error.name === 'NotReadableError') {
        setError('Camera or microphone is already in use by another application.');
      } else if (error.message.includes('CORS') || error.message.includes('fetch')) {
        setError('Network error. Please check your internet connection and try again.');
      } else {
        setError(`Failed to start broadcast: ${error.message || 'Unknown error'}`);
      }
      
      setIsStreaming(false);
    }
  };

  const stopBroadcasting = async () => {
    try {
      if (broadcastClientRef.current && isStreaming) {
        await broadcastClientRef.current.stopBroadcast();
        console.log('Broadcast stopped successfully');
      }
    } catch (error) {
      console.error('Error stopping broadcast:', error);
    } finally {
      // Always clean up resources
      const tracks = mediaStreamRef.current?.getTracks();
      tracks?.forEach(track => track.stop());
      
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      
      mediaStreamRef.current = null;
      setIsStreaming(false);
    }
  };

  const switchCamera = async () => {
    if (isStreaming) {
      setError('Cannot switch camera while streaming. Please stop streaming first.');
      return;
    }
    
    setUseFrontCamera(!useFrontCamera);
    setIsReady(false);
    
    // Clean up current stream
    const tracks = mediaStreamRef.current?.getTracks();
    tracks?.forEach(track => track.stop());
    
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    
    mediaStreamRef.current = null;
    
    // Reinitialize with new camera
    await preparePreview();
  };

  const preparePreview = async () => {
    try {
      // Check platform and permissions
      if (Capacitor.getPlatform() !== 'android') {
        setIsReady(false);
        return;
      }
  
      // Check if getUserMedia is available
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('getUserMedia is not supported on this device');
      }
  
      // Initialize IVS client
      const client = initializeClient();
      if (!client) return;
  
      // Request camera and microphone permissions with selected camera
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          frameRate: { ideal: 24, max: 30 },
          facingMode: { ideal: useFrontCamera ? 'user' : 'environment' }, // 'user' = front camera, 'environment' = back camera
          width: { ideal: 720, max: 1280 },
          height: { ideal: 1280, max: 1920 },
          codec: 'h264',
          codecPreferences: ['h264']
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
  
      // Rest of your code remains the same...
      mediaStreamRef.current = stream;
  
      // Show preview
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(err => {
          console.warn('Video play failed:', err);
        });
      }
  
      // Add media tracks to IVS client
      const videoTrack = stream.getVideoTracks()[0];
      const audioTrack = stream.getAudioTracks()[0];
  
      if (videoTrack) {
        const videoStream = new MediaStream([videoTrack]);
        await client.addVideoInputDevice(videoStream, 'camera', { index: 0 });
      }
  
      if (audioTrack) {
        const audioStream = new MediaStream([audioTrack]);
        await client.addAudioInputDevice(audioStream, 'mic');
      }
  
      broadcastClientRef.current = client;
      setIsReady(true);
      setError(null);
      console.log('Preview ready and IVS client initialized');
  
    } catch (error: any) {
      console.error('Failed to prepare preview:', error);
      setError(`Camera/microphone setup failed: ${error.message}`);
      setIsReady(false);
    }
  };
  
  useEffect(() => {
    preparePreview();

    return () => {
      // Cleanup on unmount
      if (isStreaming) {
        stopBroadcasting();
      } else {
        // Just clean up media tracks if not streaming
        const tracks = mediaStreamRef.current?.getTracks();
        tracks?.forEach(track => track.stop());
      }
    };
  }, []);

  return (
    <IonPage>
      <IonContent className="ion-padding">
        <h1>Go Live</h1>
        <IonText>
          <p>Click "Start Streaming" to begin your broadcast. This will use your device's camera and microphone.</p>
          {Capacitor.getPlatform() !== 'android' && (
            <p style={{ color: 'orange' }}>Warning: Publisher is only functional on an Android device.</p>
          )}
        </IonText>

        {/* Error Alert */}
        <IonAlert
          isOpen={!!error}
          onDidDismiss={() => setError(null)}
          header={'Error'}
          message={error || ''}
          buttons={['OK']}
        />

        <video 
          ref={videoRef} 
          autoPlay 
          playsInline 
          muted
          style={{ 
            width: '100%', 
            maxWidth: '400px',
            height: 'auto',
            borderRadius: '8px',
            marginTop: '16px',
            backgroundColor: '#000'
          }}
        />

        {/* <IonButton 
          expand="block" 
          onClick={switchCamera} 
          disabled={isStreaming}
          color="secondary"
          className="ion-margin-top"
        >
          Switch to {useFrontCamera ? 'Back' : 'Front'}s Camera
        </IonButton> */}

        <IonButton 
          expand="block" 
          onClick={startBroadcasting} 
          disabled={!isReady || isStreaming}
          className="ion-margin-top"
        >
          {isStreaming ? 'Streaming...' : (isReady ? 'Start Streaming' : 'Preparing camera and microphone...')}
        </IonButton>
        
        <IonButton 
          expand="block" 
          color="danger" 
          onClick={stopBroadcasting} 
          disabled={!isStreaming}
          className="ion-margin-top"
        >
          Stop Streaming
        </IonButton>

        <IonButton expand="block" routerLink="/viewer" className="ion-margin-top">
          Go to Viewer
        </IonButton>
      </IonContent>
    </IonPage>
  );
};

export default Publisher;