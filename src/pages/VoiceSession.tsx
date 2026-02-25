import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Mic, MicOff, StopCircle, Clock, VolumeX } from 'lucide-react';
import { supabase } from '../lib/supabase';

type Message = {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
};

export function VoiceSession() {
  const location = useLocation();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const config = location.state as any;

  const [messages, setMessages] = useState<Message[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [timeRemaining, setTimeRemaining] = useState(config?.duration * 60 || 1800);
  const [audioLevel, setAudioLevel] = useState(0);
  const [currentAudio, setCurrentAudio] = useState<HTMLAudioElement | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!config) {
      navigate('/session-config');
      return;
    }

    createSession();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          endSession();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const createSession = async () => {
    if (!profile) return;

    const { data, error } = await supabase
      .from('sessions')
      .insert({
        user_id: profile.id,
        topic: config.topic,
        depth_level: config.depthLevel,
        duration_minutes: config.duration,
        send_to_manager: config.sendToManager,
        configuration_json: config,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating session:', error);
      alert('Failed to create session');
      navigate('/dashboard');
      return;
    }

    setSessionId(data.id);

    const welcomeMessage = `Hello! I'm Prasad, your AI Architect. I'm here to discuss ${config.topic} at a ${config.depthLevel} level. We have ${config.duration} minutes for this session. What would you like to explore?`;

    setMessages([{ role: 'assistant', content: welcomeMessage, timestamp: new Date() }]);

    await supabase.from('messages').insert({
      session_id: data.id,
      role: 'assistant',
      content_text: welcomeMessage,
    });
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      const audioContext = new AudioContext();
      const analyser = audioContext.createAnalyser();
      const microphone = audioContext.createMediaStreamSource(stream);
      microphone.connect(analyser);
      analyser.fftSize = 256;
      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      const updateAudioLevel = () => {
        analyser.getByteFrequencyData(dataArray);
        const average = dataArray.reduce((a, b) => a + b) / bufferLength;
        setAudioLevel(average / 255);
        if (isRecording) {
          requestAnimationFrame(updateAudioLevel);
        }
      };

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        stream.getTracks().forEach((track) => track.stop());
        setAudioLevel(0);
        await processAudio(audioBlob);
      };

      mediaRecorder.start();
      setIsRecording(true);
      updateAudioLevel();
    } catch (error) {
      console.error('Error starting recording:', error);
      alert('Could not access microphone. Please check permissions.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const processAudio = async (audioBlob: Blob) => {
    setIsProcessing(true);

    try {
      const formData = new FormData();
      formData.append('audio', audioBlob, 'audio.webm');

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/process-voice`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      };

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers,
        body: formData,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || `Request failed with status ${response.status}`);
      }

      const contentType = response.headers.get('content-type');

      if (contentType?.includes('audio/mpeg')) {
        const audioBuffer = await response.arrayBuffer();
        const audioBlob = new Blob([audioBuffer], { type: 'audio/mpeg' });
        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);

        setMessages((prev) => [
          ...prev,
          { role: 'user', content: '[Voice input recorded]', timestamp: new Date() },
          { role: 'assistant', content: '[Playing audio response]', timestamp: new Date() },
        ]);

        setCurrentAudio(audio);
        setIsSpeaking(true);

        audio.onended = () => {
          setIsSpeaking(false);
          setCurrentAudio(null);
        };

        audio.onerror = () => {
          setIsSpeaking(false);
          setCurrentAudio(null);
        };

        audio.play();
      } else {
        const errorText = await response.text();
        throw new Error(errorText);
      }
    } catch (error) {
      console.error('Error processing audio:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `ERROR: ${errorMessage}`, timestamp: new Date() },
      ]);
    } finally {
      setIsProcessing(false);
    }
  };

  const stopSpeaking = () => {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio.currentTime = 0;
      setCurrentAudio(null);
      setIsSpeaking(false);
    }
  };

  const endSession = async () => {
    if (!sessionId) return;

    if (currentAudio) {
      currentAudio.pause();
      setCurrentAudio(null);
    }

    await supabase
      .from('sessions')
      .update({ ended_at: new Date().toISOString() })
      .eq('id', sessionId);

    navigate('/dashboard');
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!config || !sessionId) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Starting session...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex flex-col">
      <nav className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div>
              <h1 className="text-xl font-bold text-gray-900">{config.topic}</h1>
              <p className="text-sm text-gray-600">
                {config.depthLevel.charAt(0).toUpperCase() + config.depthLevel.slice(1)} Level
              </p>
            </div>
            <div className="flex items-center space-x-4">
              <div className={`flex items-center space-x-2 ${timeRemaining < 300 ? 'text-red-600' : 'text-gray-600'}`}>
                <Clock className="w-5 h-5" />
                <span className="font-semibold">{formatTime(timeRemaining)}</span>
              </div>
              <button
                onClick={endSession}
                className="flex items-center space-x-2 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors"
              >
                <StopCircle className="w-5 h-5" />
                <span>End Session</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col">
        <div className="flex-1 bg-white rounded-2xl shadow-xl p-6 mb-6 overflow-y-auto">
          <div className="space-y-4">
            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] p-4 rounded-2xl ${
                    message.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-900'
                  }`}
                >
                  <p className="text-sm font-semibold mb-1">
                    {message.role === 'user' ? 'You' : 'Prasad AI'}
                  </p>
                  <p>{message.content}</p>
                  <p className="text-xs mt-2 opacity-70">
                    {message.timestamp.toLocaleTimeString()}
                  </p>
                </div>
              </div>
            ))}
            {isProcessing && (
              <div className="flex justify-start">
                <div className="bg-gray-100 p-4 rounded-2xl">
                  <div className="flex space-x-2">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-6">
          <div className="flex items-center justify-center space-x-6">
            {isRecording && (
              <div className="flex items-center space-x-3">
                <div className="flex items-center space-x-2">
                  {[...Array(10)].map((_, i) => (
                    <div
                      key={i}
                      className="w-1 bg-red-600 rounded-full transition-all"
                      style={{
                        height: `${Math.max(4, audioLevel * 40 * (1 - Math.abs(i - 5) / 5))}px`,
                      }}
                    />
                  ))}
                </div>
                <span className="text-red-600 font-semibold animate-pulse">Recording...</span>
              </div>
            )}

            {isSpeaking && (
              <button
                onClick={stopSpeaking}
                className="flex items-center space-x-2 bg-orange-600 text-white px-6 py-3 rounded-lg hover:bg-orange-700 transition-all transform hover:scale-105"
              >
                <VolumeX className="w-5 h-5" />
                <span className="font-semibold">Stop Speaking</span>
              </button>
            )}

            <button
              onClick={isRecording ? stopRecording : startRecording}
              disabled={isProcessing || isSpeaking}
              className={`p-6 rounded-full transition-all transform hover:scale-110 ${
                isRecording
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-blue-600 hover:bg-blue-700'
              } ${isProcessing || isSpeaking ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {isRecording ? (
                <MicOff className="w-8 h-8 text-white" />
              ) : (
                <Mic className="w-8 h-8 text-white" />
              )}
            </button>

            <div className="text-gray-600 text-sm">
              {isSpeaking ? (
                'Prasad AI is speaking...'
              ) : isProcessing ? (
                'Processing...'
              ) : isRecording ? (
                'Click to stop'
              ) : (
                'Click to speak'
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
