import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Mic, MicOff, StopCircle, Clock, VolumeX, Send, X, Pause, Play, Image as ImageIcon } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { SlideViewer } from '../components/SlideViewer';

type Message = {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
};

export function VoiceTextSlidesSession() {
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
  const [draftQuestion, setDraftQuestion] = useState('');
  const [currentAudio, setCurrentAudio] = useState<HTMLAudioElement | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentSlide, setCurrentSlide] = useState<string | null>(null);
  const [currentSlideTitle, setCurrentSlideTitle] = useState<string | null>(null);
  const [lastAudioUrl, setLastAudioUrl] = useState<string | null>(null);
  // NEW – prepared for later steps
  const [lectureParagraphs, setLectureParagraphs] = useState<string[]>([]);
  const [activeParagraphIndex, setActiveParagraphIndex] = useState<number>(-1);


  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const draftInputRef = useRef<HTMLInputElement>(null);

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

    const welcomeMessage = `Hello! I'm Prasad, your AI Architect. I'm here to discuss ${config.topic} at a ${config.depthLevel} level. We have ${config.duration} minutes for this session. I'll show you relevant visual explanations as we discuss. What would you like to explore?`;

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
        await transcribeAudio(audioBlob);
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

  const transcribeAudio = async (audioBlob: Blob) => {
    setIsProcessing(true);

    try {
      const formData = new FormData();
      formData.append('audio', audioBlob, 'audio.webm');
      formData.append('transcribeOnly', 'true');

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
        throw new Error(`Request failed with status ${response.status}`);
      }

      const data = await response.json();
      const transcript = data.transcript || '';

      setDraftQuestion(transcript);
      draftInputRef.current?.focus();
    } catch (error) {
      console.error('Error transcribing audio:', error);
      alert('Failed to transcribe audio. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAskPrasad = async () => {
    if (!draftQuestion.trim() || isProcessing || isSpeaking) return;

    stopSpeaking();

    const userMessage = draftQuestion.trim();
    setMessages((prev) => [
      ...prev,
      { role: 'user', content: userMessage, timestamp: new Date() },
    ]);

    if (sessionId) {
      await supabase.from('messages').insert({
        session_id: sessionId,
        role: 'user',
        content_text: userMessage,
      });
    }

    setDraftQuestion('');
    setIsProcessing(true);

    try {
      const formData = new FormData();
      formData.append('question', userMessage);
      formData.append('topic', config.topic);
      formData.append('depthLevel', config.depthLevel);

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
        throw new Error(`Request failed with status ${response.status}`);
      }

      const answerB64 = response.headers.get('X-Answer') || '';
      const answerText = answerB64 ? decodeURIComponent(escape(atob(answerB64))) : '';

      const slideUrl = response.headers.get('X-Slide-Image');
      const slideTitle = response.headers.get('X-Slide-Title');

      if (slideUrl) {
        setCurrentSlide(slideUrl);
        setCurrentSlideTitle(slideTitle || 'Visual Explanation');
      } else {
        setCurrentSlide(null);
        setCurrentSlideTitle(null);
      }

      if (answerText) {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: answerText, timestamp: new Date() },
        ]);
      if (answerText) {
          const paragraphs = answerText
            .split('\n')
            .map(p => p.trim())
            .filter(Boolean);
        
          setLectureParagraphs(paragraphs);
          setActiveParagraphIndex(0); // default, not used yet
        }
        if (sessionId) {
          await supabase.from('messages').insert({
            session_id: sessionId,
            role: 'assistant',
            content_text: answerText,
          });
        }
      }

      setIsProcessing(false);

      const contentType = response.headers.get('content-type');
      if (contentType?.includes('audio/mpeg')) {
        const audioBuffer = await response.arrayBuffer();
        const audioBlob = new Blob([audioBuffer], { type: 'audio/mpeg' });
        const audioUrl = URL.createObjectURL(audioBlob);
        setLastAudioUrl(audioUrl);
        const audio = new Audio(audioUrl);

        setCurrentAudio(audio);
        setIsSpeaking(true);
        setIsPaused(false);

        audio.onended = () => {
          setIsSpeaking(false);
          setCurrentAudio(null);
          setIsPaused(false);
        };

        audio.onerror = () => {
          setIsSpeaking(false);
          setCurrentAudio(null);
          setIsPaused(false);
        };

        audio.play();
      }
    } catch (error) {
      console.error('Error processing question:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `ERROR: ${errorMessage}`, timestamp: new Date() },
      ]);
      setIsProcessing(false);
    }
  };

  const handleClear = () => {
    stopSpeaking();
    setDraftQuestion('');
    draftInputRef.current?.focus();
  };

  const togglePause = () => {
    if (!currentAudio) return;

    if (isPaused) {
      currentAudio.play();
      setIsPaused(false);
    } else {
      currentAudio.pause();
      setIsPaused(true);
    }
  };

  const stopSpeaking = () => {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio.currentTime = 0;
      setCurrentAudio(null);
      setIsSpeaking(false);
      setIsPaused(false);
    }
  };

  const handleReplay = () => {
    if (!lastAudioUrl) return;

    const audio = new Audio(lastAudioUrl);
    setCurrentAudio(audio);
    setIsSpeaking(true);
    setIsPaused(false);

    audio.onended = () => {
      setIsSpeaking(false);
      setCurrentAudio(null);
      setIsPaused(false);
    };

    audio.onerror = () => {
      setIsSpeaking(false);
      setCurrentAudio(null);
      setIsPaused(false);
    };

    audio.play();
  };

  const endSession = async () => {
    if (!sessionId) return;

    if (currentAudio) {
      currentAudio.pause();
      setCurrentAudio(null);
    }

    setLastAudioUrl(null);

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

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAskPrasad();
    }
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
                {config.depthLevel.charAt(0).toUpperCase() + config.depthLevel.slice(1)} Level - With Visual Explanations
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

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-3 gap-6 overflow-y-auto">
        <div className="col-span-2 flex flex-col">
          <div className="bg-white rounded-2xl shadow-xl p-6 mb-6">
            <div className="space-y-4 max-h-[600px] overflow-y-auto">
                {/* NEW: Lecture text panel (safe, read-only) */}
                  {lectureParagraphs.length > 0 && (
                    <div className="mb-6 bg-gray-50 border border-gray-200 rounded-xl p-4 max-h-[280px] overflow-y-auto">
                      {lectureParagraphs.map((para, idx) => (
                        <p
                          key={idx}
                          className={`mb-4 text-sm leading-relaxed transition-colors ${
                            idx === activeParagraphIndex
                              ? 'bg-blue-100 border-l-4 border-blue-500 pl-3'
                              : 'text-gray-700'
                          }`}
                        >
                          {para}
                        </p>
                      ))}
                    </div>
                  )}
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[75%] p-4 rounded-2xl ${
                      message.role === 'user'
                        ? 'bg-blue-600 text-white rounded-br-sm'
                        : 'bg-gray-100 text-gray-900 rounded-bl-sm'
                    }`}
                  >
                    <p className="text-xs font-semibold mb-2 opacity-80">
                      {message.role === 'user' ? 'You' : 'Prasad AI'}
                    </p>
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
                    <p className="text-xs mt-2 opacity-60">
                      {message.timestamp.toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              ))}
              {isProcessing && (
                <div className="flex justify-start">
                  <div className="bg-gray-100 p-4 rounded-2xl rounded-bl-sm">
                    <p className="text-xs font-semibold mb-2 text-gray-600">Prasad AI</p>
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
            <div className="space-y-4">
              {isRecording && (
                <div className="flex flex-col items-center justify-center space-y-3 py-4 bg-gradient-to-r from-red-50 to-orange-50 rounded-lg border-2 border-red-300 animate-pulse">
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
                  <div className="text-center">
                    <span className="text-red-600 font-bold text-lg">Recording your voice...</span>
                    <p className="text-sm text-gray-600 mt-1">Click the red microphone button below to finish</p>
                  </div>
                </div>
              )}

              <div className="flex items-end space-x-3">
                <div className="relative flex-shrink-0">
                  <button
                    onClick={isRecording ? stopRecording : startRecording}
                    disabled={isProcessing || isSpeaking}
                    className={`p-4 rounded-full transition-all transform hover:scale-105 ${
                      isRecording
                        ? 'bg-red-600 hover:bg-red-700 animate-pulse shadow-lg shadow-red-300'
                        : 'bg-blue-600 hover:bg-blue-700'
                    } ${isProcessing || isSpeaking ? 'opacity-50 cursor-not-allowed' : ''}`}
                    title={isRecording ? 'Click to stop recording' : 'Start recording'}
                  >
                    {isRecording ? (
                      <MicOff className="w-6 h-6 text-white" />
                    ) : (
                      <Mic className="w-6 h-6 text-white" />
                    )}
                  </button>
                  {isRecording && (
                    <div className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full animate-ping"></div>
                  )}
                </div>

                <div className="flex-1">
                  <input
                    ref={draftInputRef}
                    type="text"
                    value={draftQuestion}
                    onChange={(e) => setDraftQuestion(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Type your question or use voice..."
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
                    disabled={isProcessing || isRecording}
                  />
                </div>

                {draftQuestion && (
                  <button
                    onClick={handleClear}
                    disabled={isProcessing}
                    className="flex-shrink-0 p-4 rounded-lg bg-gray-200 hover:bg-gray-300 transition-colors disabled:opacity-50"
                    title="Clear"
                  >
                    <X className="w-6 h-6 text-gray-700" />
                  </button>
                )}

                {isSpeaking ? (
                  <div className="flex-shrink-0 flex items-center space-x-3">
                    <div className="flex items-center space-x-2">
                      <div className="flex space-x-1">
                        <div className="w-2 h-2 bg-green-600 rounded-full animate-pulse"></div>
                        <div className="w-2 h-2 bg-green-600 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }}></div>
                        <div className="w-2 h-2 bg-green-600 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }}></div>
                      </div>
                      <span className="text-green-600 font-semibold whitespace-nowrap">
                        {isPaused ? 'Audio paused' : 'Prasad AI is speaking...'}
                      </span>
                    </div>
                    <button
                      onClick={togglePause}
                      className="flex items-center space-x-2 bg-blue-600 text-white px-4 py-3 rounded-lg hover:bg-blue-700 transition-all transform hover:scale-105"
                      title={isPaused ? 'Resume audio' : 'Pause audio'}
                    >
                      {isPaused ? (
                        <>
                          <Play className="w-5 h-5" />
                          <span className="font-semibold">Resume</span>
                        </>
                      ) : (
                        <>
                          <Pause className="w-5 h-5" />
                          <span className="font-semibold">Pause</span>
                        </>
                      )}
                    </button>
                    <button
                      onClick={stopSpeaking}
                      className="flex items-center space-x-2 bg-red-600 text-white px-4 py-3 rounded-lg hover:bg-red-700 transition-all transform hover:scale-105"
                      title="Stop audio"
                    >
                      <VolumeX className="w-5 h-5" />
                      <span className="font-semibold">Stop</span>
                    </button>
                  </div>
                ) : (
                  <>
                    {lastAudioUrl && (
                      <button
                        onClick={handleReplay}
                        disabled={isProcessing}
                        className="flex-shrink-0 flex items-center space-x-2 bg-purple-600 text-white px-4 py-3 rounded-lg hover:bg-purple-700 transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Replay last audio"
                      >
                        <Play className="w-5 h-5" />
                        <span className="font-semibold">Replay</span>
                      </button>
                    )}
                    <button
                      onClick={handleAskPrasad}
                      disabled={!draftQuestion.trim() || isProcessing}
                      className="flex-shrink-0 flex items-center space-x-2 bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Ask Prasad"
                    >
                      <Send className="w-5 h-5" />
                      <span className="font-semibold">Ask Prasad</span>
                    </button>
                  </>
                )}
              </div>

              <p className="text-xs text-gray-500 text-center">
                {isProcessing ? 'Processing your question...' : 'Press Enter to send or click the mic to speak'}
              </p>
            </div>
          </div>
        </div>

        <div className="col-span-1 bg-white rounded-2xl shadow-xl overflow-hidden flex flex-col sticky top-8 max-h-[calc(100vh-150px)]">
          <div className="px-4 py-3 border-b border-gray-200">
            <h3 className="text-lg font-bold text-gray-800 flex items-center space-x-2">
              <ImageIcon className="w-5 h-5 text-blue-600" />
              <span>Visual Explanation</span>
            </h3>
          </div>

          <div className="flex-1 overflow-y-auto">
            {currentSlide ? (
              <div className="flex flex-col min-h-0">
                <SlideViewer
                  imageUrl={currentSlide}
                  title={currentSlideTitle || 'Visual Explanation'}
                />
              </div>
            ) : (
              <div className="flex items-center justify-center text-gray-400 p-4 min-h-full">
                <div className="text-center">
                  <ImageIcon className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No slide yet</p>
                  <p className="text-xs mt-1">Slide will appear as Prasad explains</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
