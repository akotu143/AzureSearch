import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { ArrowLeft, Settings, Save } from 'lucide-react';

export function AdminSettings() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [enableNotifications, setEnableNotifications] = useState(true);
  const [notificationFrequency, setNotificationFrequency] = useState('immediate');
  const [defaultSendToManager, setDefaultSendToManager] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile?.role !== 'admin') {
      navigate('/dashboard');
      return;
    }
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    const { data, error } = await supabase
      .from('admin_settings')
      .select('*');

    if (!error && data) {
      data.forEach((setting) => {
        switch (setting.key) {
          case 'enable_manager_notifications':
            setEnableNotifications(setting.value === 'true');
            break;
          case 'notification_frequency':
            setNotificationFrequency(setting.value);
            break;
          case 'default_send_to_manager':
            setDefaultSendToManager(setting.value === 'true');
            break;
        }
      });
    }
    setLoading(false);
  };

  const handleSave = async () => {
    setSaving(true);

    try {
      await supabase.from('admin_settings').upsert([
        {
          key: 'enable_manager_notifications',
          value: enableNotifications.toString(),
          description: 'Enable or disable manager notifications globally',
          updated_by: profile?.id,
        },
        {
          key: 'notification_frequency',
          value: notificationFrequency,
          description: 'Notification frequency: immediate, daily, weekly',
          updated_by: profile?.id,
        },
        {
          key: 'default_send_to_manager',
          value: defaultSendToManager.toString(),
          description: 'Default value for send to manager checkbox',
          updated_by: profile?.id,
        },
      ]);

      alert('Settings saved successfully!');
    } catch (error) {
      console.error('Error saving settings:', error);
      alert('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading settings...</p>
        </div>
      </div>
    );
  }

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
            <h1 className="text-xl font-bold text-gray-900">Admin Settings</h1>
            <div className="w-32"></div>
          </div>
        </div>
      </nav>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white rounded-2xl shadow-xl p-8">
          <div className="flex items-center space-x-3 mb-6">
            <Settings className="w-8 h-8 text-blue-600" />
            <h2 className="text-2xl font-bold text-gray-900">System Configuration</h2>
          </div>

          <div className="space-y-8">
            <div className="pb-6 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Manager Notifications</h3>

              <div className="space-y-4">
                <label className="flex items-center space-x-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableNotifications}
                    onChange={(e) => setEnableNotifications(e.target.checked)}
                    className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                  />
                  <div>
                    <div className="font-semibold text-gray-900">Enable Manager Notifications</div>
                    <div className="text-sm text-gray-600">
                      Allow the system to send session summaries to reporting managers
                    </div>
                  </div>
                </label>

                {enableNotifications && (
                  <div className="ml-8 space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Notification Frequency
                      </label>
                      <select
                        value={notificationFrequency}
                        onChange={(e) => setNotificationFrequency(e.target.value)}
                        className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="immediate">Immediate - Send after each session</option>
                        <option value="daily">Daily Digest - Send once per day</option>
                        <option value="weekly">Weekly Summary - Send once per week</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="pb-6 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Session Defaults</h3>

              <label className="flex items-center space-x-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={defaultSendToManager}
                  onChange={(e) => setDefaultSendToManager(e.target.checked)}
                  className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                />
                <div>
                  <div className="font-semibold text-gray-900">Default "Send to Manager" Setting</div>
                  <div className="text-sm text-gray-600">
                    Pre-check the "Send summary to manager" option when users configure sessions
                  </div>
                </div>
              </label>
            </div>

            <button
              onClick={handleSave}
              disabled={saving}
              className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-5 h-5" />
              <span>{saving ? 'Saving...' : 'Save Settings'}</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
