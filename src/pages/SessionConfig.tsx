import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Clock, BookOpen, Target, ArrowRight, ArrowLeft, Mic, MessageSquare, Presentation } from 'lucide-react';

const TOPICS = [
  'Cloud Architecture',
  'Microservices',
  'Digital Transformation',
  'Security Architecture',
  'DevOps & CI/CD',
  'Data Architecture',
  'API Design',
  'Azure AI',
  'Enterprise Integration',
  'Performance Optimization',
];

const DEPTH_LEVELS = [
  { value: 'basic', label: 'Basic', description: 'High-level overview with simple explanations' },
  { value: 'intermediate', label: 'Intermediate', description: 'Technical details with practical examples' },
  { value: 'advanced', label: 'Advanced', description: 'Deep dive into architectural patterns and trade-offs' },
];

const DURATIONS = [15, 30, 45, 60];

const SESSION_MODES = [
  { value: 'voice-only', label: 'Voice Only', description: 'Pure voice conversation with Prasad AI', icon: Mic },
  { value: 'voice-text', label: 'Voice + Text', description: 'Voice input with text editing and chat view', icon: MessageSquare },
  { value: 'voice-text-slides', label: 'Voice + Text + Slides', description: 'Full experience with voice, text chat, and visual explanations', icon: Presentation },
];

export function SessionConfig() {
  const [topic, setTopic] = useState('');
  const [depthLevel, setDepthLevel] = useState<'basic' | 'intermediate' | 'advanced'>('intermediate');
  const [duration, setDuration] = useState(30);
  const [sendToManager, setSendToManager] = useState(true);
  const [notes, setNotes] = useState('');
  const [sessionMode, setSessionMode] = useState<'voice-only' | 'voice-text' | 'voice-text-slides'>('voice-text');
  const [showTopicAlert, setShowTopicAlert] = useState(false);
  const { profile } = useAuth();
  const navigate = useNavigate();

  const handleStart = () => {
    if (!topic) {
      setShowTopicAlert(true);
      setTimeout(() => setShowTopicAlert(false), 3000);
      return;
    }

    const config = {
      topic,
      depthLevel,
      duration,
      sendToManager,
      notes,
    };

    let route = '/voice-text-session';
    if (sessionMode === 'voice-only') {
      route = '/voice-session';
    } else if (sessionMode === 'voice-text-slides') {
      route = '/voice-text-slides-session';
    }

    navigate(route, { state: config });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100">
      <nav className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <button
              onClick={() => navigate('/dashboard')}
              className="flex items-center space-x-2 text-gray-600 hover:text-gray-900 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>Back to Dashboard</span>
            </button>
            <h1 className="text-xl font-bold text-gray-900">Configure Session</h1>
            <div className="w-32"></div>
          </div>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {showTopicAlert && (
          <div className="mb-6 bg-gradient-to-r from-orange-500 to-red-500 text-white px-6 py-4 rounded-xl shadow-lg animate-bounce flex items-center justify-center space-x-3">
            <BookOpen className="w-6 h-6" />
            <p className="text-lg font-semibold">Please select a topic to continue</p>
          </div>
        )}
        <div className="bg-white rounded-2xl shadow-xl p-8">
          <h2 className="text-3xl font-bold text-gray-900 mb-2">Set Up Your Voice Session</h2>
          <p className="text-gray-600 mb-8">Customize your learning experience with Prasad AI Architect</p>

          <div className="space-y-8">
            <div>
              <label className="text-lg font-semibold text-gray-900 mb-4 block">
                Session Mode
              </label>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {SESSION_MODES.map((mode) => {
                  const Icon = mode.icon;
                  return (
                    <button
                      key={mode.value}
                      onClick={() => setSessionMode(mode.value as any)}
                      className={`p-6 rounded-lg border-2 transition-all text-left ${
                        sessionMode === mode.value
                          ? 'border-blue-600 bg-blue-50'
                          : 'border-gray-200 hover:border-blue-300'
                      }`}
                    >
                      <div className="flex items-center space-x-3 mb-2">
                        <Icon className={`w-6 h-6 ${sessionMode === mode.value ? 'text-blue-600' : 'text-gray-600'}`} />
                        <div className={`text-lg font-bold ${sessionMode === mode.value ? 'text-blue-600' : 'text-gray-900'}`}>
                          {mode.label}
                        </div>
                      </div>
                      <p className="text-sm text-gray-600">{mode.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="flex items-center space-x-2 text-lg font-semibold text-gray-900 mb-4">
                <BookOpen className="w-5 h-5 text-blue-600" />
                <span>Select Topic</span>
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {TOPICS.map((t) => (
                  <button
                    key={t}
                    onClick={() => setTopic(t)}
                    className={`p-4 rounded-lg border-2 transition-all text-left ${
                      topic === t
                        ? 'border-blue-600 bg-blue-50 font-semibold'
                        : 'border-gray-200 hover:border-blue-300'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="flex items-center space-x-2 text-lg font-semibold text-gray-900 mb-4">
                <Target className="w-5 h-5 text-blue-600" />
                <span>Depth Level</span>
              </label>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {DEPTH_LEVELS.map((level) => (
                  <button
                    key={level.value}
                    onClick={() => setDepthLevel(level.value as any)}
                    className={`p-6 rounded-lg border-2 transition-all text-center ${
                      depthLevel === level.value
                        ? 'border-blue-600 bg-blue-50'
                        : 'border-gray-200 hover:border-blue-300'
                    }`}
                  >
                    <div className={`text-xl font-bold mb-2 ${depthLevel === level.value ? 'text-blue-600' : 'text-gray-900'}`}>
                      {level.label}
                    </div>
                    <p className="text-sm text-gray-600">{level.description}</p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="flex items-center space-x-2 text-lg font-semibold text-gray-900 mb-4">
                <Clock className="w-5 h-5 text-blue-600" />
                <span>Session Duration</span>
              </label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {DURATIONS.map((d) => (
                  <button
                    key={d}
                    onClick={() => setDuration(d)}
                    className={`p-4 rounded-lg border-2 transition-all text-center ${
                      duration === d
                        ? 'border-blue-600 bg-blue-50 font-semibold'
                        : 'border-gray-200 hover:border-blue-300'
                    }`}
                  >
                    {d} minutes
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-lg font-semibold text-gray-900 mb-4 block">
                Additional Notes (Optional)
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any specific areas you'd like to focus on within this topic?"
                className="w-full p-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                rows={3}
              />
            </div>

            {profile && (
              <div className="bg-slate-50 p-6 rounded-lg">
                <label className="flex items-center space-x-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendToManager}
                    onChange={(e) => setSendToManager(e.target.checked)}
                    className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                  />
                  <div>
                    <div className="font-semibold text-gray-900">Send summary to my manager</div>
                    <div className="text-sm text-gray-600">
                      A summary of this session will be sent to {profile.reporting_manager_email}
                    </div>
                  </div>
                </label>
              </div>
            )}

            <button
              onClick={handleStart}
              className="w-full bg-blue-600 text-white py-4 rounded-lg font-semibold text-lg hover:bg-blue-700 transition-colors flex items-center justify-center space-x-2"
            >
              <span>Start Voice Session</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
