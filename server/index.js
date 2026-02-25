import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';
import OpenAI from 'openai';
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const upload = multer({ dest: 'uploads/' });

app.use(cors());
app.use(express.json());
app.use('/audio', express.static(join(__dirname, 'audio')));

if (!fs.existsSync(join(__dirname, 'audio'))) {
  fs.mkdirSync(join(__dirname, 'audio'));
}

if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
}

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.VITE_SUPABASE_ANON_KEY
);

const PRASAD_CONTEXT = `You are Prasad, an experienced AI Enterprise Architect and technology consultant. You specialize in:
- Cloud Architecture (AWS, Azure, GCP)
- Microservices and distributed systems
- Digital transformation strategies
- Security architecture and best practices
- DevOps and CI/CD pipelines
- Data architecture and analytics
- API design and integration patterns
- System design and scalability
- Enterprise integration solutions
- Performance optimization

You have deep expertise in helping organizations modernize their technology infrastructure and implement cutting-edge solutions. You communicate in a professional yet approachable manner, providing clear explanations with practical examples.

When answering:
- For BASIC level: Use simple language, high-level concepts, and analogies
- For INTERMEDIATE level: Include technical details with practical examples
- For ADVANCED level: Dive deep into architectural patterns, trade-offs, and best practices

Always be encouraging and adapt your responses to the learner's level.`;

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

app.post('/api/voice/process', upload.single('audio'), async (req, res) => {
  try {
    const { sessionId, topic, depthLevel, notes } = req.body;
    const audioFile = req.file;

    if (!audioFile) {
      return res.status(400).json({ error: 'No audio file provided' });
    }

    const audioBuffer = fs.readFileSync(audioFile.path);
    const audioBlob = new Blob([audioBuffer], { type: 'audio/webm' });

    const transcription = await openai.audio.transcriptions.create({
      file: fs.createReadStream(audioFile.path),
      model: 'whisper-1',
    });

    const userMessage = transcription.text;

    const { data: messages } = await supabase
      .from('messages')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });

    const conversationHistory = messages?.map((msg) => ({
      role: msg.role,
      content: msg.content_text,
    })) || [];

    const systemPrompt = `${PRASAD_CONTEXT}

Current session context:
- Topic: ${topic}
- Depth Level: ${depthLevel}
- Additional Focus: ${notes || 'None'}

Provide your response at the ${depthLevel} level, focusing on ${topic}.`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [
        { role: 'system', content: systemPrompt },
        ...conversationHistory,
        { role: 'user', content: userMessage },
      ],
      temperature: 0.7,
      max_tokens: 500,
    });

    const assistantMessage = completion.choices[0].message.content;

    await supabase.from('messages').insert([
      {
        session_id: sessionId,
        role: 'user',
        content_text: userMessage,
      },
      {
        session_id: sessionId,
        role: 'assistant',
        content_text: assistantMessage,
      },
    ]);

    const speech = await openai.audio.speech.create({
      model: 'tts-1',
      voice: 'alloy',
      input: assistantMessage,
    });

    const audioArrayBuffer = await speech.arrayBuffer();
    const audioFileName = `${sessionId}-${Date.now()}.mp3`;
    const audioPath = join(__dirname, 'audio', audioFileName);

    fs.writeFileSync(audioPath, Buffer.from(audioArrayBuffer));

    fs.unlinkSync(audioFile.path);

    res.json({
      userMessage,
      assistantMessage,
      audioUrl: `/audio/${audioFileName}`,
    });
  } catch (error) {
    console.error('Error processing audio:', error);
    res.status(500).json({ error: error.message || 'Failed to process audio' });
  }
});

app.post('/api/session/end', async (req, res) => {
  try {
    const { sessionId } = req.body;

    const { data: session } = await supabase
      .from('sessions')
      .select('*, profiles(*)')
      .eq('id', sessionId)
      .single();

    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const { data: messages } = await supabase
      .from('messages')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });

    const conversationText = messages?.map((msg) =>
      `${msg.role.toUpperCase()}: ${msg.content_text}`
    ).join('\n\n');

    const summaryPrompt = `Analyze this training session conversation and create a concise summary.

Session Details:
- Topic: ${session.topic}
- Depth Level: ${session.depth_level}
- Duration: ${session.duration_minutes} minutes

Conversation:
${conversationText}

Provide a summary including:
1. Key topics discussed
2. Main questions asked
3. Important concepts covered
4. Suggested follow-up topics

Keep it professional and concise (200-300 words).`;

    const summaryCompletion = await openai.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [{ role: 'user', content: summaryPrompt }],
      temperature: 0.5,
      max_tokens: 400,
    });

    const summaryText = summaryCompletion.choices[0].message.content;

    const keyTopics = messages
      ?.filter((msg) => msg.role === 'user')
      .map((msg) => msg.content_text)
      .slice(0, 5) || [];

    const questionsCount = messages?.filter((msg) => msg.role === 'user').length || 0;

    await supabase.from('session_summaries').insert({
      session_id: sessionId,
      summary_text: summaryText,
      key_topics: keyTopics,
      questions_count: questionsCount,
    });

    if (session.send_to_manager && session.profiles?.reporting_manager_email) {
      await supabase.from('notification_log').insert({
        user_id: session.user_id,
        manager_email: session.profiles.reporting_manager_email,
        session_id: sessionId,
        status: 'pending',
      });
    }

    await supabase
      .from('sessions')
      .update({
        ended_at: new Date().toISOString(),
        summary_sent: session.send_to_manager
      })
      .eq('id', sessionId);

    res.json({
      success: true,
      summary: summaryText
    });
  } catch (error) {
    console.error('Error ending session:', error);
    res.status(500).json({ error: error.message || 'Failed to end session' });
  }
});

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
});
