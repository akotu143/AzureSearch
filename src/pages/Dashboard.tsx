import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Mic, Clock, BookOpen, LogOut, Settings, Users, FileText } from 'lucide-react';

export function Dashboard() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [verificationStatus, setVerificationStatus] = useState<'pending' | 'verified' | 'checking'>('checking');

  useEffect(() => {
    if (!profile) return;

    if (profile.manager_verified) {
      setVerificationStatus('verified');
    } else {
      setVerificationStatus('pending');
    }
  }, [profile]);

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  if (!profile) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (verificationStatus === 'pending') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center p-4">
        <div className="max-w-2xl w-full bg-white rounded-2xl shadow-xl p-8">
          <div className="text-center">
            <div className="bg-yellow-100 p-4 rounded-full inline-block mb-4">
              <Clock className="w-12 h-12 text-yellow-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Verification Pending</h2>
            <p className="text-gray-600 mb-6">
              Your account is awaiting verification from your reporting manager ({profile.reporting_manager_email}).
            </p>
            <p className="text-sm text-gray-500 mb-8">
              We've sent them an email to confirm they supervise you. Once verified, you'll have full access to the platform.
            </p>
            <button
              onClick={handleSignOut}
              className="bg-gray-600 text-white px-6 py-2 rounded-lg font-semibold hover:bg-gray-700 transition-colors"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100">
      <nav className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="bg-blue-600 p-2 rounded-lg">
                <Mic className="w-6 h-6 text-white" />
              </div>
              <h1 className="text-xl font-bold text-gray-900">Prasad AI Architect</h1>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-600">{profile.full_name}</span>
              <button
                onClick={handleSignOut}
                className="flex items-center space-x-2 text-gray-600 hover:text-gray-900 transition-colors"
              >
                <LogOut className="w-5 h-5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-gray-900 mb-2">Welcome back, {profile.full_name}!</h2>
          <p className="text-gray-600">Ready to start your interactive voice training session?</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <button
            onClick={() => navigate('/session-config')}
            className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-all transform hover:-translate-y-1 text-left group"
          >
            <div className="bg-blue-100 p-4 rounded-lg inline-block mb-4 group-hover:bg-blue-600 transition-colors">
              <Mic className="w-8 h-8 text-blue-600 group-hover:text-white transition-colors" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Start New Session</h3>
            <p className="text-gray-600">Configure and begin an interactive voice training session with Prasad AI</p>
          </button>

          <button
            onClick={() => navigate('/history')}
            className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-all transform hover:-translate-y-1 text-left group"
          >
            <div className="bg-green-100 p-4 rounded-lg inline-block mb-4 group-hover:bg-green-600 transition-colors">
              <BookOpen className="w-8 h-8 text-green-600 group-hover:text-white transition-colors" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Session History</h3>
            <p className="text-gray-600">Review past sessions, transcripts, and summaries</p>
          </button>

          {profile.role === 'admin' && (
            <button
              onClick={() => navigate('/content')}
              className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-all transform hover:-translate-y-1 text-left group"
            >
              <div className="bg-orange-100 p-4 rounded-lg inline-block mb-4 group-hover:bg-orange-600 transition-colors">
                <FileText className="w-8 h-8 text-orange-600 group-hover:text-white transition-colors" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">Content Management</h3>
              <p className="text-gray-600">Upload and manage knowledge base content</p>
            </button>
          )}

          {profile.role === 'admin' && (
            <button
              onClick={() => navigate('/admin-settings')}
              className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-all transform hover:-translate-y-1 text-left group"
            >
              <div className="bg-purple-100 p-4 rounded-lg inline-block mb-4 group-hover:bg-purple-600 transition-colors">
                <Settings className="w-8 h-8 text-purple-600 group-hover:text-white transition-colors" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">Admin Settings</h3>
              <p className="text-gray-600">Configure system settings and notifications</p>
            </button>
          )}

          <button
            onClick={() => navigate('/profile')}
            className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-all transform hover:-translate-y-1 text-left group"
          >
            <div className="bg-slate-100 p-4 rounded-lg inline-block mb-4 group-hover:bg-slate-600 transition-colors">
              <Users className="w-8 h-8 text-slate-600 group-hover:text-white transition-colors" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Profile Settings</h3>
            <p className="text-gray-600">Update your profile and preferences</p>
          </button>
        </div>
      </main>
    </div>
  );
}
