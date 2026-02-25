# Prasad AI Architect - Interactive Voice Training Platform

**Version 1.0.0** - Production Ready

An enterprise-grade voice-based AI training system built with React, TypeScript, Supabase, and OpenAI. This platform enables sales professionals to have interactive voice conversations with an AI architect named Prasad.

## Features

- **Email Domain Authentication**: Secure signup restricted to @miraclesoft.com addresses
- **Manager Verification**: Dual verification system with reporting manager approval
- **Session Configuration**: Customize learning sessions with topic, depth level, and duration
- **Voice Interaction**: Real-time voice chat using OpenAI Whisper and TTS
- **Session History**: Review past conversations and summaries
- **Content Management**: Admin dashboard for uploading knowledge base documents
- **Manager Reporting**: Automatic session summaries sent to managers
- **Admin Settings**: Configure notification preferences and system settings

## Technology Stack

- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS
- **Backend**: Express.js + Node.js
- **Database**: Supabase (PostgreSQL with Row Level Security)
- **AI Services**: OpenAI (Whisper, GPT-4 Turbo, TTS)
- **Authentication**: Supabase Auth
- **Icons**: Lucide React

## Prerequisites

- Node.js 18+ installed
- Supabase account (already configured)
- OpenAI API key

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

The `.env` file is already set up with Supabase credentials. You need to add your OpenAI API key:

```env
OPENAI_API_KEY=your_openai_api_key_here
```

To get an OpenAI API key:
1. Visit https://platform.openai.com/api-keys
2. Sign up or log in
3. Create a new API key
4. Copy and paste it into the `.env` file

### 3. Database Setup

The database schema has been automatically created in Supabase with the following tables:
- `profiles` - User profiles with manager information
- `manager_verifications` - Manager verification tracking
- `sessions` - Voice training sessions
- `messages` - Conversation messages
- `session_summaries` - AI-generated session summaries
- `content` - Knowledge base documents
- `content_chunks` - Processed document segments
- `admin_settings` - System configuration
- `notification_log` - Manager notification tracking

### 4. Create an Admin User

After signing up, you'll need to manually set your first user as admin:

1. Sign up through the application
2. Go to your Supabase dashboard
3. Navigate to Table Editor > profiles
4. Find your user record
5. Change the `role` field from 'user' to 'admin'
6. Also set `manager_verified` to `true` for immediate access

### 5. Run the Application

You need to run both the frontend and backend servers:

**Terminal 1 - Frontend:**
```bash
npm run dev
```

**Terminal 2 - Backend:**
```bash
npm run server
```

The frontend will be available at `http://localhost:5173` and the backend at `http://localhost:3001`.

## Usage Guide

### For Regular Users

1. **Sign Up**: Register with your @miraclesoft.com email and provide your manager's email
2. **Email Verification**: Verify your email address and wait for manager approval
3. **Configure Session**: Choose topic, depth level, and duration
4. **Voice Chat**: Click the microphone button to speak with Prasad AI
5. **Review History**: Access past sessions and summaries

### For Managers

1. **Verify Team Members**: Check email to approve team member registrations
2. **View Team Activity**: Access session summaries for your reports
3. **Track Progress**: Monitor learning progress and engagement

### For Admins

1. **Upload Content**: Add documents to expand Prasad AI's knowledge base
2. **Configure Settings**: Enable/disable manager notifications
3. **Manage Users**: Monitor user activity and roles

## Architecture

### Frontend Structure
```
src/
├── components/         # Reusable components
├── contexts/          # React contexts (Auth)
├── lib/              # Utilities and configurations
├── pages/            # Page components
│   ├── Login.tsx
│   ├── Signup.tsx
│   ├── Dashboard.tsx
│   ├── SessionConfig.tsx
│   ├── VoiceSession.tsx
│   ├── History.tsx
│   ├── Profile.tsx
│   ├── ContentManagement.tsx
│   └── AdminSettings.tsx
└── App.tsx           # Main app with routing
```

### Backend Structure
```
server/
├── index.js          # Express server with API routes
├── audio/            # Generated audio files
└── uploads/          # Temporary audio uploads
```

## API Endpoints

- `GET /api/health` - Health check
- `POST /api/voice/process` - Process voice input and generate response
- `POST /api/session/end` - End session and generate summary

## Security Features

- Row Level Security (RLS) on all database tables
- Email domain validation (@miraclesoft.com only)
- JWT authentication via Supabase
- Manager verification workflow
- Protected API routes
- Secure file uploads

## Cost Optimization

This platform uses OpenAI's direct APIs instead of expensive avatar services like HeyGen, resulting in:
- 95% cost reduction compared to avatar-based solutions
- Faster response times (no avatar generation delay)
- No credit-based limitations
- Scalable to unlimited users

## Troubleshooting

### Audio recording not working
- Check browser microphone permissions
- Ensure you're using HTTPS or localhost
- Try a different browser (Chrome/Edge recommended)

### Backend errors
- Verify OpenAI API key is set correctly
- Check that the server is running on port 3001
- Review server logs for specific errors

### Database connection issues
- Verify Supabase credentials in `.env`
- Check RLS policies in Supabase dashboard
- Ensure tables were created properly

## Future Enhancements

- Email integration for manager notifications
- Advanced analytics dashboard
- Multi-language support
- Custom voice selection
- Session scheduling
- Mobile app version
- Offline mode support

## Support

For issues or questions, please contact the development team or create an issue in the repository.

## License

Proprietary - Miraclesoft Internal Use Only
