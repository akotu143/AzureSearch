import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { CheckCircle, XCircle, Loader2 } from 'lucide-react';

export function Verify() {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const verifyToken = async () => {
      const token = searchParams.get('token');

      if (!token) {
        setStatus('error');
        setMessage('Invalid verification link. No token provided.');
        return;
      }

      try {
        const { data: verification, error: fetchError } = await supabase
          .from('manager_verifications')
          .select('*')
          .eq('verification_token', token)
          .eq('verified', false)
          .maybeSingle();

        if (fetchError) {
          throw fetchError;
        }

        if (!verification) {
          setStatus('error');
          setMessage('This verification link is invalid or has already been used.');
          return;
        }

        const { error: updateProfileError } = await supabase
          .from('profiles')
          .update({ manager_verified: true })
          .eq('id', verification.user_id);

        if (updateProfileError) {
          throw updateProfileError;
        }

        const { error: updateVerificationError } = await supabase
          .from('manager_verifications')
          .update({
            verified: true,
            verified_at: new Date().toISOString()
          })
          .eq('id', verification.id);

        if (updateVerificationError) {
          throw updateVerificationError;
        }

        setStatus('success');
        setMessage('Employee verified successfully! They now have access to the platform.');
      } catch (error: any) {
        console.error('Verification error:', error);
        setStatus('error');
        setMessage(error.message || 'An error occurred during verification. Please try again.');
      }
    };

    verifyToken();
  }, [searchParams]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <div className="bg-white rounded-2xl shadow-xl p-8">
          <div className="flex flex-col items-center">
            {status === 'loading' && (
              <>
                <div className="bg-blue-100 p-4 rounded-full mb-4 animate-pulse">
                  <Loader2 className="w-12 h-12 text-blue-600 animate-spin" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-4">Verifying...</h2>
                <p className="text-gray-600 text-center">
                  Please wait while we process your verification.
                </p>
              </>
            )}

            {status === 'success' && (
              <>
                <div className="bg-green-100 p-4 rounded-full mb-4">
                  <CheckCircle className="w-12 h-12 text-green-600" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-4">Verification Successful!</h2>
                <p className="text-gray-600 text-center mb-6">
                  {message}
                </p>
                <button
                  onClick={() => navigate('/')}
                  className="bg-blue-600 text-white px-6 py-2 rounded-lg font-semibold hover:bg-blue-700 transition-colors"
                >
                  Go to Home
                </button>
              </>
            )}

            {status === 'error' && (
              <>
                <div className="bg-red-100 p-4 rounded-full mb-4">
                  <XCircle className="w-12 h-12 text-red-600" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-4">Verification Failed</h2>
                <p className="text-gray-600 text-center mb-6">
                  {message}
                </p>
                <button
                  onClick={() => navigate('/')}
                  className="bg-gray-600 text-white px-6 py-2 rounded-lg font-semibold hover:bg-gray-700 transition-colors"
                >
                  Go to Home
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
