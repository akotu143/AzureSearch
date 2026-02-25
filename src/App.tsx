import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Login } from './pages/Login';
import { Signup } from './pages/Signup';
import { Verify } from './pages/Verify';
import { Dashboard } from './pages/Dashboard';
import { SessionConfig } from './pages/SessionConfig';
import { VoiceSession } from './pages/VoiceSession';
import { VoiceTextSession } from './pages/VoiceTextSession';
import { VoiceTextSlidesSession } from './pages/VoiceTextSlidesSession';
import { History } from './pages/History';
import { Profile } from './pages/Profile';
import { ContentManagement } from './pages/ContentManagement';
import { AdminSettings } from './pages/AdminSettings';

function App() {
  return (
    <Router>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/verify" element={<Verify />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/session-config"
            element={
              <ProtectedRoute>
                <SessionConfig />
              </ProtectedRoute>
            }
          />
          <Route
            path="/voice-session"
            element={
              <ProtectedRoute>
                <VoiceSession />
              </ProtectedRoute>
            }
          />
          <Route
            path="/voice-text-session"
            element={
              <ProtectedRoute>
                <VoiceTextSession />
              </ProtectedRoute>
            }
          />
          <Route
            path="/voice-text-slides-session"
            element={
              <ProtectedRoute>
                <VoiceTextSlidesSession />
              </ProtectedRoute>
            }
          />
          <Route
            path="/history"
            element={
              <ProtectedRoute>
                <History />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/content"
            element={
              <ProtectedRoute>
                <ContentManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin-settings"
            element={
              <ProtectedRoute>
                <AdminSettings />
              </ProtectedRoute>
            }
          />
          <Route path="/" element={<Navigate to="/login" />} />
        </Routes>
      </AuthProvider>
    </Router>
  );
}

export default App;
