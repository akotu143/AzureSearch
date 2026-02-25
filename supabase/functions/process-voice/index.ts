import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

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

Deno.serve(async (req: Request) => {
  const safe = (msg: string) =>
    new Response(msg, {
      status: 500,
      headers: {
        "Content-Type": "text/plain",
        "Access-Control-Allow-Origin": "*",
      },
    });

  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
        "Access-Control-Expose-Headers": "X-Transcript, X-Answer",
      },
    });
  }

  try {
    const formData = await req.formData();
    const audioFile = formData.get("audio");
    const transcribeOnly = formData.get("transcribeOnly") === "true";
    const questionText = formData.get("question");
    const topic = formData.get("topic") || "";
    const depthLevel = formData.get("depthLevel") || "intermediate";

    const openaiApiKey = Deno.env.get("OPENAI_API_KEY");
    if (!openaiApiKey) return safe("OPENAI_API_KEY missing from Supabase secrets");

    let transcript = "";

    if (audioFile) {
      const audioArray = await (audioFile as File).arrayBuffer();
      const audioBlob = new Blob([audioArray], { type: "audio/wav" });

      const whisperForm = new FormData();
      whisperForm.append("file", audioBlob, "audio.wav");
      whisperForm.append("model", "whisper-1");

      const whisperRes = await fetch(
        "https://api.openai.com/v1/audio/transcriptions",
        {
          method: "POST",
          headers: { Authorization: `Bearer ${openaiApiKey}` },
          body: whisperForm,
        }
      );

      if (!whisperRes.ok)
        return safe("Whisper failed: " + await whisperRes.text());

      const whisper = await whisperRes.json();
      transcript = whisper.text;

      if (transcribeOnly) {
        return new Response(
          JSON.stringify({ transcript }),
          {
            headers: {
              "Content-Type": "application/json",
              "Access-Control-Allow-Origin": "*",
            },
          }
        );
      }
    } else if (questionText) {
      transcript = questionText as string;
    } else {
      return safe("No audio file or question text provided");
    }

    const topicSlug = (topic as string).toLowerCase().replace(/\s+/g, '-');

    const systemPrompt = `${PRASAD_CONTEXT}\n\nCurrent session context:\nTopic: ${topic}\nDepth Level: ${depthLevel}\n\nIMPORTANT: When explaining concepts, if there's a visual element that would help (like architecture diagrams, flow charts, or system designs), include in your response a line starting with [SLIDE: keyword] where keyword is a single descriptive term like "architecture", "flow", "design", "scaling", etc.`;

    const gptRes = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openaiApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: transcript },
          ],
        }),
      }
    );

    if (!gptRes.ok) return safe("GPT failed: " + await gptRes.text());

    const gpt = await gptRes.json();
    let answer = gpt.choices[0].message.content;

    let slideKeyword = "";
    const slideMatch = answer.match(/\[SLIDE:\s*(\w+)\]/i);
    if (slideMatch) {
      slideKeyword = slideMatch[1].toLowerCase();
      answer = answer.replace(/\[SLIDE:\s*\w+\]/gi, '').trim();
    }

    const ttsRes = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openaiApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "tts-1",
        voice: "alloy",
        input: answer,
      }),
    });

    if (!ttsRes.ok) return safe("TTS failed: " + await ttsRes.text());

    const audio = await ttsRes.arrayBuffer();

    const transcriptB64 = btoa(unescape(encodeURIComponent(transcript)));
    const answerB64 = btoa(unescape(encodeURIComponent(answer)));

    const responseHeaders: Record<string, string> = {
      "Content-Type": "audio/mpeg",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Expose-Headers": "X-Transcript, X-Answer, X-Slide-Image, X-Slide-Title, X-Slide-Topic",
      "X-Transcript": transcriptB64,
      "X-Answer": answerB64,
    };

    if (slideKeyword && topicSlug) {
      try {
        const supabaseUrl = Deno.env.get("SUPABASE_URL");
        const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

        if (supabaseUrl && supabaseKey) {
          const supabase = createClient(supabaseUrl, supabaseKey);

          const { data: slides } = await supabase
            .from("slide_assets")
            .select("image_url, title, keywords")
            .eq("topic", topicSlug)
            .order("slide_order", { ascending: true });

          if (slides && slides.length > 0) {
            let matchedSlide = null;

            for (const slide of slides) {
              if (slide.keywords && slide.keywords.toLowerCase().includes(slideKeyword)) {
                matchedSlide = slide;
                break;
              }
            }

            if (matchedSlide) {
              responseHeaders["X-Slide-Image"] = matchedSlide.image_url;
              responseHeaders["X-Slide-Title"] = matchedSlide.title;
              responseHeaders["X-Slide-Topic"] = topicSlug;
            }
          }
        }
      } catch (slideError) {
        console.error("Error fetching slide:", slideError);
      }
    }

    return new Response(audio, { headers: responseHeaders });
  } catch (err) {
    return safe("Crash: " + String(err));
  }
});